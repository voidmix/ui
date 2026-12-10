"use client";

import { cva } from "class-variance-authority";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type AutonomyLevel = 0 | 1 | 2;
export type ActionRisk = "safe" | "risky" | "destructive";

export type AgentAction = {
  id: string;
  label: string;
  detail?: string;
  risk: ActionRisk;
  icon?: ReactNode;
};

export type AutonomyDialProps = {
  actions: AgentAction[];
  level?: AutonomyLevel;
  defaultLevel?: AutonomyLevel;
  onLevelChange?: (level: AutonomyLevel) => void;
  pinned?: string[];
  defaultPinned?: string[];
  onPinnedChange?: (pinned: string[]) => void;
  title?: string;
  subtitle?: string;
  className?: string;
};

export const asksFirst = (action: AgentAction, level: AutonomyLevel, pinned: string[] = []) =>
  pinned.includes(action.id) || level === 0 || (level === 1 && action.risk !== "safe");

const LEVELS: { id: AutonomyLevel; label: string; hint: string }[] = [
  { id: 0, label: "Always ask", hint: "Nothing happens without your OK" },
  { id: 1, label: "If risky", hint: "Safe actions run, risky ones wait for you" },
  { id: 2, label: "Full auto", hint: "Everything runs, except what you locked" },
];
const RISK: Record<ActionRisk, string> = { safe: "", risky: "Risky", destructive: "Destructive" };

const EASE = "cubic-bezier(0.4, 0, 0.2, 1)";
const clamp = (n: number): AutonomyLevel =>
  Math.max(0, Math.min(2, Math.round(n))) as AutonomyLevel;

const toLevel = (n: unknown, fallback: AutonomyLevel = 1): AutonomyLevel =>
  typeof n === "number" && Number.isFinite(n) ? clamp(n) : fallback;

const toRisk = (r: unknown): ActionRisk => (r === "safe" || r === "destructive" ? r : "risky");
const num = new Intl.NumberFormat("en");
type Item = AgentAction & { key: string };

const riskBadgeVariants = cva(
  "inline-flex h-[18px] flex-none items-center gap-[3px] rounded-[4px] ps-1 pe-1.5 text-[11px] leading-4 font-medium forced-colors:border forced-colors:border-[CanvasText] [&_svg]:block [&_svg]:size-3 [&_svg]:flex-none",
  {
    variants: {
      risk: {
        risky: "bg-warning-soft text-warning",
        destructive: "bg-destructive-soft text-destructive",
      },
    },
    defaultVariants: {
      risk: "risky",
    },
  },
);

const RiskyIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M13.9248 21H10.0752C5.44476 21 3.12955 21 2.27636 19.4939C1.42317 17.9879 2.60736 15.9914 4.97574 11.9985L6.90057 8.75333C9.17559 4.91778 10.3131 3 12 3C13.6869 3 14.8244 4.91777 17.0994 8.75332L19.0243 11.9985C21.3926 15.9914 22.5768 17.9879 21.7236 19.4939C20.8704 21 18.5552 21 13.9248 21Z"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
    <path
      d="M12 9V13"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
    <path
      d="M12.125 16.75H12M12.25 16.75C12.25 16.8881 12.1381 17 12 17C11.8619 17 11.75 16.8881 11.75 16.75C11.75 16.6119 11.8619 16.5 12 16.5C12.1381 16.5 12.25 16.6119 12.25 16.75Z"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
  </svg>
);

const DestructiveIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M5.92089 5.92089C8.15836 3.68342 9.2771 2.56468 10.5857 2.19562C11.5105 1.93479 12.4895 1.93479 13.4143 2.19562C14.7229 2.56468 15.8416 3.68342 18.0791 5.92089C20.3166 8.15836 21.4353 9.2771 21.8044 10.5857C22.0652 11.5105 22.0652 12.4895 21.8044 13.4143C21.4353 14.7229 20.3166 15.8416 18.0791 18.0791C15.8416 20.3166 14.7229 21.4353 13.4143 21.8044C12.4895 22.0652 11.5105 22.0652 10.5857 21.8044C9.2771 21.4353 8.15836 20.3166 5.92089 18.0791C3.68342 15.8416 2.56468 14.7229 2.19562 13.4143C1.93479 12.4895 1.93479 11.5105 2.19562 10.5857C2.56468 9.2771 3.68342 8.15836 5.92089 5.92089Z"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
    <path
      d="M12 8V12"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
    <path
      d="M12.125 15.75H12M12.25 15.75C12.25 15.8881 12.1381 16 12 16C11.8619 16 11.75 15.8881 11.75 15.75C11.75 15.6119 11.8619 15.5 12 15.5C12.1381 15.5 12.25 15.6119 12.25 15.75Z"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
  </svg>
);

const LockedIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M12 14.5V17.5M13 14.5C13 15.0523 12.5523 15.5 12 15.5C11.4477 15.5 11 15.0523 11 14.5C11 13.9477 11.4477 13.5 12 13.5C12.5523 13.5 13 13.9477 13 14.5Z"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
    <path
      d="M16.5 9V6.5C16.5 4.01472 14.4853 2 12 2C9.51471 2 7.49999 4.01472 7.49999 6.5V9"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
    <path
      d="M4.2678 18.8447C4.49268 20.515 5.87612 21.8235 7.55965 21.9009C8.97627 21.966 10.4153 22 12 22C13.5847 22 15.0237 21.966 16.4403 21.9009C18.1239 21.8235 19.5073 20.515 19.7322 18.8447C19.8789 17.7547 20 16.6376 20 15.5C20 14.3624 19.8789 13.2453 19.7322 12.1553C19.5073 10.485 18.1239 9.17649 16.4403 9.09909C15.0237 9.03397 13.5847 9 12 9C10.4153 9 8.97627 9.03397 7.55965 9.09909C5.87612 9.17649 4.49268 10.485 4.2678 12.1553C4.12104 13.2453 3.99999 14.3624 3.99999 15.5C3.99999 16.6376 4.12104 17.7547 4.2678 18.8447Z"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
  </svg>
);

const UnlockedIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M12 14.5V17.5M13 14.5C13 15.0523 12.5523 15.5 12 15.5C11.4477 15.5 11 15.0523 11 14.5C11 13.9477 11.4477 13.5 12 13.5C12.5523 13.5 13 13.9477 13 14.5Z"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
    <path
      d="M7.5 9V6.5C7.5 4.01472 9.51472 2 12 2C13.9593 2 15.8664 3.25221 16.5 5"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
    <path
      d="M4.26781 18.8447C4.49269 20.515 5.87613 21.8235 7.55966 21.9009C8.97627 21.966 10.4153 22 12 22C13.5847 22 15.0237 21.966 16.4403 21.9009C18.1239 21.8235 19.5073 20.515 19.7322 18.8447C19.879 17.7547 20 16.6376 20 15.5C20 14.3624 19.879 13.2453 19.7322 12.1553C19.5073 10.485 18.1239 9.17649 16.4403 9.09909C15.0237 9.03397 13.5847 9 12 9C10.4153 9 8.97627 9.03397 7.55966 9.09909C5.87613 9.17649 4.49269 10.485 4.26781 12.1553C4.12104 13.2453 4 14.3624 4 15.5C4 16.6376 4.12104 17.7547 4.26781 18.8447Z"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
  </svg>
);

const Spark = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
    <path
      d="M7 1.2c.4 2.9 1.9 4.4 4.8 4.8-2.9.4-4.4 1.9-4.8 4.8C6.6 7.9 5.1 6.4 2.2 6 5.1 5.6 6.6 4.1 7 1.2Z"
      fill="currentColor"
    />
    <circle cx="11.6" cy="11.4" r="1.1" fill="currentColor" opacity="0.55" />
  </svg>
);

const DotIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="8" cy="8" r="2.4" fill="currentColor" />
  </svg>
);

