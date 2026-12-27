import { readFileSync } from "node:fs";
import { createHmac } from "node:crypto";
import assert from "node:assert/strict";
import ts from "typescript";

// Run payment logic offline, without loading credentials or contacting Razorpay.
function moduleUnderTest(path, dependencies) {
  const js = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const target = {};
  new Function("exports", "require", "fetch", js)(
    target,
    (name) => dependencies[name],
    mockFetch,
  );
  return target;
}
const env = {
  RAZORPAY_KEY_ID: "rzp_test_fixture",
  RAZORPAY_KEY_SECRET: "fixture",
  RAZORPAY_WEBHOOK_SECRET: "test-webhook",
};
const row = { booking: "RS-TEST", paise: 12345, state: "Approved" };
const order = { id: "order_Fixture", currency: "INR", amount: row.paise };
const payment = {
  order_id: order.id,
  id: "pay_Fixture",
  currency: "INR",
  amount: row.paise,
  captured: true,
  status: "captured",
  amount_refunded: 0,
};
let created = 0,
  paid = 0;
async function mockFetch(url, options) {
  if (options.method === "POST") {
    created++;
    assert.equal(JSON.parse(options.body).amount, row.paise);
    return Response.json(order);
  }
  return Response.json(
    url.endsWith("/payments") ? { items: [payment] } : payment,
  );
}
async function q(sql) {
  if (sql.startsWith("select")) return [row];
  if (sql.includes("state='Paid'")) {
    paid++;
    row.state = "Paid";
  }
}
const db = {
  env,
  local: true,
  requireOK: assert.ok,
  Refusal: Error,
  tx: (fn) => fn(q),
  audit: async () => {},
};
const api = moduleUnderTest("app/server/token-payment.ts", {
  "./db": db,
  "node:crypto": await import("node:crypto"),
});
const hook = moduleUnderTest("app/api/razorpay-webhook/route.ts", {
  "../../server/db": db,
  "../../server/token-payment": api,
  "node:crypto": await import("node:crypto"),
});
db.local = false;
env.RIDER_MODE = "production";
env.DATABASE_URL = "fixture";
env.RENDER_EXTERNAL_URL = "https://example.com";
env.DOCUMENT_KEY = "a".repeat(64);
assert.equal(api.configured(), false);
env.RAZORPAY_KEY_ID = "rzp_live_fixture";
assert.equal(api.configured(), true);
for (const key of [
  "RAZORPAY_KEY_SECRET",
  "RAZORPAY_WEBHOOK_SECRET",
  "DOCUMENT_KEY",
  "DATABASE_URL",
]) {
  const old = env[key];
  delete env[key];
  assert.equal(api.configured(), false);
  env[key] = old;
}
db.local = true;
assert.equal(api.configured(), false);
env.RAZORPAY_KEY_ID = "rzp_test_fixture";
assert.equal((await api.checkout(q, row)).order_id, order.id);
await api.checkout(q, row);
assert.equal(created, 1);
const proof = new FormData();
proof.set("action", "verify");
proof.set("razorpay_payment_id", payment.id);
proof.set("razorpay_order_id", order.id);
proof.set("razorpay_signature", "0".repeat(64));
await assert.rejects(api.reconcile(q, row, proof));
const sign = (secret, value) =>
  createHmac("sha256", secret).update(value).digest("hex");
proof.set(
  "razorpay_signature",
  sign(env.RAZORPAY_KEY_SECRET, order.id + "|" + payment.id),
);
for (const [field, bad] of Object.entries({
  currency: "USD",
  order_id: "order_Other",
  amount: 1,
  captured: false,
  status: "authorized",
  amount_refunded: 200,
})) {
  const before = payment[field];
  payment[field] = bad;
  await assert.rejects(api.reconcile(q, row, proof));
  payment[field] = before;
}
assert.equal(paid, 0);
await api.reconcile(q, row, proof);
assert.equal(paid, 1);
row.state = "Approved";
const body = JSON.stringify({
  event: "payment.captured",
  payload: { payment: { entity: payment } },
});
const post = (secret) =>
  hook.POST(
    new Request("http://localhost/api/razorpay-webhook/", {
      method: "POST",
      body,
      headers: { "x-razorpay-signature": sign(secret, body) },
    }),
  );
assert.equal((await post("wrong")).status, 403);
for (let i = 0; i < 2; i++)
  assert.equal((await post(env.RAZORPAY_WEBHOOK_SECRET)).status, 200);
assert.equal(paid, 2);
console.log(
  "Payment verification, order reuse and webhook replay checks passed",
);
