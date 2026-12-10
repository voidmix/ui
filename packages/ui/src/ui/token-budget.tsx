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
import { cn } from "../lib/utils";
import { AgentChartCard } from "./agent-chart-card";
import { AgentChartTooltip } from "./agent-chart-tooltip";

export type BudgetModel = {
  id: string;
  name: string;
  color?: string;
};

export type BudgetRun = {
  /** Stable across updates so the bar can move as new runs arrive. */
  id: string;
  tokens: number;
  model?: string;
  label?: string;
};

export type TokenBudgetProps = {
  /** Oldest run first. */
  runs: BudgetRun[];
  /** Per-run token limit. */
  limit: number;
  models?: BudgetModel[];
  title?: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  formatTokens?: (value: number) => string;
  className?: string;
};

const ease = [0.32, 0.72, 0.24, 1] as const;
const tokenBudgetVars =
  "[--token-budget-icon:#3db872] [--token-budget-over:#ee3e9e] [--token-budget-alert:#a6256b] [--token-budget-color-0:#5fc88a] [--token-budget-color-1:#14b3f0] [--token-budget-color-2:#a651f0] [--token-budget-color-3:#e8b000] [--token-budget-color-4:#0190fe] [--token-budget-default:color-mix(in_srgb,var(--foreground)_22%,transparent)] [--token-budget-rule:color-mix(in_srgb,var(--token-budget-over)_50%,transparent)] dark:[--token-budget-icon:#6fd398] dark:[--token-budget-over:#f45cae] dark:[--token-budget-alert:#f589c4] dark:[--token-budget-color-0:#6fd398] dark:[--token-budget-color-1:#3cc2f4] dark:[--token-budget-color-2:#b77cf5] dark:[--token-budget-color-3:#f0c23a] dark:[--token-budget-color-4:#2f9bff]";
const palette = Array.from({ length: 5 }, (_, index) => `var(--token-budget-color-${index})`);
const validCount = (count: number) => Number.isFinite(count) && count >= 0;

function compact(count: number) {
  if (count < 1_000) return String(Math.round(count));
  if (count < 1_000_000)
    return `${count < 10_000 ? (count / 1_000).toFixed(1) : Math.round(count / 1_000)}k`;
  return `${(count / 1_000_000).toFixed(count < 10_000_000 ? 1 : 0)}M`;
}

function CoinIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <ellipse cx="8" cy="5" rx="5.25" ry="2.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M2.75 5v6c0 1.38 2.35 2.5 5.25 2.5s5.25-1.12 5.25-2.5V5M2.75 8c0 1.38 2.35 2.5 5.25 2.5s5.25-1.12 5.25-2.5"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function summariseRuns(raw: BudgetRun[]) {
  const occurrences = new Map<string, number>();
  const runs = raw.flatMap((run) => {
    if (!validCount(run.tokens)) return [];
    const occurrence = occurrences.get(run.id) ?? 0;
    occurrences.set(run.id, occurrence + 1);
    return [{ ...run, key: JSON.stringify([run.id, occurrence]) }];
  });
  const sorted = runs.map(({ tokens }) => tokens).sort((a, b) => a - b);
  // An incremental mean stays finite when the sum of valid counts would overflow.
  const average = runs.reduce((mean, { tokens }, index) => mean + (tokens - mean) / (index + 1), 0);
  return { runs, average, percentile: sorted[Math.floor(sorted.length * 0.9)] ?? 0 };
}

