"use client";

import { Button as BaseButton } from "@base-ui/react/button";
import { motion, useReducedMotion } from "motion/react";
import {
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { AgentChartCard } from "./agent-chart-card";
import { AgentChartTooltip } from "./agent-chart-tooltip";

export type LatencyPoint = {
  /** A label for this hour, such as "14" for 14:00. */
  label: string;
  /** Median response time in milliseconds. */
  p50: number;
  /** 95th-percentile response time in milliseconds. */
  p95: number;
  runs?: number;
};

export type LatencyRangeProps = {
  /** Oldest first. The last point is the current hour. */
  points: LatencyPoint[];
  /** Target p95 in milliseconds. */
  target?: number;
  title?: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  formatMs?: (ms: number) => string;
  className?: string;
};

const ease = [0.32, 0.72, 0.24, 1] as const;
const latencyRangeVars =
  "[--latency-range-pink:#ee3e9e] [--latency-range-blue:#0190fe] [--latency-range-orange:#f28a2e] [--latency-range-history:color-mix(in_srgb,#14b3f0_30%,transparent)] [--latency-range-goal:color-mix(in_srgb,var(--latency-range-pink)_45%,transparent)] [--latency-range-alert:#a6256b] dark:[--latency-range-pink:#f45cae] dark:[--latency-range-blue:#2f9bff] dark:[--latency-range-orange:#f5a15c] dark:[--latency-range-history:color-mix(in_srgb,#3cc2f4_34%,transparent)] dark:[--latency-range-alert:#f589c4]";
const number = new Intl.NumberFormat("en-US");
const validTime = (value: number) => Number.isFinite(value) && value >= 0;

function formatTime(ms: number) {
  if (ms < 1_000) return `${Math.round(ms)}ms`;
  if (ms < 60_000) return `${(ms / 1_000).toFixed(ms < 10_000 ? 1 : 0)}s`;
  return `${Math.round(ms / 60_000)}m`;
}

function rangeText(point: LatencyPoint, format: (ms: number) => string) {
  const { p50, p95 } = point;
  if (format === formatTime && p95 >= 1_000 && p95 < 60_000) {
    return `${(p50 / 1_000).toFixed(1)} – ${(p95 / 1_000).toFixed(1)}s`;
  }
  return `${format(p50)} – ${format(p95)}`;
}

function normalisePoints(raw: LatencyPoint[]) {
  const occurrences = new Map<string, number>();
  return raw.flatMap((point) => {
    const first = validTime(point.p50) ? point.p50 : point.p95;
    const second = validTime(point.p95) ? point.p95 : point.p50;
    if (!validTime(first) || !validTime(second)) return [];

    const occurrence = occurrences.get(point.label) ?? 0;
    occurrences.set(point.label, occurrence + 1);
    return [
      {
        ...point,
        key: JSON.stringify([point.label, occurrence]),
        hour: /^\d{1,2}$/.test(point.label) ? `${point.label}:00` : point.label,
        p50: Math.min(first, second),
        p95: Math.max(first, second),
      },
    ];
  });
}

function PulseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M1.5 8.5h2.6l1.6-4 2.6 8 1.8-5.5 1 1.5h3.4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LatencyRangeView({
  points: raw,
  target,
  title = "Latency Range",
  icon,
  actionLabel,
  onAction,
  formatMs = formatTime,
  className,
}: LatencyRangeProps) {
  const points = useMemo(() => normalisePoints(raw), [raw]);
  const values = useMemo(() => points.map((point) => point.p95).sort((a, b) => a - b), [points]);
  const goal = target !== undefined && validTime(target) && target > 0 ? target : undefined;
  const latest = points.at(-1);
  const above = latest && goal !== undefined && latest.p95 > goal;
  const percentile = values[Math.max(0, Math.ceil(values.length * 0.9) - 1)] ?? 0;
  const scale = Math.min(Number.MAX_VALUE, Math.max(1, percentile * 1.25, (goal ?? 0) * 1.12));
  const position = (value: number) => (Math.min(value, scale) / scale) * 100;

  const tipId = useId();
  const card = useRef<HTMLDivElement>(null);
  const chart = useRef<HTMLDivElement>(null);
  const bars = useRef(new Map<string, HTMLSpanElement>());
  const reduced = useReducedMotion();
  const [hover, setHover] = useState<string | null>(null);
  const [selection, setSelection] = useState<string | null>(null);
  const [plotWidth, setPlotWidth] = useState(0);
  const selected = points.find((point) => point.key === selection);
  const picked = points.find((point) => point.key === hover) ?? selected;

  useLayoutEffect(() => {
    const element = chart.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setPlotWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const longest = points.reduce((length, point) => Math.max(length, point.label.length), 0);
  const capacity = Math.max(1, Math.floor((plotWidth || 100) / (longest * 6 + 12)));
  const labelStep = Math.max(2, Math.ceil(points.length / capacity));

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!latest) return;
    const index = selected ? points.indexOf(selected) : points.length - 1;
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: points.length - 1 }[
      event.key
    ];
    if (next !== undefined) {
      event.preventDefault();
      setHover(null);
      setSelection(points[Math.max(0, Math.min(next, points.length - 1))].key);
    } else if (event.key === "Escape") {
      setHover(null);
      setSelection(null);
    }
  }

  return (
    <AgentChartCard
      ref={card}
      title={title}
      icon={icon ?? <PulseIcon />}
      iconClassName="text-(--latency-range-pink)"
      actionLabel={actionLabel}
      onAction={onAction}
      className={cn("@container/latency-range", latencyRangeVars, className)}
      panelClassName="grid-cols-[minmax(0,40%)_minmax(0,1fr)] @max-[255px]/latency-range:grid-cols-1"
    >
      <div className="grid min-w-0 content-center justify-items-start gap-0.5 border-r border-border p-[18px] @max-[400px]/latency-range:px-3 @max-[255px]/latency-range:border-r-0 @max-[255px]/latency-range:border-b @max-[255px]/latency-range:py-3">
        <span className="mb-2.5 inline-flex max-w-full items-baseline gap-1 rounded-control bg-card px-2 py-0.5 text-[10px] leading-[18px] font-medium tracking-[0.05em] text-foreground uppercase shadow-card">
          Now<span className="text-muted-foreground">·</span>
          <b className="min-w-0 truncate font-medium text-(--latency-range-alert) tabular-nums">
            {latest ? formatMs(latest.p95) : "–"}
          </b>
        </span>
        <span className="max-w-full wrap-anywhere text-lg leading-6 font-medium tracking-[-0.01em] text-foreground tabular-nums @max-[400px]/latency-range:text-base @max-[400px]/latency-range:leading-[22px]">
          {latest ? rangeText(latest, formatMs) : "No runs yet"}
        </span>
        <span
          className={cn(
            "max-w-full wrap-anywhere text-xs leading-4",
            above ? "text-(--latency-range-alert)" : "text-muted-foreground",
          )}
        >
          {!latest
            ? "Waiting for the first hour"
            : goal === undefined
              ? "p50 – p95"
              : above
                ? `Above the ${formatMs(goal)} target`
                : "Stable range"}
        </span>
      </div>

      <div
        ref={chart}
        data-slot="latency-range-chart"
        className="relative grid min-w-0 content-center gap-2 px-3.5 py-3.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring @max-[400px]/latency-range:px-2.5"
        style={{ "--latency-range-hours": Math.max(1, points.length) } as CSSProperties}
        role="group"
        tabIndex={points.length > 0 ? 0 : undefined}
        aria-label={`Latency by hour, ${points.length} ${points.length === 1 ? "hour" : "hours"}${latest ? " – arrow keys show each one" : ""}`}
        aria-describedby={picked ? tipId : undefined}
        onKeyDown={onKeyDown}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setSelection(null);
        }}
        onPointerLeave={() => setHover(null)}
      >
        <div className="relative h-24">
          {latest ? (
            <>
              <div
                data-slot="latency-range-bars"
                className="pointer-events-none absolute inset-0 [mask-image:linear-gradient(90deg,transparent,#000_22px)]"
                aria-hidden="true"
              >
                {goal !== undefined && (
                  <motion.span
                    className="absolute inset-x-0 h-px bg-(--latency-range-goal)"
                    initial={false}
                    animate={{ bottom: `${position(goal)}%` }}
                    transition={{ duration: reduced ? 0 : 0.62, ease }}
                  />
                )}
                {points.map((point, index) => {
                  const bottom = Math.min(97, position(point.p50));
                  const height = Math.max(3, position(point.p95) - bottom);
                  const cut =
                    goal === undefined || goal >= point.p95
                      ? 100
                      : Math.max(0, Math.min(100, ((position(goal) - bottom) / height) * 100));
                  const layout = {
                    left: `${((index + 0.5) / points.length) * 100}%`,
                    bottom: `${bottom}%`,
                    height: `${height}%`,
                  };
                  return (
                    <motion.span
                      key={point.key}
                      ref={(element) => {
                        if (element) bars.current.set(point.key, element);
                        else bars.current.delete(point.key);
                      }}
                      data-slot="latency-range-bar"
                      className="absolute w-[min(6px,calc(55%/var(--latency-range-hours)))] -translate-x-1/2 origin-bottom rounded-full bg-[linear-gradient(to_top,var(--latency-range-history)_var(--latency-range-cut),var(--latency-range-pink)_var(--latency-range-cut),var(--latency-range-orange))] data-[latest]:[--latency-range-history:var(--latency-range-blue)] data-[latest]:shadow-[0_0_10px_-2px_color-mix(in_srgb,var(--latency-range-blue)_60%,transparent)] data-[clipped]:after:absolute data-[clipped]:after:top-[5px] data-[clipped]:after:-inset-x-[2px] data-[clipped]:after:h-[2px] data-[clipped]:after:-skew-y-[20deg] data-[clipped]:after:bg-card data-[clipped]:after:content-['']"
                      data-latest={point === latest || undefined}
                      data-clipped={point.p95 > scale || undefined}
                      style={{ "--latency-range-cut": `${cut}%` } as CSSProperties}
                      initial={reduced ? false : { ...layout, scaleY: 0.2, opacity: 0 }}
                      animate={{
                        ...layout,
                        scaleY: 1,
                        opacity: picked && picked !== point ? 0.35 : 1,
                      }}
                      transition={
                        reduced
                          ? { duration: 0 }
                          : {
                              default: { duration: 0.62, ease },
                              scaleY: {
                                duration: 0.52,
                                ease,
                                delay: Math.max(0, index - points.length + 16) * 0.03,
                              },
                              opacity: { duration: 0.2 },
                            }
                      }
                    />
                  );
                })}
              </div>

              <div className="absolute inset-0 grid grid-cols-[repeat(var(--latency-range-hours),minmax(0,1fr))]">
                {points.map((point) => (
                  <BaseButton
                    key={point.key}
                    type="button"
                    tabIndex={-1}
                    aria-label={`${point.hour}, ${rangeText(point, formatMs)}`}
                    className="min-w-0 cursor-pointer"
                    onPointerEnter={(event) => {
                      if (event.pointerType !== "touch") setHover(point.key);
                    }}
                    onClick={() => {
                      chart.current?.focus({ preventScroll: true });
                      setHover(null);
                      setSelection((current) => (current === point.key ? null : point.key));
                    }}
                  />
                ))}
              </div>
            </>
          ) : (
            <span className="absolute inset-0 grid place-items-center text-xs text-muted-foreground">
              No hours yet
            </span>
          )}
        </div>

        {latest && (
          <div
            className="relative h-3.5 min-w-0 overflow-hidden text-[10px] leading-[14px] text-muted-foreground tabular-nums"
            aria-hidden="true"
          >
            {points.map((point, index) => {
              const on = picked ? picked === point : (points.length - 1 - index) % labelStep === 0;
              return (
                <motion.span
                  key={point.key}
                  data-slot="latency-range-label"
                  className={cn(
                    "absolute max-w-full truncate",
                    point === latest
                      ? "-translate-x-full"
                      : index === 0
                        ? "translate-x-0"
                        : "-translate-x-1/2",
                    on ? "visible" : "invisible",
                    picked === point && "text-foreground",
                  )}
                  data-first={index === 0 || undefined}
                  data-last={point === latest || undefined}
                  initial={false}
                  animate={{ left: `${((index + 0.5) / points.length) * 100}%` }}
                  transition={{ duration: reduced ? 0 : 0.62, ease }}
                >
                  {point.label}
                </motion.span>
              );
            })}
          </div>
        )}
        <span className="sr-only" role="status">
          {selected
            ? `${selected.hour}, p50 ${formatMs(selected.p50)}, p95 ${formatMs(selected.p95)}${selected.runs !== undefined && validTime(selected.runs) ? `, ${number.format(selected.runs)} runs` : ""}`
            : ""}
        </span>
      </div>

      <AgentChartTooltip
        id={tipId}
        open={Boolean(picked)}
        onDismiss={() => {
          setHover(null);
          setSelection(null);
        }}
        card={card}
        chart={chart}
        anchor={() => (picked ? (bars.current.get(picked.key) ?? null) : null)}
        className={latencyRangeVars}
      >
        {picked && (
          <motion.div
            key={picked.key}
            className="grid gap-0.5"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reduced ? 0 : 0.16, ease }}
          >
            <span className="font-medium wrap-anywhere">
              {picked.hour}
              {picked.runs !== undefined && validTime(picked.runs) && (
                <span className="font-normal text-muted-foreground">
                  {" "}
                  · {number.format(picked.runs)} runs
                </span>
              )}
            </span>
            <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5">
              <dt className="text-muted-foreground">p95</dt>
              <dd
                className={cn(
                  "m-0 text-right font-medium wrap-anywhere tabular-nums",
                  goal !== undefined && picked.p95 > goal && "text-(--latency-range-alert)",
                )}
              >
                {formatMs(picked.p95)}
              </dd>
              <dt className="text-muted-foreground">p50</dt>
              <dd className="m-0 text-right font-medium wrap-anywhere tabular-nums">
                {formatMs(picked.p50)}
              </dd>
            </dl>
          </motion.div>
        )}
      </AgentChartTooltip>
    </AgentChartCard>
  );
}
