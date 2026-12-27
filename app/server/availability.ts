import cars from "../../catalog.json";
import { Q, settings } from "./db";

export async function fleetStatus(q: Q, start = "", end = "", exclude = "") {
  const cfg = await settings(q);
  const now = new Date(Date.now() + 19800000).toISOString().slice(0, 16);
  const dated = start >= now && end > start;
  const bookings = await q(
    "select b.id,b.car,b.status,coalesce(b.trip->>'actualPickup',b.trip->>'start') as pickup,b.trip->>'end' as arrival from bookings b join booking_reviews r on r.booking=b.id where r.state='Paid' and b.status in ('Pending','Confirmed','Active')",
  );
  const result: Record<string, string> = {};
  for (const { name } of cars) {
    const manual =
      cfg["fleet:" + name] ??
      (cfg.paused?.includes(name) ? "Unavailable" : "Available");
    let state = manual === "In use" ? "Unavailable" : manual;
    if (state === "Available") {
      for (const b of bookings) {
        if (b.id === exclude || b.car !== name) continue;
        if (
          dated ? b.pickup < end && b.arrival > start : b.pickup <= now && b.arrival > now
        ) {
          state = "In use";
          break;
        }
      }
    }
    result[name] = state;
  }
  return result;
}
