"use client";

import { finiteNumber as num } from "../internal/values";
import { cva } from "class-variance-authority";
import {
  memo,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type PlanStep = {
  id: string;
  title: string;
  plan: number;
  deps?: string[];
  start?: number;
  end?: number;
  icon?: ReactNode;
  cost?: number;
  planCost?: number;
};

export type PlannedActualTimelineProps = {
  steps: PlanStep[];
  now: number;
  task?: string;
  formatTime?: (ms: number) => string;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

type Status = "waiting" | "running" | "done";
type Placed = {
  step: PlanStep;
  index: number;
  status: Status;
  ps: number;
  pe: number;
  as: number;
  ae: number;
};

const pad2 = (n: number) => String(n).padStart(2, "0");
const span = (s: number) => {
  if (s >= 86400) return `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h`;
  if (s >= 3600)
    return `${Math.floor(s / 3600)}:${pad2(Math.floor((s % 3600) / 60))}:${pad2(s % 60)}`;
  return `${Math.floor(s / 60)}:${pad2(s % 60)}`;
};
const clock = (ms: number) => span(Math.max(0, Math.round(ms / 1000)));
const delta = (ms: number) => {
  const s = Math.round(Math.abs(ms) / 1000);
  return `${ms < 0 ? "−" : "+"}${s < 60 ? `${s}s` : span(s)}`;
};
const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const dollars = (n: number) =>
  n !== 0 && Math.abs(n) < 0.005 ? `${n < 0 ? "-" : ""}<$0.01` : usd.format(n);

const SLACK = 1500;
const TICKS = [
  30e3, 60e3, 120e3, 300e3, 600e3, 900e3, 1800e3, 3600e3, 7200e3, 10800e3, 21600e3, 43200e3,
  86400e3, 172800e3, 604800e3,
];

function place(steps: PlanStep[], now: number): Placed[] {
  const byId = new Map(steps.map((s) => [s.id, s]));
  const indexOf = new Map(steps.map((s, i) => [s, i]));
  const memo = new Map<string, Placed>();
  const visiting = new Set<string>();
  const visit = (s: PlanStep, index: number): Placed => {
    const hit = memo.get(s.id);
    if (hit) return hit;
    visiting.add(s.id);
    const deps = (s.deps ?? [])
      .map((id) => byId.get(id))
      .filter((d): d is PlanStep => !!d && !visiting.has(d.id));
    const before = deps.map((d) => visit(d, indexOf.get(d)!));
    visiting.delete(s.id);
    const ps = Math.max(0, ...before.map((b) => b.pe));
    const pe = ps + s.plan;
    const status: Status =
      s.end !== undefined ? "done" : s.start !== undefined ? "running" : "waiting";
    let as: number;
    let ae: number;
    if (status === "done") {
      as = s.start ?? s.end! - s.plan;
      ae = s.end!;
    } else if (status === "running") {
      as = s.start!;
      ae = Math.max(now, as + s.plan);
    } else {
      as = Math.max(now, ...before.map((b) => b.ae));
      ae = as + s.plan;
    }
    const placed = { step: s, index, status, ps, pe, as, ae };
    memo.set(s.id, placed);
    return placed;
  };
  return steps.map((s, i) => visit(s, i));
}

const verdictVariants = cva(
  "flex-none min-w-[92px] h-[22px] rounded-sm px-2 text-center text-xs leading-[22px] font-medium whitespace-nowrap tabular-nums transition-colors duration-300 motion-reduce:transition-none @max-[560px]:ms-auto forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      state: {
        on: "bg-muted text-muted-foreground",
        late: "bg-warning-soft text-warning",
        early: "bg-success-soft text-success",
      },
    },
  },
);

const barBaseClass =
  "absolute top-[calc(50%-var(--pvac-bar)/2)] left-[calc(var(--s)*100%/var(--pvac-range))] h-[var(--pvac-bar)] w-[max(2px,calc(var(--d)*100%/var(--pvac-range)))] overflow-hidden rounded-[4px] bg-[var(--k-bg)] shadow-[inset_0_0_0_0.5px_var(--k-edge)]";

