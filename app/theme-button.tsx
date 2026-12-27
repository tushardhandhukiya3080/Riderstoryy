"use client";
import { skyAt } from "./sky";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export function ThemeButton() {
  const [dark, setDark] = useState(false);
  function apply(value: boolean) {
    document.documentElement.classList.toggle("night", value);
    setDark(value);
  }
  useEffect(() => {
    let timer: number;
    function sync() {
      const now = Date.now();
      const { phase, expires } = skyAt(now);
      const root = document.documentElement;
      if (root.dataset.sky !== phase) root.dataset.sky = phase;
      let night = phase === "night";
      try {
        if (Number(localStorage.getItem("rs-theme-until")) > now)
          night = localStorage.getItem("rs-theme") === "dark";
      } catch {}
      apply(night);
      window.clearTimeout(timer);
      timer = window.setTimeout(sync, Math.min(60000, expires - now));
    }
    sync();
    window.addEventListener("storage", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label="Dark theme"
      aria-pressed={dark}
      title={dark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={() => {
        apply(!dark);
        try {
          localStorage.setItem(
            "rs-theme-until",
            String(skyAt(Date.now()).expires),
          );
          localStorage.setItem("rs-theme", dark ? "light" : "dark");
        } catch {}
      }}
    >
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </button>
  );
}
