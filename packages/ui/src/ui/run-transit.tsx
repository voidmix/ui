"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "../lib/utils";
import { AgentChartCard } from "./agent-chart-card";
import { AgentPixelMark } from "./agent-pixel-mark";

export type TransitEnd = {
  /** Short name, such as Postgres. */
  code: string;
  /** Additional context, such as the source instance. */
  label?: string;
};

export type RunTransitProps = {
  from: TransitEnd;
  to: TransitEnd;
  /** How far the run has progressed, from 0 to 1. */
  progress: number;
  /** Time remaining in milliseconds, shown while the run is active. */
  eta?: number;
  /** Elapsed time in milliseconds, shown when the run completes. */
  took?: number;
  status?: "running" | "paused" | "done" | "failed";
  /** The agent's ID determines the pixel mark at the head of the bar. */
  agent?: { id: string; name: string };
  title?: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
};

const ease = [0.32, 0.72, 0.24, 1] as const;

function formatTime(ms: number | undefined) {
  if (ms === undefined || !Number.isFinite(ms)) return "–";
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${String(seconds % 60).padStart(2, "0")}s`;
  const hours = Math.floor(minutes / 60);
  return hours < 24
    ? `${hours}h ${String(minutes % 60).padStart(2, "0")}m`
    : `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

function RouteIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="3.5" cy="12.5" r="2" fill="currentColor" />
      <circle cx="12.5" cy="3.5" r="2" fill="currentColor" />
      <path
        d="M5.5 12.5H10a2.25 2.25 0 0 0 0-4.5H6a2.25 2.25 0 0 1 0-4.5h4.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  );
}

function Endpoint({ end, className }: { end: TransitEnd; className?: string }) {
  return (
    <span className={cn("grid min-w-0", className)}>
      <span
        dir="auto"
        title={end.code}
        className="truncate text-lg leading-6 tracking-[-0.01em] text-foreground @max-[360px]/run-transit:text-base @max-[360px]/run-transit:leading-[22px]"
      >
        {end.code}
      </span>
      {end.label && (
        <span
          dir="auto"
          title={end.label}
          className="truncate text-xs leading-4 font-normal text-muted-foreground"
        >
          {end.label}
        </span>
      )}
    </span>
  );
}