export function TokenBudgetView({
  runs: raw,
  limit,
  models = [],
  title = "Token Budget",
  icon,
  actionLabel = "Open",
  onAction,
  formatTokens = compact,
  className,
}: TokenBudgetProps) {
  const { runs, average, percentile } = useMemo(() => summariseRuns(raw), [raw]);
  const cap = validCount(limit) && limit > 0 ? limit : undefined;
  const scale = Math.min(Number.MAX_VALUE, Math.max(1, (cap ?? 0) * 1.25, percentile * 1.2));
  const position = (value: number) => (Math.min(value, scale) / scale) * 100;
  const count = runs.length;
  const over = cap === undefined ? 0 : runs.filter((run) => run.tokens > cap).length;
  const labels = models.map((model, index) => ({
    ...model,
    color: model.color ?? palette[index % palette.length],
  }));
  const modelById = new Map(labels.map((model) => [model.id, model]));
  const transition = useReducedMotion() ? 0 : 0.62;

  const tipId = useId();
  const card = useRef<HTMLDivElement>(null);
  const chart = useRef<HTMLDivElement>(null);
  const bars = useRef(new Map<string, HTMLSpanElement>());
  const [hover, setHover] = useState<string | null>(null);
  const [selection, setSelection] = useState<string | null>(null);
  const selected = runs.find((run) => run.key === selection);
  const picked = runs.find((run) => run.key === hover) ?? selected;
  const pickedIndex = picked ? runs.indexOf(picked) : -1;
  const pickedModel = picked?.model === undefined ? undefined : modelById.get(picked.model);
  const runName = (run: BudgetRun, index: number) => run.label ?? `Run ${index + 1}`;
  const colorFor = (run: BudgetRun) =>
    (run.model === undefined ? undefined : modelById.get(run.model)?.color) ??
    "var(--token-budget-default)";
  const summary = !count
    ? "No runs yet"
    : cap === undefined
      ? `${count} ${count === 1 ? "run" : "runs"}`
      : over
        ? `${over} over budget`
        : "All within budget";

  function clearSelection() {
    setHover(null);
    setSelection(null);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!count) return;
    if (event.key === "Escape") {
      clearSelection();
      return;
    }

    const current = selected ? runs.indexOf(selected) : count - 1;
    const next = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: count - 1 }[
      event.key
    ];
    if (next === undefined) return;
    event.preventDefault();
    setHover(null);
    setSelection(runs[Math.max(0, Math.min(count - 1, next))].key);
  }

  return (
    <AgentChartCard
      ref={card}
      title={title}
      icon={icon ?? <CoinIcon />}
      iconClassName="text-(--token-budget-icon)"
      actionLabel={actionLabel}
      onAction={onAction}
      className={cn("@container/token-budget", tokenBudgetVars, className)}
      panelClassName="content-center gap-2 px-[18px] py-3 @max-[420px]/token-budget:px-3.5"
    >
      <div className="grid min-w-0 grid-cols-[minmax(0,auto)_minmax(0,1fr)_minmax(0,auto)] items-center gap-3 @max-[420px]/token-budget:grid-cols-[minmax(0,1fr)_minmax(0,auto)]">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 tabular-nums">
          <span className="min-w-0 text-lg leading-6 font-medium text-foreground wrap-anywhere @max-[420px]/token-budget:text-base">
            {count ? formatTokens(average) : "–"}
          </span>
          <span className="text-xs text-muted-foreground">avg / run</span>
        </div>
        <div className="relative isolate grid h-6 min-w-0 place-items-center before:absolute before:inset-x-0 before:top-1/2 before:-z-10 before:h-px before:bg-linear-to-r before:from-transparent before:via-border before:to-transparent @max-[420px]/token-budget:hidden">
          {cap !== undefined && (
            <span className="flex h-[22px] max-w-full items-center gap-1 rounded-control bg-card px-2 text-[10px] leading-4 tracking-wide whitespace-nowrap text-foreground uppercase shadow-card">
              Limit{" "}
              <span aria-hidden="true" className="text-muted-foreground">
                ·
              </span>
              <b className="min-w-0 truncate font-medium text-(--token-budget-alert) tabular-nums">
                {formatTokens(cap)}
              </b>
            </span>
          )}
        </div>
        <span
          className={cn(
            "min-w-0 text-right text-xs leading-4 wrap-anywhere",
            over ? "text-(--token-budget-alert)" : "text-muted-foreground",
          )}
        >
          {summary}
        </span>
      </div>

      <div
        ref={chart}
        role="group"
        tabIndex={count ? 0 : undefined}
        aria-label={`Tokens per run, ${count} ${count === 1 ? "run" : "runs"}${cap === undefined ? "" : `, ${over} over the limit`}${count ? " – arrow keys show each one" : ""}`}
        aria-describedby={picked ? tipId : undefined}
        className="grid h-14 min-w-0 grid-cols-[minmax(1.5rem,auto)_minmax(0,1fr)] rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        style={{ "--token-budget-runs": count || 1 } as CSSProperties}
        onKeyDown={onKeyDown}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) clearSelection();
        }}
        onPointerLeave={() => setHover(null)}
      >
        <div
          className="relative min-w-0 pr-1 text-[10px] leading-3 tabular-nums"
          aria-hidden="true"
        >
          {cap !== undefined && (
            <motion.span
              title={formatTokens(cap)}
              className="relative block max-w-12 truncate pr-1.5 text-(--token-budget-alert)"
              initial={false}
              animate={{ top: `${100 - position(cap)}%`, y: "-50%" }}
              transition={{ duration: transition, ease }}
            >
              {formatTokens(cap)}
            </motion.span>
          )}
          <span className="absolute bottom-0 left-0 translate-y-1/2 text-muted-foreground">0</span>
        </div>
        <div className="relative min-w-0">
          {count > 0 && (
            <>
              <div
                data-slot="token-budget-bars"
                className={cn(
                  "pointer-events-none absolute inset-0",
                  !picked && "[mask-image:linear-gradient(90deg,transparent,#000_18px)]",
                )}
                aria-hidden="true"
              >
                {cap !== undefined && (
                  <motion.span
                    className="absolute inset-x-0 h-px bg-(--token-budget-rule)"
                    initial={false}
                    animate={{ bottom: `${position(cap)}%` }}
                    transition={{ duration: transition, ease }}
                  />
                )}
                {runs.map((run, index) => {
                  const height = Math.max(position(run.tokens), 3);
                  const exceeds = cap !== undefined && run.tokens > cap;
                  const cut = exceeds ? (position(cap) / height) * 100 : 100;
                  const layout = {
                    left: `${((index + 0.5) / count) * 100}%`,
                    height: `${height}%`,
                  };
                  return (
                    <motion.span
                      key={run.key}
                      ref={(element) => {
                        if (element) bars.current.set(run.key, element);
                        else bars.current.delete(run.key);
                      }}
                      className="absolute bottom-0 w-[min(5px,calc(55%/var(--token-budget-runs)))] -translate-x-1/2 origin-bottom rounded-t-[2.5px] rounded-b-[1px] [--token-budget-ink:color-mix(in_srgb,var(--token-budget-model)_70%,transparent)] bg-[linear-gradient(to_top,var(--token-budget-ink)_var(--token-budget-cut),var(--token-budget-over)_var(--token-budget-cut))] data-[picked]:[--token-budget-ink:var(--token-budget-model)] data-[clipped]:after:absolute data-[clipped]:after:top-[5px] data-[clipped]:after:-inset-x-[2px] data-[clipped]:after:h-[2px] data-[clipped]:after:-skew-y-[20deg] data-[clipped]:after:bg-card data-[clipped]:after:content-['']"
                      data-slot="token-budget-bar"
                      data-over={exceeds || undefined}
                      data-picked={picked === run || undefined}
                      data-clipped={run.tokens > scale || undefined}
                      style={
                        {
                          "--token-budget-model": colorFor(run),
                          "--token-budget-cut": `${cut}%`,
                        } as CSSProperties
                      }
                      initial={transition ? { ...layout, scaleY: 0.1, opacity: 0 } : false}
                      animate={{
                        ...layout,
                        scaleY: 1,
                        opacity: picked && picked !== run ? 0.3 : 1,
                      }}
                      transition={
                        transition
                          ? {
                              default: { duration: transition, ease },
                              scaleY: {
                                duration: 0.52,
                                ease,
                                delay: Math.max(0, index - count + 16) * 0.022,
                              },
                              opacity: { duration: 0.2 },
                            }
                          : { duration: 0 }
                      }
                    />
                  );
                })}
              </div>
              <div className="absolute inset-0 grid grid-cols-[repeat(var(--token-budget-runs),minmax(0,1fr))]">
                {runs.map((run, index) => (
                  <BaseButton
                    key={run.key}
                    type="button"
                    tabIndex={-1}
                    className="min-w-0 cursor-pointer"
                    aria-label={`${runName(run, index)}, ${formatTokens(run.tokens)} tokens`}
                    onPointerEnter={(event) => {
                      if (event.pointerType !== "touch") setHover(run.key);
                    }}
                    onClick={() => {
                      chart.current?.focus({ preventScroll: true });
                      setHover(null);
                      setSelection((previous) => (previous === run.key ? null : run.key));
                    }}
                  />
                ))}
              </div>
            </>
          )}
          {!count && (
            <div className="absolute inset-0 grid place-items-center text-xs text-muted-foreground">
              No runs yet
            </div>
          )}
        </div>
        <span role="status" className="sr-only">
          {selected &&
            `${runName(selected, runs.indexOf(selected))}, ${formatTokens(selected.tokens)} tokens${cap !== undefined && selected.tokens > cap ? `, ${formatTokens(selected.tokens - cap)} over budget` : ""}`}
        </span>
      </div>

      {labels.length > 0 && (
        <div className="mt-1 flex min-w-0 flex-wrap gap-x-4 gap-y-1 pl-6 text-xs leading-4 text-muted-foreground">
          {labels.slice(0, labels.length > 4 ? 3 : 4).map((model, index) => (
            <span
              className="inline-flex max-w-full min-w-0 items-center gap-1.5"
              key={`${model.id}-${index}`}
              title={model.name}
            >
              <span
                className="size-2 shrink-0 rounded-xs"
                style={{ backgroundColor: model.color }}
                aria-hidden="true"
              />
              <span className="max-w-[140px] min-w-0 truncate" dir="auto">
                {model.name}
              </span>
            </span>
          ))}
          {labels.length > 4 && <span>+{labels.length - 3} more</span>}
        </div>
      )}

      <AgentChartTooltip
        id={tipId}
        open={Boolean(picked)}
        onDismiss={clearSelection}
        card={card}
        chart={chart}
        anchor={() => (picked ? (bars.current.get(picked.key) ?? null) : null)}
        side={pickedIndex >= count / 2 ? "left" : "right"}
        className={tokenBudgetVars}
      >
        {picked && (
          <motion.div
            key={picked.key}
            className="grid gap-0.5"
            initial={transition ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            transition={{ duration: transition ? 0.16 : 0, ease }}
          >
            <span className="flex min-w-0 items-baseline gap-1.5">
              <span
                className="size-[7px] shrink-0 rounded-full"
                style={{ backgroundColor: colorFor(picked) }}
                aria-hidden="true"
              />
              <span className="min-w-0 font-medium wrap-anywhere" dir="auto">
                {runName(picked, pickedIndex)}
                {pickedModel && (
                  <span className="font-normal text-muted-foreground"> · {pickedModel.name}</span>
                )}
              </span>
            </span>
            <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 tabular-nums">
              <dt className="text-muted-foreground">Tokens</dt>
              <dd className="m-0 text-right font-medium wrap-anywhere">
                {formatTokens(picked.tokens)}
              </dd>
              {cap !== undefined && picked.tokens > cap && (
                <>
                  <dt className="text-muted-foreground">Over by</dt>
                  <dd className="m-0 text-right font-medium text-(--token-budget-alert) wrap-anywhere">
                    {formatTokens(picked.tokens - cap)}
                  </dd>
                </>
              )}
            </dl>
          </motion.div>
        )}
      </AgentChartTooltip>
    </AgentChartCard>
  );
}
