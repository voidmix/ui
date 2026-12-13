"use client";

import { cva } from "class-variance-authority";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type QueueJobKind = "llm" | "tool" | "agent" | "human";
export type QueueJobStatus = "queued" | "running" | "done" | "failed";
export type QueueJobPriority = "high" | "normal" | "low";

export type QueueJob = {
  id: string;
  name: string;
  kind: QueueJobKind;
  status: QueueJobStatus;
  priority?: QueueJobPriority;
  enqueuedAt: number;
  startedAt?: number;
  endedAt?: number;
  worker?: string;
  progress?: number;
  estimate?: number;
  attempt?: number;
  maxAttempts?: number;
  detail?: string;
  icon?: ReactNode;
  error?: string;
};

export type QueueWorker = {
  id: string;
  name: string;
  detail?: string;
  icon?: ReactNode;
};

export type QueueRateLimit = {
  from: number;
  until: number;
  label?: string;
};

export type AgentQueueProps = {
  jobs: QueueJob[];
  workers: QueueWorker[];
  now?: number;
  rateLimits?: QueueRateLimit[];
  paused?: boolean;
  onPausedChange?: (paused: boolean) => void;
  onConcurrencyChange?: (workers: number) => void;
  minConcurrency?: number;
  maxConcurrency?: number;
  backpressure?: number;
  window?: number;
  totals?: { done?: number; failed?: number };
  openId?: string | null;
  defaultOpenId?: string | null;
  onOpenChange?: (id: string | null, job?: QueueJob) => void;
  onPromote?: (job: QueueJob) => void;
  onCancel?: (job: QueueJob) => void;
  title?: string;
  name?: string;
  className?: string;
};

const KIND: Record<QueueJobKind, string> = {
  llm: "LLM call",
  tool: "Tool call",
  agent: "Sub-agent",
  human: "Human review",
};
const STATUS: Record<QueueJobStatus, string> = {
  queued: "Waiting",
  running: "Running",
  done: "Done",
  failed: "Failed",
};
const RANK: Record<QueueJobPriority, number> = { high: 0, normal: 1, low: 2 };

const LAND = 1100;
const FLASH = 1500;
const JUMP = 520;

const HOLD_DONE = 200;
const HOLD_FAIL = 520;
const MINUTE = 60_000;

const SCALES = [
  4, 6, 8, 10, 12, 16, 20, 24, 30, 40, 50, 60, 80, 100, 120, 160, 200, 300, 400, 500, 600, 800,
  1000, 1500, 2000,
];

const took = (ms: number) => {
  const v = Math.max(0, ms);
  if (v < 10_000) return `${(v / 1000).toFixed(1)}s`;
  const s = Math.round(v / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, "0")}s`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ${String(m % 60).padStart(2, "0")}m` : `${Math.floor(h / 24)}d ${h % 24}h`;
};
const int = (n: number) => Math.round(n).toLocaleString("en-US");

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const count = (n: number) => (Math.round(n) < 100_000 ? int(n) : compact.format(Math.round(n)));
const pct = (list: number[], p: number) => {
  if (!list.length) return 0;
  const s = [...list].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const initials = (name: string) => {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((w) => /^[\p{L}\p{N}]/u.test(w));
  const marks = words.slice(0, 2).map((w) => Array.from(w)[0]);
  return (marks.length ? marks.join("") : (Array.from(name.trim())[0] ?? "")).toUpperCase();
};

const r2 = (n: number) => Math.round(n * 100) / 100;

const smooth = (p: [number, number][]) => {
  const n = p.length;
  if (n < 2) return "";
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = p[i + 1][0] - p[i][0] || 1e-6;
    m[i] = (p[i + 1][1] - p[i][1]) / dx[i];
  }
  const t: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++)
    t[i] =
      m[i - 1] * m[i] <= 0
        ? 0
        : (3 * (dx[i - 1] + dx[i])) /
          ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
  t[n - 1] = m[n - 2];
  let d = `M${r2(p[0][0])},${r2(p[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${r2(p[i][0] + h)},${r2(p[i][1] + t[i] * h)} ${r2(p[i + 1][0] - h)},${r2(p[i + 1][1] - t[i + 1] * h)} ${r2(p[i + 1][0])},${r2(p[i + 1][1])}`;
  }
  return d;
};

type Box = { x: number; y: number; w: number; h: number };
type Layout = {
  narrow: boolean;
  height: number;
  pad: number;
  heads: { queue: Box; workers: Box };
  chips: Box[];
  well: Box;
  grid: { x: number; y: number; cols: number; rows: number; step: number };
  slots: Box[];
  rail: { x: number; y: number; w: number; h: number };
  done: Box;
  failed: Box;
};
const SQ = 12;
const STEP = 16;
const CHIP = 28;
const SLOT = 40;
const GAP = 6;
const WELL = 10;

const GUTTER = 26;
const gridIn = (well: Box, rows: number) => {
  const cols = Math.max(2, Math.floor((well.w - 2 * WELL + STEP - SQ) / STEP));
  const h = rows * STEP - (STEP - SQ);
  return {
    x: well.x + WELL,
    y: well.y + (well.h - h) / 2,
    cols,
    rows,
    step: (well.w - 2 * WELL - SQ) / (cols - 1),
  };
};

const layoutFor = (W: number, n: number): Layout => {
  const narrow = W < 600;
  const count = Math.max(1, n);
  const slotsH = count * SLOT + (count - 1) * GAP;
  if (!narrow) {
    const pad = 16;
    const top = 14;
    const y0 = top + 16 + 10;
    const qw = clamp(Math.round(W * 0.26), 188, 236);
    const bw = 92;
    const g = 24;
    const content = Math.max(slotsH, 4 * SLOT + 3 * GAP);
    const qx = pad;
    const wx = pad + qw + g;
    const ww = W - 2 * pad - qw - bw - 2 * g;
    const bx = W - pad - bw;
    const chips = [0, 1, 2].map((i) => ({ x: qx, y: y0 + i * (CHIP + 4), w: qw, h: CHIP }));
    const gy = y0 + 3 * (CHIP + 4) + 2;
    const rows = Math.max(1, Math.floor((y0 + content - gy - 2 * WELL + STEP - SQ) / STEP));
    const well = { x: qx, y: gy, w: qw, h: y0 + content - gy };
    const iw = clamp(Math.round(ww * 0.4), 112, 164);
    const half = (content - 8) / 2;
    return {
      narrow,
      height: y0 + content + 18,
      pad,
      heads: { queue: { x: qx, y: top, w: qw, h: 16 }, workers: { x: wx, y: top, w: ww, h: 16 } },
      chips,
      well,
      grid: gridIn(well, rows),
      slots: Array.from({ length: n }, (_, i) => ({
        x: wx,
        y: y0 + i * (SLOT + GAP),
        w: ww,
        h: SLOT,
      })),
      rail: { x: iw, y: 6, w: ww - iw - 6, h: CHIP },
      done: { x: bx, y: y0, w: bw, h: half },
      failed: { x: bx, y: y0 + half + 8, w: bw, h: half },
    };
  }
  const pad = 12;
  const fw = W - 2 * pad;
  let y = 12;
  const queueHead = { x: pad, y, w: fw, h: 16 };
  y += 16 + 8;
  const chips = [0, 1].map((i) => ({ x: pad, y: y + i * (CHIP + 4), w: fw, h: CHIP }));
  const gy = y + 2 * (CHIP + 4) + 2;
  const well = { x: pad, y: gy, w: fw, h: 2 * STEP - (STEP - SQ) + 2 * WELL };
  y = gy + well.h;
  y += 18;
  const workersHead = { x: pad, y, w: fw, h: 16 };
  y += 16 + 8;
  const sy = y;
  y += slotsH;
  y += 12;

  const iw = 40;
  const half = (fw - 8) / 2;
  return {
    narrow,
    height: y + 40 + 12,
    pad,
    heads: { queue: queueHead, workers: workersHead },
    chips,
    well,
    grid: gridIn(well, 2),
    slots: Array.from({ length: n }, (_, i) => ({
      x: pad,
      y: sy + i * (SLOT + GAP),
      w: fw,
      h: SLOT,
    })),
    rail: { x: iw, y: 6, w: fw - iw - 6, h: CHIP },
    done: { x: pad, y, w: half, h: 40 },
    failed: { x: pad + half + 8, y, w: half, h: 40 },
  };
};

const kindTokens = (kind: QueueJobKind, status?: QueueJobStatus, flash?: boolean) => {
  if (status === "failed" || flash) {
    return "[--k-bg:var(--destructive-soft)] [--k-edge:color-mix(in_srgb,var(--destructive)_36%,transparent)] [--k-ink:var(--destructive)] [--k-sq:color-mix(in_srgb,var(--destructive)_36%,transparent)]";
  }
  if (status === "done") {
    return "[--k-bg:var(--success-soft)] [--k-edge:color-mix(in_srgb,var(--success)_34%,transparent)] [--k-ink:var(--success)] [--k-sq:color-mix(in_srgb,var(--success)_34%,transparent)]";
  }
  if (kind === "llm") {
    return "[--k-bg:color-mix(in_srgb,var(--ui-indigo)_12%,transparent)] [--k-edge:color-mix(in_srgb,var(--ui-indigo)_34%,transparent)] [--k-ink:var(--ui-indigo)] [--k-sq:color-mix(in_srgb,var(--ui-indigo)_24%,transparent)]";
  }
  if (kind === "tool") {
    return "[--k-bg:color-mix(in_srgb,var(--ui-cyan)_11%,transparent)] [--k-edge:color-mix(in_srgb,var(--ui-cyan)_32%,transparent)] [--k-ink:var(--ui-cyan)] [--k-sq:color-mix(in_srgb,var(--ui-cyan)_22%,transparent)]";
  }
  if (kind === "human") {
    return "[--k-bg:color-mix(in_srgb,var(--info)_11%,transparent)] [--k-edge:color-mix(in_srgb,var(--info)_30%,transparent)] [--k-ink:var(--info)] [--k-sq:color-mix(in_srgb,var(--info)_22%,transparent)]";
  }
  return "[--k-bg:color-mix(in_srgb,var(--foreground)_5%,transparent)] [--k-edge:color-mix(in_srgb,var(--foreground)_12%,transparent)] [--k-ink:var(--muted-foreground)] [--k-sq:color-mix(in_srgb,var(--foreground)_12%,transparent)]";
};