export function RunTransitView({
  from,
  to,
  progress,
  eta,
  took,
  status = "running",
  agent,
  title = "Run Transit",
  icon,
  actionLabel = "Open",
  onAction,
  className,
}: RunTransitProps) {
  const reducedMotion = useReducedMotion();
  const value =
    status === "done" ? 1 : Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const percent = Math.round(value * 100);
  const active = status === "running" && !reducedMotion;
  const pill = {
    running: { label: "ETA", value: formatTime(eta) },
    paused: { label: "Paused", value: `${percent}%` },
    done: { label: "Done", value: formatTime(took) },
    failed: { label: "Failed", value: `${percent}%` },
  }[status];
  const valueText =
    status === "running"
      ? `${percent}%${pill.value === "–" ? "" : `, ${pill.value} left`}`
      : status === "done"
        ? pill.value === "–"
          ? "Done"
          : `Done in ${pill.value}`
        : `${pill.label} at ${percent}%`;

  return (
    <AgentChartCard
      title={title}
      icon={icon ?? <RouteIcon />}
      iconClassName="text-(--run-transit-route)"
      actionLabel={actionLabel}
      onAction={onAction}
      className={cn(
        "@container/run-transit [--run-transit-route:#14b3f0] [--run-transit-fill-start:#14b3f0] [--run-transit-fill-mid:#0190fe] [--run-transit-fill-end:#a651f0] [--run-transit-failed-start:#f7a6d3] [--run-transit-failed-end:#ee3e9e] [--run-transit-status-ink:#a6256b] dark:[--run-transit-route:#3cc2f4] dark:[--run-transit-fill-start:#2a9fd0] dark:[--run-transit-fill-mid:#2f9bff] dark:[--run-transit-fill-end:#b77cf5] dark:[--run-transit-failed-start:#8a2d60] dark:[--run-transit-failed-end:#f45cae] dark:[--run-transit-status-ink:#f589c4]",
        className,
      )}
      panelClassName="content-center gap-[18px] px-[18px] py-3 @max-[360px]/run-transit:gap-4 @max-[360px]/run-transit:px-3.5"
      data-status={status}
    >
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3.5 font-medium @max-[360px]/run-transit:gap-2.5 @max-[250px]/run-transit:grid-cols-2">
        <Endpoint end={from} />
        <span
          data-slot="run-transit-way"
          className="relative isolate grid h-6 min-w-0 place-items-center px-3.5 before:absolute before:inset-x-0 before:top-1/2 before:-z-10 before:h-px before:bg-[linear-gradient(90deg,transparent,var(--border)_30%,var(--border)_70%,transparent)] before:content-[''] @max-[360px]/run-transit:px-0 @max-[250px]/run-transit:order-last @max-[250px]/run-transit:col-span-2"
          aria-hidden="true"
        >
          <motion.span
            key={status}
            className="inline-flex h-[22px] items-center gap-1 rounded-control bg-card px-2 text-[10px] leading-4 font-medium tracking-[0.05em] whitespace-nowrap text-foreground uppercase shadow-card"
            initial={reducedMotion ? false : { opacity: 0, y: 2 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.26, ease }}
          >
            {pill.label}
            <span className="text-muted-foreground">·</span>
            <b
              className={cn(
                "font-medium tabular-nums",
                status === "done"
                  ? "text-success"
                  : status === "paused"
                    ? "text-muted-foreground"
                    : "text-(--run-transit-status-ink)",
              )}
            >
              {pill.value}
            </b>
          </motion.span>
        </span>
        <Endpoint end={to} className="text-right" />
      </div>

      <div
        className="relative h-[22px] overflow-hidden rounded-full bg-muted ring-1 ring-border ring-inset"
        role="progressbar"
        aria-label={`${agent ? `${agent.name}: ` : ""}${from.code} to ${to.code}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={valueText}
      >
        <motion.span
          data-slot="run-transit-fill"
          className={cn(
            "absolute inset-y-0 left-0 w-[calc(var(--run-transit-progress,0)*100%)] min-w-[22px] overflow-hidden rounded-full",
            status === "failed"
              ? "bg-[linear-gradient(90deg,var(--run-transit-failed-start),var(--run-transit-failed-end))]"
              : "bg-[linear-gradient(90deg,var(--run-transit-fill-start),var(--run-transit-fill-mid)_55%,var(--run-transit-fill-end))] bg-position-[0_0] bg-size-[calc(100%/max(var(--run-transit-progress,0),0.05))_100%] bg-no-repeat",
            status === "paused" && "saturate-[0.55]",
          )}
          initial={false}
          animate={{ "--run-transit-progress": value }}
          transition={{ duration: reducedMotion ? 0 : 0.9, ease }}
          aria-hidden="true"
        >
          {active && (
            <motion.span
              className="absolute inset-0 bg-[linear-gradient(100deg,transparent_30%,rgb(255_255_255/45%)_50%,transparent_70%)] bg-size-[220%_100%]"
              initial={{ backgroundPosition: "120% 0" }}
              animate={{ backgroundPosition: "-120% 0" }}
              transition={{ duration: 2.2, ease: "linear", repeat: Infinity }}
            />
          )}
          <span className="absolute inset-y-0 right-0 grid w-[22px] place-items-center text-white">
            <motion.span
              className="absolute inset-[3px] rounded-full bg-white/25"
              initial={false}
              animate={{
                opacity: active ? [0.4, 1, 0.4] : 1,
                scale: active ? [0.85, 1.1, 0.85] : 1,
              }}
              transition={
                active ? { duration: 1.6, repeat: Infinity, ease: "easeInOut" } : { duration: 0 }
              }
            />
            <AgentPixelMark id={agent?.id ?? "agent"} animate={active} />
          </span>
        </motion.span>
      </div>
    </AgentChartCard>
  );
}
