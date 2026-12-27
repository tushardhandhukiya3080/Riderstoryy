"use client";
import { PopupBack } from "./popup-back";
import { T, useLanguage, useTranslation } from "./language";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Clock3,
  MapPin,
  Plane,
  TrainFront,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
} from "lucide-react";
import { locations, groups } from "./data";
import { track } from "./client";
import type { TripProps } from "./trip";

function Picker({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className="journey-picker"
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="picker-inner">
        <div className="between">
          <PopupBack back={close} />
          <button type="button" aria-label="Close picker" onClick={close}>
            <X />
          </button>
        </div>
        <h2><T value={title} /></h2>
        {children}
      </div>
    </dialog>
  );
}
export function LocationPicker({
  initialGroup,
  trip,
  set,
  close,
}: TripProps & { close: () => void; initialGroup?: number }) {
  const tr = useTranslation();
  const [q, search] = useState("");
  const [group, setGroup] = useState(initialGroup);
  const matches = locations.filter((place) =>
    [place.name, tr(place.name)].some((name) =>
      name.toLowerCase().includes(q.trim().toLowerCase()),
    ),
  );
  return (
    <Picker title="Choose pickup location" close={close}>
      <input
        type="search"
        aria-label="Search pickup locations"
        placeholder={tr("Search city, airport or station")}
        value={q}
        onChange={(e) => {
          setGroup(undefined);
          search(e.target.value);
        }}
      />
      <div className="place-modes">
        {["All", "Cities", "Airports", "Stations"].map((label, i) => (
          <button
            key={label}
            type="button"
            aria-pressed={(group ?? -1) === i - 1}
            onClick={() => {
              setGroup(i === 0 ? undefined : i - 1);
              search("");
            }}
          >
            <T value={label} />
          </button>
        ))}
      </div>
      {!matches.length && <p role="status">No match. Try a city in Gujarat.</p>}
      {groups.map((g, i) => {
        const Icon = [MapPin, Plane, TrainFront][i],
          rows = matches.filter((l) => l.group === i);
        return (
          (group === undefined || group === i) &&
          rows.length > 0 && (
            <div className="pick-group" key={g}>
              <small>
                <T value={g} />
              </small>
              {rows.map((l) => (
                <button
                  key={l.slug}
                  type="button"
                  aria-pressed={(trip.point || trip.city) === l.name}
                  onClick={() => {
                    set({ ...trip, city: l.city, point: i ? l.name : "" });
                    track("location_selected", l.city);
                    close();
                  }}
                >
                  <Icon />
                  <T value={l.name} />
                  {(trip.point || trip.city) === l.name && <Check />}
                </button>
              ))}
            </div>
          )
        );
      })}
    </Picker>
  );
}
const iso = (d: Date) => d.toISOString().slice(0, 10);
const pad = (n: number) => String(n).padStart(2, "0");
function nextSlot(min: string) {
  const date = new Date(min + "Z");
  date.setUTCMinutes((Math.floor(date.getUTCMinutes() / 30) + 1) * 30, 0, 0);
  return date.toISOString().slice(0, 16);
}

