"use client";

import { nonNegativeNumber as num } from "../internal/values";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cancelMotionFrame, scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { isReducedMotion as reduced } from "../internal/reduced-motion";

/*
 * Guardrail Funnel – the deterministic guardrails an agent's traffic passes through, in a single self-contained file.
 *   · every stage a fixed row: its icon and name, how many it stopped or changed, how many got through and the share still in
 *   · in the middle a funnel of soft bands, each as wide as what reached its stage – the part it stopped at its ends
 *     in the stage's color, what it changed as a band in the middle – joined to the next by a faint taper
 *   · a slow sheen runs down the bands, one after another
 *   · click or focus a stage and cards below show what it caught – the masked snippet, the rule that fired, and
 *     Allow or Override where a person can step in; for the first and last stage what they are made of instead –
 *     where requests came from, how answers got through – each with a thin bar of its share
 */

export type GuardrailTone =
  | "gray"
  | "blue"
  | "pink"
  | "red"
  | "purple"
  | "orange"
  | "amber"
  | "green"
  | "teal";
export type GuardrailIcon = "requests" | "input" | "pii" | "tool" | "output" | "delivered";
export type GuardrailExample = {
  id: string;
  /** What was caught – the prompt, the tool call, the answer */
  text: string;
  /** The part that tripped the rule – highlighted in the text */
  match?: string;
  /** What the match became, e.g. "[EMAIL]" or "j•••@acme.com" – shown in its place, so the original never shows */
  replace?: string;
  /** The rule that fired */
  rule?: string;
  /** When – "2m ago" */
  at?: string;
  /** Draw the text as code – a tool call */
  code?: boolean;
  /** A logo for the card – the tool a blocked call wanted, drawn at 14px on a white tile. Use it sparingly */
  logo?: ReactNode;
  /** A button a person can use to step in – "Allow once", "Override" (needs onAction) */
  action?: string;
  /** Once someone stepped in – "Allowed by you"; replaces the button */
  resolved?: string;
};
export type GuardrailPart = {
  id: string;
  /** What this part is – "Slack", "Delivered unchanged" */
  label: string;
  value: number;
  /** A short note after it – "#support, #billing" */
  note?: string;
};
export type GuardrailStage = {
  id: string;
  label: string;
  /** What it checks – "Prompt injection, jailbreak"; shows beside the stage's name over its catches */
  hint?: string;
  /** How many got through it */
  passed: number;
  /** How many it stopped */
  blocked?: number;
  /** How many it let through changed, e.g. redacted */
  changed?: number;
  /** What a stop is called here – "blocked" (default), "denied", "rejected" */
  verb?: string;
  /** What a change is called – "redacted" (default) */
  changedVerb?: string;
  /** Its color – the ends of its band, its icon and its highlights (default by position) */
  tone?: GuardrailTone;
  /** The glyph before its name (default by position: requests, input, pii, tool, output, delivered) */
  icon?: GuardrailIcon;
  /** What it caught – the newest first; up to three cards show */
  examples?: GuardrailExample[];
  /**
   * What it is made of, when there is nothing caught to show – where requests came from on the first stage, how answers
   * got through on the last; up to three rows, each with a thin bar of its share of the stage
   */
  parts?: GuardrailPart[];
};
export type GuardrailFunnelProps = {
  stages: GuardrailStage[];
  title?: string;
  /** The agent whose traffic it is – a tag with its pixel mark beside the title */
  agent?: string;
  /** The ranges to switch between – e.g. ["1h", "24h", "7d"] */
  ranges?: string[];
  range?: string;
  onRangeChange?: (range: string) => void;
  /** Counting as it happens – a live dot in the bar, and the agent's mark twinkles */
  live?: boolean;
  /** The stage whose catches show first (default the first that caught something) */
  defaultStage?: string;
  /** Called when a stage is picked – by click or Enter */
  onStageChange?: (id: string) => void;
  /** Called when someone uses a card's button – Allow once, Override */
  onAction?: (stageId: string, exampleId: string) => void;
  className?: string;
};

/* ---------- Helpers ---------- */

