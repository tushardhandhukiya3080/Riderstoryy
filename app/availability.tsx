"use client";
import { useEffect, useState } from "react";
import { api } from "./client";
import { T } from "./language";

export function useFleetStatus({ start, end }: { start: string; end: string }) {
  const key = start + "|" + end;
  const [snapshot, save] = useState<{
    key: string;
    data: Record<string, string>;
  }>();
  useEffect(() => {
    let closed = false,
      busy = false,
      queued = false;
    async function refresh() {
      if (document.hidden || closed) return;
      if (busy) {
        queued = true;
        return;
      }
      busy = true;
      try {
        const data = await api("fleetStatus", { start, end });
        if (!closed) save({ key, data });
      } catch {
        if (!closed) save({ key, data: {} });
      } finally {
        busy = false;
        if (queued) {
          queued = false;
          void refresh();
        }
      }
    }
    refresh();
    const timer = setInterval(refresh, 20000);
    window.addEventListener("fleet-changed", refresh);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      closed = true;
      clearInterval(timer);
      window.removeEventListener("fleet-changed", refresh);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [key, start, end]);
  return (name: string) =>
    snapshot?.key === key
      ? (snapshot.data[name] ?? "Status unknown")
      : "Checking…";
}

export function Availability({ status }: { status: string }) {
  return (
    <span className="car-status" data-state={status}>
      <T value={status} />
    </span>
  );
}
