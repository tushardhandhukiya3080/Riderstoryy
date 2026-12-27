"use client";
import { RollingFleet } from "./rolling-fleet";
import { T, LanguageButton } from "./language";
import dynamic from "next/dynamic";
const Auth = dynamic(() => import("./access").then((m) => m.Auth), {
  loading: () => <p role="status">Loading sign-in…</p>,
});
const Cover = dynamic(() => import("./access").then((m) => m.Photo));
import { Content, Links as ContextLinks } from "./seo/content";
import { AccountMenu, api, issue, useAccount, Privacy } from "./client";
import { Modal, Lead } from "./trip";
import { days, titleFor } from "./model";
import { ChatDraft, openChat } from "./whatsapp";
import { ThemeButton } from "./theme-button";
import { useState, useEffect } from "react";
import {
  House,
  Heart,
  Plane,
  TrainFront,
  CalendarDays,
  UserRound,
  Headphones,
  Mail,
  ArrowUpRight,
  ArrowRight,
  MapPin,
  Phone,
  Menu,
  X,
  ChevronDown,
  TicketPercent,
  Check,
  ShieldCheck,
  Clock,
  Car,
} from "lucide-react";
import { Button } from "./button";

import {
  cities,
  groups,
  locations,
  tips,
  nav,
  path,
  wa,
  nri,
  offer,
  pickup,
  phone,
  email,
  site,
} from "./data";
import {
  Trip,
  blank,
  SearchBar,
  summary,
  Details,
  Car as Model,
  track,
} from "./trip";
import { LocationPicker } from "./pickers";
import { Fleet, Categories } from "./fleet";
import {
  Photo,
  Links,
  benefits,
  icons,
  Difference,
  Steps,
  Places,
  Host,
  Reviews,
  Offer,
  FAQ,
  Blog,
  Contact,
} from "./sections";
const call = "tel:+91" + phone,
  chat = wa("I’d like to enquire about a self-drive rental."),
  logo = (
    <a href="/" className="logo">
      <img width="132" height="68" src="/brand.webp" alt="Rider’s Story" />
    </a>
  );
const socialLinks = [
  {
    name: "Facebook",
    url: "https://www.facebook.com/profile.php?id=61565894307161",
    icon: <path d="M14 22v-9h3.1l.5-3.6H14V7c0-1.1.4-1.8 1.9-1.8H18V2.1L15 2c-3.2 0-5.1 1.9-5.1 5.2v2.2H6.6V13h3.3v9Z" />,
  },
  {
    name: "Instagram",
    url: "https://www.instagram.com/_rider_story/",
    icon: <>
      <g stroke="currentColor" strokeWidth="2" fill="none">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4.3" />
      </g>
      <circle cx="17.6" cy="6.5" r="1.2" />
    </>,
  },
  {
    name: "YouTube",
    url: "https://www.youtube.com/@riderstory_self_drive_car",
    icon: <path fillRule="evenodd" d="M12 4.5c-9.8 0-10.6.4-10.6 7.5S2.2 19.5 12 19.5s10.6-.4 10.6-7.5S21.8 4.5 12 4.5ZM10 8.5v7l6-3.5Z" />,
  },
  {
    name: "LinkedIn",
    url: "https://www.linkedin.com/company/rider-story/",
    icon: <path d="M2.5 8.4h4V22h-4ZM4.5 2a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6ZM9.4 8.4h3.9v1.9c.9-1.5 2.4-2.3 4.2-2.3 4.1 0 4.8 2.6 4.8 6.2V22h-4.1v-7c0-1.9-.2-3.5-2.3-3.5-2.2 0-2.4 1.9-2.4 3.5v7H9.4Z" />,
  },
];

