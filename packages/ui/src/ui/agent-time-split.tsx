"use client";

import { Button } from "@base-ui/react/button";
import { motion, useReducedMotion } from "motion/react";
import { useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { AgentChartCard } from "./agent-chart-card";

export type TimeSlice = {
  id: string;
  label: string;
  /** Duration in milliseconds. */
  ms: number;
  color?: string;
};

export type ExecutionTimeBreakdownProps = {
  /** Display order, starting with the working slice. */
  slices: TimeSlice[];
  /** Highlights the last working tick while the agent is active. */
  live?: boolean;
  /** Number of ticks in the strip, between 12 and 160. */
  ticks?: number;
  title?: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  formatDuration?: (ms: number) => string;
  className?: string;
};

const ease = [0.32, 0.72, 0.24, 1] as const;
const palette = Array.from({ length: 5 }, (_, index) => `var(--time-split-color-${index})`);
const validDuration = (ms: number) => (Number.isFinite(ms) && ms > 0 ? ms : 0);

function duration(ms: number) {
  const seconds = Math.round(ms / 1_000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const pad = (value: number) => String(value).padStart(2, "0");
  if (minutes < 60) return `${minutes}m ${pad(seconds % 60)}s`;
  const hours = Math.floor(minutes / 60);
  if (hours < 100) return `${hours}h ${pad(minutes % 60)}m`;
  return `${Math.floor(hours / 24).toLocaleString("en-US")}d ${pad(hours % 24)}h`;
}

function splitTicks(parts: { ms: number; proportion: number }[], ticks: number) {
  const quotas = parts.map(({ proportion }) => proportion * ticks);
  const counts = quotas.map((quota, index) =>
    parts[index].ms > 0 ? Math.max(1, Math.floor(quota)) : 0,
  );
  const ranked = quotas
    .map((quota, index) => ({ index, remainder: quota - Math.floor(quota) }))
    .filter(({ index }) => parts[index].ms > 0)
    .sort((left, right) => right.remainder - left.remainder);

  if (ranked.length === 0) return counts;

  const remaining = ticks - counts.reduce((sum, count) => sum + count, 0);
  for (let index = 0; index < remaining; index++) counts[ranked[index % ranked.length].index]++;

  // If the one-tick minimum used spare ticks, take them from the largest segment.
  for (let excess = -remaining; excess > 0; excess--) counts[counts.indexOf(Math.max(...counts))]--;
  return counts;
}

function WatchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="9" r="5.25" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M8 6.5V9l1.6 1.2M6.5 1.75h3M12.2 4.3l.9-.9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AgentTimeSplitView({
  slices,
  live = false,
  ticks = 60,
  title = "Agent Time Split",
  icon,
  actionLabel,
  onAction,
  formatDuration = duration,
  className,
}: ExecutionTimeBreakdownProps) {
  const reduced = useReducedMotion();
  const [hover, setHover] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [selection, setSelection] = useState<string | null>(null);
  const tickCount = Math.max(12, Math.min(160, Math.round(Number.isFinite(ticks) ? ticks : 60)));
  const combined = slices.length > 4;
  const entries = slices.slice(0, combined ? 3 : 4).map((slice, index) => ({
    key: `part:${slice.id}`,
    label: slice.label,
    ms: validDuration(slice.ms),
    color: slice.color ?? palette[index],
  }));
  if (combined) {
    entries.push({
      key: "combined",
      label: `Other (${slices.length - 3})`,
      ms: Math.min(
        Number.MAX_VALUE,
        slices.slice(3).reduce((sum, slice) => sum + validDuration(slice.ms), 0),
      ),
      color: palette[4],
    });
  }

  const maxDuration = Math.max(1, ...entries.map(({ ms }) => ms));
  const normalisedTotal = entries.reduce((sum, { ms }) => sum + ms / maxDuration, 0);
  const total = Math.min(
    Number.MAX_VALUE,
    entries.reduce((sum, { ms }) => sum + ms, 0),
  );
  const parts = entries.map((entry) => ({
    ...entry,
    proportion: normalisedTotal ? entry.ms / maxDuration / normalisedTotal : 0,
  }));
  const counts = splitTicks(parts, tickCount);
  const strip = total
    ? parts.flatMap((part, index) => Array<typeof part>(counts[index]).fill(part))
    : Array<null>(tickCount).fill(null);
  const liveTick = live && counts[0] > 0 ? counts[0] - 1 : -1;
  const totalLabel = total ? formatDuration(total) : "No time yet";
  const crowded = parts.reduce((length, part) => length + part.label.length, 0) > 44;
  const active = [focused, hover, selection].find((key) => parts.some((part) => part.key === key));

  return (
    <AgentChartCard
      title={title}
      icon={icon ?? <WatchIcon />}
      iconClassName="text-(--time-split-icon)"
      actionLabel={actionLabel}
      onAction={onAction}
      className={cn(
        "@container/time-split [--time-split-icon:#a651f0] [--time-split-color-0:#0190fe] [--time-split-color-1:#a651f0] [--time-split-color-2:#ee3e9e] [--time-split-color-3:#e8b000] [--time-split-color-4:color-mix(in_srgb,var(--foreground)_22%,transparent)] dark:[--time-split-icon:#b77cf5] dark:[--time-split-color-0:#2f9bff] dark:[--time-split-color-1:#b77cf5] dark:[--time-split-color-2:#f45cae] dark:[--time-split-color-3:#f0c23a]",
        className,
      )}
      panelClassName="content-center gap-3 px-[18px] py-4 @max-[420px]/time-split:px-3.5"
    >
      <div className="flex min-w-0 items-center justify-between gap-3">
        <span className="min-w-0 max-w-full wrap-anywhere text-lg leading-6 font-medium tracking-[-0.01em] text-foreground tabular-nums @max-[420px]/time-split:text-base">
          {totalLabel}
        </span>
        {!crowded && (
          <div
            className="flex min-w-0 flex-wrap justify-end gap-x-3.5 gap-y-1 text-xs text-muted-foreground @max-[420px]/time-split:hidden"
            aria-hidden="true"
          >
            {parts.map((part) => (
              <span
                key={part.key}
                className={cn(
                  "inline-flex min-w-0 items-center gap-1.5",
                  active === part.key && "text-foreground",
                )}
              >
                <span
                  className="size-2 shrink-0 rounded-xs"
                  style={{ backgroundColor: part.color }}
                />
                <span className="truncate">{part.label}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      <div
        data-slot="agent-time-split-strip"
        className="grid h-5 min-w-0 grid-cols-[repeat(var(--time-split-ticks),minmax(0,1fr))] gap-x-[min(2px,calc(70cqi/var(--time-split-ticks)))]"
        style={{ "--time-split-ticks": tickCount } as CSSProperties}
        aria-hidden="true"
      >
        {strip.map((part, index) => (
          <motion.span
            key={index}
            data-slot="agent-time-split-tick"
            className="relative min-w-0 origin-bottom overflow-hidden rounded-[1.5px] bg-foreground/6"
            data-part={part?.key}
            data-dim={active && part?.key !== active ? true : undefined}
            style={{ backgroundColor: part?.color }}
            initial={reduced ? false : { scaleY: 0.2 }}
            animate={{ scaleY: 1, opacity: active && part?.key !== active ? 0.22 : 1 }}
            transition={{
              scaleY: {
                duration: reduced ? 0 : 0.42,
                ease,
                delay: reduced ? 0 : Math.min(0.54, index * 0.009),
              },
              opacity: { duration: reduced ? 0 : 0.2 },
            }}
          >
            {index === liveTick && !reduced && (
              <motion.span
                className="absolute inset-0 bg-[linear-gradient(to_top,transparent,rgb(255_255_255/85%),transparent)] bg-size-[100%_300%]"
                initial={{ backgroundPosition: "0 100%" }}
                animate={{ backgroundPosition: "0 -100%" }}
                transition={{ duration: 1.3, ease: "linear", repeat: Infinity }}
              />
            )}
          </motion.span>
        ))}
      </div>

      {parts.length > 0 && (
        <ul
          className={cn(
            "m-0 grid min-w-0 list-none grid-cols-[repeat(var(--time-split-parts),minmax(0,1fr))] gap-3 p-0 @max-[420px]/time-split:gap-2",
            parts.length > 2 && "@max-[360px]/time-split:grid-cols-2",
          )}
          style={{ "--time-split-parts": parts.length } as CSSProperties}
          aria-label={`${title}: ${totalLabel}`}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setFocused(null);
              setHover(null);
              setSelection(null);
            }
          }}
        >
          {parts.map((part) => {
            const formattedDuration = formatDuration(part.ms);
            const percent =
              part.ms > 0 && part.proportion < 0.01
                ? "<1%"
                : `${Math.round(part.proportion * 100)}%`;
            return (
              <li key={part.key} className="min-w-0">
                <Button
                  type="button"
                  className="relative grid w-full min-w-0 cursor-pointer gap-0.5 rounded-sm py-1 pl-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:bg-muted @max-[420px]/time-split:pl-2"
                  aria-description={percent === "<1%" ? "Less than 1% of total time" : undefined}
                  aria-pressed={selection === part.key}
                  onPointerEnter={(event) => {
                    if (event.pointerType !== "touch") setHover(part.key);
                  }}
                  onPointerLeave={() => setHover(null)}
                  onFocus={(event) => {
                    if (event.currentTarget.matches(":focus-visible")) setFocused(part.key);
                  }}
                  onBlur={() => setFocused(null)}
                  onClick={() => {
                    setHover(null);
                    setSelection((key) => (key === part.key ? null : part.key));
                  }}
                >
                  <span
                    className="absolute inset-y-1 left-0 w-[1.5px] rounded-full"
                    style={{ backgroundColor: part.color }}
                    aria-hidden="true"
                  />
                  <span
                    className="min-w-0 truncate font-medium text-foreground tabular-nums @max-[420px]/time-split:text-xs"
                    title={formattedDuration}
                  >
                    {formattedDuration}
                  </span>
                  <span className="min-w-0 wrap-anywhere text-[11px] leading-[14px] text-muted-foreground tabular-nums">
                    {percent}
                    <span
                      className={crowded ? "inline" : "hidden @max-[420px]/time-split:inline"}
                      dir="auto"
                    >
                      {" "}
                      · {part.label}
                    </span>
                  </span>
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </AgentChartCard>
  );
}
