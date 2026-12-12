"use client";
import { useSchedule } from "../internal/use-schedule";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { useRolling } from "../internal/use-rolling";

export type ExperimentTone = "red" | "amber" | "green" | "blue" | "violet" | "gray";

export type ExperimentMetric = {
  id: string;
  label: string;
  format?: (value: number) => string;
  lowerIsBetter?: boolean;
};

export type ExperimentVariant = {
  id: string;
  key: string;
  name: string;
  control?: boolean;
  visitors?: number;
  values: Record<string, number>;
  confidence?: Record<string, number>;
  color?: string;
};

export type ExperimentCardProps = {
  title: string;
  variants: ExperimentVariant[];
  metrics: ExperimentMetric[];
  metric?: string;
  defaultMetric?: string;
  onMetricChange?: (id: string) => void;
  winner?: string | null;
  defaultWinner?: string | null;
  onWinnerChange?: (id: string | null) => void;
  status?: { label: string; tone?: ExperimentTone };
  note?: string;
  action?: {
    label: string | ((variant: ExperimentVariant) => string);
    onClick: (variant: ExperimentVariant) => void;
  };
  hint?: ReactNode;
  trigger?: "hover" | "click";
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

const CONTROL_COLOR = "color-mix(in srgb, var(--muted-foreground) 42%, transparent)";
const PALETTE = ["var(--chart-2)", "var(--ui-indigo)", "var(--chart-4)", "var(--chart-3)"];

const TONE_CLASSES: Record<ExperimentTone, string> = {
  red: "bg-destructive-soft text-destructive",
  amber: "bg-warning-soft text-warning",
  green: "bg-success-soft text-success",
  blue: "bg-info-soft text-info",
  violet: "bg-[color-mix(in_srgb,var(--ui-violet)_12%,transparent)] text-[var(--ui-violet)]",
  gray: "bg-muted text-muted-foreground",
};

const defaultFormat = (n: number) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(n);
const whole = (n: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n);
const tenth = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

const line = {
  stroke: "currentColor",
  strokeWidth: 1.1,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;
const CheckIcon = ({ className }: { className?: string }) => (
  <svg
    className={className}
    width="12"
    height="12"
    viewBox="0 0 12 12"
    fill="none"
    aria-hidden="true"
  >
    <path d="m3 6.2 2 2 4-4.4" {...line} strokeWidth={1.5} />
  </svg>
);
const ArrowIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M3.5 8h9M9 4.5 12.5 8 9 11.5" {...line} strokeWidth={1.2} />
  </svg>
);
const TrendIcon = ({ down }: { down?: boolean }) => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 12 12"
    fill="none"
    aria-hidden="true"
    style={down ? { transform: "scaleY(-1)" } : undefined}
  >
    <path d="M1.5 8.5 4.5 5.5l2 2 4-4M8 3.5h2.5V6" {...line} strokeWidth={1.2} />
  </svg>
);
const PulseIcon = () => (
  <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
    <circle cx="5" cy="5" r="4.5" fill="currentColor" opacity="0.22" />
    <circle cx="5" cy="5" r="2.25" fill="currentColor" />
  </svg>
);