function Whats() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M12 1a11 11 0 0 0-9.5 16.5L1 23l5.7-1.5A11 11 0 1 0 12 1Zm0 2a9 9 0 1 1-4.9 16.6l-3.3.9.9-3.3A9 9 0 0 1 12 3Z" />
      <path d="M7 7q1-1 2 0l1 2.5q.1.5-1 1.5 1.2 2.5 4.1 3.5l1.3-1.4 3 1.4q.5 3-3 3Q8 16 6.5 10 6 8 7 7" />
    </svg>
  );
}
export default function Store({ slug, page }: { slug: string; page: any }) {
  const [pickupGroup, chooseGroup] = useState<number>();
  const place = locations.find((l) => l.slug === slug);
  const [menu, toggle] = useState(false),
    [mega, drop] = useState(false),
    [bar, show] = useState(offer.enabled),
    [trip, save] = useState({
      ...blank,
      city: page.city || cities[0],
      point: place?.name || "",
    }),
    [dialog, open] = useState<{ car?: Model } | null>(null);
  const [cityOpen, showCities] = useState(false);
  const [saveError, report] = useState("");
  const [sheet, popup] = useState(""),
    { user, ready, offer: promo } = useAccount();
  function login(signup = false) {
    toggle(false);
    popup(signup ? "signup" : "login");
  }
  function dismiss() {
    if (sheet === "offer") localStorage.rsDismiss = String(Date.now());
    popup("");
  }
  useEffect(() => {
    if (!ready) return;
    const target = new URLSearchParams(location.search).get("account");
    if (target && days.includes(target) && !user) {
      popup("login");
      history.replaceState({}, "", location.pathname);
      sessionStorage.rsTarget = target;
    }
  }, [ready]);
  useEffect(() => {
    if (
      !ready ||
      user ||
      sheet ||
      dialog ||
      menu ||
      !promo.enabled ||
      slug !== ""
    )
      return;
    function engage() {
      if (
        sessionStorage.rsShown ||
        sessionStorage.rsSubmitted ||
        Date.now() - Number(localStorage.rsDismiss || 0) < 604800000 ||
        document.querySelector("dialog[open]") ||
        document.activeElement?.closest("form") ||
        document.hidden
      )
        return;
      if (
        scrollY >
        0.4 * (document.documentElement.scrollHeight - innerHeight)
      ) {
        sessionStorage.rsShown = "1";
        popup("offer");
      }
    }
    window.addEventListener("scroll", engage);
    return () => window.removeEventListener("scroll", engage);
  }, [ready, user, sheet, dialog, menu, promo, slug]);
  const book = () => {
    toggle(false);
    drop(false);
    open({});
  };
  function set(t: Trip) {
    save(t);
    sessionStorage.setItem("trip", JSON.stringify(t));
  }
  useEffect(() => {
    const stored = sessionStorage.getItem("trip");
    const t = stored ? JSON.parse(stored) : blank;
    if (slug !== "fleets") t.seats = "Any";
    if (place) {
      set({ ...t, city: place.city, point: place.name });
      track("location_selected", place.city);
    } else if (page.city) set({ ...t, city: page.city, point: "" });
    else save(t);
    if (sessionStorage.hide) show(false);
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        drop(false);
        toggle(false);
      }
    }
    function click(e: MouseEvent) {
      const a = (e.target as Element).closest("a");
      if (!e.composedPath().includes(document.querySelector("header")!)) {
        drop(false);
        toggle(false);
      }
      if (a?.href.startsWith("tel:")) track("phone_click");
      if (a?.href.startsWith("https://wa.me")) track("whatsapp_click");
    }
    const compact = window.matchMedia("(max-width: 960px)");
    function closeNavigation() {
      drop(false);
      toggle(false);
    }
    compact.addEventListener("change", closeNavigation);
    document.addEventListener("keydown", key);
    document.addEventListener("click", click);
    return () => {
      compact.removeEventListener("change", closeNavigation);
      document.removeEventListener("keydown", key);
      document.removeEventListener("click", click);
    };
  }, []);
  const props = { trip, set },
    fleet = (
      <Fleet
        {...props}
        full={slug === "fleets"}
        open={(car, select) => {
          if (select) {
            sessionStorage.progress = JSON.stringify({ car: car.name, trip });

            if (user)
              void api("selection", { car: car.name, trip }).catch((e) =>
                report(issue(e)),
              );
          }
          track("vehicle_detail", car.name);
          open({ car });
        }}
      />
    );
  function showFleet(selection: Trip) {
    set({ ...selection, seats: "Any" });
    track("vehicle_search", selection.city);
    window.location.assign("/fleets/");
  }
  const search = <SearchBar {...props} submit={() => showFleet(trip)} />;
  const actions = (
    <div className="actions">
      <a className="btn" href="/fleets/">
        <T value={"Explore Our Cars"} /> <ArrowUpRight />
      </a>
      <a
        className="whats-link"
        href={
          trip.start || trip.point
            ? wa(
                "I’d like to enquire about a self-drive rental in " +
                  summary(trip),
              )
            : chat
        }
      >
        <Whats />
        <T value={"Chat on WhatsApp"} />
      </a>
    </div>
  );
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      {bar && (
        <div className="announcement">
          <TicketPercent />
          <span>{offer.text}</span>
          <a href={nri}>
            Enquire <ArrowRight />
          </a>
          <button
            aria-label="Dismiss offer"
            onClick={() => {
              show(false);
              sessionStorage.hide = "1";
            }}
          >
            <X />
          </button>
        </div>
      )}
      <header>
        <div className="wrap between">
          <div className="brand-row">
            {logo}
            <a className="brand-name" href="/">
              Rider&rsquo;s Story
            </a>
            <button
              className="city-trigger"
              aria-haspopup="dialog"
              aria-label={"Choose pickup city, " + trip.city}
              onClick={() => {
                toggle(false);
                drop(false);
                chooseGroup(undefined);
                showCities(true);
              }}
            >
              <MapPin />
              <T value={trip.city} />
              <ChevronDown />
            </button>
          </div>
          <nav className={menu ? "opened" : ""}>
            {Object.keys(nav)
              .slice(0, 5)
              .map((k) =>
                k === "locations" ? (
                  <div key={k}>
                    <button aria-expanded={mega} onClick={() => drop(!mega)}>
                      <T value={"Locations"} /> <ChevronDown />
                    </button>
                    {mega && (
                      <div className="mega">
                        {groups.map((g, i) => (
                          <details key={g} open={!menu}>
                            <summary>
                              {i === 0 ? (
                                <MapPin />
                              ) : i === 1 ? (
                                <Plane />
                              ) : (
                                <TrainFront />
                              )}{" "}
                              <T value={g} />
                            </summary>
                            <Links group={i} />
                          </details>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <a
                    key={k}
                    aria-current={slug === k ? "page" : undefined}
                    className={slug === k ? "current" : ""}
                    href={path(k)}
                  >
                    <T value={k === "fleets" ? "Explore Cars" : nav[k]} />
                  </a>
                ),
              )}
            {user && <a className="my-trips-link" href="/dashboard/bookings/" aria-label="My Bookings" title="My Bookings">
              <CalendarDays aria-hidden="true" /> <span><T value="My Bookings" /></span>
            </a>}
            <button
              type="button"
              className="support-link"
              aria-label="Contact support"
              aria-haspopup="dialog"
              title="Contact support"
              onClick={() => {
                toggle(false);
                drop(false);
                popup("support");
              }}
            >
              <Headphones />
              <span><T value="Contact" /></span>
            </button>
            {menu && (
              <>
                <AccountMenu login={login} />
                <div className="mobile-contact">
                  <a href={call}>
                    <Phone /> Call Now
                  </a>
                  <a href={chat}>
                    <Whats /> WhatsApp
                  </a>
                </div>
              </>
            )}
          </nav>
          <LanguageButton />
          <ThemeButton />
          <AccountMenu login={login} />
          <a className="telephone" href={call}>
            <Phone /> +91 95127 57485
          </a>
          <Button onClick={book}>
            <T value={"Book Now"} /> <ArrowUpRight />
          </Button>
          <button
            className="hamb"
            aria-label="Menu"
            aria-expanded={menu}
            onClick={() => {
              drop(false);
              toggle(!menu);
            }}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      {cityOpen && (
        <LocationPicker
          initialGroup={pickupGroup}
          {...props}
          close={() => showCities(false)}
        />
      )}
      <main id="main">
        {slug && (
          <div className="wrap crumb">
            <a href="/">
              <T value={"Home"} />
            </a>{" "}
            / {place?.name || nav[slug] || page.h1}
          </div>
        )}
        {!page.core ? (
          <Content
            page={page}
            trip={trip}
            search={search}
            select={(car) => open({ car })}
          />
        ) : !slug ? (
          <>
            <div className="rental-start">
              <div className="intro wrap">
                <h1>
                  <T value={"Self-Drive Car Rentals in Gujarat"} />
                  <span>
                    <T value={"Your Drive. Your Freedom."} />
                  </span>
                </h1>
                <p>
                  <T
                    value={
                      "Choose your car, pick your dates and explore Gujarat on your own terms."
                    }
                  />
                </p>
              </div>
              <RollingFleet
                book={(city) => {
                  set({ ...trip, city, point: "" });
                  track("location_selected", city);
                  window.location.assign("/contact-us/?city=" + encodeURIComponent(city) + "#branches");
                }}
              />
              <div className="wrap floating">
                <div className="pickup-options">
                  {["City pickup", "Airport pickup", "Railway station"].map(
                    (label, i) => {
                      const Icon = [MapPin, Plane, TrainFront][i];
                      return (
                        <button
                          key={label}
                          type="button"
                          aria-haspopup="dialog"
                          className={
                            (locations.find((l) => l.name === trip.point)
                              ?.group ?? 0) === i
                              ? "chosen"
                              : ""
                          }
                          onClick={() => {
                            chooseGroup(i);
                            showCities(true);
                          }}
                        >
                          <Icon />
                          <T value={label} />
                        </button>
                      );
                    },
                  )}
                </div>
                {search}
                <div className="trust">
                  {benefits.slice(0, 4).map(([title], i) => {
                    const Icon = icons[i];
                    return (
                      <div key={title}>
                        <Icon />
                        <T value={title} />
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="search-links">{actions}</div>
            </div>
            <Categories />
            <div className="tint">{fleet}</div>
            <Difference />
            <Steps />
            <Places />
            <Offer />
            <Host />
            <Reviews />
            <FAQ />
            <Blog />
          </>
        ) : place ? (
          <>
            <section className="wrap">
              <div className="pair">
                <div>
                  <small>GUJARAT · SELF-DRIVE RENTALS</small>
                  <h1>{page.h1}</h1>
                  <p>{tips[cities.indexOf(place.city)]}</p>
                  <p>
                    {place.group === 1
                      ? "Share your flight number and expected arrival time. "
                      : place.group === 2
                        ? "Send your train number and station exit. "
                        : ""}
                    {pickup}
                  </p>
                  <a href={wa("Please arrange a pickup at " + place.name)}>
                    Enquire about {place.name} ↗
                  </a>
                </div>
                <Photo id={place.city} />
              </div>
              {search}
            </section>
            {fleet}
            <FAQ />
          </>
        ) : slug === "fleets" ? (
          fleet
        ) : slug === "contact-us" ? (
          <Contact />
        ) : slug === "hosting-program" ? (
          <Host full />
        ) : slug === "blogs" ? (
          <Blog full />
        ) : (
          <>
            <Difference about />
            <Categories />
            <Places />
            <Host />
          </>
        )}
        {page.core &&
        (page.body ||
          page.faq.length > 0 ||
          page.city ||
          page.vehicles.length ||
          slug === "fleets") ? (
          <Content
            page={page}
            trip={trip}
            search={search}
            select={(car) => open({ car })}
          />
        ) : null}
        <ContextLinks page={page} />
        <section className="ending dark">
          <div className="wrap">
            <h2>
              <T value={"Every Road Has a Story."} />
              <br />
              <T value={"Start Yours Today."} />
            </h2>
            <div className="actions">
              <button onClick={book} className="btn light">
                <T value={"Find Your Car"} />
              </button>
              {!slug && (
                <button
                  onClick={() => {
                    track("request_quote");
                    popup("quote");
                  }}
                >
                  Request a Quote ↗
                </button>
              )}
              <a href={chat}>
                <Whats /> <T value={"Chat on WhatsApp"} />
              </a>
            </div>
          </div>
        </section>
      </main>
      <footer className="dark">
        <div className="wrap">
          <div className="foot">
            <div>
              {logo}
              <p>
                <T value={"Self-drive car rentals across Gujarat, India."} />
              </p>
            </div>
            <div>
              <b>
                <T value={"Quick links"} />
              </b>
              {Object.keys(nav)
                .filter((k) => k !== "locations")
                .map((k) => (
                  <a key={k} href={path(k)}>
                    <T value={k === "fleets" ? "Explore Cars" : nav[k]} />
                  </a>
                ))}
            </div>
            <div>
              <b>
                <T value={"Locations"} />
              </b>
              <Links group={0} />
            </div>
            <div>
              <b>
                <T value={"Rentals"} />
              </b>
              <Links group={1} />
              <Links group={2} />
              <a href={wa("Please quote a long-term rental.")}>
                <T value={"Long-term rentals"} />
              </a>
            </div>
            <div>
              <b>
                <T value={"Support"} />
              </b>
              <a href="/contact-us/">
                <T value={"Branch information"} />
              </a>
              <a href={call}>+91 95127 57485</a>
              <a href={chat}>WhatsApp</a>
              <a href={"mailto:" + email}>{email}</a>
              <a href="/contact-us/">
                <T value={"Branches & directions"} />
              </a>
              <div className="footer-social" role="group" aria-label="Follow Rider's Story">
                {socialLinks.map(({ name, url, icon }) => (
                  <a key={name} href={url} target="_blank" rel="noopener noreferrer"
                    aria-label={name + " (opens in a new tab)"} title={name}>
                    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      {icon}
                    </svg>
                  </a>
                ))}
              </div>
            </div>
          </div>
          <div className="legal">
            <button onClick={() => popup("privacy")}>
              <T value={"Privacy choices"} />
            </button>{" "}
            · © {new Date().getFullYear()} Rider’s Story ·{" "}
            <a href={site + "privacy-policy/"}>
              <T value={"Privacy"} />
            </a>{" "}
            ·{" "}
            <a href={site + "terms-conditions/"}>
              <T value={"Terms & cancellation"} />
            </a>
          </div>
        </div>
      </footer>
      <a className="whats" aria-label="WhatsApp" href={chat}>
        <Whats />
      </a>
      <div
        className="bottom journey-nav"
        role="navigation"
        aria-label="Quick links"
      >
        <a href="/" aria-current={!slug ? "page" : undefined}>
          <House />
          <T value={"Home"} />
        </a>
        <a
          href="/fleets/"
          aria-current={slug === "fleets" ? "page" : undefined}
        >
          <Car />
          <T value={"Explore"} />
        </a>
        <a href="/dashboard/bookings/">
          <CalendarDays />
          <T value={"Bookings"} />
        </a>
        <a href="/dashboard/saved-cars/">
          <Heart />
          <T value={"Saved"} />
        </a>
        <a href="/dashboard/">
          <UserRound />
          <T value={"Profile"} />
        </a>
      </div>
      {dialog && (
        <Details
          saveError={saveError}
          {...props}
          initial={dialog.car}
          onFleet={dialog.car ? undefined : showFleet}
          close={() => open(null)}
        />
      )}
      {sheet && (
        <Modal close={dismiss}>
          {sheet === "support" ? (
            <div id="support-menu" className="support-options">
              <div className="support-label"><Headphones /> Rider&rsquo;s Story</div>
              <h2>How can we help?</h2>
              <a href={call}>
                <Phone />
                <span>Call us<small>+91 {phone.slice(0, 5)} {phone.slice(5)}</small></span>
                <ArrowUpRight />
              </a>
              <button
                type="button"
                onClick={() => {
                  dismiss();
                  track("whatsapp_click");
                  openChat(chat, () => popup("support"));
                }}
              >
                <Whats />
                <span>WhatsApp<small>Chat with our rental team</small></span>
                <ArrowUpRight />
              </button>
              <a href={"mailto:" + email}>
                <Mail />
                <span>Email us<small>{email}</small></span>
                <ArrowUpRight />
              </a>
              <a href="/contact-us/#branches" onClick={dismiss}>
                <MapPin />
                <span>Branches &amp; directions<small>Find a pickup location</small></span>
                <ArrowUpRight />
              </a>
            </div>
          ) : sheet === "quote" ? (
            <div className="compact">
              <h2>Request a quote</h2>
              <Lead trip={trip} subject="Self-drive rental" />
            </div>
          ) : sheet === "privacy" ? (
            <Privacy close={dismiss} />
          ) : sheet === "login" || sheet === "signup" ? (
            <Auth
              initialSignup={sheet === "signup"}
              trip={trip}
              done={() => {
                const t = sessionStorage.rsTarget;
                sessionStorage.removeItem("rsTarget");
                if (days.includes(t)) location.assign(titleFor(t));
                dismiss();
              }}
            />
          ) : (
            <div className="split">
              <Cover />
              <div className="compact">
                <h2>{promo.title}</h2>
                <p>{promo.copy}</p>
                <Lead welcome />
                <button className="alt" onClick={dismiss}>
                  Continue Browsing
                </button>
              </div>
            </div>
          )}
        </Modal>
      )}
      <ChatDraft />
    </>
  );
}
