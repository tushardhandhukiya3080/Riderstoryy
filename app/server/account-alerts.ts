import { indianMobile } from "../mobile";
import { audit, env, limit, tx } from "./db";

export async function sendAccountAlerts(mobile: string, signup: boolean) {
  if (!indianMobile.test(mobile)) throw Error("Invalid account number");
  const text = signup
    ? "Rider's Story: Your account was created successfully. If this wasn't you, contact support."
    : "Rider's Story: A new sign-in was successful. If this wasn't you, contact support.";
  const [smsStatus, waStatus] = await Promise.all([
    sendMobileMessage(mobile, text, "sms").catch(() => "failed"),
    sendMobileMessage(mobile, text, "whatsapp").catch(() => "failed"),
  ]);
  return { smsStatus, waStatus };
}

export async function sendMobileMessage(mobile: string, text: string, channel: "sms" | "whatsapp") {
  if (!indianMobile.test(mobile)) throw Error("Invalid account number");
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token,
    TWILIO_FROM: from, TWILIO_MESSAGING_SERVICE_SID: service,
    OPENWA_API_URL: base, OPENWA_API_KEY: key, OPENWA_SESSION_ID: session } = env;
  const send = async (url: string, headers: Record<string,string>, body: string) => {
    const res = await fetch(url, { method: "POST", headers, body,
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw Error("Gateway rejected request");
    return res.json();
  };
  const sms = async () => {
    if (!sid || !/^AC[a-f0-9]{32}$/i.test(sid) || !token || !(service || from))
      return "not configured";
    const params = new URLSearchParams({ To: mobile, Body: text });
    params.set(service ? "MessagingServiceSid" : "From", service || from!);
    const result = await send("https://api.twilio.com/2010-04-01/Accounts/" + sid + "/Messages.json", {
      Authorization: "Basic " + Buffer.from(sid + ":" + token).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    }, params.toString());
    return result.sid && !["failed","undelivered","canceled"].includes(result.status)
      ? "accepted" : "failed";
  };
  const whatsapp = async () => {
    if (!base || !key || !session) return "not configured";
    const url = new URL(base);
    if (url.protocol !== "https:" &&
        !(url.protocol === "http:" && ["localhost","127.0.0.1","[::1]"].includes(url.hostname)))
      throw Error("OpenWA requires HTTPS outside localhost");
    if (!/^[a-zA-Z0-9_-]+$/.test(session)) throw Error("Invalid session");
    url.pathname = url.pathname.replace(/\/$/, "") + "/sessions/" + session + "/messages/send-text";
    const result = await send(url.href, { "X-API-Key": key, "Content-Type": "application/json" },
      JSON.stringify({ chatId: mobile.slice(1) + "@c.us", text }));
    return result.messageId || result.data?.messageId ? "accepted" : "failed";
  };
  return channel === "sms" ? sms() : whatsapp();
}

// Called after the authentication transaction commits. Never use a request phone as the destination.
export async function notifyCustomer(sessionDigest: string, signup: boolean) {
  if (!env.TWILIO_ACCOUNT_SID && !env.OPENWA_API_URL) return;
  try {
    const [account] = await tx(q => q(
      "select c.id,c.mobile from sessions s join customers c on c.id=s.customer where s.token=$1 and s.role='customer' and s.expires>now() and c.status!='Disabled'",
      [sessionDigest],
    ));
    if (!account) return;
    await limit("account-alert:" + account.mobile, 6, 900);
    const { smsStatus, waStatus } = await sendAccountAlerts(account.mobile, signup);
    await tx(q => audit(q, account.id, (signup ? "Signup" : "Login") +
      " SMS " + smsStatus + ", WhatsApp " + waStatus));
  } catch {
    console.warn("Customer notification skipped or failed.");
  }
}