/** 840 · 12,480 · 1.2M · 3.4B */
const fmt = (n: number) => {
  const v = Math.round(num(n));
  if (v < 1_000_000) return v.toLocaleString("en-US");
  if (v < 1e9) return `${(v / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
  if (v < 1e12) return `${(v / 1e9).toFixed(1).replace(/\.0$/, "")}B`;
  return `${Math.min(999, v / 1e12)
    .toFixed(1)
    .replace(/\.0$/, "")}T${v >= 1e15 ? "+" : ""}`;
};

/** 100% · 97.6% · 0.4% · <0.1% */
const pct = (share: number) => {
  const p = Math.min(1, num(share)) * 100;
  if (p >= 99.95) return "100%";
  if (p > 0 && p < 0.05) return "<0.1%";
  return `${p.toFixed(1).replace(/\.0$/, "")}%`;
};

const TONES: GuardrailTone[] = ["blue", "pink", "purple", "orange", "amber", "green"];
const ALL_TONES: GuardrailTone[] = [
  "gray",
  "blue",
  "pink",
  "red",
  "purple",
  "orange",
  "amber",
  "green",
  "teal",
];
const ICONS: GuardrailIcon[] = ["requests", "input", "pii", "tool", "output", "delivered"];

const TONE_COLOR: Record<GuardrailTone, string> = {
  gray: "var(--muted-foreground)",
  blue: "var(--info)",
  pink: "var(--ui-pink)",
  red: "var(--destructive)",
  purple: "var(--chart-5)",
  orange: "var(--chart-1)",
  amber: "var(--chart-4)",
  green: "var(--success)",
  teal: "var(--ui-teal)",
};

/** A number that eases to its new value instead of jumping */
function Roll({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const cur = useRef(value);
  useEffect(() => {
    if (reduced() || typeof window === "undefined" || cur.current === value) {
      cur.current = value;
      setShown(value);
      return;
    }
    const from = cur.current;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 500);
      cur.current = from + (value - from) * (1 - Math.pow(1 - p, 3));
      setShown(cur.current);
      if (p < 1) raf = scheduleMotionFrame(tick);
    };
    raf = scheduleMotionFrame(tick);
    return () => cancelMotionFrame(raf);
  }, [value]);
  return <>{format(shown)}</>;
}

function Mark({ id, busy }: { id: string; busy?: boolean }) {
  return (
    <span
      data-slot="guardrail-funnel-mark"
      className="grid flex-none [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px] [place-content:center] size-4"
      data-busy={busy ? "" : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] [background:color-mix(in_srgb,var(--info)_85%,transparent)]",
            on ? "opacity-100" : "opacity-0",
            busy && on && "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]",
          )}
          style={{
            animationDelay: `${WAVE[i]}ms`,
          }}
        />
      ))}
    </span>
  );
}

/** One slow sheen at a time, running down the funnel band by band */
function FunnelSheen({
  x,
  y,
  width,
  height,
  fill,
  run,
  index,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  run: number;
  index: number;
}) {
  const ref = useRef<SVGRectElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || !Number.isFinite(run) || run <= 0 || typeof el.animate !== "function")
      return;
    const anim = el.animate(
      [
        { transform: "translateX(0px)" },
        { transform: `translateX(${run}px)`, offset: 0.4 },
        { transform: `translateX(${run}px)` },
      ],
      {
        duration: 5400,
        delay: index * 180 + 800,
        easing: "ease-in-out",
        iterations: Infinity,
        fill: "both",
      },
    );
    return () => anim.cancel();
  }, [run, index]);
  return (
    <rect
      ref={ref}
      className="transition-none motion-reduce:hidden"
      x={x}
      y={y}
      width={width}
      height={height}
      fill={fill}
    />
  );
}

/** A stage's glyph – Hugeicons Free (MIT, © Hugeicons, hugeicons.com), rounded 1.5px strokes on a 24 grid */
const GLYPHS: Record<GuardrailIcon, ReactNode> = {
  requests: (
    <>
      <path d="M7 2.5C5.59269 2.66536 4.62427 3.01488 3.89124 3.75363C2.5 5.15575 2.5 7.41242 2.5 11.9258C2.5 16.4391 2.5 18.6958 3.89124 20.0979C5.28249 21.5 7.52166 21.5 12 21.5C16.4783 21.5 18.7175 21.5 20.1088 20.0979C21.5 18.6958 21.5 16.4391 21.5 11.9258C21.5 7.41242 21.5 5.15575 20.1088 3.75363C19.3757 3.01488 18.4073 2.66536 17 2.5" />
      <path d="M9.5 8C9.99153 8.5057 11.2998 10.5 12 10.5M14.5 8C14.0085 8.5057 12.7002 10.5 12 10.5M12 10.5V2.5" />
      <path d="M21.5 13.5H16.5743C15.7322 13.5 15.0706 14.2036 14.6995 14.9472C14.2963 15.7551 13.4889 16.5 12 16.5C10.5111 16.5 9.70373 15.7551 9.30054 14.9472C8.92942 14.2036 8.26777 13.5 7.42566 13.5H2.5" />
    </>
  ),
  input: (
    <>
      <path d="M18.7088 3.49534C16.8165 2.55382 14.5009 2 12 2C9.4991 2 7.1835 2.55382 5.29116 3.49534C4.36318 3.95706 3.89919 4.18792 3.4496 4.91378C3 5.63965 3 6.34248 3 7.74814V11.2371C3 16.9205 7.54236 20.0804 10.173 21.4338C10.9067 21.8113 11.2735 22 12 22C12.7265 22 13.0933 21.8113 13.8269 21.4338C16.4576 20.0804 21 16.9205 21 11.2371L21 7.74814C21 6.34249 21 5.63966 20.5504 4.91378C20.1008 4.18791 19.6368 3.95706 18.7088 3.49534Z" />
      <path d="M9 11.5C9 11.5 10.4079 11.7519 11 13.5C11 13.5 12.5 10.5 15 9.5" />
    </>
  ),
  pii: (
    <>
      <path d="M19.439 15.439C20.3636 14.5212 21.0775 13.6091 21.544 12.955C21.848 12.5287 22 12.3155 22 12C22 11.6845 21.848 11.4713 21.544 11.045C20.1779 9.12944 16.6892 5 12 5C11.0922 5 10.2294 5.15476 9.41827 5.41827M6.74742 6.74742C4.73118 8.1072 3.24215 9.94266 2.45604 11.045C2.15201 11.4713 2 11.6845 2 12C2 12.3155 2.15201 12.5287 2.45604 12.955C3.8221 14.8706 7.31078 19 12 19C13.9908 19 15.7651 18.2557 17.2526 17.2526" />
      <path d="M9.85786 10C9.32783 10.53 9 11.2623 9 12.0711C9 13.6887 10.3113 15 11.9289 15C12.7377 15 13.47 14.6722 14 14.1421" />
      <path d="M3 3L21 21" />
    </>
  ),
  tool: (
    <>
      <path d="M20.3584 13.3567C19.1689 14.546 16.9308 14.4998 13.4992 14.4998C11.2914 14.4998 9.50138 12.7071 9.50024 10.4993C9.50024 7.07001 9.454 4.83065 10.6435 3.64138C11.8329 2.45212 12.3583 2.50027 17.6274 2.50027C18.1366 2.49809 18.3929 3.11389 18.0329 3.47394L15.3199 6.18714C14.6313 6.87582 14.6294 7.99233 15.3181 8.68092C16.0068 9.36952 17.1234 9.36959 17.8122 8.68109L20.5259 5.96855C20.886 5.60859 21.5019 5.86483 21.4997 6.37395C21.4997 11.6422 21.5479 12.1675 20.3584 13.3567Z" />
      <path d="M13.5 14.5L7.32842 20.6716C6.22386 21.7761 4.433 21.7761 3.32843 20.6716C2.22386 19.567 2.22386 17.7761 3.32843 16.6716L9.5 10.5" />
      <path d="M5.50896 18.5H5.5" />
    </>
  ),
  output: (
    <>
      <path d="M6.09881 19.5C4.7987 19.3721 3.82475 18.9816 3.17157 18.3284C2 17.1569 2 15.2712 2 11.5V11C2 7.22876 2 5.34315 3.17157 4.17157C4.34315 3 6.22876 3 10 3H11.5M6.5 18C6.29454 19.0019 5.37769 21.1665 6.31569 21.8651C6.806 22.2218 7.58729 21.8408 9.14987 21.0789C10.2465 20.5441 11.3562 19.9309 12.5546 19.655C12.9931 19.5551 13.4395 19.5125 14 19.5C17.7712 19.5 19.6569 19.5 20.8284 18.3284C21.947 17.2098 21.9976 15.4403 21.9999 12" />
      <path d="M8 14H14M8 9H11" />
      <path d="M15.2 3.2L20.8 8.8M22 6C22 3.79086 20.2091 2 18 2C15.7909 2 14 3.79086 14 6C14 8.20914 15.7909 10 18 10C20.2091 10 22 8.20914 22 6Z" />
    </>
  ),
  delivered: (
    <>
      <path d="M22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12Z" />
      <path d="M8 12.5L10.5 15L16 9" />
    </>
  ),
};

const Glyph = ({ name }: { name: GuardrailIcon }) => (
  <svg
    className="block size-3.5"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {GLYPHS[name] ?? GLYPHS.input}
  </svg>
);

/** A check – Hugeicons Free (MIT, © Hugeicons, hugeicons.com) */
const Check = () => (
  <svg
    className="block flex-none size-[13px] text-success"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 14L8.5 17.5L19 6.5" />
  </svg>
);

/** A caught snippet: the part that tripped the rule highlighted, and moved into view when the text is long */
function Snippet({ ex }: { ex: GuardrailExample }) {
  const text = String(ex.text ?? "");
  const match = typeof ex.match === "string" ? ex.match : "";
  const at = match ? text.indexOf(match) : -1;
  if (at < 0) return <>{text || "—"}</>;
  // A long lead-in is cut to the last few words before the match, so the match stays in view
  const cut = at > 28 ? text.indexOf(" ", at - 22) : -1;
  const lead =
    cut >= 0 && cut < at
      ? `…${text.slice(cut + 1, at)}`
      : at > 28
        ? `…${text.slice(at - 16, at)}`
        : text.slice(0, at);
  const shown = typeof ex.replace === "string" && ex.replace ? ex.replace : match;
  return (
    <>
      {lead}
      <mark
        className={cn(
          "px-[3px] py-px rounded-[4px] [background:color-mix(in_srgb,var(--gdfc-c)_14%,transparent)] [color:color-mix(in_srgb,var(--gdfc-c)_55%,var(--foreground))]",
          ex.replace && "font-mono text-[0.92em] tracking-[0.02em]",
        )}
        data-masked={ex.replace ? "" : undefined}
      >
        {shown}
      </mark>
      {text.slice(at + match.length)}
    </>
  );
}

/** Row, band and card sizes – every row the same height, so nothing moves when the numbers change */
const ROW = 40;
const BAND = 16;
const CARD = 48;
const EXAMPLES = 3;

/* ---------- Component ---------- */

export function GuardrailFunnel({
  stages: list,
  title = "Guardrails",
  agent,
  ranges,
  range,
  onRangeChange,
  live,
  defaultStage,
  onStageChange,
  onAction,
  className,
}: GuardrailFunnelProps) {
  const uid = useId();
  const gid = `gdfc${uid.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const label = `${gid}-t`;
  const panelId = `${gid}-p`;

  // Stages: an id each, once
  const stages = (Array.isArray(list) ? list : [])
    .filter(
      (s, i, all) =>
        s && typeof s.id === "string" && s.id && all.findIndex((x) => x?.id === s.id) === i,
    )
    .map((s, i, all) => {
      const passed = num(s.passed);
      const blocked = num(s.blocked);
      const last = i === all.length - 1 && all.length > 1;
      return {
        ...s,
        label: (typeof s.label === "string" && s.label.trim()) || `Stage ${i + 1}`,
        passed,
        blocked,
        changed: Math.min(num(s.changed), passed),
        into: passed + blocked,
        tone: (s.tone && ALL_TONES.includes(s.tone)
          ? s.tone
          : last
            ? "green"
            : TONES[Math.min(i, TONES.length - 2)]) as GuardrailTone,
        icon: (s.icon && s.icon in GLYPHS
          ? s.icon
          : last
            ? "delivered"
            : ICONS[Math.min(i, ICONS.length - 2)]) as GuardrailIcon,
        examples: (Array.isArray(s.examples) ? s.examples : []).filter(
          (e, j, ex) => e && typeof e.id === "string" && ex.findIndex((x) => x?.id === e.id) === j,
        ),
        parts: (Array.isArray(s.parts) ? s.parts : []).filter(
          (e, j, ps) => e && typeof e.id === "string" && ps.findIndex((x) => x?.id === e.id) === j,
        ),
      };
    });
  type Stage = (typeof stages)[number];
  const total = stages[0]?.into ?? 0;
  const widest = Math.max(1, ...stages.map((s) => s.into));
  /**
   * A share of the widest stage as a width, 0–1 – squared, so a drop of a few percent still shows as a step (the order
   * stays true, the numbers beside it carry the exact values) – and never thinner than a sliver when there is something
   */
  const w = (n: number) => (n > 0 ? Math.max(0.03, Math.pow(n / widest, 2)) : 0);

  /* ----- Picking a stage: a click or Enter pins it; focus by keyboard shows it until you move on ----- */
  const firstCaught =
    stages.find((s) => s.examples.length > 0 && (s.blocked > 0 || s.changed > 0))?.id ??
    stages.find((s) => s.examples.length > 0)?.id;
  const [pinned, setPinned] = useState<string | null>(null);
  const [keyed, setKeyed] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const has = (id: string | null) => !!id && stages.some((s) => s.id === id);
  const pinnedId = has(pinned)
    ? pinned
    : has(defaultStage ?? null)
      ? defaultStage!
      : (firstCaught ?? stages[0]?.id ?? null);
  const shownId = has(keyed) ? keyed : pinnedId;
  const shown = stages.find((s) => s.id === shownId);
  const current = has(focusId) ? focusId : pinnedId;
  const els = useRef(new Map<string, HTMLElement>());
  const pin = (id: string) => {
    setPinned(id);
    onStageChange?.(id);
  };
  const onKey = (e: KeyboardEvent<HTMLElement>, i: number) => {
    const go = (j: number) => {
      const next = stages[Math.max(0, Math.min(stages.length - 1, j))];
      if (!next) return;
      setFocusId(next.id);
      setKeyed(next.id);
      els.current.get(next.id)?.focus();
    };
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(stages.length - 1);
    else if (e.key === "Enter" || e.key === " ") {
      pin(stages[i].id);
      setKeyed(null);
    } else if (e.key === "Escape" && keyed) setKeyed(null);
    else return;
    e.preventDefault();
  };

  /* ----- The range switch: a radio group, arrows move along it ----- */
  const rangeList = (Array.isArray(ranges) ? ranges : []).filter(
    (r, i, all) => typeof r === "string" && r && all.indexOf(r) === i,
  );
  const rangeRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const onRangeKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const d =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? -1
          : 0;
    if (!d) return;
    e.preventDefault();
    const j = (i + d + rangeList.length) % rangeList.length;
    onRangeChange?.(rangeList[j]);
    rangeRefs.current[j]?.focus();
  };

  /* ----- The funnel's size: measured in layout pixels (right also under CSS zoom), so it is drawn in real pixels ----- */
  const funnelRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(0);
  useLayoutEffect(() => {
    const el = funnelRef.current;
    if (!el) return;
    const measure = () => setW(el.offsetWidth);
    measure();
    if (typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [stages.length > 0]);

  const cx = W / 2;
  const H = stages.length * ROW;
  const half = (n: number) => (W / 2) * w(n);
  const yC = (i: number) => i * ROW + ROW / 2;
  const share = (s: Stage) => (total > 0 ? s.passed / total : 0);
  const verb = (s: Stage) => s.verb || "blocked";

  return (
    <section
      data-slot="guardrail-funnel"
      className={cn(
        "@container/gdf relative box-border grid w-full min-w-0 pt-3.5 px-4 pb-4 rounded-[10px] bg-card shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_rgb(0_0_0/0.4)] font-sans text-[13px] font-normal leading-5 text-left text-muted-foreground antialiased forced-colors:border forced-colors:border-[CanvasText]",
        className,
      )}
      aria-labelledby={label}
    >
      <header
        data-slot="guardrail-funnel-bar"
        className="flex items-center gap-2 min-w-0 min-h-6 mb-2.5"
      >
        <span
          className="flex-[0_1_auto] min-w-0 truncate font-medium text-foreground"
          id={label}
          dir="auto"
        >
          {title || "Guardrails"}
        </span>
        {agent && (
          <span
            data-slot="guardrail-funnel-agent"
            className="inline-flex flex-[0_1_auto] items-center gap-1 min-w-0 max-w-[46%] h-5 pr-[7px] pl-[3px] @max-[420px]/gdf:pr-[3px] rounded-sm bg-foreground/[0.04] dark:bg-foreground/[0.06] text-[11px] font-medium leading-5 text-muted-foreground"
            dir="auto"
            title={agent}
          >
            <Mark id={agent} busy={live} />
            <span className="min-w-0 truncate @max-[420px]/gdf:hidden">{agent}</span>
          </span>
        )}
        <span className="flex flex-none items-center gap-2.5 ml-auto">
          {live && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium leading-4 text-muted-foreground">
              <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
              <span className="@max-[420px]/gdf:hidden">Live</span>
            </span>
          )}
          {rangeList.length > 1 && (
            <span className="inline-flex gap-0.5" role="radiogroup" aria-label="Time range">
              {rangeList.map((r, i) => {
                const on = r === range || (!rangeList.includes(range ?? "") && i === 0);
                return (
                  <ControlButton
                    key={r}
                    ref={(el) => {
                      rangeRefs.current[i] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    tabIndex={on ? 0 : -1}
                    data-slot="guardrail-funnel-range"
                    className="h-[22px] [@media(pointer:coarse)]:min-h-8 px-[7px] py-0 border-0 rounded-sm bg-transparent [font-family:inherit] text-[11px] font-medium leading-[22px] text-muted-foreground hover:text-foreground aria-checked:bg-foreground/[0.06] dark:aria-checked:bg-foreground/[0.1] aria-checked:text-foreground cursor-pointer transition-[background-color,color] duration-150 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
                    onClick={() => onRangeChange?.(r)}
                    onKeyDown={(e) => onRangeKey(e, i)}
                  >
                    {r}
                  </ControlButton>
                );
              })}
            </span>
          )}
        </span>
      </header>
      {stages.length === 0 ? (
        <div
          data-slot="guardrail-funnel-empty"
          className="grid place-items-center h-[132px] text-muted-foreground"
        >
          No guardrails yet
        </div>
      ) : (
        <div
          data-slot="guardrail-funnel-stages"
          className="relative grid grid-cols-[minmax(0,1fr)_minmax(120px,1.15fr)_76px] @max-[420px]/gdf:grid-cols-[minmax(0,1fr)_minmax(72px,0.7fr)_64px] -mx-2 my-0"
          style={{
            gridTemplateRows: `repeat(${stages.length}, ${ROW}px)`,
          }}
        >
          <ul
            className="grid grid-cols-subgrid grid-rows-subgrid col-span-full row-span-full m-0 p-0 list-none"
            role="listbox"
            aria-label="Guardrail stages"
            aria-orientation="vertical"
          >
            {stages.map((s, i) => (
              <li
                key={s.id}
                ref={(el) => {
                  if (el) els.current.set(s.id, el);
                  else els.current.delete(s.id);
                }}
                data-slot="guardrail-funnel-row"
                role="option"
                aria-selected={s.id === shownId}
                aria-controls={panelId}
                aria-description={`${s.label}${s.hint ? `, ${s.hint}` : ""}: ${fmt(s.passed)} through${s.blocked ? `, ${fmt(s.blocked)} ${verb(s)} (${pct(s.blocked / s.into)})` : ""}${s.changed ? `, ${fmt(s.changed)} ${s.changedVerb || "redacted"}` : ""}, ${pct(share(s))} of all requests`}
                tabIndex={s.id === current ? 0 : -1}
                className="relative grid grid-cols-subgrid col-span-full items-center min-w-0 px-2 py-0 rounded-md outline-none cursor-pointer transition-colors duration-150 motion-reduce:transition-none hover:bg-foreground/[0.03] data-[on]:bg-foreground/[0.045] dark:hover:bg-foreground/[0.04] dark:data-[on]:bg-foreground/[0.07] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                data-on={s.id === shownId ? "" : undefined}
                style={
                  {
                    "--gdfc-c": TONE_COLOR[s.tone],
                  } as CSSProperties
                }
                onClick={() => {
                  setFocusId(s.id);
                  setKeyed(null);
                  pin(s.id);
                }}
                onFocus={(ev) => {
                  setFocusId(s.id);
                  if (ev.currentTarget.matches(":focus-visible")) setKeyed(s.id);
                }}
                onBlur={() => setKeyed(null)}
                onKeyDown={(ev) => onKey(ev, i)}
              >
                <span className="grid min-w-0 pr-3">
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span className="grid flex-none place-items-center w-3.5 h-4 [color:var(--gdfc-c)]">
                      <Glyph name={s.icon} />
                    </span>
                    <span
                      className="min-w-0 truncate text-[12px] leading-4 text-foreground"
                      dir="auto"
                      title={s.label}
                    >
                      {s.label}
                    </span>
                  </span>
                  <span
                    className="min-w-0 pl-5 truncate text-[11px] leading-[15px] text-muted-foreground tabular-nums"
                    dir="auto"
                  >
                    {s.blocked > 0 ? (
                      <Roll value={s.blocked} format={(n) => `${fmt(n)} ${verb(s)}`} />
                    ) : s.changed > 0 ? (
                      <Roll
                        value={s.changed}
                        format={(n) => `${fmt(n)} ${s.changedVerb || "redacted"}`}
                      />
                    ) : i === 0 ? (
                      "Came in"
                    ) : i === stages.length - 1 ? (
                      "Reached the user"
                    ) : (
                      `0 ${verb(s)}`
                    )}
                  </span>
                </span>
                <span aria-hidden="true" />
                <span className="grid justify-items-end min-w-0">
                  <span className="max-w-full truncate text-[12px] font-medium leading-4 text-foreground tabular-nums">
                    <Roll value={s.passed} format={fmt} />
                  </span>
                  <span className="text-[11px] leading-[15px] text-muted-foreground tabular-nums">
                    {pct(share(s))}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <div
            ref={funnelRef}
            data-slot="guardrail-funnel-canvas"
            className="relative col-start-2 row-span-full min-w-0 pointer-events-none"
            aria-hidden="true"
          >
            {W > 0 && (
              <svg
                data-slot="guardrail-funnel-svg"
                className="absolute inset-0 block overflow-visible"
                width={W}
                height={H}
                viewBox={`0 0 ${W} ${H}`}
              >
                <defs>
                  <linearGradient id={`${gid}-core`} x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0"
                      className="[stop-color:color-mix(in_srgb,var(--info)_17%,var(--card))]"
                    />
                    <stop
                      offset="1"
                      className="[stop-color:color-mix(in_srgb,var(--info)_8%,var(--card))]"
                    />
                  </linearGradient>
                  <linearGradient id={`${gid}-sheen`} x1="0" y1="0" x2="1" y2="0">
                    <stop
                      offset="0"
                      className="[stop-color:rgba(255,255,255,0.85)] dark:[stop-color:rgba(255,255,255,0.16)]"
                      stopOpacity="0"
                    />
                    <stop
                      offset="0.5"
                      className="[stop-color:rgba(255,255,255,0.85)] dark:[stop-color:rgba(255,255,255,0.16)]"
                    />
                    <stop
                      offset="1"
                      className="[stop-color:rgba(255,255,255,0.85)] dark:[stop-color:rgba(255,255,255,0.16)]"
                      stopOpacity="0"
                    />
                  </linearGradient>
                  {stages.map((s, i) => {
                    const o = half(s.into);
                    return (
                      <clipPath key={s.id} id={`${gid}-c${i}`}>
                        <rect x={cx - o} y={yC(i) - BAND / 2} width={o * 2} height={BAND} rx={5} />
                      </clipPath>
                    );
                  })}
                </defs>
                {stages.slice(0, -1).map((s, i) => {
                  const a = half(s.passed);
                  const b = half(stages[i + 1].into);
                  const t = yC(i) + BAND / 2;
                  const u = yC(i + 1) - BAND / 2;
                  const m = (t + u) / 2;
                  const d = `M${cx - a} ${t}C${cx - a} ${m} ${cx - b} ${m} ${cx - b} ${u}H${cx + b}C${cx + b} ${m} ${cx + a} ${m} ${cx + a} ${t}Z`;
                  return (
                    <path
                      key={s.id}
                      className="fill-info [fill-opacity:0.035] transition-[d] duration-[600ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none"
                      d={d}
                      style={
                        {
                          d: `path("${d}")`,
                        } as CSSProperties
                      }
                    />
                  );
                })}
                {stages.map((s, i) => {
                  const o = half(s.into);
                  const n = half(s.passed);
                  const c = s.passed > 0 ? n * (s.changed / s.passed) : 0;
                  const y = yC(i) - BAND / 2;
                  const last = i === stages.length - 1 && stages.length > 1;
                  const sw = Math.max(24, o * 0.7);
                  const rect = (x: number, width: number) => ({
                    x,
                    width,
                    style: {
                      x: `${x}px`,
                      width: `${width}px`,
                    } as CSSProperties,
                  });
                  return (
                    <g
                      key={s.id}
                      className="[transform-box:fill-box] [transform-origin:center] motion-safe:animate-[fade-in_800ms_cubic-bezier(0.32,0.72,0.24,1)_both]"
                      style={
                        {
                          "--gdfc-c": TONE_COLOR[s.tone],
                          animationDelay: `${i * 70}ms`,
                        } as CSSProperties
                      }
                    >
                      {o > n + 0.5 && (
                        <rect
                          className="[fill:color-mix(in_srgb,var(--gdfc-c)_16%,var(--card))] [stroke:color-mix(in_srgb,var(--gdfc-c)_45%,transparent)] [stroke-width:0.5] transition-[x,width] duration-[600ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none"
                          y={y}
                          height={BAND}
                          rx={5}
                          {...rect(cx - o, o * 2)}
                        />
                      )}
                      {n > 0 && (
                        <rect
                          className={cn(
                            "[stroke-width:0.5] transition-[x,width] duration-[600ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                            last
                              ? "[fill:color-mix(in_srgb,var(--gdfc-c)_16%,var(--card))] [stroke:color-mix(in_srgb,var(--gdfc-c)_45%,transparent)]"
                              : "[stroke:color-mix(in_srgb,var(--info)_32%,transparent)]",
                          )}
                          data-last={last ? "" : undefined}
                          y={y}
                          height={BAND}
                          rx={5}
                          fill={last ? undefined : `url(#${gid}-core)`}
                          {...rect(cx - n, n * 2)}
                        />
                      )}
                      {c > 0.5 && (
                        <rect
                          className="[fill:color-mix(in_srgb,var(--gdfc-c)_22%,transparent)] [stroke:color-mix(in_srgb,var(--gdfc-c)_50%,transparent)] [stroke-width:0.5] transition-[x,width] duration-[600ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none"
                          y={y + 3}
                          height={BAND - 6}
                          rx={3}
                          {...rect(cx - c, c * 2)}
                        />
                      )}
                      {o > 0 && (
                        <g clipPath={`url(#${gid}-c${i})`}>
                          <FunnelSheen
                            x={cx - o - sw}
                            y={y}
                            width={sw}
                            height={BAND}
                            fill={`url(#${gid}-sheen)`}
                            run={o * 2 + sw}
                            index={i}
                          />
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>
            )}
          </div>
        </div>
      )}
      {shown && (
        <div
          data-slot="guardrail-funnel-panel"
          className="grid gap-2.5 min-w-0 mt-2.5 pt-3 border-t border-border/60"
          id={panelId}
          role="region"
          aria-label={`Caught at ${shown.label}`}
          aria-live="polite"
          style={
            {
              "--gdfc-c": TONE_COLOR[shown.tone],
            } as CSSProperties
          }
        >
          <div className="flex items-baseline gap-2 min-w-0 h-5">
            <span
              className="flex-none max-w-[50%] truncate font-medium text-foreground"
              dir="auto"
              title={shown.label}
            >
              {shown.label}
            </span>
            {shown.hint && (
              <span
                className="flex-[0_1_auto] min-w-0 truncate text-[11px] leading-4 text-muted-foreground @max-[420px]/gdf:hidden"
                dir="auto"
              >
                {shown.hint}
              </span>
            )}
          </div>
          <ul
            data-slot="guardrail-funnel-examples"
            className="grid auto-rows-[48px] gap-1.5 content-start -mx-0.5 my-0 px-0.5 py-0 list-none"
            style={{
              height: EXAMPLES * CARD + (EXAMPLES - 1) * 6,
            }}
          >
            {shown.examples.length === 0 && shown.parts.length > 0 ? (
              shown.parts.slice(0, EXAMPLES).map((p) => {
                const whole = shown.passed || shown.parts.reduce((n, x) => n + num(x.value), 0);
                const part = whole > 0 ? Math.min(1, num(p.value) / whole) : 0;
                return (
                  <li
                    key={`${shown.id}-${p.id}`}
                    data-slot="guardrail-funnel-part"
                    className="grid content-center gap-[7px] min-w-0 px-3 py-0 rounded-[9px] bg-card dark:bg-white/[0.03] shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_rgb(0_0_0/0.4)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[240ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
                  >
                    <span className="flex items-baseline gap-1.5 min-w-0 text-[12px] leading-4">
                      <span
                        className="flex-[0_1_auto] min-w-0 truncate text-foreground"
                        dir="auto"
                        title={p.label}
                      >
                        {(typeof p.label === "string" && p.label.trim()) || "—"}
                      </span>
                      {p.note && (
                        <span
                          className="flex-[0_1_auto] min-w-0 truncate text-[11px] text-muted-foreground @max-[420px]/gdf:hidden"
                          dir="auto"
                        >
                          {p.note}
                        </span>
                      )}
                      <span className="flex-none ml-auto font-medium text-foreground tabular-nums">
                        <Roll value={num(p.value)} format={fmt} />
                      </span>
                      <span className="flex-none min-w-[38px] text-[11px] text-right text-muted-foreground tabular-nums">
                        {pct(part)}
                      </span>
                    </span>
                    <span
                      className="block h-1 overflow-hidden rounded-[2px] bg-foreground/[0.025] dark:bg-white/[0.03] shadow-[inset_0_0_0_0.5px_var(--border)]"
                      aria-hidden="true"
                    >
                      <span
                        className="block h-full rounded-[inherit] [background:color-mix(in_srgb,var(--gdfc-c)_45%,var(--card))] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,var(--gdfc-c)_60%,transparent)] transition-[width] duration-[600ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none motion-safe:animate-[clip-reveal_700ms_cubic-bezier(0.32,0.72,0.24,1)_both]"
                        style={{
                          width: `${part * 100}%`,
                        }}
                      />
                    </span>
                  </li>
                );
              })
            ) : shown.examples.length === 0 ? (
              <li
                data-slot="guardrail-funnel-none"
                className="row-[1/span_3] grid place-items-center h-full rounded-[9px] bg-foreground/[0.025] dark:bg-white/[0.03] shadow-[inset_0_0_0_0.5px_var(--border)] text-[12px] text-center text-muted-foreground"
              >
                {shown.blocked > 0 || shown.changed > 0
                  ? "No examples kept for this range"
                  : (shown === stages[0] || shown === stages[stages.length - 1]) &&
                      stages.some((x) => x.blocked > 0 || x.changed > 0 || x.examples.length > 0)
                    ? "Pick a check to see what it caught"
                    : "Nothing caught in this range"}
              </li>
            ) : (
              shown.examples.slice(0, EXAMPLES).map((ex) => (
                <li
                  key={`${shown.id}-${ex.id}`}
                  data-slot="guardrail-funnel-example"
                  className="flex items-center gap-2.5 @max-[420px]/gdf:gap-2 min-w-0 px-3 py-0 rounded-[9px] bg-card dark:bg-white/[0.03] shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_rgb(0_0_0/0.4)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[240ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
                >
                  {ex.logo && (
                    <span
                      className="grid flex-none place-items-center size-[22px] overflow-hidden rounded-sm bg-white text-neutral-900 shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.1)] dark:shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.2)] [&>*]:max-w-3.5 [&>*]:max-h-3.5 [&>svg]:block [&>svg]:size-[13px]"
                      aria-hidden="true"
                    >
                      {ex.logo}
                    </span>
                  )}
                  <span className="grid flex-[1_1_auto] min-w-0">
                    <span
                      className={cn(
                        "min-w-0 truncate leading-[18px] text-foreground",
                        ex.code ? "font-mono text-[11px]" : "text-[12px]",
                      )}
                      data-code={ex.code ? "" : undefined}
                      dir="auto"
                      title={ex.replace ? undefined : ex.text}
                    >
                      <Snippet ex={ex} />
                    </span>
                    {(ex.rule || ex.at) && (
                      <span className="flex items-center gap-2 min-w-0 h-[15px] text-[11px] leading-[15px] text-muted-foreground">
                        {ex.rule && (
                          <span className="min-w-0 truncate" dir="auto" title={ex.rule}>
                            {ex.rule}
                          </span>
                        )}
                        {ex.at && (
                          <span className="flex-none text-muted-foreground tabular-nums @max-[420px]/gdf:hidden">
                            {ex.at}
                          </span>
                        )}
                      </span>
                    )}
                  </span>
                  {ex.resolved ? (
                    <span className="inline-flex flex-none items-center gap-1 max-w-[34%] text-[11px] font-medium text-muted-foreground">
                      <Check />
                      <span className="truncate" dir="auto">
                        {ex.resolved}
                      </span>
                    </span>
                  ) : ex.action && onAction ? (
                    <ControlButton
                      type="button"
                      data-slot="guardrail-funnel-action"
                      className="flex-none max-w-[42%] h-6 [@media(pointer:coarse)]:min-h-8 px-[9px] py-0 border-0 rounded-sm bg-card dark:bg-white/[0.04] shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_2px_rgb(0_0_0/0.4)] [font-family:inherit] text-[12px] font-medium text-foreground truncate cursor-pointer transition-colors duration-150 motion-reduce:transition-none hover:bg-foreground/[0.03] dark:hover:bg-white/[0.08] [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]"
                      title={ex.action}
                      onClick={() => onAction(shown.id, ex.id)}
                    >
                      {ex.action}
                    </ControlButton>
                  ) : null}
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </section>
  );
}
