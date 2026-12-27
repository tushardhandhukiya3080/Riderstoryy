"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { gsap } from "gsap";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from "lucide-react";
import { cities } from "./data";
import { photoSource } from "./photo-source";
import { T } from "./language";
import styles from "./rolling-fleet.module.css";

const destinations = [...cities, ...cities];
const count = destinations.length;
const half = Math.floor(cities.length / 2);
const angle = 360 / count;
const wrap = (n: number) => ((n % count) + count) % count;

export function RollingFleet({ book }: { book: (city: string) => void }) {
  const root = useRef<HTMLDivElement>(null),
    ring = useRef<HTMLDivElement>(null);
  const [index, select] = useState(0),
    [paused, pause] = useState(false);
  const move = useRef<(delta: number) => void>(() => {});
  const stop = useRef(false);
  useEffect(() => {
    stop.current = paused;
  }, [paused]);
  useEffect(() => {
    const el = root.current!,
      wheel = ring.current!;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    function motion() {
      stop.current = media.matches;
      pause(media.matches);
    }
    motion();
    media.addEventListener("change", motion);
    const rotation = { slot: 0 };
    let current = 0,
      target: number | null = null,
      visible = true,
      drag: number | null = null,
      start = 0,
      initial = 0,
      moved = false,
      swallow = false;
    let tween: gsap.core.Tween | undefined;
    const paint = () => {
      wheel.style.transform =
        "translateZ(calc(-1 * var(--radius))) rotateY(" +
        -angle * rotation.slot +
        "deg)";
      const next = wrap(Math.round(rotation.slot));
      if (current !== next) {
        current = next;
        select(next);
      }
    };
    function go(slot: number) {
      tween?.kill();
      target = slot;
      tween = gsap.to(rotation, {
        slot,
        duration: media.matches ? 0 : 0.85,
        ease: "power2.inOut",
        onUpdate: paint,
        onComplete: () => {
          rotation.slot = wrap(slot);
          target = null;
          paint();
        },
      });
    }
    move.current = (delta) => {
      go((target ?? Math.round(rotation.slot)) + delta);
    };
    function roll(_time: number, elapsed: number) {
      if (
        stop.current ||
        !visible ||
        document.hidden ||
        drag !== null ||
        target !== null ||
        wheel.querySelector(":focus-visible") ||
        document.querySelector("dialog[open]")
      )
        return;
      // Constant angular velocity, capped after stalled frames or tab switches.
      rotation.slot = (rotation.slot + Math.min(elapsed, 50) / 7200) % count;
      paint();
    }
    gsap.ticker.add(roll);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    observer.observe(el);
    function down(e: PointerEvent) {
      swallow = false;
      if (
        !e.isPrimary ||
        e.button !== 0 ||
        (e.target as Element).closest("button")
      )
        return;
      drag = e.pointerId;
      start = e.clientX;
      initial = rotation.slot;
      moved = false;
      swallow = false;
    }
    function slide(e: PointerEvent) {
      if (e.pointerId !== drag) return;
      const distance = start - e.clientX;
      if (!moved && Math.abs(distance) < 5) return;
      if (!moved) {
        el.setPointerCapture(e.pointerId);
        tween?.kill();
        moved = true;
        el.dataset.dragging = "true";
      }
      rotation.slot = initial + distance / wheel.offsetWidth;
      paint();
    }
    function up(e: PointerEvent) {
      if (e.pointerId !== drag) return;
      drag = null;
      delete el.dataset.dragging;
      if (moved) {
        swallow = true;
        const delta = rotation.slot - initial;
        go(
          Math.round(
            rotation.slot +
              (Math.abs(delta) > 0.09 ? Math.sign(delta) * 0.34 : 0),
          ),
        );
      }
    }
    function guard(e: MouseEvent) {
      if (swallow && e.detail) {
        e.preventDefault();
        e.stopPropagation();
        swallow = false;
      }
    }
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", slide);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    el.addEventListener("click", guard, true);
    return () => {
      observer.disconnect();
      gsap.ticker.remove(roll);
      tween?.kill();
      media.removeEventListener("change", motion);
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", slide);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.removeEventListener("click", guard, true);
    };
  }, []);
  return (
    <div
      className={styles.carousel}
      ref={root}
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured destinations"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          move.current(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
    >
      <div
        className={styles.viewport}
        style={
          {
            "--radius":
              "calc(var(--width) * " + 0.52 / Math.tan(Math.PI / count) + ")",
          } as CSSProperties
        }
      >
        <div ref={ring} className={styles.ring}>
          {destinations.map((city, i) => (
            <div
              key={i}
              className={styles.face}
              style={{
                transform:
                  "rotateY(" + i * angle + "deg) translateZ(var(--radius))",
              }}
              aria-hidden={i !== index}
              data-current={i === index}
            >
              <img
                {...photoSource(city)}
                alt=""
                draggable={false}
                fetchPriority={i === 0 ? "high" : "auto"}
                decoding="async"
              />
              <div className={styles.caption}>
                <div>
                  <strong>
                    <T value={city} />
                  </strong>
                </div>
                <button
                  type="button"
                  tabIndex={i === index ? 0 : -1}
                  disabled={i !== index}
                  onClick={() => book(city)}
                >
                  <T value="Book Now" />
                  <ArrowUpRight />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className={styles.controls}>
        <button
          aria-label="Previous destination"
          onClick={() => move.current(-1)}
        >
          <ChevronLeft />
        </button>
        {cities.map((city, i) => (
          <button
            className={styles.dot}
            key={city}
            aria-label={"Show " + city}
            aria-current={i === index % cities.length ? "true" : undefined}
            onClick={() =>
              move.current(
                ((i - (index % cities.length) + cities.length + half) %
                  cities.length) -
                  half,
              )
            }
          />
        ))}
        <button aria-label="Next destination" onClick={() => move.current(1)}>
          <ChevronRight />
        </button>
        <button
          aria-label={paused ? "Play slideshow" : "Pause slideshow"}
          onClick={() => pause((v) => !v)}
        >
          {paused ? <Play /> : <Pause />}
        </button>
      </div>
    </div>
  );
}