function Roll({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const [dir, setDir] = useState<"up" | "down" | null>(null);
  useEffect(() => {
    if (value === shown) return;
    setDir(value > shown ? "up" : "down");
    setShown(value);
  }, [value]);
  return (
    <span
      key={shown}
      data-slot="autonomy-dial-roll"
      data-dir={dir ?? undefined}
      className={cn(
        "block",
        dir === "up" &&
          "animate-in fade-in-0 slide-in-from-bottom-2 duration-[360ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] fill-mode-both motion-reduce:animate-none",
        dir === "down" &&
          "animate-in fade-in-0 slide-in-from-top-2 duration-[360ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] fill-mode-both motion-reduce:animate-none",
      )}
    >
      {num.format(shown)}
    </span>
  );
}

export function AutonomyDial({
  actions,
  level,
  defaultLevel = 1,
  onLevelChange,
  pinned,
  defaultPinned = [],
  onPinnedChange,
  title = "Agent permissions",
  subtitle = "What it may do without asking you",
  className,
}: AutonomyDialProps) {
  const uid = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [innerLevel, setInnerLevel] = useState<AutonomyLevel>(() => toLevel(defaultLevel));
  const [innerPinned, setInnerPinned] = useState<string[]>(() =>
    Array.isArray(defaultPinned) ? defaultPinned : [],
  );
  const lvl = level == null ? innerLevel : toLevel(level, innerLevel);
  const pins = Array.isArray(pinned) ? pinned : innerPinned;

  const setLevel = (next: AutonomyLevel) => {
    if (next === lvl) return;
    setInnerLevel(next);
    onLevelChange?.(next);
  };
  const togglePin = (id: string) => {
    const next = pins.includes(id) ? pins.filter((p) => p !== id) : [...pins, id];
    setInnerPinned(next);
    onPinnedChange?.(next);
  };

  const seen = new Map<string, number>();
  const items: Item[] = (Array.isArray(actions) ? actions : [])
    .filter((a): a is AgentAction => !!a && typeof a === "object")
    .map((a) => {
      const id = String(a.id ?? "");
      const n = seen.get(id) ?? 0;
      seen.set(id, n + 1);
      return {
        ...a,
        id,
        label: String(a.label ?? ""),
        risk: toRisk(a.risk),
        key: n ? `${id}#${n}` : id,
      };
    });
  const own = items.filter((a) => !asksFirst(a, lvl, pins));
  const ask = items.filter((a) => asksFirst(a, lvl, pins));

  const segRef = useRef<HTMLDivElement>(null);
  const onKey = (e: KeyboardEvent) => {
    const step =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? -1
          : 0;
    if (!step) return;
    e.preventDefault();
    const next = clamp(lvl + step);
    setLevel(next);
    segRef.current?.querySelector<HTMLElement>(`[data-level="${next}"]`)?.focus();
  };

  const rows = useRef(new Map<string, HTMLElement>());
  const before = useRef(new Map<string, DOMRect>());
  const cardRef = useRef<HTMLDivElement>(null);
  const height = useRef(0);
  const shape = `${own.map((a) => a.key).join(",")}|${ask.map((a) => a.key).join(",")}`;
  const lastShape = useRef(shape);
  if (rootRef.current && shape !== lastShape.current) {
    before.current = new Map([...rows.current].map(([id, el]) => [id, el.getBoundingClientRect()]));
    height.current = cardRef.current?.offsetHeight ?? 0;
  }
  useLayoutEffect(() => {
    if (lastShape.current === shape) return;
    lastShape.current = shape;
    if (reduced()) return;
    const card = cardRef.current;
    if (card && height.current && Math.abs(card.offsetHeight - height.current) > 1) {
      card.animate([{ height: `${height.current}px` }, { height: `${card.offsetHeight}px` }], {
        duration: 420,
        easing: EASE,
      });
    }
    let k = 0;
    for (const [id, el] of rows.current) {
      const from = before.current.get(id);
      if (!from) continue;
      const to = el.getBoundingClientRect();
      const dy = from.top - to.top;
      if (Math.abs(dy) < 1) continue;
      el.animate(
        [
          { transform: `translateY(${dy}px)`, zIndex: 2 },
          { transform: "none", zIndex: 2 },
        ],
        {
          duration: 420,
          delay: k++ * 20,
          easing: EASE,
          fill: "backwards",
        },
      );
    }
  }, [shape]);

  const row = (a: Item, asks: boolean) => {
    const isPinned = pins.includes(a.id);
    return (
      <li
        key={a.key}
        data-slot="autonomy-dial-row"
        className="group/row relative flex min-h-[30px] items-center gap-3 rounded-sm bg-card ps-1.5 pe-1 transition-colors duration-150 ease-in-out hover:bg-muted/60 motion-reduce:transition-none [@media(pointer:coarse)]:min-h-11"
        data-asks={asks ? "" : undefined}
        ref={(el) => {
          if (el) rows.current.set(a.key, el);
          else rows.current.delete(a.key);
        }}
      >
        <span
          data-slot="autonomy-dial-icon"
          className="grid size-4 flex-none place-items-center overflow-hidden text-muted-foreground [&_img]:block [&_img]:size-4 [&_img]:object-contain [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none"
        >
          {a.icon ?? <DotIcon />}
        </span>
        <span data-slot="autonomy-dial-name" className="grid min-w-0 flex-1 grid-cols-1">
          <span
            data-slot="autonomy-dial-line"
            className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
          >
            <span
              data-slot="autonomy-dial-label"
              className="min-w-0 wrap-anywhere text-foreground"
              dir="auto"
              title={a.label}
            >
              {a.label}
            </span>
            {a.risk !== "safe" && (
              <span
                data-slot="autonomy-dial-risk"
                className={riskBadgeVariants({ risk: a.risk })}
                data-risk={a.risk}
              >
                {a.risk === "risky" ? <RiskyIcon /> : <DestructiveIcon />}
                {RISK[a.risk]}
              </span>
            )}
          </span>
          {a.detail && (
            <span
              data-slot="autonomy-dial-detail"
              className="wrap-anywhere text-xs leading-4 text-muted-foreground"
              dir="auto"
              title={String(a.detail)}
            >
              {a.detail}
            </span>
          )}
        </span>
        <button
          type="button"
          data-slot="autonomy-dial-pin"
          className="m-0 grid size-7 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground/60 opacity-0 [-webkit-tap-highlight-color:transparent] transition-[opacity,color,background-color] duration-150 ease-in-out group-hover/row:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-pressed:text-muted-foreground aria-pressed:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100 [@media(pointer:coarse)]:size-[34px] forced-colors:border forced-colors:border-[ButtonText] forced-colors:opacity-100 [&_svg]:block [&_svg]:flex-none"
          aria-pressed={isPinned}
          aria-label={
            isPinned ? `${a.label}: always asks – unlock` : `Always ask before: ${a.label}`
          }
          title={
            isPinned
              ? "Always asks – click to follow the dial again"
              : "Always ask, whatever the dial says"
          }
          onClick={() => togglePin(a.id)}
        >
          {isPinned ? <LockedIcon /> : <UnlockedIcon />}
        </button>
      </li>
    );
  };

  const current = LEVELS[lvl];

  return (
    <div
      ref={rootRef}
      data-slot="autonomy-dial"
      className={cn(
        "@container relative box-border w-full max-w-[400px] text-start font-sans text-[13px] leading-5 font-normal text-muted-foreground antialiased",
        className,
      )}
      data-level={lvl}
    >
      <div
        ref={cardRef}
        data-slot="autonomy-dial-card"
        className="overflow-hidden rounded-lg border border-border/70 bg-card shadow-xs forced-colors:border-[CanvasText]"
      >
        <header data-slot="autonomy-dial-head" className="flex items-center gap-2.5 px-4 pt-4">
          <span
            data-slot="autonomy-dial-spark"
            className="grid w-4 flex-none place-items-center text-info [&_svg]:block [&_svg]:flex-none"
          >
            <Spark />
          </span>
          <span data-slot="autonomy-dial-heading" className="grid min-w-0 grid-cols-1">
            <span
              data-slot="autonomy-dial-title"
              className="wrap-anywhere font-medium text-foreground"
              dir="auto"
              title={title}
            >
              {title}
            </span>
            {subtitle && (
              <span
                data-slot="autonomy-dial-subtitle"
                className="wrap-anywhere text-xs leading-4 text-muted-foreground"
                dir="auto"
                title={subtitle}
              >
                {subtitle}
              </span>
            )}
          </span>
        </header>

        <div data-slot="autonomy-dial-levels" className="px-4 pt-4 pb-[18px]">
          <div
            ref={segRef}
            data-slot="autonomy-dial-segmented"
            className="relative grid grid-cols-3 gap-2 @max-[340px]:gap-1"
            role="radiogroup"
            aria-label="Autonomy"
            aria-describedby={`${uid}-hint`}
            onKeyDown={onKey}
          >
            {LEVELS.map((l) => (
              <button
                key={l.id}
                type="button"
                role="radio"
                aria-checked={l.id === lvl}
                tabIndex={l.id === lvl ? 0 : -1}
                data-slot="autonomy-dial-level"
                data-level={l.id}
                className="relative m-0 min-w-0 cursor-pointer rounded-sm border-0 bg-muted px-2 py-[3px] text-center font-[inherit] text-xs leading-[18px] font-medium wrap-anywhere text-muted-foreground [-webkit-tap-highlight-color:transparent] transition-[color,background-color,box-shadow] duration-[180ms] ease-in-out focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-checked:bg-card aria-checked:text-foreground aria-checked:shadow-xs aria-checked:ring-1 aria-checked:ring-border/80 aria-[checked=false]:hover:bg-foreground/8 aria-[checked=false]:hover:text-foreground motion-reduce:transition-none dark:aria-[checked=false]:hover:bg-foreground/12 @max-[340px]:px-1.5 @max-[340px]:py-1 [@media(pointer:coarse)]:px-2.5 [@media(pointer:coarse)]:py-2 forced-colors:border forced-colors:border-[ButtonText] forced-colors:aria-checked:bg-[Highlight] forced-colors:aria-checked:text-[HighlightText]"
                onClick={() => setLevel(l.id)}
              >
                {l.label}
              </button>
            ))}
          </div>
          <span className="sr-only" id={`${uid}-hint`}>
            {current.hint}
          </span>
        </div>

        <div
          data-slot="autonomy-dial-groups"
          className="grid grid-cols-1 gap-3.5 border-t border-border/70 px-2.5 pt-3.5 pb-3"
        >
          <section data-slot="autonomy-dial-group" aria-labelledby={`${uid}-own`}>
            <h4
              data-slot="autonomy-dial-group-head"
              className="mx-1.5 mt-0 mb-1 flex items-center gap-1.5 text-xs leading-4 font-normal text-muted-foreground"
              id={`${uid}-own`}
            >
              Runs on its own
              <span
                data-slot="autonomy-dial-count"
                className="grid h-4 min-w-4 place-items-center overflow-hidden rounded-[4px] border border-border/70 bg-card px-1 text-[10px] leading-4 font-medium text-muted-foreground tabular-nums shadow-xs forced-colors:border-[CanvasText]"
              >
                <Roll value={own.length} />
              </span>
            </h4>
            <ul data-slot="autonomy-dial-list" className="m-0 grid list-none grid-cols-1 p-0">
              {own.map((a) => row(a, false))}
              {own.length === 0 && (
                <li
                  data-slot="autonomy-dial-empty"
                  className="my-0.5 flex min-h-[30px] items-center justify-center rounded-sm bg-muted/50 px-2.5 py-1.5 text-center text-xs leading-4 text-muted-foreground"
                >
                  Every action waits for you
                </li>
              )}
            </ul>
          </section>
          <section data-slot="autonomy-dial-group" aria-labelledby={`${uid}-ask`}>
            <h4
              data-slot="autonomy-dial-group-head"
              className="mx-1.5 mt-0 mb-1 flex items-center gap-1.5 text-xs leading-4 font-normal text-muted-foreground"
              id={`${uid}-ask`}
            >
              Asks you first
              <span
                data-slot="autonomy-dial-count"
                className="grid h-4 min-w-4 place-items-center overflow-hidden rounded-[4px] border border-border/70 bg-card px-1 text-[10px] leading-4 font-medium text-muted-foreground tabular-nums shadow-xs forced-colors:border-[CanvasText]"
              >
                <Roll value={ask.length} />
              </span>
            </h4>
            <ul data-slot="autonomy-dial-list" className="m-0 grid list-none grid-cols-1 p-0">
              {ask.map((a) => row(a, true))}
              {ask.length === 0 && (
                <li
                  data-slot="autonomy-dial-empty"
                  className="my-0.5 flex min-h-[30px] items-center justify-center rounded-sm bg-muted/50 px-2.5 py-1.5 text-center text-xs leading-4 text-muted-foreground"
                >
                  The agent runs everything itself
                </li>
              )}
            </ul>
          </section>
        </div>
      </div>

      <span className="sr-only" aria-live="polite">
        {`${current.label}: ${own.length} on its own, ${ask.length} ask first`}
      </span>
    </div>
  );
}
