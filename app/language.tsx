"use client";
import { Check, ChevronDown, Languages } from "lucide-react";
import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import labels from "./languages.json";

type Lang = "en" | "hi" | "gu";
const dictionary: Record<string, string[]> = labels;
let chosen: Lang | undefined;
function read(): Lang {
  if (chosen) return chosen;
  try {
    const value = localStorage.getItem("rs-language");
    if (value === "hi" || value === "gu" || value === "en") return value;
  } catch {}
  return location.pathname.startsWith("/gu/")
    ? "gu"
    : location.pathname.startsWith("/hi/")
      ? "hi"
      : "en";
}
function subscribe(update: () => void) {
  window.addEventListener("rs-language", update);
  return () => window.removeEventListener("rs-language", update);
}
export function useLanguage() {
  return useSyncExternalStore(subscribe, read, () => "en" as Lang);
}
function translate(text: string, lang: Lang): string {
  if (lang === "en") return text;
  const match = dictionary[text]?.[lang === "hi" ? 0 : 1];
  if (match) return match;
  if (text.includes(" · "))
    return text
      .split(" · ")
      .map((part) => translate(part, lang))
      .join(" · ");
  const place = text.match(/^(.+) (Airport|Railway Station)$/);
  if (place) return translate(place[1], lang) + " " + translate(place[2], lang);
  if (/^\d+ Seater$/.test(text))
    return text.split(" ")[0] + (lang === "hi" ? " सीटें" : " બેઠકો");
  return text;
}
export function useTranslation() {
  const lang = useLanguage();
  return (value: string) => translate(value, lang);
}
export function T({ value }: { value: string }) {
  return translate(value, useLanguage());
}
const languages = [
  ["en", "English", "Language"],
  ["hi", "हिन्दी", "भाषा"],
  ["gu", "ગુજરાતી", "ભાષા"],
] as const;

export function LanguageButton() {
  const lang = useLanguage();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const current = languages.find(([code]) => code === lang)!;
  useEffect(() => {
    document.documentElement.lang = lang + "-IN";
  }, [lang]);

  useEffect(() => {
    const panel = menu.current!;
    function position() {
      if (!panel.matches(":popover-open")) return;
      const box = trigger.current!.getBoundingClientRect();
      const left = box.left + (box.width - panel.offsetWidth) / 2;
      panel.style.left =
        Math.max(
          10,
          Math.min(
            left,
            document.documentElement.clientWidth - panel.offsetWidth - 10,
          ),
        ) + "px";
      panel.style.top =
        Math.max(
          8,
          box.bottom + panel.offsetHeight + 16 > innerHeight
            ? box.top - panel.offsetHeight - 8
            : box.bottom + 8,
        ) + "px";
    }
    function toggle() {
      position();
      if (panel.matches(":popover-open"))
        panel
          .querySelector<HTMLButtonElement>('[aria-checked="true"]')
          ?.focus({ preventScroll: true });
    }
    panel.addEventListener("toggle", toggle);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      panel.removeEventListener("toggle", toggle);
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, []);

  return (
    <>
      <button
        type="button"
        className="language-choice"
        ref={trigger}
        popoverTarget={id}
        aria-label={current[2] + ", " + current[1]}
        aria-haspopup="menu"
        onKeyDown={(e) => {
          if (["ArrowDown", "ArrowUp"].includes(e.key)) {
            e.preventDefault();
            menu.current?.showPopover();
          }
        }}
      >
        <Languages aria-hidden="true" size={19} />
        <span>{lang.toUpperCase()}</span>
        <ChevronDown aria-hidden="true" />
      </button>
      <div
        id={id}
        ref={menu}
        popover="auto"
        role="menu"
        aria-label={current[2]}
        className="language-menu"
        onBlur={(e) => {
          if (
            !e.currentTarget.contains(e.relatedTarget) &&
            e.relatedTarget !== trigger.current
          )
            e.currentTarget.hidePopover();
        }}
        onKeyDown={(e) => {
          const rows = Array.from(e.currentTarget.querySelectorAll("button"));
          const i = rows.indexOf(document.activeElement as HTMLButtonElement);
          const next = {
            ArrowDown: (i + 1) % rows.length,
            ArrowUp: (i + rows.length - 1) % rows.length,
            Home: 0,
            End: rows.length - 1,
          }[e.key];
          if (next !== undefined) {
            e.preventDefault();
            rows[next].focus();
          }
        }}
      >
        <div aria-hidden="true">{current[2]}</div>
        {languages.map(([code, name]) => (
          <button
            type="button"
            role="menuitemradio"
            aria-checked={lang === code}
            tabIndex={-1}
            key={code}
            lang={code}
            onClick={() => {
              chosen = code;
              try {
                localStorage.setItem("rs-language", code);
              } catch {}
              window.dispatchEvent(new Event("rs-language"));
              menu.current?.hidePopover();
              trigger.current?.focus({ preventScroll: true });
            }}
          >
            {name}
            {lang === code && <Check aria-hidden="true" />}
          </button>
        ))}
      </div>
    </>
  );
}
