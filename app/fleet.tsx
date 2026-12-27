import { QuoteRanges, initialRanges } from "./quote-ranges";
import { T, useTranslation } from "./language";
import { Availability, useFleetStatus } from "./availability";
import { HeartButton } from "./client";
import { useState, useEffect, useRef } from "react";
import {
  Search,
  CarFront,
  Users,
  Fuel,
  Settings2,
  MapPin,
  Check,
  ArrowUpRight,
  ArrowRight,
  SlidersHorizontal,
  X,
} from "lucide-react";
import cars from "../catalog.json";
import {
  Car,
  TripProps,
  SearchBar,
  summary,
  Modal,
  Specs,
  extras,
  track,
} from "./trip";
import { cities, wa } from "./data";
const kinds = [
  "Hatchback",
  "Sedan",
  "SUV",
  "7 Seater",
  "Automatic",
  "CNG",
  "Luxury",
];
const matches = (c: Car, k: string) =>
  !k ||
  k === "All Cars" ||
  c.type === k ||
  (k === "7 Seater" && Number(c.seats) === 7) ||
  (k === "Automatic" && c.transmission === "Automatic") ||
  (k === "CNG" && c.fuel.includes("CNG")) ||
  (k === "Luxury" && c.name.includes("BMW"));
// Local manufacturer artwork from filippofilip95/car-logos-dataset.
const makes = ["BMW", "Hyundai", "Kia", "Mahindra", "Skoda", "Maruti Suzuki", "Tata", "Toyota"];

