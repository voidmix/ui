"use client";

import { useEffect, useRef, useState } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type ThinkingLoaderProps = {
  phases?: string[];
  interval?: number;
  phase?: number;
  loop?: boolean;
  done?: boolean;
  doneLabel?: string | ((seconds: number) => string);
  size?: "sm" | "md";
  variant?: "pill" | "plain";
  className?: string;
};

const DEFAULT_PHASES = ["Thinking", "Searching the web", "Reading sources", "Writing response"];
const RAYS = Array.from({ length: 8 }, (_, i) => i);

const took = (s: number) => {
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ${String(m % 60).padStart(2, "0")}m` : `${Math.floor(h / 24)}d ${h % 24}h`;
};

export function ThinkingLoader({
  phases: phasesProp = DEFAULT_PHASES,
  interval: intervalProp = 2200,
  phase,
  loop = false,
  done = false,
  doneLabel = (s) => `Thought for ${took(s)}`,
  size = "md",
  variant = "pill",
  className,
}: ThinkingLoaderProps) {
  const given = Array.isArray(phasesProp) ? phasesProp.map((p) => String(p ?? "")) : [];
  const phases = given.length ? given : DEFAULT_PHASES.slice(0, 1);
  const interval =
    Number.isFinite(intervalProp) && intervalProp > 0 ? Math.max(intervalProp, 200) : 2200;
  const [step, setStep] = useState(0);
  const [started, setStarted] = useState(() => Date.now());
  const [seconds, setSeconds] = useState<number | null>(null);

  const elapsed = seconds ?? Math.max(1, Math.round((Date.now() - started) / 1000));
  if (done && seconds === null) setSeconds(elapsed);
  if (!done && seconds !== null) {
    setSeconds(null);
    setStarted(Date.now());
    setStep(0);
  }

  useEffect(() => {
    if (done || (phase !== undefined && Number.isFinite(phase)) || phases.length < 2) return;
    const id = window.setInterval(() => {
      setStep((s) => (s + 1 < phases.length ? s + 1 : loop ? 0 : s));
    }, interval);
    return () => window.clearInterval(id);
  }, [done, phase, phases.length, interval, loop]);

  const wanted = phase !== undefined && Number.isFinite(phase) ? Math.floor(phase) : step;
  const index = Math.min(Math.max(wanted, 0), Math.max(phases.length - 1, 0));
  const label = String(
    (done ? (typeof doneLabel === "function" ? doneLabel(elapsed) : doneLabel) : phases[index]) ??
      "",
  );

  const [shown, setShown] = useState({ key: 0, text: label });
  const [leaving, setLeaving] = useState<{ key: number; text: string } | null>(null);
  if (label !== shown.text) {
    setLeaving(shown);
    setShown({ key: shown.key + 1, text: label });
  }

  // Ensure leaving label always clears even when prefers-reduced-motion skips animations
  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(() => setLeaving(null), 360);
    return () => window.clearTimeout(t);
  }, [leaving]);

  const root = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLSpanElement>(null);
  const current = useRef<HTMLSpanElement>(null);
  const measured = useRef(false);
  const [cut, setCut] = useState(false);

  const fit = useRef(() => {});
  fit.current = () => {
    const r = root.current;
    const b = box.current;
    const c = current.current;
    if (!r || !b || !c) return;

    const full = c.scrollWidth + 1;
    const parent = r.parentElement;
    const was = { width: b.style.width, transition: b.style.transition };
    b.style.transition = "none";
    b.style.width = `${full}px`;
    const pad = parent ? getComputedStyle(parent) : null;
    const inner =
      parent && pad
        ? parent.clientWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight)
        : 0;
    const room = parent ? Math.floor(inner - (r.offsetWidth - b.offsetWidth)) : full;
    b.style.width = was.width;
    b.getBoundingClientRect();
    b.style.transition = was.transition;
    const nextCut = room > 0 && full > room;
    setCut(nextCut);
    b.style.width = `${nextCut ? room : full}px`;
  };

  useLayoutEffect(() => {
    const b = box.current;
    if (!b) return;
    if (!measured.current) b.style.transition = "none";
    fit.current();
    if (!measured.current) {
      b.getBoundingClientRect();
      b.style.transition = "";
      measured.current = true;
    }
  }, [shown.key]);

  useEffect(() => {
    const parent = root.current?.parentElement;
    if (!parent || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => fit.current());
    ro.observe(parent);
    return () => ro.disconnect();
  }, []);

  const isSm = size === "sm";
  const isPlain = variant === "plain";

  return (
    <span
      ref={root}
      data-slot="thinking-loader"
      data-size={size}
      data-variant={variant}
      data-done={done || undefined}
      data-cut={cut || undefined}
      role="status"
      aria-live="polite"
      className={cn(
        "inline-flex items-center box-border max-w-full align-middle font-medium leading-none tracking-[-0.006em] text-muted-foreground antialiased",
        isSm ? "gap-1.5 text-xs" : "gap-2 text-[13px]",
        !isPlain && [
          "bg-card border border-border/70 rounded-md shadow-xs",
          isSm ? "h-[26px] ps-1.5 pe-2" : "h-8 ps-2 pe-2.5",
        ],
        isPlain && "p-0 bg-transparent border-0 shadow-none",
        className,
      )}
    >
      <span
        data-slot="thinking-loader-icon"
        className={cn("relative shrink-0", isSm ? "size-3.5" : "size-4")}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 16 16"
          className={cn(
            "absolute inset-0 size-full overflow-visible motion-safe:transition-[opacity,transform] motion-safe:duration-300",
            done ? "opacity-0 scale-60 -rotate-45" : "opacity-100 scale-100 rotate-0",
          )}
        >
          {RAYS.map((i) => (
            <line
              key={i}
              x1="8"
              y1="1.75"
              x2="8"
              y2="4.75"
              transform={`rotate(${i * 45} 8 8)`}
              className="stroke-info stroke-[1.6] [stroke-linecap:round] opacity-20 motion-safe:animate-spinner-ray motion-reduce:opacity-60"
              style={{ animationDelay: `${(i - 8) * 100}ms` }}
            />
          ))}
        </svg>
        <svg
          viewBox="0 0 16 16"
          className={cn(
            "absolute inset-0 size-full overflow-visible fill-none stroke-info stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round] motion-safe:transition-[opacity,transform] motion-safe:duration-300",
            done ? "opacity-100 scale-100" : "opacity-0 scale-60",
          )}
        >
          <path
            d="M3.5 8.4 6.6 11.3 12.5 4.9"
            pathLength={1}
            className={cn(
              "[stroke-dasharray:1] [stroke-dashoffset:1]",
              done &&
                "motion-safe:animate-[stroke-to-zero_360ms_cubic-bezier(0.22,1,0.36,1)_120ms_forwards] motion-reduce:[stroke-dashoffset:0]",
            )}
          />
        </svg>
      </span>

      <span
        ref={box}
        data-slot="thinking-loader-text"
        className="relative block min-w-0 h-[1.3em] overflow-hidden motion-safe:transition-[width] motion-safe:duration-450 motion-safe:ease-out"
      >
        {leaving && (
          <span
            key={leaving.key}
            className={cn(
              "absolute top-0 left-0 leading-[1.3em] whitespace-nowrap motion-safe:animate-out motion-safe:fade-out-0 motion-safe:slide-out-to-top-2 motion-safe:blur-out-3 motion-safe:animation-duration-250 motion-safe:fill-mode-both",
              cut && "max-w-full truncate",
            )}
            aria-hidden="true"
            dir="auto"
            onAnimationEnd={() => setLeaving(null)}
          >
            {leaving.text}
          </span>
        )}
        <span
          key={shown.key}
          ref={current}
          data-text={shown.text}
          title={shown.text}
          dir="auto"
          className={cn(
            "absolute top-0 left-0 leading-[1.3em] whitespace-nowrap",
            cut && "max-w-full truncate",
            done && "text-foreground",
            shown.key > 0 &&
              "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:blur-in-3 motion-safe:animation-duration-300 motion-safe:fill-mode-both",
            !done &&
              "after:content-[attr(data-text)] after:absolute after:inset-0 after:whitespace-nowrap after:text-transparent after:bg-[linear-gradient(90deg,transparent_38%,var(--card)_50%,transparent_62%)] dark:after:bg-[linear-gradient(90deg,transparent_38%,var(--foreground)_50%,transparent_62%)] after:bg-[length:300%_100%] after:bg-no-repeat after:bg-clip-text after:pointer-events-none after:animate-[shimmer_1.8s_linear_infinite] motion-reduce:after:hidden",
          )}
        >
          {shown.text}
        </span>
      </span>
    </span>
  );
}