export function ExperimentCard({
  title,
  variants,
  metrics,
  metric,
  defaultMetric,
  onMetricChange,
  winner,
  defaultWinner = null,
  onWinnerChange,
  status,
  note,
  action,
  hint,
  trigger = "hover",
  open,
  defaultOpen = false,
  onOpenChange,
  className,
}: ExperimentCardProps) {
  const schedule = useSchedule();

  const uid = useId();
  const [innerOpen, setInnerOpen] = useState(defaultOpen);
  const isOpen = open ?? innerOpen;
  const [innerMetric, setInnerMetric] = useState(defaultMetric ?? metrics[0]?.id);
  const metricNow = metrics.find((m) => m.id === (metric ?? innerMetric)) ?? metrics[0];
  const [innerWinner, setInnerWinner] = useState<string | null>(defaultWinner);
  const winnerId = winner !== undefined ? winner : innerWinner;
  const [hot, setHot] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const format = metricNow?.format ?? defaultFormat;
  const lower = Boolean(metricNow?.lowerIsBetter);
  const has = (v: ExperimentVariant) => finite(v.values[metricNow?.id ?? ""]);
  const valueOf = (v: ExperimentVariant) => (has(v) ? v.values[metricNow?.id ?? ""] : 0);
  const control = variants.find((v) => v.control) ?? variants[0];
  const base = control && has(control) ? valueOf(control) : 0;
  const changeOf = (v: ExperimentVariant) =>
    has(v) && base ? ((valueOf(v) - base) / Math.abs(base)) * 100 : null;
  const liftOf = (v: ExperimentVariant) => {
    const change = changeOf(v);
    return change === null ? null : change * (lower ? -1 : 1);
  };
  const signed = (n: number) => {
    const r = Math.round(n * 10) / 10;
    return `${r >= 0 ? "+" : "−"}${tenth.format(Math.abs(r))}%`;
  };
  const leader = variants.reduce<ExperimentVariant | undefined>(
    (best, v) => (!best || (liftOf(v) ?? -Infinity) > (liftOf(best) ?? -Infinity) ? v : best),
    undefined,
  );
  const known = variants.filter(has).map(valueOf);
  const max = Math.max(...known, 0.0001);
  const min = known.length ? Math.min(...known) : 0;
  const columnOf = (v: ExperimentVariant) =>
    !has(v) ? 0.1 : max > min ? 0.38 + 0.62 * ((valueOf(v) - min) / (max - min)) : 0.7;
  const colorOf = (v: ExperimentVariant) =>
    v.color ??
    (v === control
      ? CONTROL_COLOR
      : PALETTE[variants.filter((x) => x !== control).indexOf(v) % PALETTE.length]);

  const shown = useRolling(Object.fromEntries(variants.map((v) => [v.id, valueOf(v)])), 620);

  const timer = useRef(0);
  const change = (next: boolean) => {
    window.clearTimeout(timer.current);
    if (next === isOpen) return;
    if (!next) setHot(null);
    setInnerOpen(next);
    onOpenChange?.(next);
  };
  const later = (next: boolean, ms: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => change(next), ms);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const hover = trigger === "hover";
  const onEnter = (e: PointerEvent) => {
    if (hover && e.pointerType === "mouse") later(true, 90);
  };
  const onLeave = (e: PointerEvent) => {
    if (hover && e.pointerType === "mouse") later(false, 220);
  };

  useEffect(() => {
    if (!isOpen) return;
    const down = (e: globalThis.PointerEvent) => {
      if (!rootRef.current?.contains(getEventTarget(e) as Node)) change(false);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  });

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !isOpen) return;
    e.stopPropagation();
    change(false);
    rootRef.current
      ?.querySelector<HTMLElement>('[data-slot="experiment-card-toggle"]')
      ?.focus({ preventScroll: true });
  };

  const switchRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const el = switchRef.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!el) return;
    setPill({ left: el.offsetLeft, width: el.offsetWidth });
    const sw = switchRef.current!;
    if (el.offsetLeft < sw.scrollLeft) sw.scrollLeft = el.offsetLeft;
    else if (el.offsetLeft + el.offsetWidth > sw.scrollLeft + sw.clientWidth)
      sw.scrollLeft = el.offsetLeft + el.offsetWidth - sw.clientWidth;
  }, [metricNow?.id, metrics.length, isOpen]);

  const setMetric = (id: string) => {
    setInnerMetric(id);
    onMetricChange?.(id);
  };
  const onSwitchKey = (e: KeyboardEvent) => {
    const i = metrics.findIndex((m) => m.id === metricNow?.id);
    const to =
      e.key === "ArrowRight"
        ? i + 1
        : e.key === "ArrowLeft"
          ? i - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? metrics.length - 1
              : null;
    if (to === null) return;
    e.preventDefault();
    const next = metrics[(to + metrics.length) % metrics.length];
    setMetric(next.id);
    schedule.frame(() =>
      switchRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus(),
    );
  };

  const pick = (id: string) => {
    const next = winnerId === id ? null : id;
    setInnerWinner(next);
    onWinnerChange?.(next);
  };

  const ahead = leader && leader !== control && (liftOf(leader) ?? 0) > 0 ? leader : null;
  const aheadChange = ahead ? (changeOf(ahead) ?? 0) : 0;
  const picked = variants.find((v) => v.id === winnerId) ?? null;
  const hotVariant = variants.find((v) => v.id === hot) ?? null;
  const about = hotVariant ?? null;
  let caption: ReactNode = hint ?? (picked ? null : "Pick a winner");
  let captionKey = "rest";
  if (about) {
    const conf = about.confidence?.[metricNow?.id ?? ""];
    caption = (
      <>
        <b>{about.key}</b>
        {finite(about.visitors) && (
          <>
            {" "}
            · {whole(about.visitors)} {about.visitors === 1 ? "visitor" : "visitors"}
          </>
        )}
        {about === control ? <> · baseline</> : finite(conf) && <> · {whole(conf)}% confidence</>}
      </>
    );
    captionKey = `hot-${about.id}-${metricNow?.id}`;
  } else if (picked) {
    caption = (
      <>
        <b>{picked.name}</b> picked
      </>
    );
    captionKey = `picked-${picked.id}`;
  }
  const actionLabel =
    picked && action
      ? typeof action.label === "function"
        ? action.label(picked)
        : action.label
      : null;

  const foldClass = cn(
    "grid opacity-0 [grid-template-rows:0fr] [transition:grid-template-rows_520ms_cubic-bezier(0.22,1,0.36,1),opacity_260ms_ease] motion-reduce:transition-none",
    isOpen &&
      "[grid-template-rows:1fr] opacity-100 [transition:grid-template-rows_520ms_cubic-bezier(0.22,1,0.36,1),opacity_380ms_ease_120ms]",
  );

  const statusTone = status?.tone ?? "gray";

  return (
    <div
      ref={rootRef}
      data-slot="experiment-card"
      className={cn(
        "@container box-border w-full max-w-[340px] font-sans text-[13px] leading-5 font-normal text-start text-foreground antialiased [&_b]:font-medium [&_b]:text-foreground [&_svg]:block [&_svg]:flex-none",
        className,
      )}
      data-open={isOpen ? "" : undefined}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      onKeyDown={onKeyDown}
    >
      <div
        data-slot="experiment-card-surface"
        className="rounded-lg border border-border/70 bg-card shadow-xs forced-colors:border-[CanvasText]"
      >
        <div
          data-slot="experiment-card-head"
          className="relative flex items-center gap-2.5 p-3 @max-[300px]:gap-2 @max-[300px]:p-2.5"
        >
          <button
            type="button"
            data-slot="experiment-card-toggle"
            className="absolute inset-0 cursor-pointer rounded-lg border-0 bg-transparent p-0 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
            aria-expanded={isOpen}
            aria-controls={`${uid}-body`}
            aria-label={`${title}${status ? `, ${status.label}` : ""}${ahead ? `, ${ahead.name} is ahead by ${tenth.format(Math.abs(aheadChange))} percent` : ""}`}
            onClick={() => change(!isOpen)}
          />

          <span
            data-slot="experiment-card-chart"
            className={cn(
              "relative flex h-9 w-9 flex-none items-end justify-center gap-[3px] overflow-hidden rounded-md border border-border/60 bg-muted/40 px-1.5 pt-[7px] pb-1.5 data-[many]:gap-px @max-[300px]:h-8 @max-[300px]:w-8 @max-[300px]:gap-[2.5px] @max-[300px]:px-[5px] @max-[300px]:pt-1.5 @max-[300px]:pb-[5px]",
              isOpen ? "pointer-events-auto" : "pointer-events-none",
            )}
            aria-hidden="true"
            data-many={variants.length > 5 ? "" : undefined}
            onPointerLeave={() => setHot(null)}
          >
            {variants.map((v) => {
              const isHot = hot === v.id;
              const isDim = Boolean(hot && hot !== v.id);
              const isPicked = winnerId === v.id;
              const isPassed = Boolean(winnerId && winnerId !== v.id);
              return (
                <span
                  key={v.id}
                  data-slot="experiment-card-col"
                  className={cn(
                    "max-w-1.5 flex-1 origin-bottom cursor-pointer rounded-[1.5px] [height:calc(var(--ui-xcc-size)*100%)] [background:var(--ui-xcc-color)] [transition:height_620ms_cubic-bezier(0.22,1,0.36,1),opacity_220ms_ease,transform_260ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                    isHot && "scale-x-125",
                    isDim && "opacity-30",
                    isPassed && !isHot && "opacity-35",
                  )}
                  data-hot={isHot ? "" : undefined}
                  data-dim={isDim ? "" : undefined}
                  data-picked={isPicked ? "" : undefined}
                  data-passed={isPassed ? "" : undefined}
                  style={
                    {
                      ["--ui-xcc-color" as string]: colorOf(v),
                      ["--ui-xcc-size" as string]: columnOf(v),
                    } as CSSProperties
                  }
                  onPointerEnter={(e) => e.pointerType === "mouse" && setHot(v.id)}
                  onClick={() => pick(v.id)}
                />
              );
            })}
          </span>

          <span className="pointer-events-none relative grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)]">
            <span
              data-slot="experiment-card-title"
              className="wrap-anywhere text-start text-[13px] leading-5 font-medium text-foreground"
              dir="auto"
              title={title}
            >
              {title}
            </span>
            <span className="flex min-h-5 min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] leading-4 text-muted-foreground">
              {status && (
                <span
                  data-slot="experiment-card-tag"
                  className={cn(
                    "inline-flex min-h-5 max-w-full min-w-0 flex-none items-center gap-[5px] rounded-[5px] ps-[5px] pe-1.5 text-[12px] font-medium forced-colors:border forced-colors:border-[CanvasText]",
                    TONE_CLASSES[statusTone],
                  )}
                  data-tone={statusTone}
                  title={status.label}
                >
                  <PulseIcon />
                  <span className="min-w-0 wrap-anywhere">{status.label}</span>
                </span>
              )}
              {note && (
                <span
                  data-slot="experiment-card-note"
                  className="min-w-0 wrap-anywhere text-start"
                  dir="auto"
                  title={note}
                >
                  {note}
                </span>
              )}
            </span>
          </span>

          {ahead ? (
            <span
              data-slot="experiment-card-lead"
              className={cn(
                "pointer-events-none relative inline-flex h-6 flex-none items-center gap-1 rounded-sm px-[7px] text-[12px] leading-4 font-medium whitespace-nowrap tabular-nums animate-in fade-in-0 zoom-in-95 duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] fill-mode-both @max-[300px]:gap-[3px] @max-[300px]:px-1.5 @max-[300px]:[&_svg]:hidden [&_b]:text-inherit forced-colors:border forced-colors:border-[CanvasText] motion-reduce:animate-none",
                TONE_CLASSES.green,
              )}
              data-tone="green"
              key={`${ahead.id}-${metricNow?.id}`}
            >
              <b>{ahead.key}</b>
              <TrendIcon down={aheadChange < 0} />
              {signed(aheadChange)}
            </span>
          ) : (
            <span
              data-slot="experiment-card-lead"
              className={cn(
                "pointer-events-none relative inline-flex h-6 flex-none items-center gap-1 rounded-sm px-[7px] text-[12px] leading-4 font-medium whitespace-nowrap tabular-nums animate-in fade-in-0 zoom-in-95 duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] fill-mode-both @max-[300px]:gap-[3px] @max-[300px]:px-1.5 @max-[300px]:[&_svg]:hidden [&_b]:text-inherit forced-colors:border forced-colors:border-[CanvasText] motion-reduce:animate-none",
                TONE_CLASSES.gray,
              )}
              data-tone="gray"
              key={`none-${metricNow?.id}`}
            >
              No lift yet
            </span>
          )}
        </div>

        <div
          id={`${uid}-body`}
          data-slot="experiment-card-fold"
          className={foldClass}
          inert={!isOpen}
        >
          <div className="min-h-0 overflow-hidden">
            <div data-slot="experiment-card-body" className="px-3 pt-0 pb-2.5 @max-[300px]:px-2.5">
              {metrics.length > 1 && (
                <div
                  ref={switchRef}
                  data-slot="experiment-card-switch"
                  className="relative -m-[3px] flex gap-1 overflow-x-auto p-[3px] no-scrollbar [&::-webkit-scrollbar]:hidden @max-[300px]:gap-0.5"
                  role="radiogroup"
                  aria-label="Metric"
                  onKeyDown={onSwitchKey}
                >
                  {pill && (
                    <span
                      data-slot="experiment-card-thumb"
                      className="pointer-events-none absolute top-[3px] left-0 h-[calc(100%-6px)] rounded-sm bg-muted [transition:transform_90ms_ease-out,width_90ms_ease-out] forced-colors:border forced-colors:border-[Highlight] motion-reduce:transition-none"
                      style={{ transform: `translateX(${pill.left}px)`, width: pill.width }}
                    />
                  )}
                  {metrics.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      role="radio"
                      aria-checked={m.id === metricNow?.id}
                      tabIndex={m.id === metricNow?.id ? 0 : -1}
                      className="relative h-7 cursor-pointer rounded-sm border-0 bg-transparent px-2.5 py-1 text-center text-[13px] leading-5 font-medium whitespace-nowrap text-muted-foreground shadow-[inset_0_0_0_0.5px_var(--border)] [-webkit-tap-highlight-color:transparent] transition-[color,background-color] duration-150 ease-out hover:bg-muted/50 hover:text-foreground aria-checked:bg-transparent aria-checked:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring @max-[300px]:flex-1 @max-[300px]:px-1.5 [@media(pointer:coarse)]:h-[34px] [@media(pointer:coarse)]:px-3 [@media(pointer:coarse)]:py-[7px] motion-reduce:transition-none"
                      onClick={() => setMetric(m.id)}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}

              <div
                data-slot="experiment-card-rows"
                className="mt-2 grid gap-0.5"
                role="radiogroup"
                aria-label="Winner"
                onPointerLeave={() => setHot(null)}
              >
                {variants.map((v) => {
                  const lift = liftOf(v);
                  const change = changeOf(v);
                  const isControl = v === control;
                  const isChecked = winnerId === v.id;
                  const isHot = hot === v.id;
                  const isDim = Boolean(hot && hot !== v.id);
                  const liftTone: ExperimentTone = isControl
                    ? "gray"
                    : lift === null
                      ? "gray"
                      : lift > 0.05
                        ? "green"
                        : lift < -0.05
                          ? "red"
                          : "gray";
                  return (
                    <button
                      key={v.id}
                      type="button"
                      role="radio"
                      data-slot="experiment-card-row"
                      aria-checked={isChecked}
                      aria-label={`${v.name}: ${has(v) ? format(valueOf(v)) : "no value"}${isControl ? ", baseline" : change === null ? "" : `, ${change >= 0 ? "up" : "down"} ${tenth.format(Math.abs(change))} percent`}`}
                      className={cn(
                        "-mx-1.5 grid w-[calc(100%+12px)] cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-2 gap-y-1.5 rounded-sm border-0 bg-transparent px-1.5 pt-[7px] pb-2 text-start [font:inherit] [-webkit-tap-highlight-color:transparent] [transition:background-color_120ms_ease-out,opacity_220ms_ease,box-shadow_160ms_ease] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring @max-[300px]:gap-x-[7px] [@media(pointer:coarse)]:pt-2.5 [@media(pointer:coarse)]:pb-[11px] motion-reduce:transition-none",
                        isHot && "bg-muted/45",
                        isDim && "opacity-55",
                        isChecked &&
                          "bg-info/10 shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--info)_45%,transparent)]",
                      )}
                      data-hot={isHot ? "" : undefined}
                      data-dim={isDim ? "" : undefined}
                      style={{ ["--ui-xcc-color" as string]: colorOf(v) } as CSSProperties}
                      onPointerEnter={(e) => e.pointerType === "mouse" && setHot(v.id)}
                      onFocus={() => setHot(v.id)}
                      onBlur={() => setHot(null)}
                      onClick={() => pick(v.id)}
                    >
                      <span
                        data-slot="experiment-card-badge"
                        className={cn(
                          "grid h-5 min-w-5 max-w-14 place-items-center rounded-[5px] px-1 text-[11px] leading-none font-medium transition-[background-color,color] duration-200 ease-out motion-reduce:transition-none",
                          isChecked
                            ? "[background:var(--ui-xcc-color)] text-card"
                            : "bg-[color-mix(in_srgb,var(--ui-xcc-color)_14%,transparent)] text-[color-mix(in_srgb,var(--ui-xcc-color)_80%,var(--foreground))]",
                        )}
                      >
                        <span
                          className={cn(
                            "col-start-1 row-start-1 max-w-full truncate [transition:opacity_180ms_ease,transform_260ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                            isChecked ? "scale-50 opacity-0" : "scale-100 opacity-100",
                          )}
                          title={v.key}
                        >
                          {v.key}
                        </span>
                        <CheckIcon
                          className={cn(
                            "col-start-1 row-start-1 [transition:opacity_180ms_ease,transform_260ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                            isChecked ? "scale-100 opacity-100" : "scale-50 opacity-0",
                          )}
                        />
                      </span>
                      <span
                        className="truncate text-start text-foreground"
                        dir="auto"
                        title={v.name}
                      >
                        {v.name}
                      </span>
                      <span className="font-medium tabular-nums text-foreground">
                        {has(v) ? format(shown[v.id] ?? valueOf(v)) : "—"}
                      </span>
                      <span
                        data-slot="experiment-card-lift"
                        className={cn(
                          "h-5 min-w-[50px] rounded-[5px] px-1.5 text-center text-[11px] leading-5 font-medium tabular-nums transition-[background-color,color] duration-250 ease-out @max-[300px]:min-w-[44px] @max-[300px]:px-1 forced-colors:border forced-colors:border-[CanvasText] motion-reduce:transition-none",
                          TONE_CLASSES[liftTone],
                        )}
                        data-tone={liftTone}
                      >
                        {isControl ? "Base" : change === null ? "—" : signed(change)}
                      </span>
                      <span className="col-[2/-1] h-[3px] overflow-hidden rounded-[1.5px] bg-muted">
                        <span
                          className="block h-full w-full origin-left rounded-[1.5px] [background:var(--ui-xcc-color)] [transition:transform_620ms_cubic-bezier(0.22,1,0.36,1)] [&:dir(rtl)]:origin-right motion-reduce:transition-none"
                          style={{
                            transform: `scaleX(${has(v) ? Math.max(0.02, valueOf(v) / max) : 0.02})`,
                          }}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className={foldClass} inert={!isOpen}>
          <div className="min-h-0 overflow-hidden">
            <div
              data-slot="experiment-card-foot"
              className="flex h-11 items-center gap-2 border-t border-border/70 pe-2 ps-3 @max-[300px]:ps-2.5 [@media(pointer:coarse)]:h-[52px]"
            >
              <span
                data-slot="experiment-card-caption"
                className="min-w-0 flex-1 truncate text-[12px] leading-4 tabular-nums text-muted-foreground"
                aria-live="polite"
              >
                <span
                  key={captionKey}
                  className="inline-block max-w-full truncate align-top animate-in fade-in-0 slide-in-from-bottom-1 duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] fill-mode-both motion-reduce:animate-none"
                >
                  {caption}
                </span>
              </span>
              {picked && action && (
                <button
                  type="button"
                  data-slot="experiment-card-action"
                  className="inline-flex h-7 min-w-0 max-w-[65%] flex-[0_1_auto] cursor-pointer items-center gap-1 rounded-sm border-0 bg-primary pe-[7px] ps-2.5 text-[13px] leading-5 font-medium whitespace-nowrap text-primary-foreground [-webkit-tap-highlight-color:transparent] animate-in fade-in-0 zoom-in-95 duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] fill-mode-both transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(pointer:coarse)]:h-[34px] motion-reduce:animate-none motion-reduce:transition-none [&_svg]:[transition:transform_220ms_cubic-bezier(0.22,1,0.36,1)] hover:[&_svg]:translate-x-0.5 [&:dir(rtl)]:[&_svg]:scale-x-[-1] [&:dir(rtl)]:hover:[&_svg]:-translate-x-0.5 motion-reduce:[&_svg]:transition-none"
                  key={picked.id}
                  title={actionLabel ?? undefined}
                  onClick={() => action.onClick(picked)}
                >
                  <span className="min-w-0 truncate">{actionLabel}</span>
                  <ArrowIcon />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