const runningGlintClass =
  "before:absolute before:inset-0 before:bg-[linear-gradient(90deg,transparent,var(--card),transparent)] before:bg-[-60px_0] before:bg-[length:60px_100%] before:bg-no-repeat before:opacity-70 before:content-[''] motion-safe:before:animate-[shimmer-glint_1500ms_linear_infinite] after:absolute after:inset-y-0 after:right-0 after:w-[min(28px,100%)] after:bg-[linear-gradient(90deg,transparent,var(--k-edge))] after:content-[''] motion-safe:after:animate-[fade-half_1100ms_ease-in-out_infinite_alternate]";

const ChartMark = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <rect x="1.5" y="2.5" width="7" height="3" rx="1.5" fill="currentColor" />
    <rect x="5" y="6.5" width="8" height="3" rx="1.5" fill="currentColor" opacity="0.6" />
    <rect x="8.5" y="10.5" width="6" height="3" rx="1.5" fill="currentColor" opacity="0.32" />
  </svg>
);

const StateIcon = ({ status }: { status: Status }) =>
  status === "done" ? (
    <svg
      className="block flex-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:duration-[240ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 7.4 5.7 10 11 4.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ) : status === "running" ? (
    <svg
      className="block flex-none motion-safe:animate-[spin_900ms_linear_infinite]"
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="7" cy="7" r="5" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.5" />
      <path d="M7 2a5 5 0 0 1 5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  ) : (
    <svg
      className="block flex-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:duration-[240ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 2" />
    </svg>
  );

const at = (start: number, end: number) =>
  ({ "--s": start, "--d": Math.max(0, end - start) }) as CSSProperties;

function useGlide(target: Record<string, number>, snap: number) {
  const shown = useRef<Record<string, number>>({});
  const gliding = useRef(new Set<string>());
  const last = useRef(0);
  const [, redraw] = useState(0);
  const t = typeof performance === "undefined" ? 0 : performance.now();
  const dt = last.current ? Math.min(64, t - last.current) : 0;
  last.current = t;
  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const out: Record<string, number> = {};
  for (const key in target) {
    const to = target[key];
    const from = shown.current[key];
    const gap = from === undefined ? 0 : Math.abs(to - from);
    if (gap > snap) gliding.current.add(key);
    if (reduced || from === undefined || !gliding.current.has(key) || gap < snap * 0.04) {
      gliding.current.delete(key);
      out[key] = to;
    } else out[key] = from + (to - from) * (1 - Math.exp(-dt / 110));
  }
  shown.current = out;
  const moving = gliding.current.size > 0;
  useEffect(() => {
    if (!moving) return;
    const frame = requestAnimationFrame(() => redraw((n) => n + 1));
    return () => cancelAnimationFrame(frame);
  });
  return out;
}

type RowProps = {
  p: Placed;
  now: number;
  wait: number;
  range: number;
  track: number;
  focused: boolean;
  lit: boolean;
  dimmed: boolean;
  formatTime: (ms: number) => string;
  formatCost: (amount: number) => string;
  setFocus: (fn: (f: string | null) => string | null) => void;
};

