import { mailAPI } from "./google-mail.mjs";
import { parseEnv } from "node:util";
import { readFileSync } from "node:fs";
import { gmail } from "./gmail.mjs";
import { env, local, root, Refusal, digest } from "./db";
import { writeFileSync } from "node:fs";
import path from "node:path";
export const fixture =
  local && /^\.private\/qa\d+$/.test(env.RIDER_DATA_DIR || "");
export const apiMode = env.EMAIL_PROVIDER === "gmail-api";
export const gmailMode = local && env.EMAIL_PROVIDER === "gmail";
export const inbox =
  !apiMode && !gmailMode && local && env.LOCAL_AUTH_INBOX === "1";
export function methods() {
  if (inbox) return { emailOtp: true, google: "" };
  return {
    emailOtp:
      apiMode ||
      gmailMode ||
      fixture ||
      !!(env.RESEND_API_KEY?.trim() && env.FROM_EMAIL?.includes("@")),
    google: apiMode
      ? ""
      : /^[\w-]+\.apps\.googleusercontent\.com$/.test(
            env.GOOGLE_CLIENT_ID || "",
          )
        ? env.GOOGLE_CLIENT_ID
        : "",
  };
}
export const unavailable = () =>
  "Email verification is temporarily unavailable. Please try another sign-in method.";
export async function deliverCode(
  target: string,
  code: string,
  reset = false,
  signup = false,
  name = "",
) {
  if (apiMode) {
    const result = await mailAPI(env, target, {
      code,
      purpose: reset ? "reset" : signup ? "signup" : "login",
      name,
    });
    if (!result.ok) {
      console.warn("Gmail API", result.reason);
      throw new Refusal(
        "Unable to send the verification email. Please try again.",
        503,
      );
    }
    return;
  }
  if (gmailMode) {
    let settings: Record<string, string | undefined> = env;
    if (
      local &&
      path.basename(root) === "local-email-db" &&
      path.basename(path.dirname(root)) === ".private"
    ) {
      try {
        settings = parseEnv(
          readFileSync(path.resolve(root, "../../.env.local"), "utf8"),
        );
      } catch {
        throw new Refusal(
          "Gmail setup is incomplete. Open the local Gmail setup page.",
          503,
        );
      }
    }
    const result = await gmail(settings, {
      to: target,
      code,
      purpose: reset ? "reset" : signup ? "signup" : "login",
      name,
    });
    if (!result.ok) {
      console.warn("Gmail OTP", result.reason);
      throw new Refusal(
        result.reason === "configuration"
          ? "Gmail setup is incomplete. Open the local Gmail setup page to connect your sender."
          : "Unable to send the verification email. Please try again.",
        503,
      );
    }
    return;
  }
  const subject = reset
    ? "Reset your Rider's Story password"
    : "Your Rider's Story Verification Code";
  const heading = reset ? "Reset your password" : "Verify Your Email";
  const text = [
    "RIDER'S STORY",
    heading,
    "Hello,",
    "Use this code to " +
      (reset ? "reset your password" : "continue your Rider's Story journey") +
      ".",
    code,
    "This code expires in 5 minutes. Never share it with anyone.",
    "If you did not request it, ignore this email.",
    "Team Rider's Story",
  ].join("\n\n");
  const html =
    '<main style="font:16px/1.6 Arial;color:#064939;background:white;max-width:500px;margin:auto;padding:24px"><b>RIDER’S STORY</b><h1>' +
    heading +
    "</h1>" +
    text
      .split("\n\n")
      .slice(2)
      .map((v) =>
        v === code
          ? '<p style="font-size:30px;letter-spacing:5px">' + v + "</p>"
          : "<p>" + v + "</p>",
      )
      .join("") +
    "</main>";
  if (inbox) {
    try {
      const response = await fetch("http://127.0.0.1:8025/deliver", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(3000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: target, text, html, subject }),
      });
      if (response.status !== 202) throw Error();
      return;
    } catch {
      throw new Refusal("Start the local email inbox and retry.", 503);
    }
  }
  if (fixture) {
    writeFileSync(path.join(root, digest(target) + ".otp"), code, {
      mode: 0o600,
    });
    return;
  }
  let status = 0;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + env.RESEND_API_KEY,
      },
      body: JSON.stringify({
        from: env.FROM_EMAIL,
        to: [target],
        subject,
        text,
        html,
      }),
    });
    status = r.status;
    if (!r.ok) throw Error();
    const body = await r.text();
    const result = body ? JSON.parse(body) : {};
    if (!result.id) throw Error();
  } catch {
    console.warn("Auth delivery failed", "email", status || "network");
    throw new Refusal(unavailable(), 502);
  }
}
