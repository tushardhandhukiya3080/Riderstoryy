import { createHmac, timingSafeEqual } from "node:crypto";
import { env, tx, Refusal } from "../../server/db";
import { configured, reconcile } from "../../server/token-payment";

export const runtime = "nodejs";
export async function POST(req: Request) {
  const key = env.RAZORPAY_WEBHOOK_SECRET;
  if (!key || !configured()) return new Response(null, { status: 503 });
  const sig = req.headers.get("x-razorpay-signature") || "";
  if (
    !/^[a-f0-9]{64}$/.test(sig) ||
    Number(req.headers.get("content-length")) > 128000
  )
    return new Response(null, { status: 400 });
  const raw = await req.text();
  if (
    !timingSafeEqual(
      Buffer.from(sig, "hex"),
      createHmac("sha256", key).update(raw).digest(),
    )
  )
    return new Response(null, { status: 403 });
  try {
    const event = JSON.parse(raw);
    if (event.event === "payment.captured" || event.event === "order.paid") {
      const order =
        event.payload?.payment?.entity?.order_id ||
        event.payload?.order?.entity?.id;
      if (typeof order === "string")
        await tx(async (q) => {
          const [row] = await q(
            "select r.booking,r.paise,r.gateway_order,r.state from booking_reviews r join bookings b on b.id=r.booking where r.gateway_order=$1 for update of b",
            [order],
          );
          if (row?.state === "Approved")
            await reconcile(q, row, new FormData());
        });
    }
    return Response.json({ ok: true });
  } catch (e) {
    return new Response(null, {
      status: e instanceof Refusal ? e.status : 500,
    });
  }
}