const Row = memo(function Row({
  p,
  now,
  wait,
  range,
  track,
  focused,
  lit,
  dimmed,
  formatTime,
  formatCost,
  setFocus,
}: RowProps) {
  const { step, status } = p;
  const planned = step.plan;
  const took = status === "done" ? p.ae - p.as : status === "running" ? now - p.as : 0;
  const over = status !== "waiting" && took - planned >= SLACK;
  const diff = status === "done" ? took - planned : over ? took - planned : 0;
  const end = status === "running" ? now : p.ae;
  const showDiff = (status === "done" || over) && Math.abs(diff) >= SLACK;
  const showCost = step.cost !== undefined && focused;
  const tagText =
    status === "waiting"
      ? formatTime(planned)
      : formatTime(took) + (showDiff ? delta(diff) : "") + (showCost ? formatCost(step.cost!) : "");
  const tw = tagText.length * 7 + 8 + (showDiff ? 13 : 0) + (showCost ? 10 : 0);
  const from = Math.min(p.as, p.ps);
  const to = Math.max(p.ae, p.pe);
  let side = to / range > 0.8 ? "before" : "after";
  if (track > 0) {
    const after = track - (to / range) * track - 3;
    const before = (from / range) * track - 3;
    if (side === "after" && tw > after && before > after) side = "before";
    else if (side === "before" && tw > before && after > before) side = "after";
  }
  const id = step.id;
  return (
    <div
      data-slot="plan-vs-actual-row"
      className={cn(
        "group/row relative grid h-[var(--pvac-row)] grid-cols-[var(--pvac-name)_minmax(0,1fr)] gap-x-[var(--pvac-gap)] pr-[var(--pvac-end)] pl-[var(--pvac-pad)] outline-none transition-[background-color,opacity] duration-[140ms] hover:bg-muted/45 data-[focus]:bg-muted/45 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none",
        dimmed && "opacity-45",
      )}
      role="listitem"
      tabIndex={0}
      data-status={status}
      data-lit={lit ? "" : undefined}
      data-focus={focused ? "" : undefined}
      onPointerEnter={() => setFocus(() => id)}
      onPointerLeave={() => setFocus((f) => (f === id ? null : f))}
      onFocus={() => setFocus(() => id)}
      onBlur={() => setFocus((f) => (f === id ? null : f))}
      aria-label={`${step.title}: ${
        status === "done"
          ? `took ${formatTime(took)}, planned ${formatTime(planned)}`
          : status === "running"
            ? `running for ${formatTime(took)} of ${formatTime(planned)} planned`
            : `starts in about ${formatTime(wait * 1000)}`
      }${step.cost !== undefined ? `, ${formatCost(step.cost)}` : ""}`}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span
          data-slot="plan-vs-actual-state"
          className={cn(
            "grid w-4 flex-none place-items-center transition-colors duration-[240ms] motion-reduce:transition-none",
            status === "running"
              ? "text-info"
              : status === "done"
                ? "text-muted-foreground"
                : "text-muted-foreground/50",
          )}
          data-status={status}
        >
          <StateIcon status={status} />
        </span>
        {step.icon && (
          <span
            data-slot="plan-vs-actual-icon"
            className="grid size-5 flex-none place-items-center rounded-[5px] bg-card shadow-xs @max-[560px]:hidden [&>img]:size-3 [&>img]:object-contain [&>svg]:block [&>svg]:size-3 [&>svg]:flex-none"
          >
            {step.icon}
          </span>
        )}
        <span
          data-slot="plan-vs-actual-label"
          className={cn(
            "min-w-0 truncate text-start transition-colors duration-[240ms] motion-reduce:transition-none",
            status === "waiting" ? "text-muted-foreground" : "text-foreground",
          )}
          dir="auto"
          title={step.title}
        >
          {step.title}
        </span>
      </span>

      <span data-slot="plan-vs-actual-track" className="relative h-[var(--pvac-row)] min-w-0">
        {status === "waiting" ? (
          <span
            data-slot="plan-vs-actual-bar"
            className={cn(
              barBaseClass,
              "[--k-bg:color-mix(in_srgb,var(--foreground)_4%,transparent)] dark:[--k-bg:color-mix(in_srgb,var(--foreground)_6%,transparent)] [--k-edge:color-mix(in_srgb,var(--foreground)_9%,transparent)] motion-safe:animate-[fade-in_320ms_ease_both] forced-colors:border forced-colors:border-[GrayText]",
            )}
            data-kind="forecast"
            style={at(p.as, p.ae)}
          />
        ) : (
          <>
            {status === "running" && !over && (
              <span
                data-slot="plan-vs-actual-bar"
                className={cn(
                  barBaseClass,
                  "rounded-l-none [--k-bg:color-mix(in_srgb,var(--foreground)_4%,transparent)] dark:[--k-bg:color-mix(in_srgb,var(--foreground)_6%,transparent)] [--k-edge:color-mix(in_srgb,var(--foreground)_9%,transparent)] forced-colors:border forced-colors:border-[GrayText]",
                )}
                data-kind="forecast"
                data-rest=""
                style={at(now, p.ae)}
              />
            )}
            <span
              data-slot="plan-vs-actual-bar"
              className={cn(
                barBaseClass,
                "[--k-bg:color-mix(in_srgb,var(--chart-5)_14%,transparent)] dark:[--k-bg:color-mix(in_srgb,var(--chart-5)_20%,transparent)] [--k-edge:color-mix(in_srgb,var(--chart-5)_36%,transparent)] dark:[--k-edge:color-mix(in_srgb,var(--chart-5)_44%,transparent)] group-hover/row:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--chart-5)_75%,transparent)] group-data-[focus]/row:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--chart-5)_75%,transparent)] forced-colors:border forced-colors:border-[CanvasText]",
                status === "running" && !over && runningGlintClass,
              )}
              data-kind="actual"
              data-status={status}
              data-over={over ? "" : undefined}
              style={at(p.as, end)}
            />
            {over && (
              <span
                data-slot="plan-vs-actual-bar"
                className={cn(
                  barBaseClass,
                  "rounded-l-none [--k-bg:color-mix(in_srgb,var(--chart-1)_16%,transparent)] dark:[--k-bg:color-mix(in_srgb,var(--chart-1)_22%,transparent)] [--k-edge:color-mix(in_srgb,var(--chart-1)_45%,transparent)] bg-[linear-gradient(var(--k-bg),var(--k-bg)),var(--card)] motion-safe:animate-[fade-in_200ms_ease_both] forced-colors:border forced-colors:border-[CanvasText]",
                  status === "running" && runningGlintClass,
                )}
                data-kind="over"
                data-status={status}
                style={at(p.as + planned, end)}
              />
            )}
          </>
        )}
        <span
          data-slot="plan-vs-actual-ghost"
          className="pointer-events-none absolute top-[calc(50%-var(--pvac-bar)/2)] left-[calc(var(--s)*100%/var(--pvac-range))] h-[var(--pvac-bar)] w-[max(2px,calc(var(--d)*100%/var(--pvac-range)))] rounded-[4px] border border-dashed border-foreground/30 forced-colors:border-[GrayText]"
          style={at(p.ps, p.pe)}
        />
        <span
          data-slot="plan-vs-actual-tag"
          className={cn(
            "pointer-events-none absolute top-[calc(50%-9px)] flex h-[18px] items-center gap-[5px] rounded-[4px] bg-card px-1 text-xs leading-4 whitespace-nowrap tabular-nums group-hover/row:bg-transparent group-data-[focus]/row:bg-transparent",
            status === "waiting" ? "text-muted-foreground/60" : "text-muted-foreground",
            side === "after"
              ? "left-[max(0px,min(calc(var(--s)*100%/var(--pvac-range)+3px),calc(100%-var(--tw)*1px)))]"
              : "right-[max(0px,min(calc(100%-var(--s)*100%/var(--pvac-range)+3px),calc(100%-var(--tw)*1px)))]",
          )}
          data-side={side}
          data-status={status}
          style={{ "--s": side === "after" ? to : from, "--tw": tw } as CSSProperties}
        >
          {status === "waiting" ? (
            formatTime(planned)
          ) : (
            <>
              <span className="text-foreground">{formatTime(took)}</span>
              {showDiff && (
                <span
                  data-slot="plan-vs-actual-diff"
                  className={cn(
                    "h-4 rounded-[4px] px-1 leading-4 font-medium motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:duration-[220ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]",
                    diff > 0 ? "bg-warning-soft text-warning" : "bg-success-soft text-success",
                  )}
                  data-late={diff > 0 ? "" : undefined}
                >
                  {delta(diff)}
                </span>
              )}
            </>
          )}
          {showCost && (
            <span className="text-muted-foreground before:mr-[5px] before:text-muted-foreground/60 before:content-['·'] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both">
              {formatCost(step.cost!)}
            </span>
          )}
        </span>
      </span>
    </div>
  );
}, sameRow);

