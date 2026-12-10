"use client";

import { Input as BaseInput } from "@base-ui/react/input";
import { cva } from "class-variance-authority";
import {
  memo,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { cancelMotionFrame, scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

/*
 * Tool Calls Network – every LLM and tool call of an agent run as rows, in a single self-contained file.
 * Like the Network tab of the browser's developer tools, made for agents: one row per call with its status, its name
 * and logo, the agent that made it, its size and how long it took – and on the right a small waterfall where every
 * call is a bar on the run's timeline, split into its phases.
 *   · bars are tinted by kind – LLM calls indigo, tool calls cyan/teal, failures red; queued time is a thin line,
 *     waiting for the first token is hatched, streaming and tool execution are the full tint
 *   · while the run is live the waterfall follows its leading edge (the last ~36s, framed on the strip), so short
 *     calls stay readable; a finished run shows whole
 *   · the run is live: new calls stream in at the bottom, running bars grow at the "now" edge with a soft sheen,
 *     and the list follows the newest call – scroll up and a small "3 new" pill takes you back down
 *   · the strip on top is the whole run as a histogram – drag across it to look at a stretch of time only;
 *     the rows' waterfall zooms to it
 *   · filter by kind (LLM, tools, errors, retries) or search by name, sort by name, time or size like DevTools
 *   · click a row (or press Enter) and the details slide in from the right – the request and the response as
 *     pretty JSON, the timing phase by phase, and every retry
 * Keyboard: the list is one tab stop – ↑ ↓ Home End move, Enter opens the details, ← → switch their tabs, Esc closes.
 */

export type NetworkCallKind = "llm" | "tool";
export type NetworkCallStatus = "queued" | "running" | "done" | "failed";

export type NetworkAgent = {
  id: string;
  name: string;
  /** The agent's color for its pixel mark – defaults to blue for the first agent, then a palette */
  color?: string;
};

/** An earlier attempt of a call that was retried – the call itself is the last attempt */
export type NetworkAttempt = {
  /** When it started, in ms from the start of the run */
  start: number;
  duration: number;
  /** The status it came back with, e.g. 429 */
  code?: number | string;
  /** What went wrong, e.g. "Too Many Requests – retry after 2s" */
  error?: string;
};

export type NetworkCall = {
  id: string;
  /** What was called – "github.search_code", "claude-opus-5.5" */
  name: string;
  /** A few muted words after the name – "completion", the repo, the query */
  detail?: string;
  kind: NetworkCallKind;
  status: NetworkCallStatus;
  /** The id of the agent that made the call */
  agent: string;
  /** When the call was made, in ms from the start of the run (for a retried call: its last attempt) */
  start: number;
  /** When it ended – leave it out while it runs */
  end?: number;
  /**
   * How the time was spent, in ms. LLM calls: queued → waiting (time to first token) → streaming; tool calls:
   * queued → exec. The last phase is whatever is left of the duration, so a running call grows in it
   */
  phases?: {
    queued?: number;
    waiting?: number;
  };
  /** LLM calls: tokens in and out */
  tokensIn?: number;
  tokensOut?: number;
  /** Tool calls: the size of the response, in bytes */
  bytes?: number;
  /** The status it came back with, e.g. 200 or 401 */
  code?: number | string;
  /** A small logo – the tool's or the model maker's; defaults to the agent's pixel mark for LLM calls */
  icon?: ReactNode;
  /** What was sent and what came back – an object, or a string (JSON strings are pretty-printed) */
  request?: unknown;
  response?: unknown;
  /** What went wrong – shown in the response of a failed call */
  error?: string;
  /** Earlier attempts, oldest first */
  retries?: NetworkAttempt[];
};

export type ToolCallNetworkProps = {
  calls: NetworkCall[];
  agents?: NetworkAgent[];
  /** The clock, in ms from the start of the run – e.g. a faster one for a demo */
  now?: number;
  /** When the run started (epoch ms) – without `now`, the component keeps its own clock from here while it runs */
  startedAt?: number;
  /** Whether the run is still going – defaults to true while any call is queued or running */
  live?: boolean;
  /** Controlled id of the call whose details are open */
  openId?: string | null;
  defaultOpenId?: string | null;
  onOpenChange?: (id: string | null, call?: NetworkCall) => void;
  /** How many rows the list shows before it scrolls (default 12) – the height stays fixed */
  rows?: number;
  /** Names the list for screen readers */
  title?: string;
  className?: string;
};

/* ---------- Helpers ---------- */

type Filter = "all" | "llm" | "tool" | "errors" | "retries";
type SortKey = "start" | "name" | "time" | "size";
type Tab = "request" | "response" | "timing" | "retries";

/** A call, measured against the clock */
type Item = {
  c: NetworkCall;
  i: number;
  /** When it was first tried – the earliest attempt */
  first: number;
  start: number;
  end: number;
  dur: number;
  /** Queued and waiting ms, and the rest – streaming or exec */
  q: number;
  w: number;
  rest: number;
  running: boolean;
  failed: boolean;
  retried: boolean;
  tokens: number;
  /** For sorting by size: bytes, or about four bytes a token */
  size: number;
};

type Who = {
  name: string;
  color?: string;
  busy: boolean;
};

type RowHandlers = {
  click: (id: string) => void;
  focus: (id: string) => void;
  key: (e: KeyboardEvent<HTMLDivElement>, id: string) => void;
  el: (id: string, el: HTMLDivElement | null) => void;
};

type RowProps = {
  it: Item;
  index: number;
  who: Who;
  open: boolean;
  focusable: boolean;
  /** The delay of its entrance – undefined for rows that only scroll into view */
  enter?: number;
  on: {
    current: RowHandlers | null;
  };
};

const SEC = 1000;
const ROW = 28;
const RANGES = [
  10, 15, 20, 30, 45, 60, 90, 120, 150, 180, 240, 300, 450, 600, 900, 1200, 1800, 2700, 3600, 5400,
  7200, 10800, 21600, 43200, 86400,
].map((s) => s * SEC);
const STEPS = [
  1, 2, 5, 10, 15, 20, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 10800, 21600, 43200,
].map((s) => s * SEC);
/** How much of a live run the rows' waterfall shows – the last ~36s */
const FOLLOW = 36 * SEC;

const PALETTE = [
  "var(--ui-violet)",
  "var(--ui-teal)",
  "var(--chart-1)",
  "var(--ui-pink)",
  "var(--ui-cyan)",
];
/** A JSON block longer than this shows its start, with a button for the rest */
const LIMIT = 20_000;

const FILTERS: {
  id: Filter;
  label: string;
}[] = [
  { id: "all", label: "All" },
  { id: "llm", label: "LLM" },
  { id: "tool", label: "Tools" },
  { id: "errors", label: "Errors" },
  { id: "retries", label: "Retries" },
];

const TABS: {
  id: Tab;
  label: string;
}[] = [
  { id: "request", label: "Request" },
  { id: "response", label: "Response" },
  { id: "timing", label: "Timing" },
  { id: "retries", label: "Retries" },
];

const STATUS: Record<NetworkCallStatus, string> = {
  queued: "Queued",
  running: "Running",
  done: "Done",
  failed: "Failed",
};

const LIVE_SHIMMER_CLASS =
  "motion-safe:bg-[linear-gradient(90deg,currentColor_0%,currentColor_38%,color-mix(in_srgb,var(--muted-foreground)_35%,transparent)_50%,currentColor_62%,currentColor_100%)] motion-safe:bg-[position:0_0] motion-safe:bg-[length:300%_100%] motion-safe:bg-clip-text motion-safe:[-webkit-text-fill-color:transparent] motion-safe:animate-[shimmer_1400ms_linear_infinite] motion-reduce:bg-none motion-reduce:[-webkit-text-fill-color:currentColor] forced-colors:bg-none forced-colors:[-webkit-text-fill-color:currentColor]";

const kindTokenClass = (kind: NetworkCallKind, status: NetworkCallStatus) => {
  if (status === "failed") {
    return "[--k-bg:var(--destructive-soft)] [--k-edge:color-mix(in_srgb,var(--destructive)_38%,transparent)] [--k-hatch:color-mix(in_srgb,var(--destructive)_38%,transparent)]";
  }
  if (kind === "llm") {
    return "[--k-bg:color-mix(in_srgb,var(--ui-indigo)_11%,transparent)] dark:[--k-bg:color-mix(in_srgb,var(--ui-indigo)_16%,transparent)] [--k-edge:color-mix(in_srgb,var(--ui-indigo)_32%,transparent)] dark:[--k-edge:color-mix(in_srgb,var(--ui-indigo)_40%,transparent)] [--k-hatch:color-mix(in_srgb,var(--ui-indigo)_22%,transparent)] dark:[--k-hatch:color-mix(in_srgb,var(--ui-indigo)_28%,transparent)]";
  }
  return "[--k-bg:color-mix(in_srgb,var(--ui-cyan)_10%,transparent)] dark:[--k-bg:color-mix(in_srgb,var(--ui-cyan)_14%,transparent)] [--k-edge:color-mix(in_srgb,var(--ui-cyan)_30%,transparent)] dark:[--k-edge:color-mix(in_srgb,var(--ui-cyan)_36%,transparent)] [--k-hatch:color-mix(in_srgb,var(--ui-cyan)_20%,transparent)] dark:[--k-hatch:color-mix(in_srgb,var(--ui-cyan)_25%,transparent)]";
};

const dotVariants = cva("w-1.5 h-1.5 rounded-full", {
  variants: {
    state: {
      done: "bg-foreground/20 dark:bg-foreground/25",
      failed: "bg-destructive",
      retried: "bg-warning",
      queued:
        "bg-transparent shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_27%,transparent)]",
      running:
        "bg-info motion-safe:animate-[pulse-soft_1400ms_ease-in-out_infinite] motion-reduce:animate-none",
    },
  },
  defaultVariants: {
    state: "done",
  },
});

const badgeVariants = cva(
  "inline-flex flex-none items-center h-4 px-[5px] py-0 rounded-[4px] text-[11px] font-medium leading-4 whitespace-nowrap tabular-nums forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      state: {
        failed: "bg-destructive-soft text-destructive",
        retried: "bg-warning-soft text-warning",
        ok: "bg-success-soft text-success",
        neutral: "bg-muted text-muted-foreground",
      },
    },
    defaultVariants: {
      state: "neutral",
    },
  },
);

const pillVariants = cva(
  "inline-flex flex-none items-center gap-[5px] h-5 px-[7px] py-0 rounded-[5px] text-[12px] font-medium leading-4 whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      status: {
        queued: "bg-muted text-muted-foreground",
        running: "bg-info-soft text-info",
        done: "bg-success-soft text-success",
        failed: "bg-destructive-soft text-destructive",
      },
    },
    defaultVariants: {
      status: "queued",
    },
  },
);

const fin = (n: unknown): number | undefined =>
  typeof n === "number" && Number.isFinite(n) ? n : undefined;
const pos = (n: unknown) => Math.max(0, fin(n) ?? 0);
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** 840 · 12.4K · 182.4K · 2.4M – never cut, only shortened */
const compact = (raw: unknown) => {
  const n = pos(raw);
  if (n < 1000) return String(Math.round(n));
  const U = [
    [1e3, "K"],
    [1e6, "M"],
    [1e9, "B"],
    [1e12, "T"],
  ] as const;
  let i = 0;
  while (i < U.length - 1 && n / U[i][0] >= 999.95) i++;
  return `${(n / U[i][0]).toFixed(1).replace(/\.0$/, "")}${U[i][1]}`;
};