const pillVariants = cva(
  "inline-flex flex-none items-center gap-[5px] font-medium leading-4 whitespace-nowrap [&>svg]:size-[11px] forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      status: {
        live: "bg-info-soft text-info",
        running: "bg-info-soft text-info",
        limited: "bg-warning-soft text-warning",
        done: "bg-success-soft text-success",
        failed: "bg-destructive-soft text-destructive",
        idle: "bg-muted text-muted-foreground",
        paused: "bg-muted text-muted-foreground",
        queued: "bg-muted text-muted-foreground",
        halted: "bg-muted text-muted-foreground",
      },
      size: {
        head: "h-5 px-[7px] rounded-[5px] text-[12px]",
        pop: "h-[18px] ms-2 px-1.5 rounded-[4px] text-[11px]",
      },
    },
    defaultVariants: {
      status: "idle",
      size: "head",
    },
  },
);

const actionBtnVariants = cva(
  "inline-flex items-center gap-1.5 h-7 m-0 ps-1.5 pe-2.5 border-0 rounded-sm bg-card shadow-xs font-sans text-[13px] font-medium whitespace-nowrap cursor-pointer [-webkit-tap-highlight-color:transparent] transition-colors duration-[140ms] hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-pressed:text-info aria-pressed:[&>svg]:text-info [@media(pointer:coarse)]:h-9 motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText]",
  {
    variants: {
      kind: {
        default: "text-foreground [&>svg]:text-muted-foreground",
        danger: "text-destructive [&>svg]:text-destructive",
      },
      compact: {
        true: "[&>svg]:size-3",
        false: "[&>svg]:size-4",
      },
    },
    defaultVariants: {
      kind: "default",
      compact: false,
    },
  },
);

const S = (p: { children: ReactNode; size?: number }) => (
  <svg
    width={p.size ?? 14}
    height={p.size ?? 14}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    {p.children}
  </svg>
);
const QueueGlyph = () => (
  <S size={16}>
    <path
      d="M18 18H6C5.05719 18 4.58579 18 4.29289 17.7071C4 17.4142 4 16.9428 4 16C4 15.0572 4 14.5858 4.29289 14.2929C4.58579 14 5.05719 14 6 14H18C18.9428 14 19.4142 14 19.7071 14.2929C20 14.5858 20 15.0572 20 16C20 16.9428 20 17.4142 19.7071 17.7071C19.4142 18 18.9428 18 18 18Z"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
    <path
      d="M4 10H20"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
    <path
      d="M4 6H20"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </S>
);
const Pause = () => (
  <S>
    <path
      d="M4 7C4 5.58579 4 4.87868 4.43934 4.43934C4.87868 4 5.58579 4 7 4C8.41421 4 9.12132 4 9.56066 4.43934C10 4.87868 10 5.58579 10 7V17C10 18.4142 10 19.1213 9.56066 19.5607C9.12132 20 8.41421 20 7 20C5.58579 20 4.87868 20 4.43934 19.5607C4 19.1213 4 18.4142 4 17V7Z"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <path
      d="M14 7C14 5.58579 14 4.87868 14.4393 4.43934C14.8787 4 15.5858 4 17 4C18.4142 4 19.1213 4 19.5607 4.43934C20 4.87868 20 5.58579 20 7V17C20 18.4142 20 19.1213 19.5607 19.5607C19.1213 20 18.4142 20 17 20C15.5858 20 14.8787 20 14.4393 19.5607C14 19.1213 14 18.4142 14 17V7Z"
      stroke="currentColor"
      strokeWidth="1.8"
    />
  </S>
);
const Play = () => (
  <S>
    <path
      d="M18.8906 12.846C18.5371 14.189 16.8667 15.138 13.5257 17.0361C10.296 18.8709 8.6812 19.7884 7.37983 19.4196C6.8418 19.2671 6.35159 18.9776 5.95624 18.5787C5 17.6139 5 15.7426 5 12C5 8.2574 5 6.3861 5.95624 5.42132C6.35159 5.02245 6.8418 4.73288 7.37983 4.58042C8.6812 4.21165 10.296 5.12907 13.5257 6.96393C16.8667 8.86197 18.5371 9.811 18.8906 11.154C19.0365 11.7084 19.0365 12.2916 18.8906 12.846Z"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </S>
);
const Plus = () => (
  <S>
    <path
      d="M12 4V20M20 12H4"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </S>
);
const Minus = () => (
  <S>
    <path
      d="M20 12L4 12"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </S>
);
const Tick = () => (
  <S size={12}>
    <path
      d="M5 14L8.5 17.5L19 6.5"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.4"
    />
  </S>
);
const Cross = ({ size = 12, w = 2.4 }: { size?: number; w?: number }) => (
  <S size={size}>
    <path
      d="M18 6L6.00081 17.9992M17.9992 18L6 6.00085"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={w}
    />
  </S>
);
const Alert = () => (
  <S size={12}>
    <path
      d="M13.9248 21H10.0752C5.44476 21 3.12955 21 2.27636 19.4939C1.42317 17.9879 2.60736 15.9914 4.97574 11.9985L6.90057 8.75333C9.17559 4.91778 10.3131 3 12 3C13.6869 3 14.8244 4.91777 17.0994 8.75332L19.0243 11.9985C21.3926 15.9914 22.5768 17.9879 21.7236 19.4939C20.8704 21 18.5552 21 13.9248 21Z"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
    />
    <path
      d="M12 9V13"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.2"
    />
    <path
      d="M12 16.8V17"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.6"
    />
  </S>
);
const Retry = () => (
  <S size={10}>
    <path
      d="M20.4879 15C19.2524 18.4956 15.9187 21 12 21C7.02943 21 3 16.9706 3 12C3 7.02943 7.02943 3 12 3C15.7292 3 18.9286 5.26806 20.2941 8.5"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.6"
    />
    <path
      d="M15 9H18C19.4142 9 20.1213 9 20.5607 8.56066C21 8.12132 21 7.41421 21 6V3"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.6"
    />
  </S>
);
const Up = () => (
  <S size={10}>
    <path
      d="M12 5.5V19"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.8"
    />
    <path
      d="M18 11C18 11 13.5811 5.00001 12 5C10.4188 4.99999 6 11 6 11"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.8"
    />
  </S>
);
const KindGlyph = ({ kind }: { kind: QueueJobKind }) =>
  kind === "llm" ? (
    <S size={12}>
      <path
        d="M15 2L15.5387 4.39157C15.9957 6.42015 17.5798 8.00431 19.6084 8.46127L22 9L19.6084 9.53873C17.5798 9.99569 15.9957 11.5798 15.5387 13.6084L15 16L14.4613 13.6084C14.0043 11.5798 12.4202 9.99569 10.3916 9.53873L8 9L10.3916 8.46127C12.4201 8.00431 14.0043 6.42015 14.4613 4.39158L15 2Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="M7 12L7.38481 13.7083C7.71121 15.1572 8.84275 16.2888 10.2917 16.6152L12 17L10.2917 17.3848C8.84275 17.7112 7.71121 18.8427 7.38481 20.2917L7 22L6.61519 20.2917C6.28879 18.8427 5.15725 17.7112 3.70827 17.3848L2 17L3.70827 16.6152C5.15725 16.2888 6.28879 15.1573 6.61519 13.7083L7 12Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </S>
  ) : kind === "tool" ? (
    <S size={12}>
      <path
        d="M20.3584 13.3567C19.1689 14.546 16.9308 14.4998 13.4992 14.4998C11.2914 14.4998 9.50138 12.7071 9.50024 10.4993C9.50024 7.07001 9.454 4.83065 10.6435 3.64138C11.8329 2.45212 12.3583 2.50027 17.6274 2.50027C18.1366 2.49809 18.3929 3.11389 18.0329 3.47394L15.3199 6.18714C14.6313 6.87582 14.6294 7.99233 15.3181 8.68092C16.0068 9.36952 17.1234 9.36959 17.8122 8.68109L20.5259 5.96855C20.886 5.60859 21.5019 5.86483 21.4997 6.37395C21.4997 11.6422 21.5479 12.1675 20.3584 13.3567Z"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M13.5 14.5L7.32842 20.6716C6.22386 21.7761 4.433 21.7761 3.32843 20.6716C2.22386 19.567 2.22386 17.7761 3.32843 16.6716L9.5 10.5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </S>
  ) : kind === "agent" ? (
    <S size={12}>
      <path
        d="M13 7H11C8.19108 7 6.78661 7 5.77772 7.67412C5.34096 7.96596 4.96596 8.34096 4.67412 8.77772C4 9.78661 4 11.1911 4 14C4 16.8089 4 18.2134 4.67412 19.2223C4.96596 19.659 5.34096 20.034 5.77772 20.3259C6.78661 21 8.19108 21 11 21H13C15.8089 21 17.2134 21 18.2223 20.3259C18.659 20.034 19.034 19.659 19.3259 19.2223C20 18.2134 20 16.8089 20 14C20 11.1911 20 9.78661 19.3259 8.77772C19.034 8.34096 18.659 7.96596 18.2223 7.67412C17.2134 7 15.8089 7 13 7Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="M15 11V13M9 11V13M10 17H14"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="M12 7C12 5.11438 12 4.17157 11.4142 3.58579C10.8284 3 9.88562 3 8 3"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </S>
  ) : (
    <S size={12}>
      <path
        d="M20 21.0001C19.713 17.269 16.7289 14.3151 12.995 14.0662L12 13.9999C11.6446 14.0096 11.3134 14.0225 11.0008 14.0378C7.3 14.2192 4.28417 17.3057 4 21.0001"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <circle
        cx="12"
        cy="6.99988"
        r="4"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </S>
  );

