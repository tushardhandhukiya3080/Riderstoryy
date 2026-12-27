import { randomInt, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { indianMobile, mobileHint } from "../mobile";
import { audit, env, issue, limit, nonce, Refusal, requireOK, sign, tx, type Q } from "./db";
import { active, adminAuth, managed } from "./firebase";
import { deliverCode, fixture } from "./delivery";
import { sendMobileMessage } from "./account-alerts";

const invalid = "Incorrect or expired code. Check the number or request a new code.";
const unavailable = "Mobile delivery is unavailable. Please use email OTP or another sign-in method.";

async function store(q: Q, key: string, binding: string, code: string) {
  const challenge = nonce();
  await q("delete from challenges where mobile=$1 or expires<now()", [key]);
  await q(
    "insert into challenges(id,mobile,digest,expires,created) values($1,$2,$3,clock_timestamp()+interval '5 minutes',clock_timestamp())",
    [challenge, key, sign(JSON.stringify([challenge, key, binding, code]))],
  );
  return challenge;
}

export async function mobileLogin(action: string, input: Record<string,unknown>) {
  const mobile = z.string().regex(indianMobile, mobileHint).parse(input.mobile);
  const key = "mobile-login:" + sign(mobile);
  const emailKey = key + ":enrol";
  const enrol = input.enrol === true;
  const channel = env.MOBILE_OTP_CHANNEL === "sms" ? "sms" : "whatsapp";
  const send = action === "code";
  const challenge = !send || enrol ? z.string().length(64).parse(input.challenge) : "";
  const code = send ? "" : z.string().regex(/^\d{6}$/).parse(input.code);
  if (send) {
    await limit(key, 6, 900);
    await limit("mobile-login-global", 60, 900);
  }
  const result = await tx(async q => {
    await q("select pg_advisory_xact_lock(hashtext($1))", [key]);
    const [account] = await q(
      "select id,mobile,email,verified,firebase_uid from customers where mobile=$1 and email_verified and status!='Disabled' for update",
      [mobile],
    );
    const binding = JSON.stringify([account?.id, account?.email, account?.firebase_uid]);
    async function sendEmail() {
      const pin = String(randomInt(100000, 1000000));
      await deliverCode(account.email, pin);
      return { challenge: await store(q, emailKey, binding, pin), enrol: true };
    }
    if (send) {
      const [recent] = await q(
        "select id from challenges where mobile=$1 and created>clock_timestamp()-interval '60 seconds'",
        [enrol ? emailKey : key],
      );
      requireOK(!recent, "Please wait 60 seconds before requesting another code.", 429);
      if (enrol) {
        const [prior] = await q(
          "select id from challenges where mobile=$1 and id=$2 and expires>now() and tries<5",
          [emailKey, challenge],
        );
        requireOK(prior && account && !account.verified, "Start mobile login again.");
        return sendEmail();
      }
      const pin = String(randomInt(100000, 1000000));
      if (account) {
        if (fixture && env.EMAIL_PROVIDER === "fixture") await deliverCode(account.mobile, pin);
        else {
          const status = await sendMobileMessage(account.mobile,
            "Rider's Story login code: " + pin + ". Valid for 5 minutes. Never share this code.", channel
          ).catch(() => "failed");
          requireOK(status === "accepted", unavailable, 503);
        }
      }
      // Return the same challenge shape without sending to unregistered numbers.
      return { challenge: await store(q, key, binding, pin), channel };
    }
    const scope = enrol ? emailKey : key;
    const [row] = await q(
      "update challenges set tries=tries+1 where id=$1 and mobile=$2 and expires>now() and tries<5 returning digest",
      [challenge, scope],
    );
    const expected = sign(JSON.stringify([challenge, scope, binding, code]));
    if (!row || !timingSafeEqual(Buffer.from(row.digest), Buffer.from(expected)) || !account)
      return { error: invalid };
    await q("delete from challenges where id=$1", [challenge]);
    if (!account.verified && !enrol) return sendEmail();
    requireOK(!enrol || !account.verified, invalid);
    let fb;
    if (active()) {
      const fallback = "Please sign in with your original email or Google account.";
      requireOK(managed() && account.firebase_uid, fallback);
      const user = await adminAuth().getUser(account.firebase_uid).catch(() => null);
      requireOK(user && user.emailVerified && !user.disabled &&
        user.email?.toLowerCase() === account.email.toLowerCase() &&
        !user.multiFactor?.enrolledFactors.length &&
        (!user.customClaims?.riderRole || user.customClaims.riderRole === "customer"), fallback);
      fb = { uid: user.uid, stamp: Math.floor(Date.now()/1000) };
    }
    await q("delete from challenges where mobile in ($1,$2)", [key,emailKey]);
    await q("update customers set verified=true,last_login=now() where id=$1", [account.id]);
    await audit(q, account.id, "Mobile OTP login");
    return { commit: await issue(q, account.id, undefined, fb) };
  });
  if ("error" in result) throw new Refusal(invalid, 401);
  if ("commit" in result && result.commit) {
    result.commit();
    return { ok: true };
  }
  return result;
}