export function Categories() {
  return (
    <section className="wrap types">
      <h2>
        <T value={"Find Your Kind of Drive"} />
      </h2>
      <p>
        <T
          value={
            "From city drives to family getaways, choose a car that fits your journey."
          }
        />
      </p>
      <div className="categories">
        {kinds.map((k, i) => (
          <a key={k} href={"/fleets/?type=" + encodeURIComponent(k)}>
            <img
              width="160"
              height="90"
              loading="lazy"
              src={"/type" + i + ".webp"}
              alt=""
            />
            <T
              value={
                [
                  "Hatchbacks",
                  "Sedans",
                  "SUVs",
                  "7-Seaters",
                  "Automatic",
                  "CNG Cars",
                  "Luxury",
                ][i]
              }
            />{" "}
            <ArrowUpRight />
          </a>
        ))}
      </div>
      <div role="navigation" className="fleet-makes" aria-label="Explore cars by brand">
        <div className="make-track">
          {[0, 1].map((copy) => (
            <div className="make-group" key={copy} aria-hidden={copy === 1}>
              {makes.map((make) => (
                <a key={make} tabIndex={copy ? -1 : undefined} href={"/fleets/?brand=" + encodeURIComponent(make)} title={make}>
                  <img
                    src={"/makes/" + (make === "Maruti Suzuki" ? "suzuki" : make.toLowerCase()) + ".png"}
                    alt={make}
                    loading="lazy"
                    decoding="async"
                  />
                </a>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
const brand = (c: Car) =>
  c.name.startsWith("Maruti") ? "Maruti Suzuki" : c.name.split(" ")[0];
export function Fleet({
  trip,
  set,
  full = false,
  open,
}: TripProps & { full?: boolean; open: (c: Car, select?: boolean) => void }) {
  const tr = useTranslation();
  const [mileage, setMileage] = useState("");
  const [requests, setRequests] = useState<string[]>([]);
  const [type, kind] = useState(""),
    [q, query] = useState(""),
    [make, company] = useState(""),
    [fuel, gas] = useState(""),
    [gear, shift] = useState(""),
    [sort, order] = useState("Recommended"),
    [ranges, setRanges] = useState(initialRanges),
    [sheet, toggle] = useState(false),
    [edit, editing] = useState(false);
  useEffect(() => {
    if (!full) return;
    const params = new URLSearchParams(location.search);
    kind(params.get("type") || "");
    const requestedBrand = params.get("brand");
    if (requestedBrand && makes.includes(requestedBrand)) company(requestedBrand);
    const compact = window.matchMedia("(max-width: 960px)");
    function restoreSidebar() {
      if (!compact.matches) toggle(false);
    }
    compact.addEventListener("change", restoreSidebar);
    return () => compact.removeEventListener("change", restoreSidebar);
  }, [full]);
  const status = useFleetStatus(trip);
  const words = q.toLowerCase().trim().split(/\s+/);
  let list = cars.filter(
    (c) =>
      matches(c, type) &&
      (!full ||
        ((trip.seats === "Any" || String(c.seats) === trip.seats) &&
          (!make || brand(c) === make) &&
          (!gear || gear === c.transmission) &&
          (!fuel || c.fuel.toLowerCase().includes(fuel.toLowerCase())) &&
          words.every((word) =>
            [c.name, c.type, c.fuel, c.transmission, c.seats + " seater"]
              .filter((x) => x !== "Enquire")
              .some((x) => (x + " " + tr(x)).toLowerCase().includes(word)),
          ))),
  );
  if (sort === "Name") list.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "Most seats")
    list.sort((a, b) => Number(b.seats) - Number(a.seats));
  const reset = () => {
    kind("");
    query("");
    gas("");
    shift("");
    company("");
    setRanges(initialRanges);
    setMileage("");
    setRequests([]);
    set({ ...trip, seats: "Any" });
  };
  function filter(
    title: string,
    value: string,
    options: string[],
    change: (v: string) => void,
    any = true,
  ) {
    return (
      <label>
        <T value={title} />
        <select value={value} onChange={(e) => change(e.target.value)}>
          {any && (
            <option value="">
              <T value={"All"} />
            </option>
          )}
          {options.map((o) => (
            <option key={o} value={o}>
              <T value={o} />
            </option>
          ))}
        </select>
      </label>
    );
  }
  const extras = [
    mileage,
    ...requests,
    ranges.km !== 30 ? "Pickup within " + ranges.km + " km" : "",
  ].filter(Boolean);
  const quoteTrip =
    summary(trip) +
    (extras.length
      ? "\nPlease check these preferences: " + extras.join(", ")
      : "");
  const shortcuts = [
    ["SUV", CarFront, type === "SUV", () => kind(type === "SUV" ? "" : "SUV")],
    [
      "7 Seater",
      Users,
      trip.seats === "7",
      () => set({ ...trip, seats: trip.seats === "7" ? "Any" : "7" }),
    ],
    [
      "Automatic",
      Settings2,
      gear === "Automatic",
      () => shift(gear === "Automatic" ? "" : "Automatic"),
    ],
    ...["Diesel", "Petrol", "CNG", "Hybrid"].map(
      (v) => [v, Fuel, fuel === v, () => gas(fuel === v ? "" : v)] as const,
    ),
    ...["Sedan", "Hatchback", "MPV"].map(
      (v) =>
        [v, CarFront, type === v, () => kind(type === v ? "" : v)] as const,
    ),
  ] as const;
  const filters = (
    <div className="lead filter-stack">
      <h3>
        <T value={"Filters"} />
      </h3>

      {filter(
        "Pickup city",
        trip.city,
        cities,
        (city) => {
          set({ ...trip, city, point: "" });
          track("location_selected");
        },
        false,
      )}
      <details className="refine" open>
        <summary>
          <T value={"Vehicle preferences"} />
        </summary>
        {filter("Category", type, [...kinds, "MPV"], kind)}
        {filter("Brand", make, Array.from(new Set(cars.map(brand))), company)}
        {filter("Fuel", fuel, ["Petrol", "Diesel", "CNG", "Hybrid"], gas)}
        {filter(
          "Transmission",
          gear,
          Array.from(new Set(cars.map((c) => c.transmission))),
          shift,
        )}
        {filter(
          "Seats",
          trip.seats,
          ["Any", "4", "5", "7"],
          (seats) => set({ ...trip, seats }),
          false,
        )}
      </details>
      <QuoteRanges ranges={ranges} change={setRanges} trip={quoteTrip} />
      <button onClick={reset}>
        <T value={"Clear all filters"} />
      </button>
      {sheet && (
        <button className="btn" onClick={() => toggle(false)}>
          Show {list.length} cars
        </button>
      )}
    </div>
  );
  return (
    <section id="cars" className="wrap">
      {full ? (
        <>
          <small>
            <T value={"SELF-DRIVE RENTALS"} />
          </small>
          <h1>
            <T value={"Our Fleet"} />
          </h1>
          <p className="itinerary">
            <T value={summary(trip)} />{" "}
            <button aria-expanded={edit} onClick={() => editing(!edit)}>
              <T value={edit ? "Close" : "Edit search"} />
            </button>
          </p>
          {edit && (
            <SearchBar trip={trip} set={set} submit={() => editing(false)} />
          )}
          <p>
            <T value="Browse models for" />: <T value={trip.city} />.{" "}
            <T value="Our team confirms local availability and pricing for your dates." />
          </p>
        </>
      ) : (
        <>
          <small>
            <T value={"THE FLEET"} />
          </small>
          <h2>
            <T value={"Explore Cars Near You"} />
          </h2>
          <p>
            <T
              value={
                "Compare fleet models. Our team confirms local availability for your dates."
              }
            />
          </p>
          <div className="tabs">
            {["All Cars", ...kinds.slice(0, 5)].map((k) => (
              <button
                className={(type || "All Cars") === k ? "active" : ""}
                key={k}
                aria-pressed={(type || "All Cars") === k}
                onClick={() => kind(k)}
              >
                <T value={k} />
              </button>
            ))}
          </div>
        </>
      )}
      {full && (
        <div className="fleet-discovery">
          <div className="tools discovery-bar">
            <label className="model-search">
              <input
                type="search"
                aria-label={tr("Search for model or features")}
                placeholder={tr("Search for model or features")}
                value={q}
                onChange={(e) => query(e.target.value)}
              />
              <Search aria-hidden="true" />
            </label>
            <div
              className="mileage-choice"
              role="group"
              aria-label={tr("Mileage request")}
            >
              <small>
                <T value="Request" />
              </small>
              {["300 km incl.", "Unlimited km"].map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={mileage === v}
                  onClick={() => setMileage(mileage === v ? "" : v)}
                >
                  <T value={v} />
                </button>
              ))}
            </div>
            {filter(
              "Sort",
              sort,
              ["Recommended", "Name", "Most seats"],
              order,
              false,
            )}
          </div>
          <div className="fleet-shortcuts">
            {shortcuts.map(([v, Icon, active, action]) => (
              <button
                type="button"
                key={v}
                aria-pressed={active}
                onClick={action}
              >
                {active ? <Check /> : <Icon />}
                <T value={v} />
              </button>
            ))}
          </div>
          <details className="extra-requests">
            <summary>
              <T value="Other requests" />
            </summary>
            <div className="fleet-shortcuts">
              <button
                type="button"
                aria-pressed={ranges.km === 10}
                onClick={() =>
                  setRanges({ ...ranges, km: ranges.km === 10 ? 30 : 10 })
                }
              >
                <MapPin />
                0–10 km
              </button>
              {[
                "Home Delivery",
                "Professional Host",
                "Guest Favorite",
                "Model 2020+",
                "4.5+ Rated",
                "Electric",
              ].map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={requests.includes(v)}
                  onClick={() =>
                    setRequests(
                      requests.includes(v)
                        ? requests.filter((x) => x !== v)
                        : [...requests, v],
                    )
                  }
                >
                  {requests.includes(v) && <Check />}
                  <T value={v} />
                </button>
              ))}
            </div>
          </details>
          {extras.length > 0 && (
            <div className="request-summary">
              <span>
                <T value="Requests only. Availability must be confirmed." />{" "}
                {extras.map((v) => tr(v)).join(" · ")}
              </span>
              <a href={wa("Please check rental options for " + quoteTrip)}>
                <T value="Ask on WhatsApp" /> ↗
              </a>
            </div>
          )}
        </div>
      )}
      <div className={full ? "listing" : ""}>
        {full && <aside>{filters}</aside>}
        <div>
          {full && (
            <>
              <div className="tools">
                <button className="mobile" onClick={() => toggle(true)}>
                  <SlidersHorizontal /> <T value={"Filters"} />
                </button>
                <b aria-live="polite">
                  {list.length} <T value={list.length === 1 ? "car" : "cars"} />
                </b>
              </div>
              <div className="chips">
                {[
                  type,
                  q,
                  make,
                  fuel,
                  gear,
                  trip.seats === "Any" ? "" : trip.seats,
                ].map(
                  (v, i) =>
                    v && (
                      <button
                        key={i}
                        onClick={() =>
                          [
                            kind,
                            query,
                            company,
                            gas,
                            shift,
                            () => set({ ...trip, seats: "Any" }),
                          ][i]("")
                        }
                      >
                        {v}
                        <X />
                      </button>
                    ),
                )}
              </div>
            </>
          )}
          {sheet && <Modal close={() => toggle(false)}>{filters}</Modal>}
          <div className="cards">
            {(full ? list : list.slice(0, 6)).map((c) => (
              <article key={c.name} style={{ position: "relative" }}>
                <HeartButton name={c.name} />
                <CarPhotos car={c} show={() => open(c)} />
                <small>
                  <T value={c.type} /> <Availability status={status(c.name)} />
                </small>
                <h3>{c.name}</h3>
                <Specs car={c} />
                <span className="quote-caption">
                  <T value={"Price on request"} />
                </span>
                <div className="between">
                  <button onClick={() => open(c)}>
                    <T value={"View Details"} />
                  </button>
                  <button
                    className="btn"
                    disabled={status(c.name) !== "Available"}
                    onClick={() => open(c, true)}
                  >
                    <T value={"Select Car"} /> <ArrowRight />
                  </button>
                </div>
              </article>
            ))}
          </div>
          {!list.length && (
            <p>
              No cars match these filters.{" "}
              <button onClick={reset}>Reset filters</button>
            </p>
          )}
          {!full && (
            <div className="text-center">
              <a className="btn" href="/fleets/">
                <T value={"Explore All Cars"} /> <ArrowRight />
              </a>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function CarPhotos({ car, show }: { car: Car; show: () => void }) {
  const first = car.image === "/auto21.webp" ? "/auto22.webp" : car.image;
  const images = Array.from(
    new Set([first, car.image, ...(extras[car.image] || [])]),
  );
  const [photo, pick] = useState(0),
    touch = useRef(0);
  return (
    <div className="card-gallery">
      <button
        className="car-shot"
        aria-label={"View " + car.name}
        onClick={show}
        onTouchStart={(e) => {
          touch.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          const dx = touch.current - e.changedTouches[0].clientX;
          if (Math.abs(dx) > 50)
            pick((photo + Math.sign(dx) + images.length) % images.length);
        }}
      >
        <img
          width="400"
          height="242"
          loading="lazy"
          className="vehicle"
          decoding="async"
          src={images[photo]}
          alt={car.name}
        />
      </button>
      {images.length > 1 && (
        <div className="photo-pages">
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              aria-label={car.name + " image " + (i + 1)}
              aria-pressed={photo === i}
              onClick={() => pick(i)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