function BinHit({
  count: n,
  kind,
  narrow,
}: {
  count: number;
  kind: "done" | "failed";
  narrow: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(n);
  useEffect(() => {
    if (prev.current === n) return;
    prev.current = n;
    if (reduced() || !ref.current) return;
    const anim = ref.current.animate(
      [
        { opacity: 0.45, transform: "scale(1)" },
        { opacity: 0, transform: "scale(1.45)" },
      ],
      { duration: 700, delay: 380, easing: "ease-out" },
    );
    return () => anim.cancel();
  }, [n]);
  return (
    <span
      ref={ref}
      className={cn(
        "pointer-events-none absolute left-3 size-5 rounded-[5px] opacity-0",
        narrow ? "top-2.5" : "top-3",
        kind === "done"
          ? "shadow-[0_0_0_1px_var(--success)]"
          : "shadow-[0_0_0_1px_var(--destructive)]",
      )}
      aria-hidden="true"
    />
  );
}

type Shape = "chip" | "square" | "bar" | "gone";
type Placed = { job: QueueJob; shape: Shape; box: Box; index?: number; flash: boolean; p?: number };
type Num = { el: HTMLElement | null; shown: number; target: number; fmt: (n: number) => string };

export function AgentQueue({
  jobs,
  workers,
  now: nowProp,
  rateLimits = [],
  paused = false,
  onPausedChange,
  onConcurrencyChange,
  minConcurrency = 1,
  maxConcurrency = 8,
  backpressure,
  window: span = 2 * MINUTE,
  totals,
  openId,
  defaultOpenId = null,
  onOpenChange,
  onPromote,
  onCancel,
  title = "Queue",
  name,
  className,
}: AgentQueueProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const jobEls = useRef(new Map<string, HTMLButtonElement>());
  const shaken = useRef(new Set<string>());
  const gradId = "agqc-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const [W, setW] = useState(0);
  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const width = W || 812;

  const [tick, setTick] = useState(() => Date.now());
  const now = nowProp ?? tick;
  const activeLimit = rateLimits.find((l) => l.from <= now && now < l.until);
  const limited = !!activeLimit;
  const queuedAll = jobs.filter((j) => j.status === "queued");
  const runningAll = jobs.filter((j) => j.status === "running");
  const needClock =
    nowProp === undefined && (queuedAll.length > 0 || runningAll.length > 0 || limited);

  const { mem, real, announce } = useQueueTransitions({
    jobs,
    backpressure,
    jobEls,
    shaken,
    now,
    activeLimit,
    limited,
    queuedAll,
  });

  const { L, order, K, capFull, overflow, cap, hiddenCount, slotOf, placed } = placeJobs({
    jobs,
    workers,
    width,
    queuedAll,
    runningAll,
    mem,
    real,
  });

  const { doneCount, failedCount, perMinute, p95, over, state } = summarizeQueue({
    jobs,
    paused,
    backpressure,
    totals,
    now,
    limited,
    queuedAll,
    runningAll,
  });

  const { ymax, gutter, plotW, plotH, line, area, bands, spanLabel, summary } = useQueueTimeline({
    jobs,
    rateLimits,
    backpressure,
    span,
    width,
    now,
    queuedAll,
    L,
    failedCount,
  });

  const num = useQueueAnimation({ rootRef, setTick, needClock, ymax });

  const [, bump] = useState(0);
  const pending =
    mem.current.gone.size > 0 ||
    mem.current.flash.size > 0 ||
    queuedAll.some(
      (j) => j.priority === "high" && real - (mem.current.seen.get(j.id)?.first ?? 0) < JUMP,
    );
  useEffect(() => {
    if (!pending) return;
    const t = window.setTimeout(() => bump((b) => b + 1), 120);
    return () => window.clearTimeout(t);
  });

  const [innerOpen, setInnerOpen] = useState<string | null>(defaultOpenId);
  const wantOpen = openId === undefined ? innerOpen : openId;
  const setOpen = (id: string | null) => {
    setInnerOpen(id);
    onOpenChange?.(id, id ? jobs.find((j) => j.id === id) : undefined);
  };
  const [hover, setHover] = useState<string | null>(null);
  const live2 = placed.filter((p) => p.shape !== "gone");
  const openPlaced = wantOpen ? live2.find((p) => p.job.id === wantOpen) : undefined;
  const hoverPlaced = !openPlaced && hover ? live2.find((p) => p.job.id === hover) : undefined;
  const cardOf = openPlaced ?? hoverPlaced;

  useEffect(() => {
    if (wantOpen && !openPlaced) setOpen(null);
  });
  useEffect(() => {
    if (!openPlaced) return;
    const away = (e: PointerEvent) => {
      const t = getEventTarget(e) as Node;
      if (popRef.current?.contains(t) || [...jobEls.current.values()].some((el) => el.contains(t)))
        return;
      setOpen(null);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  });

  const [popH, setPopH] = useState(120);
  useLayoutEffect(() => {
    const h = popRef.current?.offsetHeight;
    if (h && Math.abs(h - popH) > 1) setPopH(h);
  });

  const walkOrder = [
    ...runningAll
      .filter((j) => j.worker !== undefined && slotOf.has(j.worker))
      .sort((a, b) => slotOf.get(a.worker!)! - slotOf.get(b.worker!)!),
    ...order.slice(0, K + cap),
  ];
  const [active, setActive] = useState<string | null>(null);
  const activeId = active && walkOrder.some((j) => j.id === active) ? active : walkOrder[0]?.id;
  const focusJob = (j?: QueueJob) => {
    if (!j) return;
    setActive(j.id);
    jobEls.current.get(j.id)?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, j: QueueJob) => {
    const i = walkOrder.findIndex((x) => x.id === j.id);
    const keys: Record<string, () => void> = {
      ArrowDown: () => focusJob(walkOrder[i + 1]),
      ArrowRight: () => focusJob(walkOrder[i + 1]),
      ArrowUp: () => focusJob(walkOrder[i - 1]),
      ArrowLeft: () => focusJob(walkOrder[i - 1]),
      Home: () => focusJob(walkOrder[0]),
      End: () => focusJob(walkOrder[walkOrder.length - 1]),
      Escape: () => wantOpen && setOpen(null),
    };
    if (!keys[e.key]) return;
    e.preventDefault();
    keys[e.key]();
  };

  const progressOf = (j: QueueJob) =>
    j.status === "done" || j.status === "failed"
      ? 1
      : j.status !== "running"
        ? 0
        : clamp(
            j.progress ??
              (j.startedAt !== undefined && j.estimate ? (now - j.startedAt) / j.estimate : 0.5),
            0.015,
            1,
          );
  const describe = (p: Placed) => {
    const j = p.job;
    const bits = [j.name, KIND[j.kind]];
    if (j.status === "queued")
      bits.push(
        `waiting ${took(now - j.enqueuedAt)}`,
        `position ${int((p.index ?? 0) + 1)} of ${int(order.length)}`,
      );
    if (j.status === "running")
      bits.push(
        limited
          ? "paused by the rate limit"
          : `running ${took(now - (j.startedAt ?? now))}, ${Math.round(progressOf(j) * 100)}%`,
      );
    if (j.priority === "high") bits.push("high priority");
    if (j.priority === "low") bits.push("low priority");
    if ((j.attempt ?? 1) > 1)
      bits.push(`attempt ${j.attempt}${j.maxAttempts ? ` of ${j.maxAttempts}` : ""}`);
    return bits.join(", ");
  };
  const job = (p: Placed) => {
    const j = p.job;
    const gone = p.shape === "gone";
    const attempt = j.attempt ?? 1;
    const halted = j.status === "running" && limited;
    const meta =
      j.status === "queued"
        ? took(now - j.enqueuedAt)
        : j.status === "running"
          ? halted
            ? "Paused"
            : took(now - (j.startedAt ?? now))
          : j.status === "done"
            ? "Done"
            : "Failed";
    const s = mem.current.seen.get(j.id);
    const enter = s && !s.fresh ? Math.min(420, (p.index ?? 0) * 22) : 0;
    const isSquare = p.shape === "square";
    const isBar = p.shape === "bar";
    return (
      <button
        key={j.id}
        ref={(el) => {
          if (el) jobEls.current.set(j.id, el);
          else jobEls.current.delete(j.id);
        }}
        type="button"
        data-slot="agent-queue-job"
        className={cn(
          "absolute top-0 left-0 z-1 block m-0 p-0 border-0 overflow-hidden text-start cursor-pointer pointer-events-auto [-webkit-tap-highlight-color:transparent] focus-visible:z-2 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText]",
          kindTokens(j.kind, j.status, p.flash),
          gone
            ? "z-0 rounded-[3px] bg-[var(--k-sq)] shadow-none opacity-0 pointer-events-none [transition:translate_480ms_cubic-bezier(0.32,0.72,0.24,1),width_480ms_cubic-bezier(0.32,0.72,0.24,1),height_480ms_cubic-bezier(0.32,0.72,0.24,1),border-radius_480ms_ease,background-color_200ms_ease,opacity_200ms_ease_220ms]"
            : isSquare
              ? cn(
                  "rounded-[3px] bg-[var(--k-sq)] [transition:translate_560ms_cubic-bezier(0.32,0.72,0.24,1),width_560ms_cubic-bezier(0.32,0.72,0.24,1),height_560ms_cubic-bezier(0.32,0.72,0.24,1),border-radius_560ms_cubic-bezier(0.32,0.72,0.24,1),background-color_320ms_ease,box-shadow_320ms_ease,opacity_240ms_ease] hover:z-2 hover:shadow-[inset_0_0_0_1px_var(--k-ink)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-2 motion-safe:zoom-in-75 motion-safe:animation-duration-[520ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards",
                  j.priority === "high"
                    ? "shadow-[inset_0_0_0_1.5px_var(--warning)]"
                    : "shadow-[inset_0_0_0_0.5px_var(--k-edge)]",
                )
              : cn(
                  "rounded-sm [transition:translate_560ms_cubic-bezier(0.32,0.72,0.24,1),width_560ms_cubic-bezier(0.32,0.72,0.24,1),height_560ms_cubic-bezier(0.32,0.72,0.24,1),border-radius_560ms_cubic-bezier(0.32,0.72,0.24,1),background-color_320ms_ease,box-shadow_320ms_ease,opacity_240ms_ease] hover:z-2 hover:shadow-[0_0_0_1px_var(--k-edge),0_2px_8px_-2px_rgba(0,0,0,0.1)] data-[open]:z-2 data-[open]:shadow-[0_0_0_1px_var(--k-edge),0_2px_8px_-2px_rgba(0,0,0,0.1)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-2 motion-safe:zoom-in-75 motion-safe:animation-duration-[520ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards",
                  p.flash
                    ? "bg-[var(--k-bg)] shadow-[0_0_0_0.5px_var(--k-edge)]"
                    : isBar
                      ? "bg-card shadow-xs"
                      : "bg-card shadow-card",
                ),
        )}
        data-shape={p.shape}
        data-kind={j.kind}
        data-status={j.status}
        data-flash={p.flash ? "" : undefined}
        data-halted={halted ? "" : undefined}
        data-priority={j.priority && j.priority !== "normal" ? j.priority : undefined}
        data-open={wantOpen === j.id ? "" : undefined}
        tabIndex={!gone && activeId === j.id ? 0 : -1}
        aria-hidden={gone || undefined}
        aria-label={isSquare ? j.name : undefined}
        aria-description={describe(p)}
        aria-haspopup="dialog"
        aria-expanded={wantOpen === j.id}
        style={
          {
            translate: `${p.box.x}px ${p.box.y}px`,
            width: p.box.w,
            height: p.box.h,
            "--p": p.p ?? progressOf(j),
            animationDelay: `${enter}ms`,
          } as CSSProperties
        }
        onPointerEnter={() => !gone && setHover(j.id)}
        onPointerLeave={() => setHover((h) => (h === j.id ? null : h))}
        onFocus={() => setActive(j.id)}
        onClick={() => {
          if (gone) return;
          setActive(j.id);
          setOpen(wantOpen === j.id ? null : j.id);
        }}
        onKeyDown={(e) => onKey(e, j)}
      >
        <span
          data-slot="agent-queue-fill"
          className={cn(
            "absolute inset-0 rounded-[inherit] bg-[var(--k-bg)] shadow-[inset_0_0_0_0.5px_var(--k-edge)] [clip-path:inset(0_calc((1-var(--p))*100%)_0_0_round_6px)] [transition:clip-path_260ms_linear,opacity_300ms_cubic-bezier(0.32,0.72,0.24,1),background-color_300ms_ease,box-shadow_300ms_ease] motion-reduce:transition-none",
            isBar
              ? cn(
                  halted ? "opacity-55" : "opacity-100",
                  "motion-safe:animate-[fade-in_300ms_ease_both] before:content-[''] before:absolute before:inset-0 before:bg-[linear-gradient(90deg,transparent,var(--card),transparent)] before:bg-[-60px_0] before:bg-[length:60px_100%] before:bg-no-repeat before:transition-opacity before:duration-300 after:content-[''] after:absolute after:inset-y-0 after:left-[calc(var(--p)*100%-28px)] after:w-7 after:bg-[linear-gradient(90deg,transparent,var(--k-edge))] after:transition-opacity after:duration-300",
                  halted
                    ? "before:opacity-0 after:opacity-0"
                    : "before:opacity-70 motion-safe:before:animate-[shimmer-glint_1500ms_linear_infinite] motion-safe:after:animate-[fade-half_1100ms_ease-in-out_infinite_alternate]",
                )
              : "opacity-0",
          )}
          aria-hidden="true"
        />
        <span
          data-slot="agent-queue-job-in"
          className={cn(
            "absolute inset-0 flex items-center gap-1.5 ps-1.5 pe-2 whitespace-nowrap motion-reduce:transition-none",
            isSquare || gone
              ? "opacity-0 transition-opacity duration-[120ms]"
              : "opacity-100 transition-opacity duration-200 delay-[160ms]",
          )}
          aria-hidden={isSquare || gone || undefined}
        >
          <span
            className={cn(
              "grid flex-none place-items-center size-[18px] rounded-[4px] [&>svg]:size-[11px]",
              j.icon
                ? "bg-card shadow-xs text-[var(--k-ink)]"
                : "bg-[var(--k-bg)] text-[var(--k-ink)]",
            )}
            data-logo={j.icon ? "" : undefined}
          >
            {j.icon ?? <KindGlyph kind={j.kind} />}
          </span>
          <span
            className={cn(
              "flex-1 min-w-0 overflow-hidden text-[12px] leading-4 text-ellipsis",
              p.flash ? "text-destructive" : "text-foreground",
            )}
            dir="auto"
          >
            {j.name}
          </span>
          {j.priority === "high" && (
            <span
              className="inline-flex flex-none items-center justify-center gap-0.5 size-4 rounded-[4px] bg-warning-soft text-[10px] font-medium leading-4 text-warning tabular-nums"
              data-kind="high"
              title="High priority"
            >
              <Up />
            </span>
          )}
          {attempt > 1 && (
            <span
              className="inline-flex flex-none items-center gap-0.5 h-4 px-1 rounded-[4px] bg-destructive-soft text-[10px] font-medium leading-4 text-destructive tabular-nums"
              data-kind="retry"
              title={`Attempt ${attempt}`}
            >
              <Retry />
              {attempt}
            </span>
          )}
          <span
            className={cn(
              "flex-none text-[12px] leading-4 tabular-nums",
              p.flash
                ? "text-destructive"
                : halted
                  ? "text-muted-foreground"
                  : j.status === "running"
                    ? "text-[var(--k-ink)]"
                    : "text-muted-foreground",
            )}
          >
            {meta}
          </span>
        </span>
      </button>
    );
  };

  const pop = (p: Placed) => {
    const j = p.job;
    const pinned = !!openPlaced;
    const attempt = j.attempt ?? 1;
    const worker = j.worker ? workers.find((w) => w.id === j.worker) : undefined;
    const rows: [string, string][] = [
      j.status === "queued"
        ? ["Waiting", took(now - j.enqueuedAt)]
        : ["Waited", took((j.startedAt ?? now) - j.enqueuedAt)],
      ...(j.status === "running"
        ? [["Running", took(now - (j.startedAt ?? now))] as [string, string]]
        : []),
      ...(j.status === "queued"
        ? [["Position", `${int((p.index ?? 0) + 1)} of ${int(order.length)}`] as [string, string]]
        : []),
      ...(j.status === "running" && worker ? [["Worker", worker.name] as [string, string]] : []),
      ["Priority", j.priority === "high" ? "High" : j.priority === "low" ? "Low" : "Normal"],
      ["Attempt", `${attempt}${j.maxAttempts ? ` of ${j.maxAttempts}` : ""}`],
    ];
    const w = Math.min(L.narrow ? width - 2 * L.pad : 280, width - 16);
    const below = p.box.y + p.box.h + 6;
    const y = below + popH > L.height + 120 && p.box.y - popH - 6 > 0 ? p.box.y - popH - 6 : below;
    const x = clamp(p.box.x, 8, width - w - 8);
    const halted = j.status === "running" && limited;
    const pill = halted ? "Paused" : STATUS[j.status];
    const pillStatus = halted ? "halted" : j.status;
    return (
      <div
        key={j.id}
        ref={popRef}
        data-slot="agent-queue-pop"
        className={cn(
          "z-5 grid grid-cols-[minmax(0,1fr)] gap-2.5 p-3 rounded-lg border border-border/70 bg-popover text-popover-foreground shadow-float [transition:translate_560ms_cubic-bezier(0.32,0.72,0.24,1)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:animation-duration-200 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:transition-none forced-colors:border-[CanvasText]",
          kindTokens(j.kind),
          pinned ? "pointer-events-auto" : "pointer-events-none",
        )}
        role={pinned ? "dialog" : "tooltip"}
        aria-label={`${j.name} details`}
        data-pinned={pinned ? "" : undefined}
        data-kind={j.kind}
        data-status={pillStatus}
        style={{ translate: `${x}px ${y}px`, width: w }}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          e.stopPropagation();
          setOpen(null);
          jobEls.current.get(j.id)?.focus();
        }}
      >
        <div className="flex items-center min-w-0">
          <span
            className={cn(
              "grid flex-none place-items-center size-7 me-2.5 rounded-sm [&>svg]:size-[15px]",
              j.icon
                ? "bg-card shadow-xs text-[var(--k-ink)]"
                : "bg-[var(--k-bg)] text-[var(--k-ink)]",
            )}
            data-logo={j.icon ? "" : undefined}
          >
            {j.icon ?? <KindGlyph kind={j.kind} />}
          </span>
          <span className="grid flex-1 min-w-0">
            <span
              className="font-medium leading-[18px] text-popover-foreground wrap-anywhere"
              dir="auto"
            >
              {j.name}
            </span>
            <span
              className="line-clamp-2 overflow-hidden text-[12px] leading-4 text-muted-foreground wrap-anywhere"
              dir="auto"
            >
              {KIND[j.kind]}
              {j.detail ? ` · ${j.detail}` : ""}
            </span>
          </span>
          <span
            className={pillVariants({ status: pillStatus, size: "pop" })}
            data-status={pillStatus}
          >
            {pill}
          </span>
          {pinned && (
            <button
              type="button"
              className="grid flex-none place-items-center size-7 -mt-0.5 -me-1 ms-1 p-0 border-0 rounded-sm bg-transparent text-muted-foreground cursor-pointer [-webkit-tap-highlight-color:transparent] transition-[background-color,color] duration-[140ms] hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none"
              aria-label="Close details"
              onClick={() => {
                setOpen(null);
                jobEls.current.get(j.id)?.focus();
              }}
            >
              <Cross size={14} w={1.8} />
            </button>
          )}
        </div>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 py-2 px-2.5 rounded-md bg-muted/45 shadow-[inset_0_0_0_0.5px_var(--border)] [&_dt]:text-[10px] [&_dt]:font-medium [&_dt]:leading-4 [&_dt]:tracking-[0.5px] [&_dt]:uppercase [&_dt]:text-muted-foreground [&_dd]:overflow-hidden [&_dd]:font-medium [&_dd]:leading-5 [&_dd]:text-popover-foreground [&_dd]:whitespace-nowrap [&_dd]:text-ellipsis [&_dd]:tabular-nums">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        {j.error && (
          <p className="flex gap-2 min-w-0 py-2 px-2.5 rounded-md bg-destructive-soft text-[12px] leading-4 text-destructive wrap-anywhere [&>svg]:mt-0.5">
            <Alert />
            <span dir="auto">{j.error}</span>
          </p>
        )}
        {pinned && (onPromote || onCancel) && (j.status === "queued" || j.status === "running") && (
          <div className="flex gap-2">
            {onPromote && j.status === "queued" && (p.index ?? 0) > 0 && (
              <button
                type="button"
                className={actionBtnVariants({ kind: "default", compact: true })}
                onClick={() => onPromote(j)}
              >
                <Up />
                Move to front
              </button>
            )}
            {onCancel && (
              <button
                type="button"
                className={actionBtnVariants({ kind: "danger", compact: true })}
                data-kind="danger"
                onClick={() => {
                  onCancel(j);
                  setOpen(null);
                }}
              >
                <Cross size={10} />
                Cancel
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const at = (b: Box): CSSProperties => ({
    translate: `${b.x}px ${b.y}px`,
    width: b.w,
    height: b.h,
  });
  const busyCount = runningAll.filter((j) => j.worker !== undefined && slotOf.has(j.worker)).length;
  const stats: { label: string; value: ReactNode; kind?: string }[] = [
    {
      label: "Waiting",
      value: num("waiting", queuedAll.length, int),
      kind: over ? "warn" : undefined,
    },
    {
      label: "Running",
      value: (
        <>
          {num("running", busyCount, int)}
          <span className="ms-px text-[13px] text-muted-foreground">/{workers.length}</span>
        </>
      ),
    },
    {
      label: "Throughput",
      value: (
        <>
          {num("rate", perMinute, int)}
          <span className="ms-px text-[13px] text-muted-foreground">/min</span>
        </>
      ),
    },
    { label: "Wait p95", value: num("p95", p95, took) },
  ];
  const left = activeLimit ? Math.max(0, Math.ceil((activeLimit.until - now) / 1000)) : 0;
  const pillText = state === "paused" ? "Paused" : state === "live" ? "Live" : "Idle";
  const canLess = workers.length > minConcurrency;
  const canMore = workers.length < maxConcurrency;

  return (
    <div
      ref={rootRef}
      data-slot="agent-queue"
      className={cn(
        "@container/agqc relative box-border w-full rounded-[12px] border border-border/70 bg-card font-sans text-[13px] font-normal leading-5 text-start text-muted-foreground antialiased shadow-xs [--agqc-ymax:10] [&_p]:m-0 [&_dl]:m-0 [&_dd]:m-0 [&_svg]:block [&_svg]:flex-none forced-colors:border-[CanvasText]",
        className,
      )}
      data-state={state}
    >
      <header
        data-slot="agent-queue-head"
        className="flex items-center gap-2 min-w-0 min-h-[52px] py-3 ps-4 pe-3 border-b-[0.5px] border-border @max-[560px]/agqc:flex-wrap @max-[560px]/agqc:gap-y-2.5 @max-[560px]/agqc:py-2.5 @max-[560px]/agqc:px-3"
      >
        <span className="grid flex-none place-items-center w-4 text-info">
          <QueueGlyph />
        </span>
        <span
          className="flex-[0_1_auto] min-w-0 overflow-hidden whitespace-nowrap text-ellipsis font-medium text-foreground"
          title={title}
        >
          {title}
        </span>
        {name && (
          <span className="flex-[0_1000_auto] min-w-0 overflow-hidden whitespace-nowrap text-ellipsis text-muted-foreground @max-[560px]/agqc:hidden">
            {name}
          </span>
        )}
        <span
          data-slot="agent-queue-pill"
          className={pillVariants({ status: state, size: "head" })}
          data-status={state}
          role={state === "limited" ? "status" : undefined}
          title={state === "limited" ? activeLimit?.label : undefined}
        >
          {(state === "live" || state === "limited") && (
            <span
              className="size-1.5 rounded-full bg-current motion-safe:animate-[pulse-soft_1400ms_ease-in-out_infinite]"
              aria-hidden="true"
            />
          )}
          {state === "limited" ? (
            <>
              Rate limited ·{" "}
              <span className="tabular-nums">{left < 100 ? `${left}s` : took(left * 1000)}</span>
            </>
          ) : (
            pillText
          )}
        </span>
        <span className="flex flex-none items-center gap-2 ms-auto @max-[440px]/agqc:basis-full @max-[440px]/agqc:justify-between @max-[440px]/agqc:ms-0">
          {onPausedChange && (
            <button
              type="button"
              className={actionBtnVariants({ kind: "default", compact: false })}
              aria-pressed={paused}
              aria-label={paused ? "Resume the queue" : "Pause the queue"}
              onClick={() => onPausedChange(!paused)}
            >
              {paused ? <Play /> : <Pause />}
              <span>{paused ? "Resume" : "Pause"}</span>
            </button>
          )}
          {onConcurrencyChange && (
            <span
              data-slot="agent-queue-stepper"
              className="inline-flex items-center h-7 ps-2.5 pe-0.5 rounded-sm bg-card shadow-xs [@media(pointer:coarse)]:h-9 forced-colors:border forced-colors:border-[CanvasText]"
              role="group"
              aria-label="Workers"
            >
              <button
                type="button"
                className="grid place-items-center size-6 m-0 p-0 border-0 rounded-[4px] bg-transparent text-muted-foreground cursor-pointer [-webkit-tap-highlight-color:transparent] transition-[background-color,color] duration-[140ms] hover:enabled:bg-muted hover:enabled:text-foreground disabled:opacity-35 disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(pointer:coarse)]:size-8 motion-reduce:transition-none"
                aria-label="One worker less"
                disabled={!canLess}
                onClick={() => canLess && onConcurrencyChange(workers.length - 1)}
              >
                <Minus />
              </button>
              <output
                className="min-w-[18px] font-medium text-center text-foreground tabular-nums"
                aria-live="polite"
                aria-label={`${workers.length} workers`}
              >
                {workers.length}
              </output>
              <button
                type="button"
                className="grid place-items-center size-6 m-0 p-0 border-0 rounded-[4px] bg-transparent text-muted-foreground cursor-pointer [-webkit-tap-highlight-color:transparent] transition-[background-color,color] duration-[140ms] hover:enabled:bg-muted hover:enabled:text-foreground disabled:opacity-35 disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(pointer:coarse)]:size-8 motion-reduce:transition-none"
                aria-label="One worker more"
                disabled={!canMore}
                onClick={() => canMore && onConcurrencyChange(workers.length + 1)}
              >
                <Plus />
              </button>
            </span>
          )}
        </span>
      </header>

      <div ref={cardRef} data-slot="agent-queue-card" className="relative">
        <dl
          data-slot="agent-queue-stats"
          className="grid grid-cols-4 py-3 border-b-[0.5px] border-border @max-[560px]/agqc:grid-cols-2 @max-[560px]/agqc:gap-y-2.5 @max-[560px]/agqc:py-2.5"
        >
          {stats.map((s) => (
            <div
              key={s.label}
              className={cn(
                "grid gap-0.5 min-w-0 px-4 first:ps-[22px] last:pe-2.5 [&+&]:border-s-[0.5px] [&+&]:border-border @max-[560px]/agqc:px-3 @max-[560px]/agqc:odd:ps-4 @max-[560px]/agqc:nth-[3]:border-s-0 [&_dt]:overflow-hidden [&_dt]:text-[10px] [&_dt]:font-medium [&_dt]:leading-4 [&_dt]:tracking-[0.5px] @max-[440px]/agqc:[&_dt]:tracking-[0.2px] [&_dt]:uppercase [&_dt]:text-muted-foreground [&_dt]:whitespace-nowrap [&_dt]:text-ellipsis [&_dd]:overflow-hidden [&_dd]:text-[15px] [&_dd]:font-medium [&_dd]:leading-6 [&_dd]:whitespace-nowrap [&_dd]:tabular-nums [&_dd]:transition-colors [&_dd]:duration-[240ms] motion-reduce:[&_dd]:transition-none",
                s.kind === "warn"
                  ? "[&_dd]:text-warning"
                  : s.kind === "failed"
                    ? "[&_dd]:text-destructive"
                    : "[&_dd]:text-foreground",
              )}
              data-kind={s.kind}
            >
              <dt>{s.label}</dt>
              <dd>{s.value}</dd>
            </div>
          ))}
        </dl>

        <div
          data-slot="agent-queue-flow"
          className="relative border-b-[0.5px] border-border transition-[height] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none [&>*]:absolute [&>*]:top-0 [&>*]:left-0"
          style={{ height: L.height }}
          data-narrow={L.narrow ? "" : undefined}
        >
          <span
            className="flex items-center gap-1.5 text-[10px] font-medium leading-4 tracking-[0.5px] uppercase whitespace-nowrap text-muted-foreground [&>b]:text-[12px] [&>b]:font-medium [&>b]:tracking-normal [&>b]:text-foreground [&>b]:tabular-nums"
            style={at(L.heads.queue)}
          >
            <span>Queue</span>
            <b>{num("depth", queuedAll.length, int)}</b>
            {hiddenCount > 0 && L.narrow && (
              <span className="ms-auto tracking-[0.3px]">+{int(hiddenCount)} more</span>
            )}
          </span>
          <span
            className="flex items-center gap-1.5 text-[10px] font-medium leading-4 tracking-[0.5px] uppercase whitespace-nowrap text-muted-foreground [&>b]:text-[12px] [&>b]:font-medium [&>b]:tracking-normal [&>b]:text-foreground [&>b]:tabular-nums"
            style={at(L.heads.workers)}
          >
            <span>Workers</span>
            <b>
              {busyCount}/{workers.length}
            </b>
          </span>

          <span
            data-slot="agent-queue-well"
            className="rounded-sm bg-foreground/[0.02] dark:bg-foreground/[0.025] shadow-[inset_0_0_0_0.5px_var(--border)] transition-opacity duration-300 ease-[cubic-bezier(0.32,0.72,0.24,1)] data-[empty]:opacity-0 motion-reduce:transition-none"
            aria-hidden="true"
            data-empty={order.length <= K ? "" : undefined}
            style={at(L.well)}
          />
          {order.length === 0 && (
            <span
              className="grid place-items-center text-muted-foreground/60 motion-safe:animate-[fade-in_300ms_cubic-bezier(0.32,0.72,0.24,1)_both]"
              style={at({
                x: L.chips[0].x,
                y: L.chips[0].y,
                w: L.chips[0].w,
                h: L.well.y + L.well.h - L.chips[0].y,
              })}
            >
              Nothing waiting
            </span>
          )}
          {overflow && (
            <span
              className="grid place-items-center rounded-[3px] bg-muted text-[10px] font-medium leading-3 text-muted-foreground tabular-nums"
              aria-hidden="true"
              style={at({
                x: L.grid.x + ((capFull - 3) % L.grid.cols) * L.grid.step,
                y: L.grid.y + Math.floor((capFull - 3) / L.grid.cols) * STEP,
                w: 2 * L.grid.step + SQ,
                h: SQ,
              })}
            >
              +{count(hiddenCount)}
            </span>
          )}

          {workers.map((w, i) => {
            const slot = L.slots[i];
            const busy = runningAll.some((j) => j.worker === w.id);
            return (
              <div
                key={w.id}
                data-slot="agent-queue-slot"
                className="rounded-md bg-foreground/[0.02] dark:bg-foreground/[0.025] shadow-[inset_0_0_0_0.5px_var(--border)] [transition:translate_560ms_cubic-bezier(0.32,0.72,0.24,1),width_560ms_cubic-bezier(0.32,0.72,0.24,1),background-color_300ms_ease,box-shadow_300ms_ease] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-2 motion-safe:animation-duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:transition-none"
                data-busy={busy ? "" : undefined}
                data-limited={limited ? "" : undefined}
                style={at(slot)}
              >
                <span
                  className="absolute top-0 bottom-0 left-2 flex items-center gap-2 min-w-0"
                  style={{ width: L.rail.x - 16 }}
                >
                  <span
                    className="grid flex-none place-items-center size-6 rounded-[5px] bg-card shadow-xs text-[10px] font-medium text-muted-foreground [&>svg]:size-3.5"
                    data-logo={w.icon ? "" : undefined}
                  >
                    {w.icon ?? initials(w.name)}
                  </span>
                  <span className={cn("grid min-w-0", L.narrow && "hidden")}>
                    <span className="overflow-hidden font-medium leading-4 whitespace-nowrap text-ellipsis text-foreground">
                      {w.name}
                    </span>
                  </span>
                </span>
                <span
                  className="absolute flex items-center ps-2.5 rounded-sm shadow-[inset_0_0_0_0.5px_var(--border)] [background-image:repeating-linear-gradient(-45deg,transparent_0_6px,color-mix(in_srgb,var(--foreground)_2.5%,transparent)_6px_6.5px)] text-[12px] text-muted-foreground/60"
                  style={{ left: L.rail.x, top: L.rail.y, width: L.rail.w, height: L.rail.h }}
                >
                  {!busy && <span>{limited || paused ? "Paused" : "Idle"}</span>}
                </span>
              </div>
            );
          })}

          {(["done", "failed"] as const).map((k) => {
            const n = k === "done" ? doneCount : failedCount;
            return (
              <div
                key={k}
                data-slot="agent-queue-bin"
                className={cn(
                  "z-1 rounded-md bg-foreground/[0.02] dark:bg-foreground/[0.025] shadow-[inset_0_0_0_0.5px_var(--border)] forced-colors:border forced-colors:border-[CanvasText]",
                  L.narrow ? "flex items-center gap-1.5 px-2.5" : "p-3",
                )}
                data-kind={k}
                style={at(k === "done" ? L.done : L.failed)}
              >
                <span
                  className={cn(
                    "grid place-items-center size-5 rounded-[5px]",
                    L.narrow ? "static flex-none" : "absolute top-3 left-3",
                    k === "done"
                      ? "bg-success-soft text-success"
                      : "bg-destructive-soft text-destructive",
                  )}
                >
                  {k === "done" ? <Tick /> : <Cross />}
                </span>
                <span
                  className={cn(
                    "text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-muted-foreground",
                    L.narrow
                      ? "static order-2 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                      : "absolute top-3.5 left-10",
                  )}
                >
                  {k === "done" ? "Done" : "Failed"}
                </span>
                <span
                  className={cn(
                    "font-medium tracking-[-0.2px]",
                    L.narrow
                      ? "static order-1 text-[15px] leading-6"
                      : "absolute left-3 bottom-2.5 text-[20px] leading-7",
                    k === "failed" ? "text-destructive" : "text-foreground",
                  )}
                  title={int(n)}
                >
                  {num(`bin-${k}`, n, count)}
                </span>
                <BinHit count={n} kind={k} narrow={L.narrow} />
              </div>
            );
          })}

          <div
            data-slot="agent-queue-jobs"
            className="absolute inset-0 pointer-events-none"
            role="group"
            aria-label={`Jobs: ${busyCount} running, ${order.length} waiting`}
          >
            {placed.map(job)}
          </div>
          {cardOf && pop(cardOf)}
        </div>

        <div
          data-slot="agent-queue-chart"
          className="py-3 px-4 @max-[560px]/agqc:px-3 @max-[560px]/agqc:pb-2.5"
          style={{ "--agqc-gutter": `${gutter}px` } as CSSProperties}
        >
          <div className="flex items-center gap-2 mb-2.5 leading-4 whitespace-nowrap">
            <span className="text-[10px] font-medium tracking-[0.5px] uppercase text-muted-foreground">
              Queue depth
            </span>
          </div>
          <div
            data-slot="agent-queue-plot"
            className="relative ms-[var(--agqc-gutter,26px)]"
            role="img"
            aria-label={summary}
            style={{ height: plotH }}
          >
            {[0, ymax].map((v) => (
              <span
                key={v}
                className={cn(
                  "absolute -left-1.5 right-0 h-[0.5px] bottom-[calc(var(--v)/var(--agqc-ymax)*100%)]",
                  v === 0 ? "bg-foreground/10 dark:bg-foreground/[0.12]" : "bg-border",
                )}
                data-zero={v === 0 ? "" : undefined}
                style={{ "--v": v } as CSSProperties}
                aria-hidden="true"
              >
                {(backpressure === undefined || Math.abs(v - backpressure) > ymax * 0.1) && (
                  <span className="absolute right-[calc(100%+8px)] -top-2 text-[12px] leading-4 text-muted-foreground tabular-nums">
                    {int(v)}
                  </span>
                )}
              </span>
            ))}
            <svg
              className="absolute inset-0 overflow-hidden"
              width={plotW}
              height={plotH}
              viewBox={`0 0 ${plotW} ${plotH}`}
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={gradId} x1="0" y1="1" x2="0" y2="0">
                  <stop
                    offset="0"
                    style={{ stopColor: "color-mix(in srgb, var(--ui-indigo) 0%, transparent)" }}
                  />
                  <stop
                    offset="1"
                    style={{ stopColor: "color-mix(in srgb, var(--ui-indigo) 18%, transparent)" }}
                  />
                </linearGradient>
              </defs>
              {bands.map(({ l, x1, x2 }) => (
                <g key={l.from}>
                  <rect
                    className="fill-warning opacity-[0.07]"
                    x={x1}
                    y={0}
                    width={Math.max(1, x2 - x1)}
                    height={plotH}
                  />
                </g>
              ))}
              <g
                className="[transform:translateY(calc(var(--h)*1px))_scaleY(calc(-1*var(--h)/var(--agqc-ymax)))]"
                style={{ "--h": plotH } as CSSProperties}
              >
                <path d={area} fill={`url(#${gradId})`} />
                <path
                  className="fill-none [stroke:var(--ui-indigo)] [stroke-width:1.25] [stroke-linejoin:round] [vector-effect:non-scaling-stroke]"
                  d={line}
                />
                {backpressure !== undefined && (
                  <line
                    className="stroke-muted-foreground/45 [stroke-width:1] [stroke-dasharray:3_3] [vector-effect:non-scaling-stroke]"
                    x1={0}
                    x2={plotW}
                    y1={backpressure}
                    y2={backpressure}
                  />
                )}
              </g>
            </svg>
            {backpressure !== undefined && (
              <span
                className="absolute right-[calc(100%+8px)] bottom-[calc(var(--v)/var(--agqc-ymax)*100%-8px)] text-[12px] leading-4 text-muted-foreground tabular-nums"
                style={{ "--v": backpressure } as CSSProperties}
                aria-hidden="true"
              >
                {backpressure}
              </span>
            )}
            <span
              className={cn(
                "absolute -right-[3px] bottom-[calc(var(--v)/var(--agqc-ymax)*100%-3px)] size-1.5 rounded-full bg-[var(--ui-indigo)] shadow-[0_0_0_3px_var(--card)]",
                (state === "live" || state === "limited") &&
                  "after:content-[''] after:absolute after:inset-0 after:rounded-full after:bg-[var(--ui-indigo)] after:opacity-50 motion-safe:after:animate-ping",
              )}
              style={{ "--v": queuedAll.length } as CSSProperties}
              aria-hidden="true"
            />
          </div>
          <div
            className="flex justify-between mt-1.5 ms-[var(--agqc-gutter,26px)] text-[12px] leading-4 text-muted-foreground tabular-nums"
            aria-hidden="true"
          >
            <span>{spanLabel} ago</span>
            <span>now</span>
          </div>
        </div>
      </div>

      <div className="sr-only" aria-live="polite">
        {announce}
      </div>
    </div>
  );
}

function useQueueTransitions({
  jobs,
  backpressure,
  jobEls,
  shaken,
  now,
  activeLimit,
  limited,
  queuedAll,
}: {
  jobs: QueueJob[];
  backpressure: number | undefined;
  jobEls: React.RefObject<Map<string, HTMLButtonElement>>;
  shaken: React.RefObject<Set<string>>;
  now: number;
  activeLimit: QueueRateLimit | undefined;
  limited: boolean;
  queuedAll: QueueJob[];
}) {
  const mem = useRef({
    seen: new Map<
      string,
      { status: QueueJobStatus; attempt: number; first: number; fresh: boolean; worker?: string }
    >(),
    gone: new Map<string, number>(),
    flash: new Map<string, number>(),
    limited: false,
    over: false,
    msg: "",
    msgAt: 0,
    mounted: false,
  });
  const real = typeof performance !== "undefined" ? performance.now() : 0;
  {
    const m = mem.current;
    const say = (text: string) => {
      m.msg = text;
      m.msgAt = real;
    };
    for (const j of jobs) {
      const attempt = j.attempt ?? 1;
      const prev = m.seen.get(j.id);
      if (!prev) {
        m.seen.set(j.id, {
          status: j.status,
          attempt,
          first: real,
          fresh: m.mounted,
          worker: j.worker,
        });
        continue;
      }
      if (j.status === "running" && j.worker) prev.worker = j.worker;
      if (prev.status === j.status && prev.attempt === attempt) continue;
      const wasLive = prev.status === "running" || prev.status === "queued";
      if ((j.status === "done" || j.status === "failed") && wasLive) m.gone.set(j.id, real);
      if (j.status === "failed" && wasLive) say(`${j.name} failed${j.error ? `: ${j.error}` : ""}`);
      if (j.status === "queued" && prev.status === "running") {
        m.flash.set(j.id, real);
        if (attempt > prev.attempt)
          say(
            `${j.name} failed – retrying, attempt ${attempt}${j.maxAttempts ? ` of ${j.maxAttempts}` : ""}`,
          );
      }
      prev.status = j.status;
      prev.attempt = attempt;
    }
    if (limited !== m.limited) {
      if (m.mounted)
        say(
          limited
            ? `Rate limited – workers paused for ${Math.ceil((activeLimit!.until - now) / 1000)} seconds`
            : "Rate limit lifted – workers resumed",
        );
      m.limited = limited;
    }
    const over = backpressure !== undefined && queuedAll.length > backpressure;
    if (over !== m.over) {
      if (over && m.mounted)
        say(
          `${int(queuedAll.length)} jobs waiting – above the backpressure line of ${backpressure}`,
        );
      m.over = over;
    }
    for (const [id, at] of m.gone) if (real - at > LAND) m.gone.delete(id);
    for (const [id, at] of m.flash) if (real - at > FLASH) m.flash.delete(id);
    if (m.seen.size > jobs.length + 64) {
      const ids = new Set(jobs.map((j) => j.id));
      for (const id of m.seen.keys()) if (!ids.has(id)) m.seen.delete(id);
    }
  }
  const [announce, setAnnounce] = useState("");
  useEffect(() => {
    mem.current.mounted = true;
    if (mem.current.msg && mem.current.msg !== announce) setAnnounce(mem.current.msg);
  });

  useEffect(() => {
    if (reduced()) return;
    const activeFlashes = new Set<string>();
    for (const [id, at] of mem.current.flash) {
      const key = `${id}:${at}`;
      activeFlashes.add(key);
      if (!shaken.current.has(key)) {
        shaken.current.add(key);
        jobEls.current
          .get(id)
          ?.animate(
            [
              { transform: "translateX(0)" },
              { transform: "translateX(-3px)", offset: 0.2 },
              { transform: "translateX(3px)", offset: 0.4 },
              { transform: "translateX(-2px)", offset: 0.6 },
              { transform: "translateX(1px)", offset: 0.8 },
              { transform: "translateX(0)" },
            ],
            { duration: 420, easing: "ease" },
          );
      }
    }
    for (const k of [...shaken.current]) if (!activeFlashes.has(k)) shaken.current.delete(k);
  });
  return { mem, real, announce };
}

function placeJobs({
  jobs,
  workers,
  width,
  queuedAll,
  runningAll,
  mem,
  real,
}: {
  jobs: QueueJob[];
  workers: QueueWorker[];
  width: number;
  queuedAll: QueueJob[];
  runningAll: QueueJob[];
  mem: ReturnType<typeof useQueueTransitions>["mem"];
  real: number;
}) {
  const L = layoutFor(width, workers.length);
  const rankOf = (j: QueueJob) => {
    const r = RANK[j.priority ?? "normal"];
    const s = mem.current.seen.get(j.id);
    return r === 0 && s?.fresh && real - s.first < JUMP ? 1 : r;
  };
  const order = [...queuedAll].sort(
    (a, b) => rankOf(a) - rankOf(b) || a.enqueuedAt - b.enqueuedAt || (a.id < b.id ? -1 : 1),
  );
  const K = L.chips.length;
  const capFull = L.grid.cols * L.grid.rows;
  const overflow = order.length > K + capFull;
  const cap = overflow ? capFull - 3 : capFull;
  const hiddenCount = Math.max(0, order.length - K - cap);
  const slotOf = new Map(workers.map((w, i) => [w.id, i]));

  const placed: Placed[] = [];
  const barIn = (slot: Box): Box => ({
    x: slot.x + L.rail.x,
    y: slot.y + L.rail.y,
    w: L.rail.w,
    h: L.rail.h,
  });

  const heldSlot = (j: QueueJob, since: number | undefined, hold: number) => {
    if (since === undefined || real - since >= hold) return undefined;
    const w = mem.current.seen.get(j.id)?.worker ?? j.worker;
    const s = w !== undefined ? slotOf.get(w) : undefined;
    return s === undefined ? undefined : L.slots[s];
  };
  let queuedIndex = 0;
  order.forEach((j) => {
    const flash = mem.current.flash.has(j.id);
    const held = heldSlot(j, mem.current.flash.get(j.id), HOLD_FAIL);
    if (held) {
      placed.push({ job: j, shape: "bar", box: barIn(held), flash: true, p: 1 });
      return;
    }
    const i = queuedIndex++;
    if (i < K) placed.push({ job: j, shape: "chip", box: L.chips[i], index: i, flash });
    else if (i < K + cap) {
      const g = i - K;
      placed.push({
        job: j,
        shape: "square",
        box: {
          x: L.grid.x + (g % L.grid.cols) * L.grid.step,
          y: L.grid.y + Math.floor(g / L.grid.cols) * STEP,
          w: SQ,
          h: SQ,
        },
        index: i,
        flash,
      });
    }
  });
  for (const j of runningAll) {
    const s = j.worker !== undefined ? slotOf.get(j.worker) : undefined;
    if (s === undefined) continue;
    placed.push({ job: j, shape: "bar", box: barIn(L.slots[s]), flash: false });
  }
  for (const j of jobs) {
    if (!mem.current.gone.has(j.id) || (j.status !== "done" && j.status !== "failed")) continue;
    const held = heldSlot(
      j,
      mem.current.gone.get(j.id),
      j.status === "done" ? HOLD_DONE : HOLD_FAIL,
    );
    if (held) {
      placed.push({ job: j, shape: "bar", box: barIn(held), flash: false, p: 1 });
      continue;
    }
    const bin = j.status === "done" ? L.done : L.failed;
    placed.push({
      job: j,
      shape: "gone",
      box: { x: bin.x + 17, y: bin.y + (L.narrow ? 15 : 17), w: 10, h: 10 },
      flash: false,
    });
  }

  placed.sort((a, b) => (a.job.id < b.job.id ? -1 : 1));
  return { L, order, K, capFull, overflow, cap, hiddenCount, slotOf, placed };
}

function summarizeQueue({
  jobs,
  paused,
  backpressure,
  totals,
  now,
  limited,
  queuedAll,
  runningAll,
}: {
  jobs: QueueJob[];
  paused: boolean;
  backpressure: number | undefined;
  totals: { done?: number; failed?: number } | undefined;
  now: number;
  limited: boolean;
  queuedAll: QueueJob[];
  runningAll: QueueJob[];
}) {
  const doneCount = totals?.done ?? jobs.filter((j) => j.status === "done").length;
  const failedCount = totals?.failed ?? jobs.filter((j) => j.status === "failed").length;
  const perMinute = jobs.filter(
    (j) =>
      j.status === "done" &&
      j.endedAt !== undefined &&
      j.endedAt > now - MINUTE &&
      j.endedAt <= now,
  ).length;
  const waits = [
    ...jobs
      .filter(
        (j) => j.startedAt !== undefined && j.status !== "queued" && j.startedAt > now - MINUTE,
      )
      .map((j) => j.startedAt! - j.enqueuedAt),
    ...queuedAll.map((j) => now - j.enqueuedAt),
  ];
  const p95 = pct(waits, 0.95);
  const over = backpressure !== undefined && queuedAll.length > backpressure;
  const state = limited
    ? "limited"
    : paused
      ? "paused"
      : queuedAll.length || runningAll.length
        ? "live"
        : "idle";
  return { doneCount, failedCount, perMinute, p95, over, state } as const;
}

function useQueueTimeline({
  jobs,
  rateLimits,
  backpressure,
  span,
  width,
  now,
  queuedAll,
  L,
  failedCount,
}: {
  jobs: QueueJob[];
  rateLimits: QueueRateLimit[];
  backpressure: number | undefined;
  span: number;
  width: number;
  now: number;
  queuedAll: QueueJob[];
  L: Layout;
  failedCount: number;
}) {
  const t0 = now - span;
  const stepT = span / 96;

  const { starts, ends } = useMemo(() => {
    const starts: number[] = [];
    const ends: number[] = [];
    for (const j of jobs) {
      const left = j.status === "queued" ? Infinity : (j.startedAt ?? j.endedAt ?? Infinity);
      starts.push(j.enqueuedAt);
      ends.push(Math.max(j.enqueuedAt, left));
    }
    starts.sort((a, b) => a - b);
    ends.sort((a, b) => a - b);
    return { starts, ends };
  }, [jobs]);

  let si = 0;
  let ei = 0;
  const depthAt = (t: number) => {
    while (si < starts.length && starts[si] <= t) si++;
    while (ei < ends.length && ends[ei] <= t) ei++;
    return si - ei;
  };
  const samples: [number, number][] = [[t0, depthAt(t0)]];
  for (let t = Math.ceil(t0 / stepT) * stepT; t < now - stepT * 0.25; t += stepT)
    samples.push([t, depthAt(t)]);
  samples.push([now, queuedAll.length]);
  const peak = Math.max(0, ...samples.map((s) => s[1]));
  const want = Math.max(peak * 1.15, (backpressure ?? 0) * 1.2, 4);
  const ymax = SCALES.find((v) => v >= want) ?? Math.ceil(want / 500) * 500;

  const gutter = Math.max(GUTTER, 10 + int(ymax).length * 7);
  const plotW = Math.max(40, width - 2 * L.pad - gutter);
  const plotH = L.narrow ? 88 : 112;
  const xOf = (t: number) => ((t - t0) / span) * plotW;
  const pts = samples.map(([t, d]) => [xOf(t), d] as [number, number]);
  const line = smooth(pts);
  const area = line ? `${line}L${r2(plotW)},0L0,0Z` : "";
  const avg = samples.reduce((s, p) => s + p[1], 0) / samples.length;
  const bands = rateLimits
    .filter((l) => l.until > t0 && l.from < now)
    .map((l) => ({ l, x1: xOf(Math.max(l.from, t0)), x2: xOf(Math.min(l.until, now)) }));
  const minutes = span / MINUTE;
  const spanLabel =
    minutes >= 2 * 24 * 60
      ? `${+(minutes / 1440).toFixed(1)} days`
      : minutes >= 120
        ? `${+(minutes / 60).toFixed(1)} h`
        : minutes >= 2
          ? `${+minutes.toFixed(1)} min`
          : `${Math.round(span / 1000)}s`;
  const summary = `Queue depth over the last ${spanLabel}: ${queuedAll.length} waiting now, peak ${peak}, average ${avg.toFixed(1)}${backpressure !== undefined ? `, backpressure line at ${backpressure}` : ""}${bands.length ? `, rate limited ${bands.length === 1 ? "once" : `${bands.length} times`}` : ""}${failedCount ? `, ${failedCount} failed in all` : ""}.`;
  return { ymax, gutter, plotW, plotH, line, area, bands, spanLabel, summary };
}

function useQueueAnimation({
  rootRef,
  setTick,
  needClock,
  ymax,
}: {
  rootRef: React.RefObject<HTMLDivElement | null>;
  setTick: React.Dispatch<React.SetStateAction<number>>;
  needClock: boolean;
  ymax: number;
}) {
  const nums = useRef(new Map<string, Num>());
  const num = (key: string, value: number, fmt: (n: number) => string) => {
    let n = nums.current.get(key);
    if (!n) {
      n = { el: null, shown: value, target: value, fmt };
      nums.current.set(key, n);
    }
    n.target = value;
    n.fmt = fmt;
    const rec = n;
    return (
      <span
        className="tabular-nums"
        ref={(el) => {
          rec.el = el;
          if (el && !el.textContent) el.textContent = rec.fmt(rec.shown);
        }}
      />
    );
  };
  const live = useRef({ needClock, ymax });
  live.current = { needClock, ymax };
  const wake = useRef<() => void>(() => {});
  useEffect(() => {
    let raf = 0;
    let visible = true;
    let last = performance.now();
    let lastClock = 0;
    let shownMax = live.current.ymax;
    rootRef.current?.style.setProperty("--agqc-ymax", String(shownMax));
    const frame = (t: number) => {
      raf = 0;
      const dt = Math.min(64, t - last);
      last = t;
      const instant = reduced();
      const k = 1 - Math.exp(-dt / 110);
      let busy = false;
      for (const n of nums.current.values()) {
        if (n.shown === n.target) continue;
        const d = n.target - n.shown;
        n.shown =
          instant || Math.abs(d) < 0.02 * Math.max(1, Math.abs(n.target)) * 0.05 + 0.004
            ? n.target
            : n.shown + d * k;
        if (n.el) n.el.textContent = n.fmt(n.shown);
        busy = true;
      }
      const goal = live.current.ymax;
      if (shownMax !== goal) {
        const d = goal - shownMax;
        shownMax = instant || Math.abs(d) < 0.01 ? goal : shownMax + d * (1 - Math.exp(-dt / 160));
        rootRef.current?.style.setProperty("--agqc-ymax", String(shownMax));
        busy = true;
      }
      if (live.current.needClock) {
        busy = true;
        if (t - lastClock > 33) {
          lastClock = t;
          setTick(Date.now());
        }
      }
      if (busy && visible && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (raf || !visible || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    wake.current = start;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) start();
    });
    if (rootRef.current) io.observe(rootRef.current);
    document.addEventListener("visibilitychange", start);
    start();
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", start);
    };
  }, []);
  useEffect(() => wake.current());
  useLayoutEffect(() => {
    rootRef.current?.style.setProperty("--agqc-ymax", String(live.current.ymax));
  }, []);
  return num;
}
