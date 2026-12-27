"use client";
import { useStepBack } from "./popup-back";
import { ReviewPanel } from "./review-panel";
import { indianMobile, mobileHint, normalizeMobile } from "./mobile";
import {
  validPassword,
  passwordHint,
  passwordStrength,
} from "./password-policy";
import { T } from "./language";
import { useState, useRef, useEffect, FormEvent } from "react";
import {
  api,
  issue,
  useAccount,
  Marketing,
  Permission,
  Preview,
  track,
} from "./client";
import { cities, site, wa, phone as officePhone } from "./data";
import { summary, Car, Trip } from "./trip";
import cars from "../catalog.json";
import { Rental } from "./model";
import { ArrowRight, CheckCircle2, Eye, EyeOff } from "lucide-react";
export function Photo({
  car,
  trip,
  enquiry,
}: {
  enquiry?: boolean;
  car?: Car;
  trip?: Trip;
}) {
  return (
    <aside className="drive-photo">
      <small>RIDER’S STORY　 /　 GUJARAT</small>
      <h2>{car ? "You're Almost There!" : "Your next drive"}</h2>
      {car && !enquiry && <p>Sign in to continue with your selected ride.</p>}
      <img
        src={
          (car || cars.find((c) => c.name.includes("Roxx")) || cars[0]).image
        }
        alt=""
      />
      {car && trip && (
        <>
          <strong>{car.name}</strong>
          <p>
            {trip.point && trip.city + " · "}
            {summary(trip)}
          </p>
        </>
      )}
    </aside>
  );
}
function Reveal({
  visible,
  toggle,
  field,
}: {
  visible: boolean;
  toggle: (next: boolean) => void;
  field: string;
}) {
  return (
    <button
      className="password-reveal"
      type="button"
      aria-label={(visible ? "Hide " : "Show ") + field}
      onClick={() => toggle(!visible)}
    >
      {visible ? (
        <EyeOff aria-hidden="true" size={19} />
      ) : (
        <Eye aria-hidden="true" size={19} />
      )}
    </button>
  );
}
function PasswordFields({ confirm = false }: { confirm?: boolean }) {
  const [visible, toggle] = useState(false);
  const [confirmVisible, toggleConfirm] = useState(false);
  const [value, setValue] = useState("");
  const score = passwordStrength(value);
  return (
    <>
      <label>
        <T value={"Password"} />
        <span className="password-box">
          <input
            name="password"
            type={visible ? "text" : "password"}
            autoComplete={confirm ? "new-password" : "current-password"}
            required
            maxLength={128}
            onChange={
              confirm ? (e) => setValue(e.currentTarget.value) : undefined
            }
            aria-describedby={confirm ? "new-password-hint" : undefined}
            minLength={confirm ? 8 : 1}
            placeholder="Enter your password"
          />
          <Reveal visible={visible} toggle={toggle} field="password" />
        </span>
      </label>
      {confirm && (
        <>
          <div className="password-strength" data-score={score}>
            <small aria-live="polite">
              Strength:{" "}
              {["Not entered", "Weak", "Fair", "Good", "Strong"][score]}
            </small>
            <span>{Array.from(value).length} characters</span>
            <div
              role="meter"
              aria-label="Estimated password strength"
              aria-valuemin={0}
              aria-valuemax={4}
              aria-valuenow={score}
            >
              {[1, 2, 3, 4].map((n) => (
                <i key={n} data-filled={n <= score} />
              ))}
            </div>
          </div>
          <small id="new-password-hint">{passwordHint}</small>
          <label>
            Confirm password
            <span className="password-box">
              <input
                name="confirm"
                type={confirmVisible ? "text" : "password"}
                required
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
              />
              <Reveal
                visible={confirmVisible}
                toggle={toggleConfirm}
                field="password confirmation"
              />
            </span>
          </label>
        </>
      )}
    </>
  );
}
export function Auth({
  initialSignup = false,
  car,
  trip,
  done,
}: {
  car?: Car;
  trip: Trip;
  initialSignup?: boolean;
  done: () => void;
}) {
  const { refresh, google, emailOtp, mobileOtpChannel = "WhatsApp", ready, configFailed, local } =
      useAccount(),
    [signup, tab] = useState(initialSignup),
    [error, note] = useState(""),
    [busy, wait] = useState(false),
    [challenge, set] = useState(""),
    [localInbox, useInbox] = useState(false),
    [method, choose] = useState("password"),
    [code, type] = useState(""),
    [expires, expire] = useState(0),
    [success, celebrate] = useState(false),
    [remaining, count] = useState(0),
    [mobile, phone] = useState(""),
    [profile, fill] = useState<any>({}),
    [edit, show] = useState(true);
  const reset = method === "reset",
    mobileOtp = method === "mobile",
    pass = method === "password";
  const g = useRef<HTMLDivElement>(null),
    otp = useRef<HTMLInputElement>(null);
  useEffect(() => track("auth_start"), []);

  useEffect(() => {
    if (!edit) otp.current?.focus();
  }, [edit, challenge]);
  useEffect(() => {
    if (edit) return;
    const deadline = Date.now() + 300000;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      expire(left);
      count(Math.max(0, left - 240));
    }, 1000);
    return () => clearInterval(t);
  }, [challenge, edit]);
  const mobileField = useRef<HTMLInputElement>(null);
  function googleNumber() {
    const number = normalizeMobile(mobileField.current?.value || "");
    if (!indianMobile.test(number)) {
      mobileField.current?.focus();
      throw Error(mobileHint);
    }
    return number;
  }
  async function googleLogin() {
    wait(true);
    note("");
    try {
      const number = googleNumber();
      const token = await (
        await import("./firebase-client")
      ).identity("google");
      const r = await api("firebaseSession", { token, mobile: number });
      if (r.ok) return await finish();
      fill({ ...r.complete, token });
      tab(true);
      choose("google");
    } catch (e) {
      note(issue(e));
    } finally {
      wait(false);
    }
  }
  async function finish() {
    await refresh();
    localStorage.setItem("rs-sync", String(Date.now()));
    celebrate(true);
    await new Promise((resolve) => setTimeout(resolve, 380));
    track("login");
    done();
  }
  useEffect(() => {
    if (!google || !edit || profile.credential || mobileOtp || reset) return;
    let active = true;
    const init = async () => {
      try {
        const { nonce } = await api("googleNonce");
        if (!active) return;
        if (!g.current) return;
        const id = (window as any).google.accounts.id;
        id.initialize({
          client_id: google,
          nonce,
          auto_select: false,
          callback: async ({ credential }: any) => {
            try {
              const r = await api("google", { credential, mobile: googleNumber() });
              if (r.ok) return await finish();
              choose("otp");
              fill({ ...r.complete, credential });
              tab(true);
            } catch (e) {
              note(issue(e));
            }
          },
        });
        id.renderButton(g.current, {
          type: "standard",
          text: "continue_with",
          shape: "pill",
        });
      } catch {
        if (active)
          note("Google sign-in could not be completed. Please try again.");
      }
    };
    if ((window as any).google) init();
    else {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.onload = init;
      s.onerror = () =>
        note("Google sign-in could not be completed. Please try again.");
      document.head.append(s);
    }
    return () => {
      active = false;
    };
  }, [google, edit, profile, mobileOtp, reset]);
  const request = useRef<any>(null);
  async function send(m: string) {
    const r = await api("code", request.current);
    if (r.enrol) request.current.challenge = r.challenge;
    set(r.challenge);
    useInbox(r.localInbox === true);

    type("");
    count(60);
    expire(300);
    phone(m);
    show(false);
  }
  async function run(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    wait(true);
    note("");
    const d = new FormData(e.currentTarget),
      number = normalizeMobile(String(d.get("number") || "")),
      m = String(d.get("email")).trim();
    try {
      if (edit) {
        if (!reset && !indianMobile.test(number)) throw Error(mobileHint);
        if (mobileOtp) {
          request.current = { channel: "mobile", mobile: number };
          await send(number);
          return;
        }
        if (pass && !signup) {
          if (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
            const token = await (
              await import("./firebase-client")
            ).identity("password", m, String(d.get("password")));
            await api("firebaseSession", { token, mobile: number });
          } else
            await api("passwordLogin", {
              mobile: number,
              email: m,
              password: d.get("password"),
            });
          await finish();
          return;
        }
        if (d.has("confirm") && !validPassword(d.get("password")))
          throw Error(passwordHint);
        if (pass && signup && d.get("password") !== d.get("confirm"))
          throw Error("The passwords do not match.");
        request.current = {
          ...Object.fromEntries(d),
          channel: "email",
          email: m,
          mobile: number,
          reset,
          signup,
          withPassword: pass && signup,
          terms: d.has("terms"),
          marketing: d.getAll("marketing"),
        };
        if (profile.token) {
          await api("firebaseSession", {
            ...request.current,
            token: profile.token,
          });
          return await finish();
        }
        await send(m);
        return;
      }
      if (reset && !validPassword(d.get("password"))) throw Error(passwordHint);
      const r = await api("verify", {
        ...request.current,
        challenge,
        code,
        ...(reset
          ? { password: d.get("password"), confirm: d.get("confirm") }
          : {}),
      });
      if (mobileOtp && r.enrol) {
        request.current = { ...request.current, enrol: true, challenge: r.challenge };
        set(r.challenge);
        type("");
        count(60);
        expire(300);
        return;
      }
      if (r.next) {
        const retry = r.next === "changeMobile";
        fill({ email: mobile, name: retry ? request.current.name : undefined });
        request.current = null;
        type("");
        set("");
        tab(retry);
        choose("otp");
        show(true);
        note(
          retry
            ? "This mobile number is already in use. Enter another number or log in with your original email."
            : r.next === "login"
              ? "You already have an account. Select Send OTP to get a fresh login code."
              : "Please contact support for help accessing this account.",
        );
        return;
      }
      if (r.customToken) {
        const token = await (
          await import("./firebase-client")
        ).identity("custom", r.customToken);
        await api("firebaseSession", { token, mobile: request.current.mobile });
      }
      if (r.reset) {
        show(true);
        choose("password");
        set("");
        request.current = null;
        note(
          "If eligible, your password has been updated. Sign in to continue.",
        );
        return;
      }
      if (r.registered) track("registered");
      await finish();
    } catch (e) {
      note(issue(e));
    } finally {
      wait(false);
    }
  }
  function switchTo(on: boolean) {
    if (busy) return;
    request.current = null;
    type("");
    choose("password");
    tab(on);
    note("");
    set("");
    fill({});
  }

  useStepBack(!edit ? () => {
    if (busy) return;
    set("");
    type("");
    show(true);
    note("");
  } : reset || mobileOtp || method === "otp" ? () => switchTo(signup) : null);

  if (success)
    return (
      <div className="compact auth-success" role="status">
        <CheckCircle2 />
        Signed in
      </div>
    );
  const message = car
    ? "Please confirm availability and pricing for " +
      car.name +
      ".\n" +
      (trip.point ? trip.city + " · " : "") +
      summary(trip)
    : "Please help me with my Rider's Story account.";
  if (ready && !local && !process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID)
    return (
      <div className="split">
        <Photo car={car} trip={trip} enquiry />
        <div className="compact">
          <h2>{car ? "Enquire about this car" : "Contact Rider?s Story"}</h2>
          <p>
            Online account access and payments are unavailable. Contact the
            rental team to confirm your trip and pricing.
          </p>
          <a className="btn" href={wa(message)}>
            Enquire on WhatsApp
          </a>
          <a href={"tel:+91" + officePhone}>Call the rental team</a>
        </div>
      </div>
    );
  return (
    <div className="split">
      <Photo car={car} trip={trip} />
      <form className="compact auth-form" onSubmit={run}>
        <div hidden={!edit}>
          <div className="switch">
            {["Login", "Sign Up"].map((t, i) => (
              <button
                key={t}
                type="button"
                aria-pressed={signup === !!i}
                onClick={() => switchTo(!!i)}
              >
                <T value={t} />
              </button>
            ))}
          </div>
          <h2>
            {mobileOtp ? "Login with Mobile OTP" : reset
              ? "Forgot Password?"
              : signup
                ? "Create Your Account"
                : method === "otp"
                  ? "Login with Email OTP"
                  : "Welcome Back!"}
          </h2>
          {!signup && !reset && <p>{mobileOtp
            ? "Enter your registered mobile number to receive a code by " + mobileOtpChannel + "."
            : "Log in to continue your booking."}</p>}
          {configFailed && (
            <button
              type="button"
              onClick={() => refresh().catch((e) => note(issue(e)))}
            >
              Unable to load sign-in options. Retry
            </button>
          )}
          <Preview />
          {signup && (
            <label key={profile.name || "name"}>
              <T value={"Full name"} />
              <input
                required
                minLength={2}
                maxLength={90}
                name="name"
                autoComplete="name"
                defaultValue={profile.name}
              />
            </label>
          )}
          {!reset && (
            <>
              <label htmlFor="mobile">
                <T value={"Mobile number"} />
              </label>
              <div className="prefix">
                <span className="india-code" id="india-code">
                  +91
                </span>
                <input
                  ref={mobileField}
                  id="mobile"
                  aria-describedby="india-code"
                  placeholder="10-digit mobile number"
                  name="number"
                  autoComplete="tel-national"
                  type="tel"
                  inputMode="numeric"
                  required
                  maxLength={20}
                />
              </div>
              <div className="privacy-copy">Use your own number for account alerts by SMS and WhatsApp.</div>
            </>
          )}
          {!mobileOtp && (
            <>
              <label key={profile.email || "email"}>
                <T value={"Email address"} />
                <input
                  required
                  type="email"
                  name="email"
                  autoComplete="email"
                  readOnly={!!profile.credential || !!profile.token}
                  defaultValue={profile.email}
                />
              </label>
            </>
          )}
          {signup && (
            <>
              {" "}
              <label>
                <T value={"City"} />
                <select name="city" defaultValue={trip.city}>
                  {cities.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              {pass && <PasswordFields confirm />}
              <Marketing />
              <label className="check">
                <input required type="checkbox" name="terms" />I accept the
                account terms below.
              </label>
            </>
          )}
          {pass && !signup && (
            <>
              <PasswordFields />
              <button
                type="button"
                className="alt"
                onClick={() => {
                  note("");
                  choose("reset");
                }}
              >
                Forgot Password?
              </button>
            </>
          )}
          <div className="privacy-copy">
            We use your details to manage your account and rental requests.{" "}
            <a href={site + "terms-conditions/"} target="_blank">
              Terms
            </a>{" "}
            ·{" "}
            <a href={site + "privacy-policy/"} target="_blank">
              Privacy Policy
            </a>
          </div>
        </div>
        {!edit && (
          <>
            <h2>{mobileOtp && !request.current?.enrol ? "Verify your mobile number" : "Verify Your Email"}</h2>
            {mobileOtp ? (
              <p>{request.current?.enrol
                ? "One-time security check: enter the code sent to your registered email to enable mobile login."
                : "If this number is registered, enter the 6-digit code sent by " + mobileOtpChannel + " to +91 ******" + mobile.slice(-4) + "."}</p>
            ) : <p>
              {localInbox
                ? "Your 6-digit code is in the local test inbox only. No email was sent to "
                : "Check your email for the 6-digit code sent to "}
              {mobile[0] + "***@" + mobile.split("@")[1]}.
            </p>}

            <p>
              Code expires in {Math.floor(expires / 60)}:
              {String(expires % 60).padStart(2, "0")}
            </p>
            {localInbox && (
              <div className="privacy-copy">
                <a
                  href="http://127.0.0.1:8025/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open local test inbox ↗
                </a>
                <p>Use the newest code for this address within 5 minutes.</p>
              </div>
            )}
            <div
              style={{ display: "flex", gap: 6 }}
              onPaste={(e) => {
                e.preventDefault();
                type(
                  e.clipboardData
                    .getData("text")
                    .replace(/\D/g, "")
                    .slice(0, 6),
                );
                (e.currentTarget.lastElementChild as HTMLInputElement)?.focus();
              }}
            >
              {Array.from({ length: 6 }, (_, i) => (
                <input
                  key={i}
                  ref={i === 0 ? otp : undefined}
                  className={i === 0 ? "digits" : ""}
                  aria-label={"Digit " + (i + 1) + " of 6"}
                  required
                  inputMode="numeric"
                  autoComplete={i === 0 ? "one-time-code" : "off"}
                  style={{
                    minWidth: 0,
                    width: "16%",
                    padding: 0,
                    letterSpacing: 0,
                    textAlign: "center",
                    fontSize: 20,
                  }}
                  value={code[i] || ""}
                  onFocus={(e) => e.target.select()}
                  onKeyDown={(e) => {
                    if (e.key === "Backspace") {
                      e.preventDefault();
                      const at = Math.max(0, Math.min(i, code.length - 1));
                      type(code.slice(0, Math.max(0, at)));
                      (
                        e.currentTarget.parentElement?.children[
                          at
                        ] as HTMLInputElement
                      )?.focus();
                    }
                  }}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, "");
                    const at = Math.min(i, code.length);
                    const next =
                      v.length >= 6
                        ? v.slice(0, 6)
                        : code.slice(0, at) + v.slice(-1) + code.slice(at + 1);
                    type(next);
                    (
                      e.target.parentElement?.children[
                        Math.min(5, v.length >= 6 ? 5 : at + 1)
                      ] as HTMLInputElement
                    )?.focus();
                  }}
                />
              ))}
            </div>
            {reset && <PasswordFields confirm />}
            <button
              type="button"
              className="alt"
              disabled={busy}
              onClick={() => {
                request.current = null;
                show(true);
                type("");
                switchTo(false);
              }}
            >
              Back to Login
            </button>
            <div className="resend">
              <button
                type="button"
                onClick={() => {
                  if (busy) return;
                  set("");
                  show(true);
                  note("");
                }}
              >
                {mobileOtp ? "Change number" : "Change email"}
              </button>
              <button
                type="button"
                disabled={busy || !!remaining}
                onClick={() => {
                  wait(true);
                  note("");
                  send(mobile)
                    .catch((e) => note(issue(e)))
                    .finally(() => wait(false));
                }}
              >
                {remaining
                  ? "Resend code in " +
                    Math.floor(remaining / 60) +
                    ":" +
                    String(remaining % 60).padStart(2, "0")
                  : "Resend OTP"}
              </button>
            </div>
          </>
        )}
        {error && (
          <div role="alert">
            {error}
            {local && error.startsWith("Gmail setup") && (
              <>
                {" "}
                <a
                  href="http://127.0.0.1:3122/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Connect Gmail
                </a>
              </>
            )}
          </div>
        )}
        <button className="btn" aria-busy={busy} disabled={busy || !ready}>
          {busy && (
            <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
              <circle
                cx="10"
                cy="10"
                r="8"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
                strokeDasharray="32 20"
              >
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  from="0 10 10"
                  to="360 10 10"
                  dur="1s"
                  repeatCount="indefinite"
                />
              </circle>
            </svg>
          )}
          {busy
            ? "Please wait…"
            : !edit
              ? reset
                ? "Reset Password"
                : "Verify & Continue"
              : profile.token
                ? "Complete signup"
                : signup && pass
                  ? "Create Account & Continue"
                  : pass
                    ? "Login & Continue"
                    : "Send OTP"}{" "}
          <ArrowRight />
        </button>
        {edit && (
          <>
            {!reset && !mobileOtp && process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID && !profile.token && (
              <button
                className="auth-option"
                type="button"
                disabled={busy}
                onClick={googleLogin}
              >
                <T value={"Continue with Google"} />
              </button>
            )}
            {!profile.token && !profile.credential && (
              <>
                {!signup && !reset && !mobileOtp && (
                  <button
                    className="auth-option"
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      choose("mobile");
                      note("");
                      mobileField.current?.focus();
                    }}
                  >
                    Continue with Mobile OTP
                  </button>
                )}
                {(pass || mobileOtp) && emailOtp && (
                  <button
                    className="auth-option"
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      choose("otp");
                      note("");
                    }}
                  >
                    {signup
                      ? "Sign up with Email OTP"
                      : "Continue with Email OTP"}
                  </button>
                )}
                {!pass && (
                  <button
                    className="auth-option"
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      choose("password");
                      note("");
                    }}
                  >
                    Use email and password
                  </button>
                )}
                {!reset && !mobileOtp && google && <div ref={g} />}
              </>
            )}
            <button
              type="button"
              className="alt"
              onClick={() => switchTo(!signup)}
            >
              {signup
                ? "Already have an account? Login"
                : "New to Rider’s Story? Create an account"}
            </button>
          </>
        )}
        <div className="privacy-copy">
          Need help? <a href={wa(message)}>WhatsApp</a> ·{" "}
          <a href={"tel:+91" + officePhone}>Call us</a>
        </div>
      </form>
    </div>
  );
}
export function Review({
  close,
  car,
  trip,
  back,
}: {
  car: Car;
  trip: Trip;
  close: () => void;
  back: () => void;
}) {
  const documentTitle = useRef<HTMLHeadingElement>(null);
  const [fresh, setFresh] = useState(false);
  const [documents, selectDocuments] = useState(false);
  const { user, local } = useAccount(),
    [book, set] = useState<Rental>(),
    [busy, wait] = useState(false),
    [error, note] = useState("");
  async function save(d?: FormData) {
    wait(true);
    note("");
    try {
      const { booking, freshSubmission } = await api(d ? "submit" : "draft", {
        trip,
        car: car.name,
        channels: d?.getAll("channels"),
        terms: d?.has("terms"),
      });
      setFresh(freshSubmission === true);
      set(booking);
      if (booking.status !== "Draft") {
        sessionStorage.removeItem("progress");
        if (d) {
          window.dispatchEvent(new Event("fleet-changed"));
          track("booking_request");
        }
      }
    } catch (e) {
      note(issue(e));
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    // Skip abandoned mounts, including the development Strict Mode replay.
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        void save();
      }
    });
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    const title = documentTitle.current;
    if (title) {
      title.closest("dialog")?.scrollTo(0, 0);
      title.focus({ preventScroll: true });
    }
  }, [documents, book?.id, book?.status]);
  useStepBack(book && book.status !== "Draft" ? () => {
    if (documents) selectDocuments(false);
    else close();
  } : null);
  if (documents && book && book.status !== "Draft")
    return (
      <div className="compact document-step">
        <h2 tabIndex={-1} ref={documentTitle}>{car.name}</h2>
        <ReviewPanel key={book.id} id={book.id} summary freshSubmission={fresh} />
        <a className="booking-receipt-link" href={"/dashboard/bookings/#trip-" + book.id}>View my booked car &rarr;</a>
      </div>
    );
  if (book && book.status !== "Draft")
    return (
      <div className="compact" role="status">
        <CheckCircle2 />
        <small>
          {book.id} · {book.status}
        </small>
        <h2>{local ? "Request saved locally" : "Thank you!"}</h2>
        {["Pending", "Confirmed", "Active"].includes(book.status) && (
          <p>
            {car.name} ·{" "}
            <span className="car-status" data-state="In use">
              <T value="In use" />
            </span>{" "}
            for your selected dates
          </p>
        )}
        <p>
          {local
            ? "Development only. No live booking or message was sent."
            : "Your booking request has been received. Our team will contact you shortly to confirm availability and pricing."}
        </p>
        <a className="btn" href={"/dashboard/bookings/#trip-" + book.id}>
          <T value={"My Bookings"} />
        </a>
      </div>
    );
  return (
    <div className="split">
      <aside className="drive-photo trip-recap">
        <small>YOUR TRIP · {trip.city}</small>
        <h2>{car.name}</h2>
        <img src={car.image} alt="" />
        <strong>{car.seats} seats</strong>
        <p>
          {summary(trip)}
          {!trip.point && " · Pickup point to be agreed"}
        </p>
        <button onClick={back}>Edit trip ↗</button>
      </aside>
      <form
        className="compact"
        onSubmit={(e) => {
          e.preventDefault();
          selectDocuments(
            (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
              "documents",
          );
          void save(new FormData(e.currentTarget));
        }}
      >
        <h2>
          <T value={"Booking summary"} />
        </h2>
        <Preview />
        <b>{user?.name}</b>
        <p>
          {user?.mobile}
          <br />
          {user?.email}
        </p>
        <p>Final pricing will be confirmed by our rental team.</p>
        <div className="privacy-copy">
          Your estimate will include base rental, delivery, extras, taxes and
          any refundable deposit.
        </div>
        <Permission />
        <label className="check">
          <input type="checkbox" required name="terms" />
          <span>
            I accept the{" "}
            <a href={site + "terms-conditions/"} target="_blank">
              rental terms
            </a>
            .
          </span>
        </label>
        {error && <div role="alert">{error}</div>}
        {!book && error ? (
          <button type="button" onClick={() => save()}>
            Retry draft
          </button>
        ) : (
          <div className="review-actions">
            <button className="btn" disabled={busy || !book} value="documents">
              {busy && documents ? "Preparing documents?" : "Add documents"}
            </button>
            <button disabled={busy || !book} value="enquiry">
              Send enquiry
            </button>
            <small>
              Enquire without documents, or upload them for review before paying
              a booking token.
            </small>
            <a
              href={wa(
                "Please confirm availability for " +
                  car.name +
                  " - " +
                  summary(trip),
              )}
            >
              Enquire on WhatsApp
            </a>
          </div>
        )}
      </form>
    </div>
  );
}

