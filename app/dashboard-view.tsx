"use client";
import { ReviewPanel } from "./review-panel";
import { T, LanguageButton } from "./language";
import { ThemeButton } from "./theme-button";
import { useState, useEffect, useRef, useCallback } from "react";
import {
  useAccount,
  api,
  Marketing,
  issue,
  HeartButton,
  Preview,
} from "./client";
import { days, titleFor, dashboardNames, Rental, rupees } from "./model";
import { Trip, Details, blank, summary, Car } from "./trip";
import { cities, wa, phone } from "./data";
import { Availability, useFleetStatus } from "./availability";
import cars from "../catalog.json";
import { ChatDraft } from "./whatsapp";
function ownedBookings(rows: Rental[], owner: string) {
  return rows.filter(row => row.customer === owner && row.status !== "Discarded");
}
export default function Dashboard({ view }: { view: string }) {
  const { user, ready } = useAccount();
  if (!ready) return <p role="status">Loading your account...</p>;
  if (!user?.id) return <a href="/">Return home to sign in</a>;
  return <CustomerDashboard key={user.id} owner={user.id} view={view} />;
}
function CustomerDashboard({ owner, view }: { owner: string; view: string }) {
  const { user, refresh, logout, favs, bookings } = useAccount(),
    [checking, check] = useState(!bookings),
    [items, set] = useState(() => ownedBookings(bookings ?? [], owner)),
    [trip, save] = useState<Trip>(blank),
    [car, open] = useState<Car>(),
    [note, tell] = useState(""),
    index = days.indexOf(view);
  const status = useFleetStatus(trip);
  const generation = useRef(0);
  const hasInitialRows = useRef(!!bookings);
  const booked = items.filter(b => b.status !== "Draft");
  const [loadError, report] = useState("");
  const load = useCallback(() => {
    if (index > 1) return;
    report("");
    const current = ++generation.current;
    api("me")
      .then((d) => {
        if (current !== generation.current) return;
        if (d.user?.id !== owner) {
          set([]);
          location.reload();
          return;
        }
        check(false);
        set(ownedBookings(d.bookings, owner));
      })
      .catch((e) => {
        if (current !== generation.current) return;
        set([]);
        check(false);
        report(issue(e));
      });
  }, [owner, index]);
  useEffect(() => {
    if (!hasInitialRows.current) load();
    function onVisibility() {
      if (document.hidden) {
        generation.current++;
        check(true);
      } else load();
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("booking-payment-updated", load);
    return () => {
      generation.current++;
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("booking-payment-updated", load);
    };
  }, [load]);
  const jumped = useRef(false);
  useEffect(() => {
    if (jumped.current || checking || !items.length || !location.hash.startsWith("#trip-")) return;
    const target = document.getElementById(location.hash.slice(1));
    jumped.current = true;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "start" });
  }, [checking, items]);
  async function act(action: string, data: any) {
    try {
      let r = await api(action, data);
      await refresh();
      load();
      tell(r.id ? "Request recorded · " + r.id : "Changes saved.");
    } catch (e) {
      tell(issue(e));
    }
  }
  return (
    <main className="workspace renter">
      <aside>
        <LanguageButton />
        <ThemeButton />
        <a href="/">Rider’s Story ↗</a>
        {days.map((d, i) => (
          <a
            aria-current={view === d ? "page" : undefined}
            key={d}
            href={titleFor(d)}
          >
            <T value={dashboardNames[i]} />
          </a>
        ))}
        <button onClick={logout}>
          <T value={"Logout"} />
        </button>
      </aside>
      <div className="desk" id="settings">
        <Preview />
        <div className="account-line">
          <b>{user?.name?.[0]}</b>
          <small>
            <T value={"MY ACCOUNT"} />
          </small>
        </div>
        <h1>
          {index === 0 && user
            ? "Welcome, " + user.name.split(" ")[0]
            : dashboardNames[index]}
        </h1>
        <p role="status">{note}</p>
        {user && index < 2 && (
          <>
            <p>
              {user.name} · {user.mobile} · {user.email}
            </p>
            {checking && <p role="status">Loading your bookings...</p>}
            {loadError && <p role="alert">{loadError} <button onClick={load}>Retry</button></p>}
            {!checking && !loadError && booked.length > 0 && (
              <section className="booked-cars" aria-label="My booked cars">
                <h2>My booked cars ({booked.length})</h2>
                <div>
                  {booked.map(b => {
                    const photo = cars.find(c => c.name === b.car)?.image;
                    return (
                      <a key={b.id} href={"#trip-" + b.id}>
                        {photo && <img src={photo} alt="" loading="lazy" />}
                        <span>
                          <strong>{b.car}</strong>
                          <span>{b.trip.city} &middot; {b.trip.start && new Date(b.trip.start).toLocaleDateString("en-IN", {day:"numeric", month:"short", year:"numeric"})}</span>
                          <span className="rental-state" data-status={b.status}>{b.status}</span>
                        </span>
                        <span aria-hidden="true">&rarr;</span>
                      </a>
                    );
                  })}
                </div>
              </section>
            )}
            {!checking && !loadError && !items.length && !note && (
              <>
                <h3>Your next adventure is waiting.</h3>
                <p>Explore our cars and start planning your journey.</p>
              </>
            )}
            <a className="btn" href="/fleets/">
              Find a car →
            </a>
            {["Pending", "Upcoming", "Incomplete", "Previous"].map(
              (label, i) => {
                const rows = items.filter((b) =>
                  [
                    ["Pending"],
                    ["Confirmed", "Active"],
                    ["Draft"],
                    ["Completed", "Cancelled", "Declined"],
                  ][i].includes(b.status),
                );
                if (!rows.length) return null;
                return (
                  <div hidden={checking} key={label}>
                    <h3>
                      {label} · {rows.length}
                    </h3>
                    {rows.map((b) => (
                      <div id={"trip-" + b.id} tabIndex={-1} className="board rental-record" key={b.id}>
                        {cars.find((c) => c.name === b.car)?.image && (
                          <img
                            loading="lazy"
                            alt={b.car}
                            src={cars.find((c) => c.name === b.car)?.image}
                          />
                        )}
                        <small>
                          {b.id} /{" "}
                          <span className="rental-state" data-status={b.status}>
                            {b.status}
                          </span>
                        </small>
                        <h3>{b.car}</h3>
                        <p>{summary(b.trip)}</p>
                        {b.amount && <b>{rupees(b.amount)}</b>}
                        {i !== 2 && <ReviewPanel id={b.id} key={b.id} bookingCar={b.car} bookingStatus={b.status} />}
                        {["Pending", "Confirmed"].includes(b.status) &&
                          (b.step === "Cancellation requested" ? (
                            <p>Cancellation requested</p>
                          ) : (
                            <button onClick={() => act("cancel", { id: b.id })}>
                              Request cancellation
                            </button>
                          ))}
                        {i === 2 && (
                          <div className="actions">
                            <button
                              className="btn"
                              onClick={() => {
                                save(b.trip);
                                open(cars.find((c) => c.name === b.car));
                              }}
                            >
                              Resume booking
                            </button>
                            <button
                              onClick={() => act("discard", { id: b.id })}
                            >
                              Discard
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                );
              },
            )}
          </>
        )}
        {index === 2 && (
          <>
            {!favs.length && (
              <a className="btn" href="/fleets/">
                Explore cars to save →
              </a>
            )}
            {cars
              .filter((c) => favs.includes(c.name))
              .map((c) => (
                <div className="board" key={c.name}>
                  <HeartButton name={c.name} />
                  <button onClick={() => open(c)}>
                    <img width="180" src={c.image} alt="" />
                    {c.name} · <Availability status={status(c.name)} />
                  </button>
                </div>
              ))}
          </>
        )}
        {index === 3 && user && (
          <>
            <form
              className="board compact"
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                act("profile", {
                  ...Object.fromEntries(d),
                  marketing: d.getAll("marketing"),
                });
              }}
            >
              <b>
                {user.mobile} ·{" "}
                {user.verified ? "Verified" : "Mobile verification pending"}
              </b>
              <label>
                <T value={"Full name"} />
                <input name="name" defaultValue={user.name} required />
              </label>
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  readOnly={user.email_verified}
                  defaultValue={user.email}
                  required
                />
              </label>
              <label>
                <T value={"City"} />
                <select name="city" defaultValue={user.city}>
                  {cities.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <Marketing selected={user.marketing} />
              <button className="btn">Save preferences</button>
            </form>
            <form
              className="compact"
              onSubmit={(e) => {
                e.preventDefault();
                act("privacy", {
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                  key: crypto.randomUUID(),
                });
              }}
            >
              <h3>Account requests</h3>
              <label>
                Request
                <select name="source">
                  <option>Correction</option>
                  <option>Deletion</option>
                </select>
              </label>
              <label>
                Details
                <textarea required name="details" maxLength={500} />
              </label>
              <p>
                Our team may call your contact number to review your request.
              </p>
              <button className="btn">Request review</button>
            </form>
          </>
        )}
        {index === 4 && (
          <div className="actions">
            <a className="btn" href={"tel:+91" + phone}>
              Call support
            </a>
            <a href={wa("I need help with my rental.")}>WhatsApp ↗</a>
            <a href="/contact-us/">Branches</a>
          </div>
        )}
        {car && (
          <Details
            trip={trip}
            set={save}
            initial={car}
            close={() => {
              open(undefined);
              load();
            }}
          />
        )}
        <ChatDraft />
      </div>
    </main>
  );
}
