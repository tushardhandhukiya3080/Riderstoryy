import { createHmac, timingSafeEqual } from "node:crypto";
import { env, local, requireOK, Refusal, type Q, audit } from "./db";

export function paymentReadiness() {
  const test = local;
  const mode = test ? "test" : "live";
  const key = env.RAZORPAY_KEY_ID || "";
  const checks = {
    "Project mode":
      test ||
      (env.RIDER_MODE === "production" &&
        !!env.DATABASE_URL &&
        (env.SITE_ORIGIN || env.RENDER_EXTERNAL_URL || "").startsWith(
          "https://",
        )),
    "Razorpay key ID":
      key.startsWith("rzp_" + mode + "_") &&
      /^[a-zA-Z0-9]+$/.test(key.slice(9)),
    "API secret": Boolean(env.RAZORPAY_KEY_SECRET?.trim()),
    "Independent webhook secret": Boolean(
      env.RAZORPAY_WEBHOOK_SECRET?.trim() &&
      env.RAZORPAY_WEBHOOK_SECRET !== env.RAZORPAY_KEY_SECRET,
    ),
    "Document encryption":
      test || /^[a-f0-9]{64}$/i.test(env.DOCUMENT_KEY || ""),
  };
  return { mode, checks, configured: Object.values(checks).every(Boolean) };
}
export function configured() {
  return paymentReadiness().configured;
}
async function gateway(path: string, data?: object) {
  requireOK(configured(), "Online payment is not configured yet.", 503);
  const res = await fetch("https://api.razorpay.com/v1/" + path, {
    method: data ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization:
        "Basic " +
        Buffer.from(
          env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET,
        ).toString("base64"),
    },
    body: data ? JSON.stringify(data) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  }).catch(() => null);
  if (!res?.ok)
    throw new Refusal(
      "Payment service unavailable. Check payment status before retrying.",
      502,
    );
  return res.json();
}
export async function checkout(q: Q, r: any) {
  requireOK(configured(), "Online payment is not configured yet.", 503);
  if (!r.gateway_order) {
    const order = await gateway("orders", {
      amount: r.paise,
      currency: "INR",
      receipt: r.booking,
    });
    requireOK(
      /^order_[a-zA-Z0-9]+$/.test(order.id) &&
        order.currency === "INR" &&
        order.amount === r.paise,
      "Unable to create payment order.",
      502,
    );
    await q("update booking_reviews set gateway_order=$2 where booking=$1", [
      r.booking,
      order.id,
    ]);
    r.gateway_order = order.id;
  }
  return {
    key: env.RAZORPAY_KEY_ID,
    order_id: r.gateway_order,
    amount: r.paise,
    currency: "INR",
  };
}
export async function reconcile(q: Q, r: any, form: FormData) {
  requireOK(r.gateway_order && configured(), "No payment order available.");
  let items;
  if (form.get("action") === "verify") {
    const id = String(form.get("razorpay_payment_id")),
      sig = String(form.get("razorpay_signature"));
    const expected = createHmac("sha256", env.RAZORPAY_KEY_SECRET!)
      .update(r.gateway_order + "|" + id)
      .digest();
    requireOK(
      /^pay_[a-zA-Z0-9]+$/.test(id) &&
        form.get("razorpay_order_id") === r.gateway_order &&
        /^[a-f0-9]{64}$/.test(sig) &&
        timingSafeEqual(expected, Buffer.from(sig, "hex")),
      "Payment verification failed.",
      403,
    );
    items = [await gateway("payments/" + id)];
    requireOK(items[0].id === id, "Payment reference mismatch.");
  } else
    items = (await gateway("orders/" + r.gateway_order + "/payments")).items;
  const payment = items.find(
    (p: any) =>
      p.order_id === r.gateway_order &&
      p.amount === r.paise &&
      p.currency === "INR" &&
      p.status === "captured" &&
      p.captured === true &&
      p.amount_refunded === 0,
  );
  requireOK(
    payment,
    "No captured payment yet. If charged, check again before paying.",
    409,
  );
  if (!local) {
    const [booking] = await q("select car from bookings where id=$1", [r.booking]);
    await q("select pg_advisory_xact_lock(hashtext($1))", ["booking:" + booking.car]);
  }
  await q(
    "update booking_reviews set state='Paid',payment=$2,paid_at=now() where booking=$1",
    [r.booking, payment.id],
  );
  await audit(q, "Razorpay", "Token payment verified", r.booking);
  await q(
    "update bookings set status='Confirmed',step='Token paid',updated=now() where id=$1 and status in ('Pending','Confirmed') and step is distinct from 'Cancellation requested'",
    [r.booking],
  );
  return { paid: true };
}
