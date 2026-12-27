"use client";
import { useState, useEffect } from "react";
import { ArrowRight, Check, FileCheck2, LockKeyhole } from "lucide-react";
import { createPortal } from "react-dom";
import { Modal } from "./trip";

import { DocumentPhoto } from "./document-photo";
import { documentFields as fields, documentLabels as docs, evidenceLabel } from "./booking-documents";
const examples: Record<string, string> = {
  Student: "College or university ID",
  Employee: "Employee ID or employment letter",
  "Self-employed": "Business registration or professional ID",
  Other: "Current proof of occupation",
};
type Review = {
  state: string;
  reason?: string;
  occupation: string;
  revision: string;
  legacyProof?: boolean;
  paise: number;
  active: boolean;
  ordered: boolean;
  configured: boolean;
  payment?: string;
  paidAt?: string;
  car?: string;
  mode?: "test" | "live";
};
const money = (p: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    p / 100,
  );
async function request(
  booking: string,
  staff: boolean,
  action: string,
  f = new FormData(),
) {
  f.set("booking", booking);
  f.set("action", action);
  const res = await fetch("/api/booking-review/", {
    method: "POST",
    body: f,
    headers: staff ? { "x-review-mode": "staff" } : {},
    cache: "no-store",
  });
  if (res.ok && action === "image") return res.blob();
  const json = await res.json();
  if (!res.ok) throw Error(json.error);
  return json;
}
function Evidence({
  id,
  revision,
  index,
}: {
  id: string;
  revision: string;
  index: number;
}) {
  const [url, set] = useState("");
  useEffect(() => {
    let closed = false,
      src = "";
    const f = new FormData();
    f.set("index", String(index));
    f.set("revision", revision);
    request(id, true, "image", f)
      .then((blob) => {
        if (!closed) {
          src = URL.createObjectURL(blob);
          set(src);
        }
      })
      .catch(() => set("error"));
    return () => {
      closed = true;
      if (src) URL.revokeObjectURL(src);
    };
  }, [id, revision, index]);
  return (
    <details open>
      <summary>{evidenceLabel(revision, index)}</summary>
      {url === "error" ? (
        <p role="alert">Image unavailable. Reopen this review.</p>
      ) : url ? (
        <a href={url} target="_blank" rel="noreferrer">
          <img src={url} alt={evidenceLabel(revision, index)} />
        </a>
      ) : (
        "Loading image…"
      )}
    </details>
  );
}
async function loadCheckout() {
  if ((window as any).Razorpay) return;
  await new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(Error("Checkout could not load. Try again."));
    document.head.append(s);
  });
}
export function ReviewPanel({
  bookingCar,
  bookingStatus,
  id,
  staff = false,
  summary = false,
  freshSubmission = false,
}: {
  id: string;
  staff?: boolean;
  bookingCar?: string;
  bookingStatus?: string;
  summary?: boolean;
  freshSubmission?: boolean;
}) {
  const [files, setFiles] = useState<Record<string, File | undefined>>({});
  const startNew = summary && !staff && freshSubmission;
  const [review, set] = useState<Review | undefined>(() => startNew ? {
    state: "New", active: true, occupation: "", revision: "", paise: 0,
    ordered: false, configured: false,
  } : undefined),
    [error, note] = useState(""),
    [busy, wait] = useState(false),
    [job, choose] = useState("Student"),
    [open, show] = useState(summary);
  const load = () =>
    request(id, staff, "status")
      .then(set)
      .catch((e) => note(e.message));
  useEffect(() => {
    // Skip abandoned mounts, including the development Strict Mode replay.
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        if (!startNew) void load();
      }
    });
    return () => { cancelled = true; };
  }, [id, staff, startNew]);
  useEffect(() => {
    if (review?.state === "Paid" && !staff)
      window.dispatchEvent(new Event("booking-payment-updated"));
  }, [review?.state, staff]);
  useEffect(() => {
    if (staff || !(review?.state === "Review" || review?.state === "Approved"))
      return;
    const t = setInterval(() => {
      if (!document.hidden) void load();
    }, 30000);
    const refresh = () => {
      void load();
    };
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      clearInterval(t);
    };
  }, [id, staff, review?.state]);
  async function act(action: string, f = new FormData()) {
    wait(true);
    note("");
    try {
      if (staff && review) f.set("revision", review.revision);
      if (action === "order") await loadCheckout();
      const result = await request(id, staff, action, f);
      if (action === "upload") setFiles({});
      if (action === "order") {
        await new Promise<void>((resolve, reject) => {
          const checkout = new (window as any).Razorpay({
            ...result,
            name: "Rider’s Story",
            description: "Booking token · " + id,
            theme: { color: "#00764d" },
            modal: { ondismiss: () => resolve() },
            handler: async (data: Record<string, string>) => {
              const proof = new FormData();
              for (const k of [
                "razorpay_order_id",
                "razorpay_payment_id",
                "razorpay_signature",
              ])
                proof.set(k, data[k]);
              try {
                await request(id, false, "verify", proof);
                resolve();
              } catch (e) {
                reject(e);
              }
            },
          });
          checkout.open();
        });
      }
    } catch (e: any) {
      note(e.message || "Check your booking before retrying.");
    } finally {
      await load();
      wait(false);
    }
  }
  if (!review)
    return (
      <p className="review-loading" role="status">
        {error || "Checking document status…"}
        {error && <button onClick={() => void load()}>Retry</button>}
      </p>
    );
  const r = review;
  if (!bookingCar && !r.active && r.state === "New") return null;
  const popup = bookingCar && !staff && r.active && ["New", "Rejected", "Review"].includes(r.state);
  const close = () => {
    if (busy) return;
    show(false);
    setFiles({});
    note("");
  };
  const content = (
    <section className="review-panel">
      <div className="review-heading">
        <FileCheck2 size={20} />{" "}
        <strong>
          {r.state === "New"
            ? "Booking documents"
            : r.state === "Review"
              ? "Awaiting document review"
              : r.state === "Rejected"
                ? "Corrections needed"
                : r.state === "Paid"
                  ? "Token paid"
                  : "Documents approved · Payment pending"}
        </strong>
      </div>
      {r.reason && <p>{r.reason}</p>}
      {!staff &&
        r.active &&
        ["New", "Rejected"].includes(r.state) &&
        (open ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              for (const name of fields) {
                const file = files[name];
                if (!file)
                  return note("Add all three documents before submitting.");
                form.set(name, file);
              }
              void act("upload", form);
            }}
          >
            <p>
              Take a photo or upload each document. Make sure all four corners
              are visible and the text is clear. Photos stay on this device
              until you submit.
            </p>
            <label>
              Occupation
              <select
                name="occupation"
                value={job}
                onChange={(e) => {
                  choose(e.target.value);
                  setFiles((prev) => ({ ...prev, proof: undefined }));
                }}
              >
                {Object.keys(examples).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            {fields.map((name, i) => (
              <DocumentPhoto
                key={name}
                name={name}
                file={files[name]}
                label={docs[i]}
                disabled={busy}
                hint={
                  [
                    "Cover the first eight digits and QR code before taking a photo.",
                    "Show your name, photo, licence number and expiry date clearly.",
                    examples[job],
                  ][i]
                }
                onChange={(file) =>
                  setFiles((prev) => ({ ...prev, [name]: file }))
                }
              />
            ))}
            <label className="check">
              <input required name="consent" type="checkbox" />I consent to
              identity and occupation checks for this rental and confirm my
              Aadhaar is masked.
            </label>
            <small>
              Only authorized admins can review these images. We remove them
              after a decision. Review access expires after seven days.
            </small>
            <button
              className="btn"
              disabled={busy || fields.some((name) => !files[name])}
            >
              {busy ? "Uploading…" : "Submit for review"}
            </button>
          </form>
        ) : (
          <button className="btn" onClick={() => show(true)}>
            Add documents
          </button>
        ))}
      {r.state === "Review" &&
        r.active &&
        (!staff ? (
          <>
            {popup && <ul className="submitted-docs">
              {docs.map((doc,index) => <li key={doc}><FileCheck2 size={18} aria-hidden="true" />{r.legacyProof ? evidenceLabel("",index) : doc}</li>)}
            </ul>}
            <p>Our team will check your documents. No payment is due yet.</p>
            {popup && <button type="button" className="btn" onClick={() => void load()}>Refresh status</button>}
          </>
        ) : (
          <>
            <p>
              {r.occupation} · Check the name, photo and supporting proof.
              Select an image to enlarge.
            </p>
            {docs.map((d, i) => (
              <Evidence
                key={d + r.revision}
                id={id}
                revision={r.revision}
                index={i}
              />
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void act("approve", new FormData(e.currentTarget));
              }}
            >
              <label>
                Token amount (₹)
                <input
                  required
                  type="number"
                  min="1"
                  max="9999999.99"
                  name="amount"
                  step="0.01"
                />
              </label>
              <label className="check">
                <input required type="checkbox" name="checked" />I have checked
                all three documents and confirmed the amount.
              </label>
              <button className="btn" disabled={busy}>
                Approve documents
              </button>
            </form>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void act("reject", new FormData(e.currentTarget));
              }}
            >
              <label>
                What needs correcting?
                <input
                  name="reason"
                  required
                  minLength={3}
                  maxLength={250}
                  placeholder="Do not include ID numbers"
                />
              </label>
              <button disabled={busy}>Request new documents</button>
            </form>
          </>
        ))}
      {r.paise > 0 && r.state !== "Paid" && (
        <p>
          <b>{money(r.paise)}</b> · Booking token{" "}
          {r.payment && " · " + r.payment}
        </p>
      )}
      {r.state === "Approved" &&
        r.active &&
        (!r.configured ? (
          (!bookingCar || staff) && <p>
            {staff
              ? "Approval saved. Check Razorpay setup in Admin Settings before taking payments."
              : "Online payment is unavailable. Your approval is saved. Please contact the rental team before paying."}
          </p>
        ) : (
          !staff &&
          (summary ? (
            <a className="btn" href="/dashboard/bookings/">
              Continue to payment
            </a>
          ) : (
            <>
              <p>
                {r.mode === "test"
                  ? "Test checkout only. No money will be charged."
                  : "This token is separate from final rental confirmation."}
              </p>
              <button
                className="btn"
                disabled={busy}
                onClick={() => act("order")}
              >
                <LockKeyhole size={16} /> Pay {money(r.paise)} with Razorpay
              </button>
            </>
          ))
        ))}
      {r.state === "Paid" && r.paidAt && (
        <section className="token-receipt">
          <strong>
            {r.mode === "test"
              ? "Test payment · No real charge"
              : "Booking token receipt"}
          </strong>
          <p>
            {r.car} · {id}
          </p>
          <p>Amount received · {money(r.paise)}</p>
          <p>Payment ID · {r.payment}</p>
          <p>
            {new Date(r.paidAt).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
            })}{" "}
            IST
          </p>
          <small>Your booking is confirmed when the token payment is verified.</small>
        </section>
      )}
      {r.ordered && r.state !== "Paid" && (
        <button disabled={busy} onClick={() => act("check")}>
          Check payment status
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
  if (bookingCar && !staff) {
    const paid = r.state === "Paid";
    const approved = paid || r.state === "Approved";
    const confirmed = paid && ["Confirmed", "Active", "Completed"].includes(bookingStatus ?? "");
    const steps = [
      { label: "Document approval", done: approved, status: r.state === "Review" ? "Under review" : r.state === "Rejected" ? "Corrections needed" : "Upload documents" },
      { label: "Razorpay payment", done: paid, status: approved ? "Payment pending" : "Waiting for approval" },
      { label: "Booking confirmed", done: confirmed, status: paid ? "Check booking status" : "Waiting for payment" },
    ];
    const current = steps.findIndex(step => !step.done);
    return (
      <>
        <ol className="booking-progress" aria-label="Booking progress">
          {steps.map((step, index) => (
            <li key={step.label} data-done={step.done} aria-current={index === current ? "step" : undefined}>
              <span className="booking-progress-icon" aria-hidden="true">{step.done ? <Check size={16} /> : index + 1}</span>
              <span><strong>{step.label}</strong><small>{step.done ? "Complete" : step.status}</small></span>
              {index < steps.length - 1 && <ArrowRight className="booking-progress-arrow" size={17} aria-hidden="true" />}
            </li>
          ))}
        </ol>
        {!paid && (!approved || !r.active || !r.configured) && (
          <div className="booking-payment-locked">
            <button type="button" className="btn" disabled><LockKeyhole size={16} /> Pay with Razorpay</button>
            <p>{!r.active ? "This booking is closed to online payment. Contact the rental team." : !approved ? "Payment opens after staff approve your documents." : "Razorpay is unavailable. Contact the rental team."}</p>
          </div>
        )}
        {popup ? (
          <section className="review-panel">
            <button type="button" className="btn" aria-haspopup="dialog" onClick={() => show(true)}>
              <FileCheck2 size={18} />
              {r.state === "Review" ? "Check document status" : r.state === "Rejected" ? "Correct documents" : "Add documents"}
            </button>
            {open && createPortal(
              <Modal label={"Booking documents for " + bookingCar} close={close}>
                <div className="compact document-step">
                  <small>{id}</small>
                  <h2>{bookingCar}</h2>
                  {content}
                </div>
              </Modal>, document.body
            )}
          </section>
        ) : content}
      </>
    );
  }
  return content;
}