const bytes = (raw: unknown) => {
  const n = pos(raw);
  if (n < 1000) return `${Math.round(n)} B`;
  const U = ["KB", "MB", "GB", "TB", "PB"];
  let i = 0;
  let x = n / 1000;
  while (i < U.length - 1 && x >= 999.95) {
    x /= 1000;
    i++;
  }
  return `${x.toFixed(1).replace(/\.0$/, "")} ${U[i]}`;
};

const took = (raw: number) => {
  const ms = pos(raw);
  if (ms < SEC) return `${Math.round(ms)}ms`;
  if (ms < 10 * SEC) return `${(ms / SEC).toFixed(1)}s`;
  const s = Math.round(ms / SEC);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, "0")}s`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ${String(m % 60).padStart(2, "0")}m` : `${Math.floor(h / 24)}d ${h % 24}h`;
};

const tickLabel = (v: number) => {
  const s = Math.round(v / SEC);
  if (s < 60) return `${s}s`;
  if (s >= 3600) {
    return s % 3600 ? `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m` : `${s / 3600}h`;
  }
  return s % 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s / 60}m`;
};

const nameOf = (c: NetworkCall) => c.name?.trim() || "Untitled call";

/** Pretty JSON for an object or a JSON string; anything else as it is – remembered, so a live run doesn't redo a big body every tick */
const prettyObjects = new WeakMap<object, string>();
const prettyStrings = new Map<string, string>();
const format = (v: unknown): string => {
  if (v === undefined || v === null) return "";
  if (typeof v === "string") {
    const t = v.trim();
    if (/^[{[]/.test(t)) {
      try {
        return JSON.stringify(JSON.parse(t), null, 2);
      } catch {
        /* not JSON – shown as it is */
      }
    }
    return v;
  }
  try {
    return JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? String(x) : x), 2) ?? String(v);
  } catch {
    return String(v);
  }
};
const pretty = (v: unknown): string => {
  if (typeof v === "object" && v !== null) {
    let out = prettyObjects.get(v);
    if (out === undefined) prettyObjects.set(v, (out = format(v)));
    return out;
  }
  if (typeof v !== "string" || v.length < 2000) return format(v);
  let out = prettyStrings.get(v);
  if (out === undefined) {
    if (prettyStrings.size > 16) prettyStrings.clear();
    prettyStrings.set(v, (out = format(v)));
  }
  return out;
};

/** Light syntax tint for JSON – keys a step quieter than their values, nothing colored */
const JSON_TOKEN =
  /("(?:\\.|[^"\\])*")(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
const highlight = (text: string): ReactNode[] => {
  const out: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of text.matchAll(JSON_TOKEN)) {
    const i = m.index ?? 0;
    if (i > last) out.push(text.slice(last, i));
    const key = m[2] !== undefined;
    let shown = m[1] ?? m[0];
    // A value with line breaks – a log, a diff – reads as lines, indented under its key; Copy keeps the real JSON
    if (!key && m[1] && shown.includes("\\n")) {
      const line = text.slice(text.lastIndexOf("\n", i) + 1, i);
      const indent = " ".repeat((/^ */.exec(line)?.[0].length ?? 0) + 2);
      shown = shown.replace(/\\n/g, `\n${indent}`);
    }
    out.push(
      <span key={k++} data-t={key ? "key" : m[1] ? "str" : "lit"}>
        {shown}
      </span>,
    );
    if (m[2]) out.push(m[2]);
    last = i + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
};

/** A call, measured against the clock */
const measure = (c: NetworkCall, i: number, now: number): Item => {
  const start = fin(c.start) ?? 0;
  const running = c.status === "running" || c.status === "queued";
  const end = Math.max(start, fin(c.end) ?? (running ? Math.max(now, start) : start));
  const dur = end - start;
  const q = c.status === "queued" ? dur : clamp(pos(c.phases?.queued), 0, dur);
  const w =
    c.kind === "llm"
      ? c.status === "running" && c.phases?.waiting === undefined
        ? dur - q
        : clamp(pos(c.phases?.waiting), 0, dur - q)
      : 0;
  const retries = (c.retries ?? []).filter((r) => fin(r.start) !== undefined);
  const first = Math.min(start, ...retries.map((r) => r.start));
  const tokens = pos(c.tokensIn) + pos(c.tokensOut);
  return {
    c,
    i,
    first,
    start,
    end,
    dur,
    q,
    w,
    rest: Math.max(0, dur - q - w),
    running,
    failed: c.status === "failed",
    retried: retries.length > 0,
    tokens,
    size: c.kind === "llm" ? tokens * 4 : pos(c.bytes),
  };
};

/* ---------- Icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com) ---------- */

const SearchIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M17.5 17.5L22 22"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M20 11C20 6.02944 15.9706 2 11 2C6.02944 2 2 6.02944 2 11C2 15.9706 6.02944 20 11 20C15.9706 20 20 15.9706 20 11Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  </svg>
);

const Cancel = ({ size = 14 }: { size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M19 5L5 19M5 5L19 19"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);

const ArrowDown = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M12 4V20"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M17 15C17 15 13.3176 20 12 20C10.6824 20 7 15 7 15"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const SortArrow = ({ active, up }: { active?: boolean; up?: boolean }) => (
  <svg
    width="10"
    height="10"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={cn(
      "block flex-none transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
      active ? "opacity-70" : "opacity-0",
      up && "rotate-180",
    )}
  >
    <path
      d="M18 9.00005C18 9.00005 13.5811 15 12 15C10.4188 15 6 9 6 9"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const CopyIcon = () => (
  <svg
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M9 15C9 12.1716 9 10.7574 9.87868 9.87868C10.7574 9 12.1716 9 15 9L16 9C18.8284 9 20.2426 9 21.1213 9.87868C22 10.7574 22 12.1716 22 15V16C22 18.8284 22 20.2426 21.1213 21.1213C20.2426 22 18.8284 22 16 22H15C12.1716 22 10.7574 22 9.87868 21.1213C9 20.2426 9 18.8284 9 16L9 15Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M16.9999 9C16.9975 6.04291 16.9528 4.51121 16.092 3.46243C15.9258 3.25989 15.7401 3.07418 15.5376 2.90796C14.4312 2 12.7875 2 9.5 2C6.21252 2 4.56878 2 3.46243 2.90796C3.25989 3.07417 3.07418 3.25989 2.90796 3.46243C2 4.56878 2 6.21252 2 9.5C2 12.7875 2 14.4312 2.90796 15.5376C3.07417 15.7401 3.25989 15.9258 3.46243 16.092C4.51121 16.9528 6.04291 16.9975 9 16.9999"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const Tick = () => (
  <svg
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M5 14L8.5 17.5L19 6.5"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* The footer's marks – calls, failed, tokens, time: Hugeicons Free (MIT, © Hugeicons, hugeicons.com) */
const CallsIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M19 9H6.65856C5.65277 9 5.14987 9 5.02472 8.69134C4.89957 8.38268 5.25517 8.01942 5.96637 7.29289L8.21091 5"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M5 15H17.3414C18.3472 15 18.8501 15 18.9753 15.3087C19.1004 15.6173 18.7448 15.9806 18.0336 16.7071L15.7891 19"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const FailedIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <circle cx="12" cy="12" r="9.25" stroke="currentColor" strokeWidth="1.8" />
    <path
      d="M14.5 9.5L9.5 14.5M9.5 9.5L14.5 14.5"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const TokensIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <ellipse cx="12" cy="6.5" rx="7.5" ry="3" stroke="currentColor" strokeWidth="1.8" />
    <path
      d="M4.5 6.5V12C4.5 13.66 7.86 15 12 15C16.14 15 19.5 13.66 19.5 12V6.5"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <path
      d="M4.5 12V17.5C4.5 19.16 7.86 20.5 12 20.5C16.14 20.5 19.5 19.16 19.5 17.5V12"
      stroke="currentColor"
      strokeWidth="1.8"
    />
  </svg>
);

const ClockIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <circle cx="12" cy="12" r="9.25" stroke="currentColor" strokeWidth="1.8" />
    <path
      d="M12 8V12L14.5 14.5"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* ---------- The agent's pixel mark ---------- */

function Mark({
  id,
  color,
  busy,
  size = "md",
}: {
  id: string;
  color?: string;
  busy?: boolean;
  size?: "sm" | "md";
}) {
  return (
    <span
      data-slot="tool-calls-network-mark"
      className={cn(
        "grid flex-none place-content-center",
        size === "sm"
          ? "w-3.5 h-3.5 grid-cols-[repeat(3,2.5px)] auto-rows-[2.5px] gap-[1.25px]"
          : "w-4 h-4 grid-cols-[repeat(3,3px)] auto-rows-[3px] gap-[1.5px]",
      )}
      data-busy={busy ? "" : undefined}
      style={color ? ({ "--mark-c": color } as CSSProperties) : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] bg-[var(--mark-c,var(--info))] transition-opacity duration-[240ms] motion-reduce:transition-none",
            on ? "opacity-100" : busy ? "opacity-[0.16]" : "opacity-0",
            busy &&
              "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both] motion-reduce:animate-none",
          )}
          style={{
            animationDelay: `${WAVE[i]}ms`,
          }}
        />
      ))}
    </span>
  );
}

/* ---------- One row – memoized, so a live run re-renders only the rows whose clock runs ---------- */

const CallRow = memo(
  function CallRow({ it, index, who, open, focusable, enter, on }: RowProps) {
    const { c } = it;
    // Decided once: a row that streams in slides in, one that only scrolls into view just is there
    const [entrance] = useState(enter);
    const tries = (c.retries ?? []).filter((r) => fin(r.start) !== undefined);
    const state = c.status === "failed" ? "failed" : it.retried ? "retried" : c.status;
    const size =
      c.kind === "llm"
        ? it.tokens > 0
          ? `${compact(it.tokens)} tok`
          : undefined
        : fin(c.bytes) !== undefined
          ? bytes(c.bytes)
          : undefined;
    const badge =
      c.status === "failed"
        ? String(c.code ?? "Error")
        : it.retried
          ? `×${tries.length + 1}`
          : undefined;
    const tokens = kindTokenClass(c.kind, c.status);

    return (
      <div
        ref={(el) => on.current?.el(c.id, el)}
        data-slot="tool-calls-network-row"
        className={cn(
          "group/row absolute left-0 right-0 grid grid-cols-[var(--tcn-cols)] gap-x-2.5 @max-[520px]:gap-x-2 items-center h-[var(--tcn-row)] pl-[calc(var(--tcn-pad)-2px)] pr-[var(--tcn-pad)] outline-none cursor-pointer transition-[top,background-color] duration-[280ms,140ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 motion-reduce:transition-none motion-reduce:animate-none forced-colors:focus-visible:outline-[Highlight]",
          open
            ? "bg-foreground/5 dark:bg-foreground/7"
            : "hover:bg-foreground/[0.025] dark:hover:bg-foreground/[0.03]",
          entrance !== undefined &&
            "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[380ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards",
        )}
        role="row"
        aria-rowindex={index + 2}
        aria-selected={open}
        aria-label={`${nameOf(c)}${c.detail ? ` ${c.detail}` : ""}, ${c.kind === "llm" ? "LLM call" : "Tool call"} by ${who.name}, ${STATUS[c.status]}${c.code !== undefined ? ` ${c.code}` : ""}${it.retried ? `, retried ${tries.length}×` : ""}, ${took(it.dur)}`}
        tabIndex={focusable ? 0 : -1}
        data-kind={c.kind}
        data-state={state}
        data-open={open ? "" : undefined}
        data-enter={entrance !== undefined ? "" : undefined}
        style={{
          top: index * ROW,
          animationDelay: entrance ? `${entrance}ms` : undefined,
        }}
        onClick={() => on.current?.click(c.id)}
        onFocus={(e) => e.target === e.currentTarget && on.current?.focus(c.id)}
        onKeyDown={(e) => on.current?.key(e, c.id)}
      >
        <span
          className="flex items-center justify-center min-w-0 h-full"
          role="gridcell"
          aria-hidden="true"
        >
          <span
            className={dotVariants({
              state: state as "done" | "failed" | "retried" | "queued" | "running",
            })}
            data-state={state}
          />
        </span>
        <span className="flex items-center gap-2 min-w-0 h-full" role="gridcell">
          <span className="grid flex-none place-items-center w-[18px] h-[18px] rounded-[5px] bg-card shadow-xs [&>svg]:block [&>svg]:w-[11px] [&>svg]:h-[11px] [&>svg]:flex-none">
            {c.icon ??
              (c.kind === "llm" ? (
                <Mark id={c.agent} color={who.color} busy={it.running} size="sm" />
              ) : (
                <span className="w-1.5 h-1.5 rounded-[1.5px] bg-[color-mix(in_srgb,var(--ui-cyan)_45%,transparent)]" />
              ))}
          </span>
          <span
            className="flex flex-[0_1_auto] items-baseline gap-1.5 min-w-0 overflow-hidden whitespace-nowrap"
            title={`${nameOf(c)}${c.detail ? ` · ${c.detail}` : ""}`}
          >
            <span
              className={cn(
                "flex-[0_1_auto] min-w-0 truncate text-foreground",
                c.status === "running" && LIVE_SHIMMER_CLASS,
              )}
              dir="auto"
              data-live={c.status === "running" ? "" : undefined}
            >
              {nameOf(c)}
            </span>
            {c.detail && (
              <span
                className="flex-[0_10000_auto] min-w-0 truncate text-[12px] text-muted-foreground @max-[520px]:hidden"
                dir="auto"
              >
                {c.detail}
              </span>
            )}
          </span>
          {badge && (
            <span
              className={badgeVariants({
                state: state === "failed" ? "failed" : state === "retried" ? "retried" : "neutral",
              })}
              data-state={state}
            >
              {badge}
            </span>
          )}
        </span>
        <span
          className="flex items-center gap-1.5 min-w-0 h-full text-[12px] leading-4 text-muted-foreground whitespace-nowrap @max-[700px]:hidden [&>span:last-child]:min-w-0 [&>span:last-child]:truncate"
          role="gridcell"
          data-col="agent"
          title={who.name}
        >
          <Mark id={c.agent} color={who.color} busy={who.busy} />
          <span dir="auto">{who.name}</span>
        </span>
        <span
          className={cn(
            "flex items-center justify-end min-w-0 h-full text-[12px] leading-4 whitespace-nowrap tabular-nums @max-[520px]:hidden",
            size ? "text-muted-foreground" : "text-muted-foreground/50",
          )}
          role="gridcell"
          data-col="size"
          data-none={size ? undefined : ""}
        >
          {size ?? "–"}
        </span>
        <span
          className={cn(
            "flex items-center justify-end min-w-0 h-full text-[12px] leading-4 whitespace-nowrap tabular-nums",
            state === "failed" ? "text-destructive" : "text-muted-foreground",
          )}
          role="gridcell"
          data-col="time"
        >
          <span
            className={cn(it.running && LIVE_SHIMMER_CLASS)}
            data-live={it.running ? "" : undefined}
          >
            {took(it.dur)}
          </span>
        </span>
        <span
          data-slot="tool-calls-network-track"
          className="relative flex items-center min-w-0 h-full overflow-hidden group-data-[live]/root:after:content-[''] group-data-[live]/root:after:absolute group-data-[live]/root:after:inset-y-0 group-data-[live]/root:after:left-[calc((var(--tcn-at)-var(--tcn-from))*100%/var(--tcn-span))] group-data-[live]/root:after:w-px group-data-[live]/root:after:bg-info/55 group-data-[live]/root:after:pointer-events-none"
          role="gridcell"
          aria-hidden="true"
        >
          {tries.map((r, k) => {
            const next = k + 1 < tries.length ? tries[k + 1].start : it.start;
            const end = r.start + pos(r.duration);
            return (
              <span key={k}>
                <span
                  className="absolute top-[calc(50%-var(--tcn-bar)/2)] left-[calc((var(--s)-var(--tcn-from))*100%/var(--tcn-span))] w-[max(3px,calc(var(--w)*100%/var(--tcn-span)))] h-[var(--tcn-bar)] overflow-hidden rounded-[4px] bg-destructive-soft shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--destructive)_38%,transparent)]"
                  style={
                    {
                      "--s": r.start,
                      "--w": pos(r.duration),
                    } as CSSProperties
                  }
                />
                {next > end && (
                  <span
                    className="absolute top-[calc(50%-0.5px)] left-[calc((var(--s)-var(--tcn-from))*100%/var(--tcn-span))] w-[calc(var(--w)*100%/var(--tcn-span))] h-px [background:repeating-linear-gradient(90deg,color-mix(in_srgb,var(--foreground)_27%,transparent)_0_2px,transparent_2px_4px)]"
                    style={
                      {
                        "--s": end,
                        "--w": next - end,
                      } as CSSProperties
                    }
                  />
                )}
              </span>
            );
          })}
          {it.q > 0 && (
            <span
              className="absolute top-[calc(50%-0.5px)] left-[calc((var(--s)-var(--tcn-from))*100%/var(--tcn-span))] w-[calc(var(--w)*100%/var(--tcn-span))] h-px bg-foreground/25"
              style={
                {
                  "--s": it.start,
                  "--w": it.q,
                } as CSSProperties
              }
            />
          )}
          {c.status !== "queued" && (
            <span
              data-slot="tool-calls-network-bar"
              className={cn(
                "absolute top-[calc(50%-var(--tcn-bar)/2)] left-[calc((var(--s)-var(--tcn-from))*100%/var(--tcn-span))] w-[max(3px,calc(var(--w)*100%/var(--tcn-span)))] h-[var(--tcn-bar)] overflow-hidden rounded-[4px] bg-[var(--k-bg)] [background-image:repeating-linear-gradient(-45deg,var(--k-hatch)_0_1.5px,transparent_1.5px_4px)] [background-size:var(--wp)_100%] bg-no-repeat shadow-[inset_0_0_0_0.5px_var(--k-edge)] transition-shadow duration-150 ease-out group-hover/row:shadow-[inset_0_0_0_1px_var(--k-edge)] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                tokens,
                open && "shadow-[inset_0_0_0_1px_var(--k-edge)]",
                entrance !== undefined &&
                  "motion-safe:animate-[clip-reveal_520ms_cubic-bezier(0.32,0.72,0.24,1)_backwards] motion-reduce:animate-none",
                c.status === "running" &&
                  "before:content-[''] before:absolute before:inset-0 before:[background:linear-gradient(90deg,transparent,var(--card),transparent)_-60px_0/60px_100%_no-repeat] before:opacity-70 motion-safe:before:animate-[shimmer-glint_1500ms_linear_infinite] motion-reduce:before:animate-none after:content-[''] after:absolute after:inset-y-0 after:right-0 after:w-[min(24px,100%)] after:[background:linear-gradient(90deg,transparent,var(--k-edge))] motion-safe:after:animate-[fade-half_1100ms_ease-in-out_infinite_alternate] motion-reduce:after:animate-none",
              )}
              data-kind={c.kind}
              data-status={c.status}
              style={
                {
                  "--s": it.start + it.q,
                  "--w": it.w + it.rest,
                  "--wp": `${it.w + it.rest > 0 ? (it.w / (it.w + it.rest)) * 100 : 0}%`,
                  animationDelay: entrance ? `${entrance + 60}ms` : undefined,
                } as CSSProperties
              }
            />
          )}
        </span>
      </div>
    );
  },
  (a, b) =>
    a.it.c === b.it.c &&
    a.it.dur === b.it.dur &&
    a.index === b.index &&
    a.open === b.open &&
    a.focusable === b.focusable &&
    a.who.name === b.who.name &&
    a.who.color === b.who.color &&
    a.who.busy === b.who.busy &&
    a.on === b.on,
);

/* ---------- A JSON block with a copy button ---------- */

const Code = memo(function Code({
  text,
  bad,
  label,
}: {
  text: string;
  bad?: boolean;
  label: string;
}) {
  const [all, setAll] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1400);
    return () => window.clearTimeout(t);
  }, [copied]);
  const cut = !all && text.length > LIMIT;
  const shown = cut ? text.slice(0, LIMIT) : text;
  return (
    <div
      data-slot="tool-calls-network-code"
      className={cn(
        "relative",
        bad
          ? "[&_[data-t]]:text-inherit"
          : "[&_[data-t=key]]:text-muted-foreground [&_[data-t=lit]]:text-foreground",
      )}
      data-bad={bad ? "" : undefined}
    >
      <pre
        tabIndex={0}
        aria-label={label}
        className={cn(
          "m-0 max-w-full py-2.5 pr-10 pl-3 rounded-md font-mono text-[12px] leading-[18px] whitespace-pre-wrap break-anywhere [tab-size:2] outline-none focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2",
          bad
            ? "bg-destructive-soft text-destructive shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--destructive)_38%,transparent)]"
            : "bg-muted/60 text-foreground shadow-[inset_0_0_0_0.5px_var(--border)]",
        )}
      >
        <code>{text.length > 200_000 ? shown : highlight(shown)}</code>
        {cut && "\n…"}
      </pre>
      <ControlButton
        type="button"
        className="absolute top-1.5 right-1.5 grid place-items-center w-[26px] h-[26px] rounded-[6px] border-0 bg-transparent text-muted-foreground cursor-pointer transition-[background-color,color] duration-150 hover:bg-foreground/6 dark:hover:bg-foreground/10 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 motion-reduce:transition-none"
        aria-label={copied ? "Copied" : `Copy ${label.toLowerCase()}`}
        onClick={() => {
          navigator.clipboard?.writeText(text).then(
            () => setCopied(true),
            () => undefined,
          );
        }}
      >
        {copied ? <Tick /> : <CopyIcon />}
      </ControlButton>
      {cut && (
        <ControlButton
          type="button"
          className="inline-flex items-center h-7 mt-2 px-2.5 py-0 rounded-[6px] border-0 bg-muted text-[12px] font-medium text-foreground cursor-pointer hover:bg-muted/80"
          onClick={() => setAll(true)}
        >
          Show all {bytes(text.length)}
        </ControlButton>
      )}
    </div>
  );
});

/* ---------- The component ---------- */

export function ToolCallNetwork({
  calls,
  agents = [],
  now: nowProp,
  startedAt,
  live: liveProp,
  openId,
  defaultOpenId = null,
  onOpenChange,
  rows: rowsProp = 12,
  title = "Tool calls",
  className,
}: ToolCallNetworkProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const rowEls = useRef(new Map<string, HTMLDivElement>());
  const visible = Math.max(3, Math.round(fin(rowsProp) ?? 12));

  /* ---------- The clock ---------- */

  const anyRunning = calls.some((c) => c.status === "running" || c.status === "queued");
  const live = liveProp ?? anyRunning;
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (nowProp !== undefined || startedAt === undefined || !live) return;
    const t = window.setInterval(() => setTick(Date.now()), 100);
    return () => window.clearInterval(t);
  }, [live, nowProp, startedAt]);
  const lastEnd = Math.max(0, ...calls.map((c) => fin(c.end) ?? fin(c.start) ?? 0));
  const now = Math.max(
    0,
    fin(nowProp) ?? (startedAt !== undefined && live ? tick - startedAt : lastEnd),
  );

  /* ---------- Agents: a name, a color and whether one of their calls runs ---------- */

  const items = calls.map((c, i) => measure(c, i, now));
  const busy = new Set(items.filter((it) => it.running).map((it) => it.c.agent));
  const whoCache = useRef(new Map<string, Who>());
  const whoOf = (id: string): Who => {
    const k = agents.findIndex((a) => a.id === id);
    const a = agents[k];
    const next: Who = {
      name: a?.name?.trim() || id || "Agent",
      color: a?.color ?? (k > 0 ? PALETTE[(k - 1) % PALETTE.length] : undefined),
      busy: busy.has(id),
    };
    const was = whoCache.current.get(id);
    if (was && was.name === next.name && was.color === next.color && was.busy === next.busy) {
      return was;
    }
    whoCache.current.set(id, next);
    return next;
  };

  /* ---------- The axis: a range that snaps to round numbers and glides when it grows ---------- */

  const latest = Math.max(live ? now : 0, ...items.map((it) => it.end));
  const want = Math.max(10 * SEC, latest * 1.08);
  const range = RANGES.find((r) => r >= want) ?? Math.ceil(want / 86_400_000) * 86_400_000;
  const [stripW, setStripW] = useState(0);
  const fit = Math.min(8, Math.max(2, Math.round((stripW || 600) / 110)));
  const step = STEPS.find((s) => range / s <= fit) ?? range / fit;
  const ticks: number[] = [];
  for (let v = step; v < range - step * 0.35 && ticks.length < 12; v += step) ticks.push(v);

  /* ---------- Filters, the time window, search and sort ---------- */

  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [brush, setBrush] = useState<[number, number] | null>(null);
  const [sort, setSort] = useState<{
    key: SortKey;
    dir: 1 | -1;
  }>({
    key: "start",
    dir: 1,
  });
  const [showLegend, setShowLegend] = useState(false);

  const q = query.trim().toLowerCase();
  const inQuery = (it: Item) =>
    !q ||
    [
      nameOf(it.c),
      it.c.detail,
      whoOf(it.c.agent).name,
      it.c.code !== undefined ? String(it.c.code) : "",
    ].some((t) => t?.toLowerCase().includes(q));
  const inBrush = (it: Item) => !brush || (it.first <= brush[1] && it.end >= brush[0]);
  const inFilter = (it: Item, f: Filter) =>
    f === "all" ||
    (f === "llm"
      ? it.c.kind === "llm"
      : f === "tool"
        ? it.c.kind === "tool"
        : f === "errors"
          ? it.failed
          : it.retried);
  const counts = Object.fromEntries(
    FILTERS.map((f) => [f.id, items.filter((it) => inFilter(it, f.id)).length]),
  ) as Record<Filter, number>;
  const shown = items.filter((it) => inFilter(it, filter) && inQuery(it) && inBrush(it));
  const sortVal = (it: Item) =>
    sort.key === "time" ? it.dur : sort.key === "size" ? it.size : it.first;
  const ordered =
    sort.key === "name"
      ? [...shown].sort((a, b) => sort.dir * nameOf(a.c).localeCompare(nameOf(b.c)) || a.i - b.i)
      : [...shown].sort(
          (a, b) =>
            sort.dir * (sortVal(a) - sortVal(b)) || sort.dir * (a.first - b.first) || a.i - b.i,
        );
  const newestLast = sort.key === "start" && sort.dir === 1;
  const changeSort = (key: SortKey) =>
    setSort((s) =>
      s.key === key
        ? key === "start" && s.dir === -1
          ? { key, dir: 1 }
          : { key, dir: s.dir === 1 ? -1 : 1 }
        : { key, dir: key === "time" || key === "size" ? -1 : 1 },
    );

  /* ---------- The window the rows' waterfall shows – the whole run, or the brushed stretch; it glides ---------- */

  const followView = useRef(true);
  // While the run is live the rows' waterfall follows its leading edge – the last ~36s, "now" a little in from the
  // right – so short calls are wide enough to read; a finished run shows whole, a brushed window wins over both
  // Scrolled up to older calls, or sorted another way, the rows show the whole run again
  const following = live && !brush && range > FOLLOW && followView.current;
  const span = brush ? Math.max(1, brush[1] - brush[0]) : following ? FOLLOW : range;
  const from = brush ? brush[0] : following ? Math.max(0, now + FOLLOW * 0.08 - FOLLOW) : 0;
  const shownAxis = useRef<[number, number, number]>([range, from, span]);
  const target = useRef<[number, number, number]>([range, from, span]);
  target.current = [range, from, span];
  const axisRaf = useRef(0);
  const lastFrame = useRef(0);
  const firstAxis = useRef(true);
  const dragging = useRef(false);
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const set = (v: [number, number, number]) => {
      shownAxis.current = v;
      el.style.setProperty("--tcn-range", String(v[0]));
      el.style.setProperty("--tcn-from", String(v[1]));
      el.style.setProperty("--tcn-span", String(v[2]));
    };
    // While the brush is dragged the rows follow it at once – a glide would lag behind the pointer
    if (firstAxis.current || reduced() || dragging.current || document.hidden) {
      firstAxis.current = false;
      cancelMotionFrame(axisRaf.current);
      axisRaf.current = 0;
      set(target.current);
      return;
    }
    // No frames at all (a throttled or hidden page): land on the target instead of hanging halfway
    const t = window.setTimeout(() => {
      if (!axisRaf.current || performance.now() - lastFrame.current < 500) return;
      cancelMotionFrame(axisRaf.current);
      axisRaf.current = 0;
      set(target.current);
    }, 600);
    const stop = () => window.clearTimeout(t);
    // A glide already chases the target – unless its frames stopped coming (a background tab), then jump
    if (axisRaf.current && performance.now() - lastFrame.current < 400) return stop;
    cancelMotionFrame(axisRaf.current);
    // One glide that chases a moving target: the live edge slides on smoothly between clock ticks, and a new
    // range, a brush or the end of the run eases over in the same motion
    let last = performance.now();
    lastFrame.current = last;
    const frame = (ts: number) => {
      lastFrame.current = performance.now();
      const k = 1 - Math.exp(-Math.max(0, ts - last) / 110);
      last = ts;
      const a = shownAxis.current;
      const to = target.current;
      const next = a.map((v, n) => v + (to[n] - v) * k) as [number, number, number];
      const done = next.every((v, n) => Math.abs(v - to[n]) < Math.max(1, to[n] / 4000));
      set(done ? to : next);
      axisRaf.current = done ? 0 : scheduleMotionFrame(frame);
    };
    axisRaf.current = scheduleMotionFrame(frame);
    return stop;
  }, [range, from, span]);
  useEffect(() => () => cancelMotionFrame(axisRaf.current), []);

  /* ---------- The overview strip: every call a thin line on the run's timeline, packed into lanes ---------- */

  // A call keeps its lane for good – a running one holds it until it ends, so nothing jumps when calls finish
  const lanesRef = useRef(new Map<string, number>());
  const laneEnds: number[] = [];
  const gapMs = range / 160;
  const placed = [...items].sort((a, b) => a.first - b.first || a.i - b.i);
  const laneOf = new Map<string, number>();
  for (const it of placed) {
    let lane = lanesRef.current.get(it.c.id);
    if (lane === undefined || (laneEnds[lane] ?? -Infinity) > it.first) {
      lane = laneEnds.findIndex((e) => e <= it.first);
      if (lane < 0) lane = laneEnds.length;
      lanesRef.current.set(it.c.id, lane);
    }
    laneEnds[lane] = it.running ? Infinity : Math.max(laneEnds[lane] ?? 0, it.end + gapMs);
    laneOf.set(it.c.id, lane);
  }
  if (lanesRef.current.size > items.length * 2 + 64) {
    for (const id of [...lanesRef.current.keys()]) {
      if (!laneOf.has(id)) lanesRef.current.delete(id);
    }
  }
  const lanes = Math.max(4, laneEnds.length);
  useLayoutEffect(() => {
    const el = stripRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setStripW(el.offsetWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Drag across the strip for a window; drag its edges to resize it, its middle to move it; a click clears it
  const drag = useRef<{
    mode: "new" | "a" | "b" | "move";
    x0: number;
    t0: number;
    was: [number, number] | null;
  } | null>(null);
  const msAt = (clientX: number) => {
    const r = stripRef.current!.getBoundingClientRect();
    return clamp((clientX - r.left) / Math.max(1, r.width), 0, 1) * shownAxis.current[0];
  };
  const pxPerMs = () =>
    (stripRef.current?.getBoundingClientRect().width ?? 1) / Math.max(1, shownAxis.current[0]);
  const minWin = range / 60;
  const onStripDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    const t = msAt(e.clientX);
    const near = 8 / pxPerMs();
    let mode: "new" | "a" | "b" | "move" = "new";
    if (brush && Math.abs(t - brush[0]) <= near) mode = "a";
    else if (brush && Math.abs(t - brush[1]) <= near) mode = "b";
    else if (brush && t > brush[0] && t < brush[1]) mode = "move";
    drag.current = {
      mode,
      x0: e.clientX,
      t0: t,
      was: brush,
    };
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onStripMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const t = msAt(e.clientX);
    const max = shownAxis.current[0];
    if (d.mode === "new") {
      if (Math.abs(e.clientX - d.x0) < 4) return;
      setBrush([Math.min(d.t0, t), Math.max(d.t0, t)]);
    } else if (d.mode === "move" && d.was) {
      const w = d.was[1] - d.was[0];
      const a = clamp(d.was[0] + (t - d.t0), 0, max - w);
      setBrush([a, a + w]);
    } else if (d.was) {
      const [a, b] = d.mode === "a" ? [t, d.was[1]] : [d.was[0], t];
      setBrush([Math.min(a, b), Math.max(a, b)]);
    }
  };
  const onStripUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    dragging.current = false;
    if (!d) return;
    if (d.mode === "new" && Math.abs(e.clientX - d.x0) < 4) return setBrush(null);
    setBrush((b) =>
      b && b[1] - b[0] < minWin ? [b[0], Math.min(shownAxis.current[0], b[0] + minWin)] : b,
    );
  };
  const onStripKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const stepMs = range / 50;
    if (e.key === "Escape" || e.key === "Backspace" || e.key === "Delete") {
      if (!brush) return;
      e.preventDefault();
      return setBrush(null);
    }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const dir = e.key === "ArrowLeft" ? -1 : 1;
    const b = brush ?? [0, range / 5];
    if (!brush) return setBrush(b);
    if (e.shiftKey) return setBrush([b[0], clamp(b[1] + dir * stepMs, b[0] + minWin, range)]);
    const w = b[1] - b[0];
    const a = clamp(b[0] + dir * stepMs, 0, range - w);
    setBrush([a, a + w]);
  };

  /* ---------- The details, controlled or not ---------- */

  const [innerOpen, setInnerOpen] = useState<string | null>(defaultOpenId);
  const wantOpen = openId === undefined ? innerOpen : openId;
  const openItem = wantOpen ? items.find((it) => it.c.id === wantOpen) : undefined;
  const setOpen = (id: string | null) => {
    setInnerOpen(id);
    onOpenChange?.(id, id ? calls.find((c) => c.id === id) : undefined);
  };
  const [tab, setTab] = useState<Tab>("request");
  // The details close with a short slide – the last call stays drawn while they go
  const [closing, setClosing] = useState<Item | null>(null);
  const lastOpen = useRef<Item | undefined>(undefined);
  useLayoutEffect(() => {
    const was = lastOpen.current;
    lastOpen.current = openItem;
    if (was && !openItem && !reduced()) {
      setClosing(was);
      const t = window.setTimeout(() => setClosing(null), 180);
      return () => window.clearTimeout(t);
    }
    if (openItem) setClosing(null);
  }, [openItem?.c.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const panelItem = openItem ?? closing ?? undefined;
  const [wide, setWide] = useState(true);
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setWide(el.offsetWidth > 480));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* ---------- Scrolling: only the rows in view are drawn; the list follows the newest call ---------- */

  const [scrollTop, setScrollTop] = useState(0);
  const follow = useRef(true);
  const autoUntil = useRef(0);
  const [unseen, setUnseen] = useState<string[]>([]);
  const atBottom = (el: HTMLElement) => el.scrollHeight - el.scrollTop - el.clientHeight < ROW / 2;
  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setScrollTop(el.scrollTop);
    const bottom = atBottom(el);
    if (performance.now() < autoUntil.current && !bottom) return;
    follow.current = bottom;
    if (bottom) setUnseen((u) => (u.length ? [] : u));
  };
  const toBottom = (smooth: boolean) => {
    const el = scrollRef.current;
    if (!el) return;
    autoUntil.current = performance.now() + 700;
    follow.current = true;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth && !reduced() ? "smooth" : "auto",
    });
    setUnseen([]);
  };

  // Calls that arrived since the last picture – they slide in; the first picture comes in row by row
  const seen = useRef<Set<string> | null>(null);
  const arrived = useRef(new Map<string, number>());
  const mountedAt = useRef(0);
  const ids = calls.map((c) => c.id);
  const idKey = ids.join("\u0001");
  useLayoutEffect(() => {
    if (!seen.current) {
      seen.current = new Set(ids);
      mountedAt.current = performance.now();
      if (newestLast) toBottom(false);
      return;
    }
    const added = ids.filter((id) => !seen.current!.has(id));
    seen.current = new Set(ids);
    if (!added.length) return;
    const t = performance.now();
    for (const id of added) arrived.current.set(id, t);
    for (const [id, at] of arrived.current) if (t - at > 2000) arrived.current.delete(id);
    const inList = added.filter((id) => ordered.some((it) => it.c.id === id));
    if (!inList.length || !newestLast) return;
    const el = scrollRef.current;
    if (!el) return;
    // While the details are open the list holds still – the new calls wait behind the pill
    if (follow.current && !lastOpen.current) toBottom(true);
    else setUnseen((u) => [...u, ...inList.filter((id) => !u.includes(id))]);
  }, [idKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // A new filter, window, search or sort starts at the top – or at the newest call when that is at the bottom
  const viewKey = `${filter}|${q}|${brush ? "b" : ""}|${sort.key}${sort.dir}`;
  const lastView = useRef(viewKey);
  useLayoutEffect(() => {
    if (lastView.current === viewKey) return;
    lastView.current = viewKey;
    setUnseen([]);
    const el = scrollRef.current;
    if (!el) return;
    if (newestLast) toBottom(false);
    else {
      follow.current = false;
      el.scrollTop = 0;
    }
  });

  // A list that mounts hidden (a tab, a lazy preview) gets its size later – it starts at the newest call then
  const followNewest = useRef(newestLast);
  followNewest.current = newestLast;
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let h = el.clientHeight;
    const ro = new ResizeObserver(() => {
      if (el.clientHeight !== h && follow.current && followNewest.current) {
        el.scrollTop = el.scrollHeight;
      }
      h = el.clientHeight;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  followView.current = follow.current && newestLast;
  const total = ordered.length;
  const firstRow = Math.max(0, Math.floor(scrollTop / ROW) - 6);
  const lastRow = Math.min(total, Math.ceil((scrollTop + visible * ROW) / ROW) + 6);

  /* ---------- Keyboard: one row in the tab order ---------- */

  const [active, setActive] = useState<string | null>(null);
  // Until a row is picked, the tab stop is the first row in view – Tab never yanks the list away from the newest call
  const picked = ordered.findIndex((it) => it.c.id === active);
  const activeIdx =
    picked >= 0 ? picked : clamp(Math.ceil(scrollTop / ROW), 0, Math.max(0, ordered.length - 1));
  const activeId = ordered[activeIdx]?.c.id;
  const pendingFocus = useRef<string | null>(null);
  const reveal = (i: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const top = i * ROW;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + ROW > el.scrollTop + el.clientHeight) el.scrollTop = top + ROW - el.clientHeight;
    setScrollTop(el.scrollTop);
  };
  const focusAt = (i: number) => {
    const it = ordered[clamp(i, 0, ordered.length - 1)];
    if (!it) return;
    setActive(it.c.id);
    reveal(ordered.indexOf(it));
    pendingFocus.current = it.c.id;
    if (openItem) setOpen(it.c.id);
  };
  useLayoutEffect(() => {
    const id = pendingFocus.current;
    if (!id) return;
    const el = rowEls.current.get(id);
    if (el) {
      pendingFocus.current = null;
      el.focus({ preventScroll: true });
    }
  });
  const toggleOpen = (id: string) => {
    setActive(id);
    setOpen(wantOpen === id ? null : id);
  };
  const closeTo = (id: string) => {
    setOpen(null);
    const i = ordered.findIndex((it) => it.c.id === id);
    if (i < 0) return;
    setActive(id);
    reveal(i);
    pendingFocus.current = id;
  };
  // On a narrow screen the details cover the list – the focus moves into them
  const focusPanel = useRef(false);
  useEffect(() => {
    if (!focusPanel.current || !openItem) return;
    focusPanel.current = false;
    panelRef.current?.querySelector<HTMLElement>("[role='tab'][aria-selected='true']")?.focus();
  });

  const on = useRef<RowHandlers | null>(null);
  on.current = {
    click: (id) => toggleOpen(id),
    focus: (id) => setActive(id),
    key: (e, id) => {
      if (e.target !== e.currentTarget) return;
      const i = ordered.findIndex((it) => it.c.id === id);
      const page = visible - 1;
      const keys: Record<string, () => void> = {
        ArrowDown: () => focusAt(i + 1),
        ArrowUp: () => focusAt(i - 1),
        PageDown: () => focusAt(i + page),
        PageUp: () => focusAt(i - page),
        Home: () => focusAt(0),
        End: () => focusAt(ordered.length - 1),
        Enter: () => {
          if (!wide && wantOpen !== id) focusPanel.current = true;
          toggleOpen(id);
        },
        " ": () => toggleOpen(id),
        Escape: () => wantOpen && setOpen(null),
      };
      if (!keys[e.key]) return;
      e.preventDefault();
      keys[e.key]();
    },
    el: (id, el) => {
      if (el) rowEls.current.set(id, el);
      else rowEls.current.delete(id);
    },
  };

  /* ---------- What is drawn ---------- */

  const windowItems = ordered.slice(firstRow, lastRow);
  // The row that holds the tab stop stays drawn even when it scrolled away, so the list keeps its tab stop
  if (activeId && activeIdx < firstRow) windowItems.unshift(ordered[activeIdx]);
  if (activeId && activeIdx >= lastRow) windowItems.push(ordered[activeIdx]);
  const sinceMount = performance.now() - mountedAt.current;
  const enterOf = (it: Item, posIdx: number): number | undefined => {
    if (!seen.current || sinceMount < 50) return Math.min(360, posIdx * 22);
    const at = arrived.current.get(it.c.id);
    return at !== undefined && performance.now() - at < 900 ? 0 : undefined;
  };
  const failed = items.filter((it) => it.failed).length;
  const tokens = items.reduce((s, it) => s + it.tokens, 0);
  const shownTokens = shown.reduce((s, it) => s + it.tokens, 0);
  const narrowed = shown.length !== items.length;
  const runFor = live
    ? now
    : Math.max(0, ...items.map((it) => it.end)) - Math.min(0, ...items.map((it) => it.first));
  const failedShown = narrowed ? shown.filter((it) => it.failed).length : failed;

  // The unit word steps aside on phones – the mark says it, and screen readers still hear it
  const summary: {
    id: string;
    icon: ReactNode;
    text: string;
    unit?: string;
    bad?: boolean;
    live?: boolean;
  }[] = [
    {
      id: "calls",
      icon: <CallsIcon />,
      text: narrowed
        ? `${shown.length.toLocaleString("en-US")}/${items.length.toLocaleString("en-US")}`
        : items.length.toLocaleString("en-US"),
      unit: items.length === 1 ? "call" : "calls",
    },
    {
      id: "failed",
      icon: <FailedIcon />,
      text: `${failedShown.toLocaleString("en-US")} failed`,
      bad: failedShown > 0,
    },
    {
      id: "tokens",
      icon: <TokensIcon />,
      text: compact(narrowed ? shownTokens : tokens),
      unit: "tokens",
    },
    {
      id: "time",
      icon: <ClockIcon />,
      text: took(runFor),
      live,
    },
  ];

  /* ---------- The details panel ---------- */

  const panel = (it: Item) => {
    const c = it.c;
    const who = whoOf(c.agent);
    const tries = (c.retries ?? []).filter((r) => fin(r.start) !== undefined);
    const req = pretty(c.request);
    const res = pretty(c.response);
    const main = c.kind === "llm" ? "Streaming" : "Tool exec";
    const phases = [
      { id: "queued", label: "Queued", ms: it.q, at: it.start },
      ...(c.kind === "llm"
        ? [{ id: "waiting", label: "Waiting (TTFT)", ms: it.w, at: it.start + it.q }]
        : []),
      {
        id: c.kind === "llm" ? "streaming" : "exec",
        label: main,
        ms: it.rest,
        at: it.start + it.q + it.w,
      },
    ];
    const dur = Math.max(1, it.dur);
    const speed =
      c.kind === "llm" && it.rest > 300 && pos(c.tokensOut) > 0
        ? Math.round(pos(c.tokensOut) / (it.rest / SEC))
        : undefined;
    const meta = [
      c.kind === "llm" ? "LLM call" : "Tool call",
      who.name,
      c.code !== undefined ? String(c.code) : undefined,
      took(it.dur),
    ]
      .filter(Boolean)
      .join(" · ");
    const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
      const i = TABS.findIndex((t) => t.id === tab);
      const next =
        e.key === "ArrowRight"
          ? i + 1
          : e.key === "ArrowLeft"
            ? i - 1
            : e.key === "Home"
              ? 0
              : e.key === "End"
                ? TABS.length - 1
                : null;
      if (next === null) return;
      e.preventDefault();
      const t = TABS[(next + TABS.length) % TABS.length].id;
      setTab(t);
      panelRef.current?.querySelector<HTMLElement>(`#${uid}-tab-${t}`)?.focus();
    };
    const isClosing = !openItem;
    const panelTokens = kindTokenClass(c.kind, c.status);

    return (
      <div
        ref={panelRef}
        data-slot="tool-calls-network-panel"
        className={cn(
          "absolute top-0 right-0 bottom-0 z-5 flex flex-col w-[min(440px,calc(100%-200px))] @max-[520px]:w-full min-w-0 bg-card shadow-[-0.5px_0_0_var(--border),-16px_0_32px_-18px_rgb(0_0_0/0.22)] dark:shadow-[-0.5px_0_0_var(--border),-16px_0_32px_-18px_rgb(0_0_0/0.7)] @max-[520px]:shadow-none motion-reduce:animate-none forced-colors:border-l forced-colors:border-[CanvasText]",
          isClosing
            ? "pointer-events-none motion-safe:animate-out motion-safe:fade-out-0 motion-safe:slide-out-to-right-4 motion-safe:duration-[170ms] motion-safe:ease-out motion-safe:fill-mode-forwards"
            : "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-right-6 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
        )}
        role="region"
        aria-label={`${nameOf(c)} details`}
        data-closing={isClosing ? "" : undefined}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          e.stopPropagation();
          closeTo(c.id);
        }}
      >
        <div className="flex flex-none items-center gap-2.5 min-w-0 pt-2.5 pr-2 pb-2 pl-3.5">
          <span className="grid flex-none place-items-center w-[26px] h-[26px] rounded-[7px] bg-card shadow-xs [&>svg]:block [&>svg]:w-3.5 [&>svg]:h-3.5 [&>svg]:flex-none">
            {c.icon ??
              (c.kind === "llm" ? (
                <Mark id={c.agent} color={who.color} busy={it.running} />
              ) : (
                <span
                  className="w-1.5 h-1.5 rounded-[1.5px] bg-[color-mix(in_srgb,var(--ui-cyan)_45%,transparent)]"
                  data-kind={c.kind}
                />
              ))}
          </span>
          <span className="grid flex-1 min-w-0">
            <span
              className="truncate font-medium leading-[18px] text-foreground [&>span]:font-normal [&>span]:text-muted-foreground"
              dir="auto"
              title={nameOf(c)}
            >
              {nameOf(c)}
              {c.detail && <span> {c.detail}</span>}
            </span>
            <span className="truncate text-[12px] leading-4 text-muted-foreground tabular-nums">
              {meta}
            </span>
          </span>
          <span className={pillVariants({ status: c.status })} data-status={c.status}>
            {STATUS[c.status]}
          </span>
          <ControlButton
            type="button"
            className="grid flex-none place-items-center w-7 h-7 rounded-[6px] border-0 bg-transparent text-muted-foreground cursor-pointer transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 motion-reduce:transition-none"
            aria-label="Close details"
            onClick={() => closeTo(c.id)}
          >
            <Cancel />
          </ControlButton>
        </div>
        <div
          data-slot="tool-calls-network-tabs"
          className="flex flex-none self-start gap-0.5 mt-0.5 mx-3.5 mb-2.5 p-0.5 rounded-md bg-muted"
          role="tablist"
          aria-label="Call details"
        >
          {TABS.map((t) => (
            <ControlButton
              key={t.id}
              id={`${uid}-tab-${t.id}`}
              type="button"
              role="tab"
              className="inline-flex flex-none items-center gap-[5px] h-6 px-[9px] py-0 rounded-[6px] border-0 bg-transparent text-[12px] font-medium leading-4 text-muted-foreground whitespace-nowrap cursor-pointer transition-[background-color,color,box-shadow] duration-150 hover:text-foreground aria-selected:bg-card aria-selected:text-foreground aria-selected:shadow-xs focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 motion-reduce:transition-none forced-colors:aria-selected:border forced-colors:aria-selected:border-[Highlight]"
              aria-selected={tab === t.id}
              aria-controls={`${uid}-tabpanel`}
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => setTab(t.id)}
              onKeyDown={onTabKey}
            >
              {t.label}
              {t.id === "retries" && tries.length > 0 && (
                <span className="font-normal text-muted-foreground tabular-nums">
                  {tries.length}
                </span>
              )}
            </ControlButton>
          ))}
        </div>
        <div
          data-slot="tool-calls-network-tabpanel"
          className="flex-1 min-h-0 px-3.5 pb-3.5 overflow-auto overscroll-contain [scrollbar-width:thin] motion-safe:animate-[fade-in_180ms_ease_both] motion-reduce:animate-none"
          id={`${uid}-tabpanel`}
          role="tabpanel"
          aria-labelledby={`${uid}-tab-${tab}`}
          key={`${c.id}-${tab}`}
        >
          {tab === "request" &&
            (req ? (
              <Code text={req} label="Request" />
            ) : (
              <p className="m-0 py-[18px] text-[12px] leading-4 text-center text-muted-foreground">
                {c.status === "queued" ? "Not sent yet – the call is queued." : "No request body."}
              </p>
            ))}
          {tab === "response" &&
            (c.status === "failed" ? (
              <>
                {c.error && (
                  <p
                    className="m-0 mb-2 px-2.5 py-2 rounded-md bg-destructive-soft text-[12px] leading-4 text-destructive break-anywhere"
                    dir="auto"
                  >
                    {c.error}
                  </p>
                )}
                {res ? (
                  <Code text={res} label="Response" bad />
                ) : (
                  !c.error && (
                    <p className="m-0 py-[18px] text-[12px] leading-4 text-center text-muted-foreground">
                      The call failed without a response.
                    </p>
                  )
                )}
              </>
            ) : res ? (
              <Code text={res} label="Response" />
            ) : (
              <p className="m-0 py-[18px] text-[12px] leading-4 text-center text-muted-foreground">
                {it.running ? "Waiting for the response…" : "No response body."}
              </p>
            ))}
          {tab === "timing" && (
            <div className={cn("grid gap-0.5", panelTokens)}>
              <span className="mb-1.5 text-[12px] leading-4 text-muted-foreground tabular-nums">
                Started at +{took(it.start)} into the run
              </span>
              {phases.map((p) => {
                const isQueued = p.id === "queued";
                const isWaiting = p.id === "waiting";
                const isLivePhase =
                  it.running &&
                  p.ms === phases[phases.length - 1].ms &&
                  p.id === phases[phases.length - 1].id;
                return (
                  <div
                    key={p.id}
                    className="grid grid-cols-[112px_minmax(0,1fr)_56px] @max-[520px]:grid-cols-[96px_minmax(0,1fr)_52px] items-center gap-2.5 h-7"
                    data-phase={p.id}
                    data-kind={c.kind}
                    data-status={c.status}
                  >
                    <span className="truncate text-[12px] leading-4 text-muted-foreground">
                      {p.label}
                    </span>
                    <span className="relative h-3">
                      <span
                        className={cn(
                          "absolute left-[calc(var(--a)*100%)] w-[max(2px,calc(var(--b)*100%))] motion-safe:animate-[clip-reveal_480ms_cubic-bezier(0.32,0.72,0.24,1)_backwards] motion-reduce:animate-none",
                          isQueued
                            ? "top-[calc(50%-0.5px)] h-px rounded-none bg-foreground/25"
                            : isWaiting
                              ? "inset-y-0 rounded-[4px] [background:repeating-linear-gradient(-45deg,var(--k-hatch)_0_1.5px,transparent_1.5px_4px),var(--k-bg)] shadow-[inset_0_0_0_0.5px_var(--k-edge)]"
                              : "inset-y-0 rounded-[4px] bg-[var(--k-bg)] shadow-[inset_0_0_0_0.5px_var(--k-edge)]",
                        )}
                        style={
                          {
                            "--a": (p.at - it.start) / dur,
                            "--b": p.ms / dur,
                          } as CSSProperties
                        }
                      />
                    </span>
                    <span className="text-[12px] leading-4 text-right text-foreground whitespace-nowrap tabular-nums">
                      <span
                        className={cn(isLivePhase && LIVE_SHIMMER_CLASS)}
                        data-live={isLivePhase ? "" : undefined}
                      >
                        {took(p.ms)}
                      </span>
                    </span>
                  </div>
                );
              })}
              <div className="grid grid-cols-[112px_minmax(0,1fr)_56px] @max-[520px]:grid-cols-[96px_minmax(0,1fr)_52px] items-center gap-2.5 h-[33px] mt-1 pt-1 border-t border-border/60">
                <span className="truncate text-[12px] font-medium leading-4 text-foreground">
                  Total
                </span>
                <span className="truncate text-[12px] leading-4 text-muted-foreground tabular-nums">
                  {c.kind === "llm" && it.tokens > 0
                    ? `${compact(c.tokensIn)} in · ${compact(c.tokensOut)} out${speed ? ` · ${compact(speed)} tok/s` : ""}`
                    : c.kind === "tool" && fin(c.bytes) !== undefined
                      ? bytes(c.bytes)
                      : ""}
                </span>
                <span className="text-[12px] font-medium leading-4 text-right text-foreground whitespace-nowrap tabular-nums">
                  {took(it.dur)}
                </span>
              </div>
            </div>
          )}
          {tab === "retries" &&
            (tries.length ? (
              <ol className="grid gap-2.5 m-0 p-0 list-none">
                {[
                  ...tries.map((r) => ({
                    start: r.start,
                    duration: pos(r.duration),
                    code: r.code,
                    error: r.error,
                    last: false,
                  })),
                  {
                    start: it.start,
                    duration: it.dur,
                    code: c.code,
                    error: c.status === "failed" ? c.error : undefined,
                    last: true,
                  },
                ].map((r, k, all) => {
                  const next = all[k + 1];
                  const wait = next ? next.start - (r.start + r.duration) : 0;
                  const bad = !r.last || c.status === "failed";
                  const badgeState = bad ? (r.last ? "failed" : "retried") : "ok";
                  return (
                    <li key={k} className="flex gap-2.5 min-w-0">
                      <span className="grid flex-none place-items-center w-5 h-5 rounded-full bg-muted text-[11px] font-medium leading-4 text-muted-foreground tabular-nums">
                        {k + 1}
                      </span>
                      <span className="grid gap-0.5 min-w-0">
                        <span className="flex items-center gap-2 min-w-0 min-h-5">
                          <span
                            className={badgeVariants({ state: badgeState })}
                            data-state={badgeState}
                          >
                            {r.code ?? (bad ? "Error" : r.last && it.running ? "…" : "OK")}
                          </span>
                          <span className="min-w-0 truncate text-foreground" dir="auto">
                            {r.error ??
                              (r.last
                                ? it.running
                                  ? "In flight"
                                  : c.status === "failed"
                                    ? "Failed"
                                    : "Went through"
                                : "Failed")}
                          </span>
                        </span>
                        <span className="text-[12px] leading-4 text-muted-foreground tabular-nums">
                          +{took(r.start)} · took {took(r.duration)}
                          {wait > 0 ? ` · waited ${took(wait)}` : ""}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="m-0 py-[18px] text-[12px] leading-4 text-center text-muted-foreground">
                No retries – it went through on the first try.
              </p>
            ))}
        </div>
      </div>
    );
  };

  /* ---------- The picture ---------- */

  const stripTicks = ticks.map((v) => (
    <span
      key={v}
      className="absolute inset-y-0 left-[calc(var(--v)*100%/var(--tcn-range))] w-[0.5px] bg-border/70 @max-[360px]:even:[&>span]:hidden"
      style={{ "--v": v } as CSSProperties}
    >
      <span className="absolute top-[3px] left-[5px] text-[11px] leading-[14px] text-muted-foreground whitespace-nowrap tabular-nums">
        {tickLabel(v)}
      </span>
    </span>
  ));

  const head = (key: SortKey | null, label: string, col?: string) => {
    const colHide =
      col === "agent"
        ? "@max-[700px]:hidden"
        : col === "size"
          ? "@max-[520px]:hidden justify-end"
          : col === "time"
            ? "justify-end"
            : undefined;
    if (!key) {
      return (
        <span
          className={cn(
            "flex items-center min-w-0 h-full text-[12px] font-medium leading-4 text-muted-foreground whitespace-nowrap",
            colHide,
          )}
          role="columnheader"
          data-col={col}
        >
          {label}
        </span>
      );
    }
    const onSort = sort.key === key;
    return (
      <span
        className={cn(
          "flex items-center min-w-0 h-full text-[12px] font-medium leading-4 text-muted-foreground whitespace-nowrap",
          colHide,
        )}
        role="columnheader"
        data-col={col}
        aria-sort={onSort ? (sort.dir === 1 ? "ascending" : "descending") : "none"}
      >
        <ControlButton
          type="button"
          className={cn(
            "inline-flex items-center gap-[3px] h-5 -mx-[5px] px-[5px] py-0 rounded-[5px] border-0 bg-transparent cursor-pointer transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 motion-reduce:transition-none",
            onSort && "text-foreground",
          )}
          data-on={onSort ? "" : undefined}
          data-dir={sort.dir === 1 ? "up" : "down"}
          onClick={() => changeSort(key)}
        >
          {label}
          <SortArrow active={onSort} up={sort.dir === 1} />
        </ControlButton>
      </span>
    );
  };

  return (
    <div
      ref={rootRef}
      data-slot="tool-calls-network"
      className={cn(
        "group/root @container relative box-border w-full min-w-0 overflow-hidden rounded-panel bg-card shadow-card font-sans text-[13px] font-normal leading-5 text-left text-muted-foreground antialiased forced-colors:border forced-colors:border-[CanvasText]",
        "[--tcn-row:28px] [--tcn-bar:12px] [--tcn-pad:12px] [--tcn-range:10000] [--tcn-from:0] [--tcn-span:10000]",
        className,
      )}
      data-live={live ? "" : undefined}
      data-panel={openItem ? "" : undefined}
      style={
        {
          "--tcn-at": now,
          "--tcn-rows": visible,
        } as CSSProperties
      }
    >
      <div
        data-slot="tool-calls-network-toolbar"
        className="flex items-center gap-2 py-2.5 px-[var(--tcn-pad)] @max-[520px]:flex-wrap"
      >
        <div
          data-slot="tool-calls-network-filters"
          className="flex flex-none gap-0.5 p-0.5 rounded-md bg-muted @max-[520px]:flex-[1_1_100%] @max-[520px]:min-w-0 @max-[520px]:overflow-x-auto @max-[520px]:no-scrollbar"
          role="radiogroup"
          aria-label="Show"
          onKeyDown={(e) => {
            const i = FILTERS.findIndex((f) => f.id === filter);
            const next =
              e.key === "ArrowRight" || e.key === "ArrowDown"
                ? i + 1
                : e.key === "ArrowLeft" || e.key === "ArrowUp"
                  ? i - 1
                  : null;
            if (next === null) return;
            e.preventDefault();
            const f = FILTERS[(next + FILTERS.length) % FILTERS.length].id;
            setFilter(f);
            (e.currentTarget.querySelector(`[data-id="${f}"]`) as HTMLElement | null)?.focus();
          }}
        >
          {FILTERS.map((f) => (
            <ControlButton
              key={f.id}
              type="button"
              role="radio"
              data-id={f.id}
              className="inline-flex flex-none items-center gap-[5px] h-6 px-[9px] py-0 rounded-[6px] border-0 bg-transparent text-[12px] font-medium leading-4 text-muted-foreground whitespace-nowrap cursor-pointer transition-[background-color,color,box-shadow] duration-150 hover:text-foreground aria-checked:bg-card aria-checked:text-foreground aria-checked:shadow-xs focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 motion-reduce:transition-none @max-[520px]:flex-1 @max-[520px]:justify-center @max-[520px]:px-1.5 @max-[360px]:gap-[3px] @max-[360px]:px-1 forced-colors:aria-checked:border forced-colors:aria-checked:border-[Highlight]"
              aria-checked={filter === f.id}
              tabIndex={filter === f.id ? 0 : -1}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
              <span className="font-normal text-muted-foreground tabular-nums">
                {counts[f.id].toLocaleString("en-US")}
              </span>
            </ControlButton>
          ))}
        </div>
        <label
          data-slot="tool-calls-network-search"
          className="flex flex-[1_1_160px] items-center gap-1.5 min-w-0 max-w-[240px] h-7 ml-auto pr-1 pl-[9px] rounded-md bg-muted text-muted-foreground shadow-[inset_0_0_0_0.5px_transparent] cursor-text transition-[box-shadow,background-color] duration-150 focus-within:bg-card focus-within:shadow-[inset_0_0_0_1px_var(--input)] motion-reduce:transition-none @max-[520px]:flex-[1_1_100%] @max-[520px]:max-w-none @max-[520px]:ml-0"
        >
          <SearchIcon />
          <BaseInput
            type="search"
            placeholder="Filter calls"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Filter calls by name or agent"
            className="flex-1 min-w-0 h-full p-0 border-0 outline-none bg-transparent font-sans text-[13px] text-foreground placeholder:text-muted-foreground appearance-none [&::-webkit-search-cancel-button]:appearance-none"
            onKeyDown={(e) => e.key === "Escape" && query && (e.preventDefault(), setQuery(""))}
          />
          {query && (
            <ControlButton
              type="button"
              className="grid flex-none place-items-center w-5 h-5 rounded-[5px] border-0 bg-transparent text-muted-foreground cursor-pointer hover:bg-foreground/8 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
              aria-label="Clear filter"
              onClick={() => setQuery("")}
            >
              <Cancel size={12} />
            </ControlButton>
          )}
        </label>
      </div>
      <div data-slot="tool-calls-network-overview" className="relative px-[var(--tcn-pad)] pb-2.5">
        <div
          ref={stripRef}
          data-slot="tool-calls-network-strip"
          className="relative h-[52px] rounded-md bg-muted/60 shadow-[inset_0_0_0_0.5px_var(--border)] cursor-crosshair touch-pan-y outline-none select-none focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
          role="group"
          tabIndex={0}
          aria-label={
            brush
              ? `Time range ${tickLabel(brush[0])} to ${tickLabel(brush[1])} – arrows move it, Shift arrows resize it, Escape clears it`
              : "Timeline – drag to pick a time range, or press an arrow key"
          }
          data-brush={brush ? "" : undefined}
          onPointerDown={onStripDown}
          onPointerMove={onStripMove}
          onPointerUp={onStripUp}
          onPointerCancel={onStripUp}
          onKeyDown={onStripKey}
        >
          <div className="absolute inset-0 overflow-hidden rounded-[inherit]" aria-hidden="true">
            {stripTicks}
            {placed.map((it) => (
              <span
                key={it.c.id}
                className={cn(
                  "absolute [--p:min(7px,calc(28px/var(--n)))] top-[calc(19px+(28px-var(--n)*var(--p))/2+var(--l)*var(--p))] left-[calc(var(--s)*100%/var(--tcn-range))] w-[max(2px,calc(var(--w)*100%/var(--tcn-range)))] h-[max(1px,calc(var(--p)-2.5px))] rounded-[1.5px] motion-safe:animate-[fade-in_360ms_ease_both] motion-reduce:animate-none",
                  it.failed
                    ? "bg-[color-mix(in_srgb,var(--destructive)_52%,transparent)]"
                    : it.c.kind === "llm"
                      ? "bg-[color-mix(in_srgb,var(--ui-indigo)_42%,transparent)]"
                      : "bg-[color-mix(in_srgb,var(--ui-cyan)_38%,transparent)]",
                )}
                data-kind={it.c.kind}
                data-status={it.failed ? "failed" : it.running ? "running" : undefined}
                style={
                  {
                    "--s": it.first,
                    "--w": it.end - it.first,
                    "--l": laneOf.get(it.c.id) ?? 0,
                    "--n": lanes,
                  } as CSSProperties
                }
              />
            ))}
            {following && (
              <span className="absolute inset-y-0 left-[calc(var(--tcn-from)*100%/var(--tcn-range))] w-[calc(var(--tcn-span)*100%/var(--tcn-range))] rounded-[4px] bg-foreground/[0.035] dark:bg-foreground/[0.05] shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--foreground)_16%,transparent)] pointer-events-none motion-safe:animate-[fade-in_360ms_ease_both] motion-reduce:animate-none" />
            )}
            {live && (
              <span className="absolute inset-y-0 left-[calc(var(--tcn-at)*100%/var(--tcn-range))] w-px bg-info/55" />
            )}
          </div>
          {brush && (
            <>
              <span
                className="absolute inset-y-0 left-0 w-[calc(var(--a)*100%/var(--tcn-range))] rounded-l-md bg-card/62 pointer-events-none"
                data-side="a"
                style={{ "--a": brush[0], "--b": brush[1] } as CSSProperties}
                aria-hidden="true"
              />
              <span
                className="absolute inset-y-0 right-0 left-[calc(var(--b)*100%/var(--tcn-range))] rounded-r-md bg-card/62 pointer-events-none"
                data-side="b"
                style={{ "--a": brush[0], "--b": brush[1] } as CSSProperties}
                aria-hidden="true"
              />
              <span
                className="absolute inset-y-0 left-[calc(var(--a)*100%/var(--tcn-range))] w-[max(2px,calc((var(--b)-var(--a))*100%/var(--tcn-range)))] rounded-[4px] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.22)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.3)] cursor-grab"
                style={{ "--a": brush[0], "--b": brush[1] } as CSSProperties}
                aria-hidden="true"
              >
                <span
                  className="absolute top-[calc(50%-8px)] -left-0.5 w-1 h-4 rounded-[2px] bg-card dark:bg-secondary shadow-[0_0_0_0.5px_rgb(0_0_0/0.3),0_1px_2px_rgb(0_0_0/0.12)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.35),0_1px_2px_rgb(0_0_0/0.5)] cursor-ew-resize [@media(pointer:coarse)]:w-2 [@media(pointer:coarse)]:h-[22px] [@media(pointer:coarse)]:top-[calc(50%-11px)] [@media(pointer:coarse)]:-left-1"
                  data-side="a"
                />
                <span
                  className="absolute top-[calc(50%-8px)] -right-0.5 w-1 h-4 rounded-[2px] bg-card dark:bg-secondary shadow-[0_0_0_0.5px_rgb(0_0_0/0.3),0_1px_2px_rgb(0_0_0/0.12)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.35),0_1px_2px_rgb(0_0_0/0.5)] cursor-ew-resize [@media(pointer:coarse)]:w-2 [@media(pointer:coarse)]:h-[22px] [@media(pointer:coarse)]:top-[calc(50%-11px)] [@media(pointer:coarse)]:-right-1"
                  data-side="b"
                />
              </span>
            </>
          )}
        </div>
        {brush && (
          <ControlButton
            type="button"
            data-slot="tool-calls-network-chip"
            className="group/chip absolute top-[5px] right-[calc(var(--tcn-pad)+5px)] z-1 inline-flex items-center gap-1.5 h-[22px] pr-1 pl-2 rounded-[6px] border-0 bg-card shadow-xs text-[12px] leading-4 text-muted-foreground whitespace-nowrap tabular-nums cursor-pointer motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none"
            onClick={() => setBrush(null)}
            aria-label={`Clear time range ${tickLabel(brush[0])} to ${tickLabel(brush[1])}`}
          >
            <span>
              {tickLabel(brush[0])} – {tickLabel(brush[1])}
            </span>
            <span className="inline-flex items-center gap-[3px] h-4 px-[5px] rounded-[4px] bg-muted font-medium text-foreground group-hover/chip:bg-foreground/10">
              Clear
              <Cancel size={11} />
            </span>
          </ControlButton>
        )}
      </div>
      <div
        data-slot="tool-calls-network-body"
        className="relative border-t border-border/70 [--tcn-wf:clamp(140px,32%,300px)] [--tcn-cols:16px_minmax(0,1fr)_minmax(0,116px)_64px_52px_var(--tcn-wf)] @max-[700px]:[--tcn-wf:clamp(110px,30%,220px)] @max-[700px]:[--tcn-cols:16px_minmax(0,1fr)_60px_52px_var(--tcn-wf)] @max-[520px]:[--tcn-wf:clamp(72px,28%,140px)] @max-[520px]:[--tcn-cols:16px_minmax(0,1fr)_48px_var(--tcn-wf)]"
      >
        <div
          data-slot="tool-calls-network-grid"
          role="treegrid"
          aria-label={title}
          aria-rowcount={total + 1}
          aria-colcount={6}
        >
          <div
            data-slot="tool-calls-network-head"
            className="relative grid grid-cols-[var(--tcn-cols)] gap-x-2.5 @max-[520px]:gap-x-2 items-center h-[var(--tcn-row)] pl-[calc(var(--tcn-pad)-2px)] pr-[var(--tcn-pad)] overflow-hidden [scrollbar-width:thin] [scrollbar-gutter:stable] shadow-[inset_0_-0.5px_0_var(--border)]"
            role="row"
            aria-rowindex={1}
          >
            <span
              className="flex items-center min-w-0 h-full text-[12px] font-medium leading-4 text-muted-foreground whitespace-nowrap"
              role="columnheader"
              aria-label="Status"
            />
            {head("name", "Name")}
            {head(null, "Agent", "agent")}
            {head("size", "Size", "size")}
            {head("time", "Time", "time")}
            <span
              className="flex items-center min-w-0 h-full text-[12px] font-medium leading-4 text-muted-foreground whitespace-nowrap"
              role="columnheader"
              aria-sort={
                sort.key === "start" ? (sort.dir === 1 ? "ascending" : "descending") : "none"
              }
            >
              <ControlButton
                type="button"
                className={cn(
                  "inline-flex items-center gap-[3px] h-5 -mx-[5px] px-[5px] py-0 rounded-[5px] border-0 bg-transparent cursor-pointer transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 motion-reduce:transition-none",
                  sort.key === "start" && "text-foreground",
                )}
                data-on={sort.key === "start" ? "" : undefined}
                data-dir={sort.dir === 1 ? "up" : "down"}
                onClick={() => changeSort("start")}
                onPointerEnter={() => setShowLegend(true)}
                onPointerLeave={() => setShowLegend(false)}
                onFocus={(e) => e.currentTarget.matches(":focus-visible") && setShowLegend(true)}
                onBlur={() => setShowLegend(false)}
                aria-describedby={`${uid}-legend`}
              >
                Waterfall
                <SortArrow active={sort.key === "start"} up={sort.dir === 1} />
              </ControlButton>
            </span>
          </div>
          <div
            ref={scrollRef}
            data-slot="tool-calls-network-scroll"
            className="relative h-[calc(var(--tcn-rows)*var(--tcn-row)+4px)] overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-width:thin] [scrollbar-gutter:stable]"
            role="rowgroup"
            onScroll={onScroll}
          >
            <div
              className="relative"
              style={{
                height: total * ROW,
              }}
            >
              {windowItems.map((it) => {
                const index = ordered.indexOf(it);
                return (
                  <CallRow
                    key={it.c.id}
                    it={it}
                    index={index}
                    who={whoOf(it.c.agent)}
                    open={wantOpen === it.c.id}
                    focusable={activeId === it.c.id}
                    enter={enterOf(it, index - firstRow)}
                    on={on}
                  />
                );
              })}
            </div>
            {total === 0 && (
              <div
                data-slot="tool-calls-network-empty"
                className="absolute inset-0 grid place-content-center justify-items-center gap-2 p-4 text-center"
              >
                {items.length === 0 ? (
                  <>
                    <b className="font-medium text-foreground">No calls yet</b>
                    <span className="-mt-1.5 text-[12px] leading-4 text-muted-foreground">
                      Calls show up here as the agents make them.
                    </span>
                  </>
                ) : (
                  <>
                    <b className="font-medium text-foreground">No calls match</b>
                    <ControlButton
                      type="button"
                      className="inline-flex items-center h-7 px-2.5 py-0 rounded-[6px] border-0 bg-muted text-[13px] font-medium text-foreground cursor-pointer transition-colors duration-150 hover:bg-muted/80"
                      onClick={() => {
                        setFilter("all");
                        setQuery("");
                        setBrush(null);
                      }}
                    >
                      Clear filters
                    </ControlButton>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
        <span
          data-slot="tool-calls-network-legend"
          className={cn(
            "absolute top-[calc(var(--tcn-row)-2px)] right-[var(--tcn-pad)] z-4 grid gap-1.5 w-max px-3 py-2.5 rounded-lg bg-popover shadow-float text-[12px] font-normal leading-4 text-muted-foreground pointer-events-none transition-[opacity,transform,visibility] duration-[160ms,160ms,0ms] ease-[ease,cubic-bezier(0.32,0.72,0.24,1),linear] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
            showLegend
              ? "opacity-100 visible translate-y-0 [transition-delay:240ms,240ms,0ms]"
              : "opacity-0 invisible -translate-y-0.5 [transition-delay:0ms,0ms,160ms]",
          )}
          id={`${uid}-legend`}
          role="tooltip"
        >
          <span className="flex items-center gap-2" data-phase="queued">
            <i className="flex-none w-[22px] h-px bg-foreground/25" aria-hidden="true" />
            Queued
          </span>
          <span className="flex items-center gap-2" data-phase="waiting">
            <i
              className="flex-none w-[22px] h-2.5 rounded-[3px] [background:repeating-linear-gradient(-45deg,color-mix(in_srgb,var(--ui-indigo)_22%,transparent)_0_1.5px,transparent_1.5px_4px),color-mix(in_srgb,var(--ui-indigo)_12%,transparent)] shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--ui-indigo)_34%,transparent)]"
              aria-hidden="true"
            />
            Waiting / TTFT
          </span>
          <span className="flex items-center gap-2" data-phase="streaming">
            <i
              className="flex-none w-[22px] h-2.5 rounded-[3px] bg-[color-mix(in_srgb,var(--ui-indigo)_12%,transparent)] shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--ui-indigo)_34%,transparent)]"
              aria-hidden="true"
            />
            Streaming
          </span>
          <span className="flex items-center gap-2" data-phase="exec">
            <i
              className="flex-none w-[22px] h-2.5 rounded-[3px] bg-[color-mix(in_srgb,var(--ui-cyan)_11%,transparent)] shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--ui-cyan)_32%,transparent)]"
              aria-hidden="true"
            />
            Tool exec
          </span>
          <span className="flex items-center gap-2" data-phase="error">
            <i
              className="flex-none w-[22px] h-2.5 rounded-[3px] bg-destructive-soft shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--destructive)_38%,transparent)]"
              aria-hidden="true"
            />
            Failed
          </span>
        </span>
        {unseen.length > 0 && !openItem && (
          <ControlButton
            type="button"
            data-slot="tool-calls-network-new"
            className="absolute inset-x-0 bottom-2.5 z-3 mx-auto w-fit inline-flex items-center gap-[5px] h-[26px] pr-2.5 pl-2 rounded-[13px] border-0 bg-card shadow-float text-[12px] font-medium leading-4 text-foreground whitespace-nowrap tabular-nums cursor-pointer motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[240ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none forced-colors:border forced-colors:border-[CanvasText]"
            onClick={() => toBottom(true)}
          >
            <ArrowDown />
            {unseen.length.toLocaleString("en-US")} new
          </ControlButton>
        )}
        {panelItem && panel(panelItem)}
      </div>
      <div
        data-slot="tool-calls-network-foot"
        className="flex items-center gap-2.5 min-h-10 py-2 pr-3 pl-3.5 @max-[400px]:pr-2.5 border-t border-border/70"
      >
        <span
          className="flex flex-1 flex-wrap items-center gap-x-[13px] gap-y-1 @max-[400px]:gap-x-[11px] min-w-0 text-[12px] leading-4 text-muted-foreground tabular-nums"
          aria-live="polite"
        >
          {summary.map((s) => (
            <span
              key={s.id}
              className={cn(
                "inline-flex items-center gap-[5px] whitespace-nowrap [&>svg]:w-3.5 [&>svg]:h-3.5",
                s.bad ? "[&>svg]:text-destructive" : "[&>svg]:text-muted-foreground",
              )}
              data-bad={s.bad ? "" : undefined}
            >
              {s.icon}
              <span
                className={cn(s.live && LIVE_SHIMMER_CLASS)}
                data-live={s.live ? "" : undefined}
              >
                {s.text}
                {s.unit && <span className="@max-[400px]:sr-only"> {s.unit}</span>}
              </span>
            </span>
          ))}
        </span>
        {live && (
          <span
            data-slot="tool-calls-network-live"
            className={cn(
              pillVariants({ status: "running" }),
              "@max-[400px]:justify-center @max-[400px]:w-5 @max-[400px]:px-0",
            )}
            data-status="running"
            title="Live"
          >
            <span
              className="w-1.5 h-1.5 rounded-full bg-current motion-safe:animate-[pulse-soft_1400ms_ease-in-out_infinite] motion-reduce:animate-none"
              aria-hidden="true"
            />
            <span className="@max-[400px]:sr-only">Live</span>
          </span>
        )}
      </div>
    </div>
  );
}

export default ToolCallNetwork;