export function DatePicker({
  trip,
  set,
  field,
  close,
  now,
}: TripProps & { field: "start" | "end"; close: () => void; now: string }) {
  const returning = field === "end",
    min = returning && trip.start > now ? trip.start : now;
  const lang = useLanguage();
  const tr = useTranslation();
  const initial =
    trip[field] && trip[field] > min ? trip[field] : nextSlot(min);
  const [day, select] = useState(initial.slice(0, 10));
  const [clock, time] = useState(initial.slice(11, 16));
  const hour = Number(clock.slice(0, 2)),
    minute = clock.slice(3);
  const period = hour >= 12 ? 12 : 0;
  const earliest = day === min.slice(0, 10) ? min.slice(11, 16) : "";
  const slots = ["08:00", "12:00", "16:00", "20:00"];
  const labelTime = (h: number) =>
    String(h % 12 || 12) + " " + (h >= 12 ? "PM" : "AM");
  const [month, move] = useState(day.slice(0, 7));
  const start = new Date(month + "-01T00:00Z"),
    year = start.getUTCFullYear(),
    m = start.getUTCMonth();
  const days = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
  const change = (n: number) =>
    move(iso(new Date(Date.UTC(year, m + n, 1))).slice(0, 7));
  const value = day + "T" + clock;
  const valid = !!day && !!clock && value > min;
  const from = returning ? trip.start.slice(0, 10) : day,
    to = returning ? day : trip.end.slice(0, 10);
  return (
    <Picker
      title={returning ? "Return date & time" : "Pickup date & time"}
      close={close}
    >
      <div className="between calendar-nav">
        <button
          type="button"
          aria-label="Previous month"
          disabled={month <= min.slice(0, 7)}
          onClick={() => change(-1)}
        >
          <ChevronLeft />
        </button>
        <b aria-live="polite">
          {start.toLocaleDateString(lang + "-IN", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        </b>
        <button type="button" aria-label="Next month" onClick={() => change(1)}>
          <ChevronRight />
        </button>
      </div>
      <div className="calendar-days">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((x) => (
          <span key={x}>
            <T value={x} />
          </span>
        ))}
        {Array.from({ length: days }, (_, i) => {
          const key = month + "-" + String(i + 1).padStart(2, "0");
          return (
            <button
              type="button"
              key={key}
              aria-label={key}
              aria-current={key === now.slice(0, 10) ? "date" : undefined}
              aria-pressed={day === key}
              className={
                from && to && key >= from && key <= to ? "in-range" : ""
              }
              data-endpoint={
                from && to && from <= to && (key === from || key === to)
                  ? ""
                  : undefined
              }
              disabled={key < min.slice(0, 10)}
              style={
                i
                  ? undefined
                  : { gridColumnStart: ((start.getUTCDay() + 6) % 7) + 1 }
              }
              onClick={() => select(key)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      <div
        className="pick-time"
        role="group"
        aria-label={tr("Time in India (IST)")}
      >
        <div className="time-heading">
          <Clock3 size={17} />
          <T value="Time in India (IST)" />
        </div>
        <div className="time-controls">
          <select
            aria-label={tr("Hour")}
            value={hour % 12 || 12}
            onChange={(e) =>
              time(pad((Number(e.target.value) % 12) + period) + ":" + minute)
            }
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
              <option key={h} value={h}>
                {pad(h)}
              </option>
            ))}
          </select>
          <span aria-hidden="true">:</span>
          <select
            aria-label={tr("Minute")}
            value={minute}
            onChange={(e) => time(pad(hour) + ":" + e.target.value)}
          >
            {Array.from({ length: 60 }, (_, i) => (
              <option key={i} value={pad(i)}>
                {pad(i)}
              </option>
            ))}
          </select>
          <div className="time-period">
            {[0, 12].map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={period === v}
                onClick={() => time(pad((hour % 12) + v) + ":" + minute)}
              >
                {v ? "PM" : "AM"}
              </button>
            ))}
          </div>
        </div>
        <div className="time-slots">
          {slots.map((slot) => (
            <button
              key={slot}
              type="button"
              disabled={slot <= earliest}
              aria-pressed={clock === slot}
              onClick={() => time(slot)}
            >
              {labelTime(Number(slot.slice(0, 2)))}
            </button>
          ))}
        </div>
        {!valid && (
          <p role="alert">
            <T
              value={
                returning
                  ? "Return must be after pickup."
                  : "Choose a future pickup time."
              }
            />
          </p>
        )}
      </div>
      <div className="between">
        <button
          type="button"
          onClick={() => {
            const reset = nextSlot(min);
            select(reset.slice(0, 10));
            move(reset.slice(0, 7));
            time(reset.slice(11));
          }}
        >
          <T value={"Reset"} />
        </button>
        <button
          className="btn"
          type="button"
          disabled={!valid}
          onClick={() => {
            set({
              ...trip,
              [field]: value,
              ...(!returning && trip.end <= value ? { end: "" } : {}),
            });
          }}
        >
          <T value={"Apply"} /> <T value={returning ? "return" : "pickup"} />
        </button>
      </div>
    </Picker>
  );
}