function sameRow(a: RowProps, b: RowProps) {
  const x = a.p;
  const y = b.p;
  return (
    a.now === b.now &&
    a.wait === b.wait &&
    a.range === b.range &&
    a.track === b.track &&
    a.focused === b.focused &&
    a.lit === b.lit &&
    a.dimmed === b.dimmed &&
    a.formatTime === b.formatTime &&
    a.formatCost === b.formatCost &&
    x.status === y.status &&
    x.as === y.as &&
    x.ae === y.ae &&
    x.ps === y.ps &&
    x.pe === y.pe &&
    x.step.id === y.step.id &&
    x.step.title === y.step.title &&
    x.step.icon === y.step.icon &&
    x.step.cost === y.step.cost &&
    x.step.plan === y.step.plan
  );
}

export function PlannedActualTimeline({
  steps: given,
  now: givenNow,
  task,
  formatTime = clock,
  formatCost = dollars,
  title = "Plan vs actual",
  className,
}: PlannedActualTimelineProps) {
  const label = useId();
  const [focus, setFocus] = useState<string | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const now = num(givenNow) ?? 0;
  const steps = given.map((s) => ({
    ...s,
    plan: Math.max(0, num(s.plan) ?? 0),
    start: num(s.start),
    end: num(s.end),
    cost: num(s.cost),
    planCost: num(s.planCost),
  }));

  const raw = place(steps, now);
  const planEnd = Math.max(0, ...raw.map((p) => p.pe));
  const rawEta = Math.max(0, ...raw.map((p) => p.ae));
  const done = raw.filter((p) => p.status === "done").length;
  const finished = done === raw.length;

  const later = Math.max(planEnd, rawEta, now) * 1.22;
  let tickStep = Math.max(planEnd, rawEta) > 240000 ? 60000 : 30000;
  for (const t of TICKS) if (t > tickStep && later / tickStep > 10) tickStep = t;
  const rawRange = Math.ceil(later / tickStep) * tickStep || tickStep;
  const ticks = Array.from(
    { length: Math.floor(rawRange / tickStep) },
    (_, i) => (i + 1) * tickStep,
  ).filter((v) => v < rawRange);

  const [track, setTrack] = useState(0);
  useLayoutEffect(() => {
    const el = bodyRef.current?.querySelector<HTMLElement>('[data-slot="plan-vs-actual-track"]');
    if (!el) return;
    const measure = () => setTrack(el.getBoundingClientRect().width);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [steps.length > 0]);

  const target: Record<string, number> = { eta: rawEta, range: rawRange };
  for (const p of raw) {
    target[`${p.step.id}:s`] = p.as;
    target[`${p.step.id}:e`] = p.ae;
  }
  const g = useGlide(target, rawRange * 0.012);
  const range = g.range || rawRange;
  const placed = raw.map((p) =>
    p.status === "waiting" ? { ...p, as: g[`${p.step.id}:s`], ae: g[`${p.step.id}:e`] } : p,
  );
  const byId = new Map(placed.map((p) => [p.step.id, p]));
  const eta = g.eta;
  const late = rawEta - planEnd;

  const hasCost = steps.some((s) => s.cost !== undefined || s.planCost !== undefined);
  const spent = steps.reduce((n, s) => n + (s.cost ?? 0), 0);
  const budget = steps.reduce((n, s) => n + (s.planCost ?? 0), 0);

  const focused = focus ? byId.get(focus) : undefined;
  const links = focused
    ? [
        ...(focused.step.deps ?? []).flatMap((id) =>
          byId.get(id) ? [[byId.get(id)!, focused] as const] : [],
        ),
        ...placed
          .filter((p) => p.step.deps?.includes(focused.step.id))
          .map((p) => [focused, p] as const),
      ]
    : [];
  const linked = new Set(links.flatMap(([a, b]) => [a.step.id, b.step.id]));

  const state = Math.abs(late) < SLACK ? "on" : late > 0 ? "late" : "early";
  const verdict =
    Math.abs(late) < SLACK
      ? "On plan"
      : late > 0
        ? `${delta(late)} ${finished ? "late" : "behind"}`
        : `${delta(late).slice(1)} ${finished ? "early" : "ahead"}`;
  const etaHidden = Math.abs(late) < SLACK;
  const timeOver = !finished && now > planEnd;
  const costOver = budget > 0 && spent > budget;

  const liveShimmerClass =
    "font-medium motion-safe:bg-[linear-gradient(90deg,currentColor_0%,currentColor_38%,color-mix(in_srgb,var(--foreground)_18%,transparent)_50%,currentColor_62%,currentColor_100%)] motion-safe:bg-[length:300%_100%] motion-safe:bg-clip-text motion-safe:[-webkit-text-fill-color:transparent] motion-safe:animate-[shimmer_900ms_linear_infinite]";

  return (
    <div
      data-slot="plan-vs-actual"
      className={cn(
        "@container relative box-border w-full rounded-xl border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-start text-muted-foreground antialiased shadow-card forced-colors:border-[CanvasText]",
        className,
      )}
      style={{ "--pvac-range": range, "--pvac-rows": placed.length } as CSSProperties}
    >
      <header
        data-slot="plan-vs-actual-header"
        className="flex min-w-0 items-center gap-2 border-b-[0.5px] border-border py-3 ps-4 pe-3.5 @max-[560px]:flex-wrap @max-[560px]:gap-y-1.5 @max-[560px]:px-3 @max-[560px]:py-2.5"
      >
        <span
          data-slot="plan-vs-actual-mark"
          className="grid w-4 flex-none place-items-center text-info [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none"
        >
          <ChartMark />
        </span>
        <span
          data-slot="plan-vs-actual-title"
          className="min-w-0 flex-[0_1_auto] truncate font-medium text-foreground"
          id={label}
          dir="auto"
          title={title}
        >
          {title}
        </span>
        {task && (
          <span
            data-slot="plan-vs-actual-task"
            className="min-w-0 flex-1 truncate text-muted-foreground @max-[560px]:hidden"
            dir="auto"
            title={task}
          >
            {task}
          </span>
        )}
        <dl
          data-slot="plan-vs-actual-stats"
          className="m-0 me-1 flex flex-none items-center gap-3.5 text-xs leading-4 whitespace-nowrap tabular-nums @max-[560px]:order-3 @max-[560px]:m-0 @max-[560px]:basis-full @max-[560px]:flex-wrap @max-[560px]:gap-x-4 @max-[560px]:gap-y-1"
        >
          <div
            className="flex items-baseline gap-1.5 whitespace-nowrap"
            data-over={timeOver ? "" : undefined}
          >
            <dt className="text-muted-foreground">Time</dt>
            <dd
              className={cn(
                "m-0 font-medium transition-colors duration-300 motion-reduce:transition-none",
                timeOver ? "text-warning" : "text-foreground",
              )}
            >
              <b
                className={!finished ? liveShimmerClass : "font-medium"}
                data-live={finished ? undefined : ""}
              >
                {formatTime(finished ? rawEta : now)}
              </b>
              <span className="font-normal text-muted-foreground"> / {formatTime(planEnd)}</span>
            </dd>
          </div>
          {hasCost && (
            <div
              className="flex items-baseline gap-1.5 whitespace-nowrap"
              data-over={costOver ? "" : undefined}
            >
              <dt className="text-muted-foreground">Cost</dt>
              <dd
                className={cn(
                  "m-0 font-medium transition-colors duration-300 motion-reduce:transition-none",
                  costOver ? "text-warning" : "text-foreground",
                )}
              >
                <b
                  className={!finished ? liveShimmerClass : "font-medium"}
                  data-live={finished ? undefined : ""}
                >
                  {formatCost(spent)}
                </b>
                {budget > 0 && (
                  <span className="font-normal text-muted-foreground"> / {formatCost(budget)}</span>
                )}
              </dd>
            </div>
          )}
        </dl>
        <span
          data-slot="plan-vs-actual-verdict"
          className={verdictVariants({ state })}
          data-state={state}
        >
          {verdict}
        </span>
      </header>

      <div
        ref={bodyRef}
        data-slot="plan-vs-actual-body"
        className="relative pb-0 [--pvac-axis:30px] [--pvac-bar:14px] [--pvac-end:16px] [--pvac-foot:40px] [--pvac-gap:14px] [--pvac-name:188px] [--pvac-pad:16px] [--pvac-row:32px] @max-[560px]:[--pvac-end:12px] @max-[560px]:[--pvac-foot:14px] @max-[560px]:[--pvac-gap:10px] @max-[560px]:[--pvac-name:120px] @max-[560px]:[--pvac-pad:12px]"
        role="list"
        aria-labelledby={label}
        data-focus={focus ? "" : undefined}
      >
        <div
          data-slot="plan-vs-actual-layer"
          className="pointer-events-none absolute top-0 right-[var(--pvac-end)] bottom-0 left-[calc(var(--pvac-pad)+var(--pvac-name)+var(--pvac-gap))]"
          aria-hidden="true"
        >
          {ticks.map((v, idx) => {
            const flip = track > 0 && (v / range) * track + 6 + formatTime(v).length * 7 > track;
            return (
              <span
                key={v}
                data-slot="plan-vs-actual-tick"
                className="absolute top-0 bottom-[var(--pvac-foot)] left-[calc(var(--v)*100%/var(--pvac-range))] w-[0.5px] bg-foreground/[0.05] dark:bg-foreground/[0.07] motion-safe:animate-[fade-in_420ms_ease_both] forced-colors:bg-[GrayText]"
                data-flip={flip ? "" : undefined}
                style={{ "--v": v } as CSSProperties}
              >
                <span
                  className={cn(
                    "absolute top-[7px] text-xs leading-4 whitespace-nowrap text-muted-foreground tabular-nums",
                    flip ? "right-1.5" : "left-1.5",
                    idx % 2 === 1 && "@max-[560px]:hidden",
                  )}
                >
                  {formatTime(v)}
                </span>
              </span>
            );
          })}
          {!etaHidden && (
            <span
              data-slot="plan-vs-actual-gap"
              className={cn(
                "absolute top-[var(--pvac-axis)] bottom-[calc(var(--pvac-foot)-1px)] left-[calc(var(--s)*100%/var(--pvac-range))] w-[calc(var(--d)*100%/var(--pvac-range))] motion-safe:animate-[fade-in_300ms_ease_both]",
                late > 0
                  ? "bg-[color-mix(in_srgb,var(--chart-1)_8%,transparent)]"
                  : "bg-[color-mix(in_srgb,var(--success)_7%,transparent)]",
              )}
              data-state={late > 0 ? "late" : "early"}
              style={at(Math.min(planEnd, eta), Math.max(planEnd, eta))}
            />
          )}
          <span
            data-slot="plan-vs-actual-finish"
            className="absolute top-[var(--pvac-axis)] bottom-[calc(var(--pvac-foot)-6px)] left-[calc(var(--v)*100%/var(--pvac-range))] w-0 border-l border-dashed border-foreground/30 forced-colors:border-[CanvasText]"
            data-kind="plan"
            data-side={late < 0 ? "right" : "left"}
            style={{ "--v": planEnd } as CSSProperties}
          >
            <span
              className={cn(
                "absolute top-[calc(100%+2px)] h-5 rounded-[5px] bg-muted px-1.5 text-xs leading-5 font-medium whitespace-nowrap text-muted-foreground tabular-nums @max-[560px]:hidden forced-colors:border forced-colors:border-[CanvasText]",
                etaHidden
                  ? "left-1/2 -translate-x-1/2"
                  : late < 0
                    ? "left-[-1px] rounded-tl-none"
                    : "right-[-1px] rounded-tr-none",
              )}
            >
              Plan {formatTime(planEnd)}
            </span>
          </span>
          <span
            data-slot="plan-vs-actual-finish"
            className={cn(
              "absolute top-[var(--pvac-axis)] bottom-[calc(var(--pvac-foot)-6px)] left-[calc(var(--v)*100%/var(--pvac-range))] w-0 border-l border-solid forced-colors:border-[CanvasText]",
              state === "early" ? "border-success/50" : "border-warning/50",
              etaHidden && "opacity-0",
            )}
            data-kind="eta"
            data-side={late < 0 ? "left" : "right"}
            data-state={state}
            data-hidden={etaHidden ? "" : undefined}
            style={{ "--v": eta } as CSSProperties}
          >
            <span
              className={cn(
                "absolute top-[calc(100%+2px)] h-5 rounded-[5px] px-1.5 text-xs leading-5 font-medium whitespace-nowrap tabular-nums @max-[560px]:hidden forced-colors:border forced-colors:border-[CanvasText]",
                state === "early" ? "bg-success-soft text-success" : "bg-warning-soft text-warning",
                late < 0 ? "right-[-1px] rounded-tr-none" : "left-[-1px] rounded-tl-none",
              )}
            >
              {finished ? "Done" : "ETA"} {formatTime(rawEta)}
            </span>
          </span>
          {!finished && (
            <span
              data-slot="plan-vs-actual-now"
              className="absolute top-[var(--pvac-axis)] bottom-[var(--pvac-foot)] left-[calc(var(--v)*100%/var(--pvac-range))] w-px bg-info/45 before:absolute before:top-[-2.5px] before:left-[-2px] before:size-[5px] before:rounded-full before:bg-info before:shadow-[0_0_0_3px_var(--card)] before:content-[''] forced-colors:bg-[Highlight]"
              style={{ "--v": now } as CSSProperties}
            />
          )}
        </div>

        <div
          data-slot="plan-vs-actual-axis"
          className="flex h-[var(--pvac-axis)] items-center border-b-[0.5px] border-border pl-[var(--pvac-pad)] text-[10px] leading-4 font-medium tracking-[0.5px] uppercase text-muted-foreground"
          aria-hidden="true"
        >
          Step
        </div>

        {placed.map((p) => {
          const lit = focus === p.step.id || linked.has(p.step.id);
          return (
            <Row
              key={p.step.id}
              p={p}
              now={p.status === "running" ? now : 0}
              wait={p.status === "waiting" ? Math.max(0, Math.round((p.as - now) / 1000)) : 0}
              range={range}
              track={track}
              focused={focus === p.step.id}
              lit={lit}
              dimmed={!!focus && !lit}
              formatTime={formatTime}
              formatCost={formatCost}
              setFocus={setFocus}
            />
          );
        })}

        <div
          data-slot="plan-vs-actual-links"
          className="pointer-events-none absolute top-0 right-[var(--pvac-end)] bottom-0 left-[calc(var(--pvac-pad)+var(--pvac-name)+var(--pvac-gap))] z-[1]"
          aria-hidden="true"
        >
          {links.map(([a, b]) => (
            <span
              key={`${a.step.id}-${b.step.id}`}
              data-slot="plan-vs-actual-link"
              className="absolute top-[calc(var(--pvac-axis)+var(--from)*var(--pvac-row)+var(--pvac-row)/2+var(--pvac-bar)/2)] left-[calc(var(--x0)-0.5px)] h-[calc((var(--to)-var(--from))*var(--pvac-row)-var(--pvac-bar)/2)] w-[calc(var(--b0)*100%/var(--pvac-range)-var(--x0)+0.5px)] rounded-bl-[5px] border-b border-l border-foreground/50 [--x0:max(calc(var(--a0)*100%/var(--pvac-range)+3px),min(calc(var(--a1)*100%/var(--pvac-range)),calc(var(--b0)*100%/var(--pvac-range)-12px)))] before:absolute before:top-[-2.5px] before:left-[-3px] before:size-[5px] before:rounded-[1px] before:border before:border-foreground/50 before:bg-card before:content-[''] after:absolute after:right-[-2.5px] after:bottom-[-3px] after:size-[5px] after:rounded-[1px] after:border after:border-foreground/50 after:bg-foreground/50 after:content-[''] motion-safe:animate-[fade-in_260ms_cubic-bezier(0.32,0.72,0.24,1)_both] forced-colors:border-[CanvasText]"
              style={
                {
                  "--a0": a.as,
                  "--a1": a.ae,
                  "--b0": Math.max(a.ae, b.as),
                  "--from": a.index,
                  "--to": b.index,
                } as CSSProperties
              }
            />
          ))}
        </div>

        <div
          data-slot="plan-vs-actual-footer"
          className="mt-1 flex h-[var(--pvac-foot)] items-center gap-3.5 border-t-[0.5px] border-border pl-[var(--pvac-pad)] text-xs leading-4 text-muted-foreground @max-[560px]:invisible"
          aria-hidden="true"
        >
          <span
            className="flex items-center gap-1.5 before:h-2 before:w-3.5 before:rounded-[2.5px] before:border before:border-dashed before:border-foreground/30 before:content-[''] @max-[560px]:hidden"
            data-kind="plan"
          >
            Plan
          </span>
          <span
            className="flex items-center gap-1.5 before:h-2 before:w-3.5 before:rounded-[2.5px] before:bg-[color-mix(in_srgb,var(--chart-5)_14%,transparent)] before:shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--chart-5)_36%,transparent)] before:content-[''] @max-[560px]:hidden"
            data-kind="actual"
          >
            Actual
          </span>
          <span
            className="flex items-center gap-1.5 before:h-2 before:w-3.5 before:rounded-[2.5px] before:bg-[color-mix(in_srgb,var(--chart-1)_16%,transparent)] before:shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--chart-1)_45%,transparent)] before:content-[''] @max-[560px]:hidden"
            data-kind="over"
          >
            Over plan
          </span>
        </div>
      </div>
    </div>
  );
}
