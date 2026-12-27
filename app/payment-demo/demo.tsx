"use client";
import { useState, useRef, useEffect } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  FileCheck2,
  LockKeyhole,
  Smartphone,
  CreditCard,
  Landmark,
  RotateCcw,
} from "lucide-react";
import cars from "../../catalog.json";
import styles from "./demo.module.css";

const methods = [
  ["UPI", Smartphone],
  ["Card", CreditCard],
  ["Net banking", Landmark],
] as const;
const stages = ["Documents", "Review", "Payment", "Receipt"];
const docs = ["Masked Aadhaar", "Driving licence", "College ID"];
export default function Demo() {
  const [step, setStep] = useState(0),
    [amount, setAmount] = useState(""),
    [method, pick] = useState("UPI"),
    [failed, fail] = useState(false),
    [correct, request] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const car = cars.find((c) => c.name.includes("Thar Roxx")) || cars[0];
  const price = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(Number(amount));
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
  }, [step]);
  function reset() {
    setStep(0);
    setAmount("");
    fail(false);
    request(false);
    pick("UPI");
  }
  return (
    <main className={styles.demo}>
      <div className={styles.top}>
        <b>Rider’s Story</b>
        <button onClick={reset}>
          <RotateCcw /> Start over
        </button>
      </div>
      <div className={styles.notice}>
        Interactive demo · Sample booking only · No money will be charged
      </div>
      <div className={styles.box}>
        <aside>
          <img src={car.image} alt={car.name} />
          <div>
            <small>AHMEDABAD · SELF-DRIVE</small>
            <h2>{car.name}</h2>
            <p>
              {car.seats} seats · {car.transmission} · 2 days
            </p>
            <div className={styles.total}>
              <span>Booking token</span>
              <strong>{step < 2 ? "Set at review" : price}</strong>
            </div>
          </div>
        </aside>
        <section>
          <ol>
            {stages.map((s, i) => (
              <li
                key={s}
                aria-current={i === step ? "step" : undefined}
                data-done={i < step}
              >
                <span>{i < step ? <Check /> : i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
          <small>{step === 1 ? "ADMIN VIEW" : "CUSTOMER VIEW"}</small>
          <h1 ref={title} tabIndex={-1}>
            {
              [
                "Submit documents",
                "Review the booking",
                "Pay your token",
                "Demo payment successful",
              ][step]
            }
          </h1>
          {step < 2 && (
            <>
              <p>
                {step === 0
                  ? "These sample documents are ready. Submit them to see the admin’s approval screen."
                  : "Check the sample documents and set the token for this booking."}
              </p>
              {correct && step === 0 && (
                <p role="status">
                  The admin requested a clearer photo. A replacement sample is
                  ready.
                </p>
              )}
              <div className={styles.docs}>
                {docs.map((d) => (
                  <div key={d}>
                    <FileCheck2 />
                    {d}
                    <span>Sample</span>
                  </div>
                ))}
              </div>
            </>
          )}
          {step === 0 && (
            <>
              <button className={styles.primary} onClick={() => setStep(1)}>
                Submit for review <ArrowRight />
              </button>
              <p>
                <LockKeyhole /> Payment opens after admin approval.
              </p>
            </>
          )}
          {step === 1 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setStep(2);
              }}
            >
              <label>
                Token amount (₹)
                <input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  type="number"
                  min="1"
                  max="9999999.99"
                  required
                  step="0.01"
                  placeholder="Enter amount in INR"
                />
              </label>
              <button className={styles.primary}>
                Approve & continue <ArrowRight />
              </button>
              <button
                type="button"
                onClick={() => {
                  request(true);
                  setStep(0);
                }}
              >
                Request clearer documents
              </button>
            </form>
          )}
          {step === 2 && (
            <>
              <p>
                <CheckCircle2 /> Documents approved. Choose a simulated payment
                method.
              </p>
              <div className={styles.methods}>
                {methods.map(([name, Icon]) => (
                  <button
                    key={name}
                    aria-pressed={method === name}
                    onClick={() => {
                      pick(name);
                      fail(false);
                    }}
                  >
                    <Icon />
                    {name}
                    {method === name && <CheckCircle2 />}
                  </button>
                ))}
              </div>
              {failed && (
                <p role="alert">
                  Payment failed in this demo. No money was taken. Retry or
                  choose another method.
                </p>
              )}
              <button className={styles.primary} onClick={() => setStep(3)}>
                <LockKeyhole /> {failed ? "Retry" : "Simulate payment"} ·{" "}
                {price}
              </button>
              <button onClick={() => fail(true)}>
                Simulate a failed payment
              </button>
            </>
          )}
          {step === 3 && (
            <div role="status">
              <p>
                <CheckCircle2 /> The simulated token payment is complete. Rental
                confirmation is a separate step.
              </p>
              <div className={styles.docs}>
                <div>
                  Token amount<strong>{price}</strong>
                </div>
                <div>
                  Method<strong>{method}</strong>
                </div>
                <div>
                  Reference<strong>DEMO-ONLY</strong>
                </div>
              </div>
              <button className={styles.primary} onClick={reset}>
                Try another booking <ArrowRight />
              </button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
