import assert from "node:assert/strict";
import { createJiti } from "jiti";
const { sendAccountAlerts } = createJiti(import.meta.url)("../app/server/account-alerts.ts");
const calls = [];
globalThis.fetch = async (url, opts) => {
  calls.push({ url, opts });
  return Response.json(url.includes("twilio") ? {sid:"fixture"} : {messageId:"fixture"});
};
Object.assign(process.env, {
  TWILIO_ACCOUNT_SID:"AC"+"0".repeat(32), TWILIO_AUTH_TOKEN:"fixture",
  TWILIO_MESSAGING_SERVICE_SID:"fixture", OPENWA_API_URL:"http://127.0.0.1:2785/api",
  OPENWA_SESSION_ID:"fixture", OPENWA_API_KEY:"fixture"
});
await assert.rejects(sendAccountAlerts("invalid",true));
assert.equal(calls.length,0);
for (const signup of [true,false]) {
  const result = await sendAccountAlerts("+919000000000",signup);
  assert.deepEqual(result,{smsStatus:"accepted",waStatus:"accepted"});
  const sms = new URLSearchParams(calls.shift().opts.body);
  const wa = calls.shift();
  assert.equal(sms.get("To"),"+919000000000");
  assert.equal(wa.url,"http://127.0.0.1:2785/api/sessions/fixture/messages/send-text");
  assert.deepEqual(JSON.parse(wa.opts.body),{chatId:"919000000000@c.us",text:sms.get("Body")});
  assert.match(sms.get("Body"),signup ? /created/ : /sign-in/);
}
globalThis.fetch = async url => url.includes("twilio") ? Response.json({sid:"fixture"}) : Response.error();
assert.deepEqual(await sendAccountAlerts("+919000000000",false),{smsStatus:"accepted",waStatus:"failed"});
console.log("SMS and OpenWA mock tests passed");
