import { documentFields, licenceRevisionPrefix } from "../../booking-documents";
﻿import {
  allowed,
  local,
  session,
  tx,
  requireOK,
  Refusal,
  nonce,
  limit,
  audit,
} from "../../server/db";
import { seal, reveal } from "../../server/evidence";
import { configured, checkout, reconcile } from "../../server/token-payment";
import { fleetStatus } from "../../server/availability";

export const runtime = "nodejs";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
export async function POST(req: Request) {
  try {
    await allowed(true);
    const size = Number(req.headers.get("content-length"));
    requireOK(
      size > 0 &&
        size <= 6300000 &&
        req.headers.get("content-type")?.startsWith("multipart/form-data"),
      "Use images up to 2 MB each.",
      413,
    );
    const staff = req.headers.get("x-review-mode") === "staff";
    const user = await tx((q) => session(q, staff));
    requireOK(user, "Sign in again to continue.", 401);
    if (staff)
      requireOK(
        ["admin", "super_admin"].includes(user.role),
        "Administrator access required.",
        403,
      );
    const actor = staff ? user.staff : user.customer;
    await limit("review:" + actor, 120, 60);
    const f = await req.formData(),
      id = String(f.get("booking")),
      action = String(f.get("action"));
    requireOK(id.length <= 96, "Invalid booking.");
    const revision = licenceRevisionPrefix + nonce(),
      images: string[] = [];
    const occupation = String(f.get("occupation"));
    if (action === "upload") {
      requireOK(
        !staff &&
          f.get("consent") === "on" &&
          ["Student", "Employee", "Self-employed", "Other"].includes(
            occupation,
          ),
        "Choose your occupation and confirm consent.",
      );
      await limit("files:" + actor, 8, 600);
      for (const name of documentFields)
        images.push(
          await seal(f.get(name), id + ":" + revision + ":" + images.length),
        );
    }
    const result = await tx(async (q) => {
      const [b] = await q("select * from bookings where id=$1 for update", [
        id,
      ]);
      requireOK(
        b && (staff || b.customer === actor),
        "Booking unavailable.",
        404,
      );
      const [r] = await q(
        "select booking,state,occupation,revision,reason,paise,gateway_order,payment,paid_at,consent_at from booking_reviews where booking=$1",
        [id],
      );
      const active =
        ["Pending", "Confirmed"].includes(b.status) &&
        b.step !== "Cancellation requested" &&
        b.trip.start >
          new Date(Date.now() + 19800000).toISOString().slice(0, 16);
      const stale =
        r?.state === "Review" &&
        Date.now() - new Date(r.consent_at).getTime() >= 7 * 86400000;
      if (stale)
        await q(
          "update booking_reviews set state='Rejected',reason='Review expired. Please upload fresh images.',evidence=null where booking=$1",
          [id],
        );
      if (action === "status")
        return {
          state: stale ? "Rejected" : r?.state || "New",
          reason: stale
            ? "Review expired. Please upload fresh images."
            : r?.reason,
          occupation: r?.occupation,
          revision: staff ? r?.revision : undefined,
          legacyProof: !!r && !r.revision.startsWith(licenceRevisionPrefix),
          paise: r?.paise,
          configured: configured(),
          active,
          ordered: !!r?.gateway_order,
          payment: r?.payment,
          paidAt: r?.paid_at,
          car: b.car,
          mode: local ? "test" : "live",
        };
      if (action === "verify" || action === "check") {
        requireOK(
          r?.gateway_order && (!staff || action === "check"),
          "No order.",
          403,
        );
        if (r.state === "Paid") return { paid: true };
        requireOK(r.state === "Approved", "Approval required.", 403);
        return reconcile(q, r, f);
      }
      requireOK(active, "This booking is no longer open.", 409);
      if (action === "upload") {
        requireOK(
          !r || r.state === "Rejected" || stale,
          "Documents already submitted.",
          409,
        );
        await q(
          "insert into booking_reviews(booking,state,occupation,evidence,revision) values($1,'Review',$2,$3,$4) on conflict(booking) do update set state='Review',occupation=excluded.occupation,evidence=excluded.evidence,revision=excluded.revision,consent_at=now(),reason=null",
          [id, occupation, images, revision],
        );
        await audit(q, actor, "Document review requested with consent", id);
        return { ok: true };
      }
      if (action === "order") {
        requireOK(
          !staff && r?.state === "Approved",
          "Document approval required.",
          403,
        );
        if (!local)
          await q("select pg_advisory_xact_lock(hashtext($1))", ["booking:" + b.car]);
        requireOK(
          (await fleetStatus(q, b.trip.start, b.trip.end, id))[b.car] ===
            "Available",
          "Car unavailable. Contact the rental team.",
          409,
        );
        const [otherCheckout] = await q(
          "select b.id from bookings b join booking_reviews r on r.booking=b.id where b.id<>$1 and b.car=$2 and r.state='Approved' and r.gateway_order is not null and b.trip->>'start'<$4 and b.trip->>'end'>$3 limit 1",
          [id, b.car, b.trip.start, b.trip.end],
        );
        requireOK(!otherCheckout, "Another checkout is pending for this car and time. Contact the rental team or choose different dates.", 409);
        return checkout(q, r);
      }
      requireOK(staff, "Administrator access required.", 403);
      requireOK(
        r?.state === "Review" && !stale && r.revision === f.get("revision"),
        "Refresh the review first.",
        409,
      );
      if (action === "image") {
        const index = Number(f.get("index"));
        requireOK([0, 1, 2].includes(index), "Invalid file.");
        const [file] = await q(
          "select evidence[$2::integer] as data from booking_reviews where booking=$1",
          [id, index + 1],
        );
        await audit(q, actor, "Viewed document " + (index + 1), id);
        return new Response(
          reveal(file.data, id + ":" + r.revision + ":" + index),
          { headers: { ...headers, "Content-Type": "image/jpeg" } },
        );
      }
      requireOK(action === "approve" || action === "reject", "Invalid review.");
      const approve = action === "approve",
        amount = String(f.get("amount") || ""),
        reason = String(f.get("reason") || "").trim();
      const paise = Math.round(Number(amount) * 100);
      if (approve)
        requireOK(
          f.get("checked") === "on" &&
            /^\d{1,7}(\.\d{1,2})?$/.test(amount) &&
            paise >= 100,
          "Review all three documents and enter a valid INR token amount.",
        );
      else
        requireOK(
          reason.length >= 3 && reason.length <= 250,
          "Give a short correction reason.",
        );
      await q(
        "update booking_reviews set state=$2,reason=$3,paise=$4,evidence=null where booking=$1",
        [
          id,
          approve ? "Approved" : "Rejected",
          approve ? null : reason,
          approve ? paise : null,
        ],
      );
      await audit(
        q,
        actor,
        approve
          ? "Documents approved, token in paise " + paise
          : "Document correction requested",
        id,
      );
      return { ok: true };
    });
    return result instanceof Response
      ? result
      : Response.json(result, { headers });
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof Refusal
            ? e.message
            : "Unable to process this request. Please retry.",
      },
      { status: e instanceof Refusal ? e.status : 500, headers },
    );
  }
}
