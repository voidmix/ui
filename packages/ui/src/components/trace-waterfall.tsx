"use client";

import { formatTokens as tokens } from "../internal/values";
import { cva } from "class-variance-authority";
import {
  memo,
  useEffect,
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
import { SparkOutlineIcon as Spark } from "../internal/inline-icons";

export type TraceSpanKind = "agent" | "subagent" | "llm" | "tool";
export type TraceSpanStatus = "running" | "done" | "failed";

export type TraceSpan = {
  id: string;
  name: string;
  kind: TraceSpanKind;
  status: TraceSpanStatus;
  start: number;
  end?: number;
  detail?: string;
  icon?: ReactNode;
  model?: string;
  tokensIn?: number;
  tokensOut?: number;
  cost?: number;
  input?: string;
  output?: string;
  error?: string;
  children?: TraceSpan[];
};

export type TraceWaterfallProps = {
  root: TraceSpan;
  now?: number;
  startedAt?: number;
  collapsed?: string[];
  defaultCollapsed?: string[];
  onCollapsedChange?: (collapsed: string[]) => void;
  openId?: string | null;
  defaultOpenId?: string | null;
  onOpenChange?: (id: string | null, span?: TraceSpan) => void;
  markSlowest?: boolean;
  minRange?: number;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

const KIND: Record<TraceSpanKind, string> = {
  agent: "Agent run",
  subagent: "Sub-agent",
  llm: "LLM call",
  tool: "Tool call",
};
const STATUS: Record<TraceSpanStatus, string> = {
  running: "Running",
  done: "Done",
  failed: "Failed",
};
const SEC = 1000;

const RANGES = [
  5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 300, 450, 600, 900, 1200, 1800, 2700, 3600, 5400, 7200,
].map((s) => s * SEC);
const STEPS = [1, 2, 3, 5, 10, 15, 20, 30, 60, 120, 300, 600, 900, 1800, 3600].map((s) => s * SEC);

const RESCALE = 720;
const EXIT = 280;
const STAGGER = 36;

const dollars = (n: number) =>
  n === 0
    ? "$0"
    : n < 0.001
      ? "<$0.001"
      : n < 0.01
        ? `$${n.toFixed(3)}`
        : n < 10
          ? `$${n.toFixed(2)}`
          : `$${Math.round(n).toLocaleString("en-US")}`;
const took = (ms: number) => {
  if (ms < SEC) return `${Math.max(0, Math.round(ms))}ms`;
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
  if (s >= 3600)
    return s % 3600 ? `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m` : `${s / 3600}h`;
  return s % 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s / 60}m`;
};

const count = (n: number) => n.toLocaleString("en-US");
const walk = (s: TraceSpan): TraceSpan[] => [s, ...(s.children ?? []).flatMap(walk)];
const costOf = (s: TraceSpan): number =>
  (s.cost ?? 0) + (s.children ?? []).reduce((sum, c) => sum + costOf(c), 0);
const tokensOf = (s: TraceSpan): [number, number] =>
  (s.children ?? []).reduce<[number, number]>(
    (sum, c) => {
      const [i, o] = tokensOf(c);
      return [sum[0] + i, sum[1] + o];
    },
    [s.tokensIn ?? 0, s.tokensOut ?? 0],
  );

const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

type Row = { span: TraceSpan; depth: number; parentId?: string; hidden: boolean; leaving?: number };

const kindTokenClass = (kind: TraceSpanKind, status: TraceSpanStatus) => {
  if (status === "failed") {
    return "[--k-bg:var(--destructive-soft)] [--k-edge:color-mix(in_srgb,var(--destructive)_38%,transparent)] [--k-ink:var(--destructive)] [--k-mark:color-mix(in_srgb,var(--destructive)_68%,transparent)]";
  }
  if (kind === "llm") {
    return "[--k-bg:color-mix(in_srgb,var(--ui-indigo)_12%,transparent)] dark:[--k-bg:color-mix(in_srgb,var(--ui-indigo)_18%,transparent)] [--k-edge:color-mix(in_srgb,var(--ui-indigo)_34%,transparent)] [--k-ink:var(--ui-indigo)] [--k-mark:color-mix(in_srgb,var(--ui-indigo)_72%,transparent)]";
  }
  if (kind === "tool") {
    return "[--k-bg:color-mix(in_srgb,var(--ui-cyan)_11%,transparent)] dark:[--k-bg:color-mix(in_srgb,var(--ui-cyan)_16%,transparent)] [--k-edge:color-mix(in_srgb,var(--ui-cyan)_32%,transparent)] [--k-ink:var(--ui-cyan)] [--k-mark:color-mix(in_srgb,var(--ui-cyan)_68%,transparent)]";
  }
  return "[--k-bg:color-mix(in_srgb,var(--foreground)_5%,transparent)] dark:[--k-bg:color-mix(in_srgb,var(--foreground)_8%,transparent)] [--k-edge:color-mix(in_srgb,var(--foreground)_12%,transparent)] dark:[--k-edge:color-mix(in_srgb,var(--foreground)_16%,transparent)] [--k-ink:var(--muted-foreground)] [--k-mark:color-mix(in_srgb,var(--foreground)_32%,transparent)] dark:[--k-mark:color-mix(in_srgb,var(--foreground)_42%,transparent)]";
};

const pillVariants = cva(
  "inline-flex flex-none items-center gap-[5px] h-5 px-[7px] rounded-[5px] text-[12px] font-medium leading-4 whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      status: {
        running: "bg-info-soft text-info",
        done: "bg-success-soft text-success",
        failed: "bg-destructive-soft text-destructive",
      },
    },
  },
);

const LIVE_SHIMMER_CLASS =
  "motion-safe:bg-[linear-gradient(90deg,currentColor_0%,currentColor_38%,color-mix(in_srgb,var(--muted-foreground)_35%,transparent)_50%,currentColor_62%,currentColor_100%)] motion-safe:bg-[position:0_0] motion-safe:bg-[length:300%_100%] motion-safe:bg-clip-text motion-safe:[-webkit-text-fill-color:transparent] motion-safe:animate-[shimmer_1100ms_linear_infinite] motion-reduce:bg-none motion-reduce:[-webkit-text-fill-color:currentColor] forced-colors:bg-none forced-colors:[-webkit-text-fill-color:currentColor]";

const Chevron = ({ folded }: { folded?: boolean }) => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={cn(
      "block flex-none transition-transform duration-[240ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
      folded && "-rotate-90 [&:dir(rtl)]:rotate-90",
    )}
  >
    <path
      d="M18 9.00005C18 9.00005 13.5811 15 12 15C10.4188 15 6 9 6 9"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);

const Warning = ({ className }: { className?: string }) => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={cn("block flex-none", className)}
  >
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
  </svg>
);

const Spinner = () => (
  <svg
    className="block flex-none motion-safe:animate-[spin_900ms_linear_infinite] motion-reduce:animate-none"
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
    <path
      d="M12 3.5A8.5 8.5 0 0 1 20.5 12"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2.5"
    />
  </svg>
);

const Cancel = () => (
  <svg
    width="14"
    height="14"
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

type RowHandlers = {
  click: (id: string) => void;
  fold: (id: string) => void;
  focus: (id: string) => void;
  key: (e: KeyboardEvent<HTMLDivElement>, id: string) => void;
  el: (id: string, el: HTMLDivElement | null) => void;
};
type RowProps = {
  span: TraceSpan;
  depth: number;
  hidden: boolean;
  leaving?: number;
  folded: boolean;
  open: boolean;
  focusable: boolean;
  slowest: boolean;
  now?: number;
  range: number;
  trackW: number;
  delay: number;
  formatCost: (amount: number) => string;
  on: { current: RowHandlers | null };
};

const Mark = memo(function Mark({
  kind,
  status,
  start,
  dur,
  visible,
}: {
  kind: TraceSpanKind;
  status: TraceSpanStatus;
  start: number;
  dur: number;
  visible: boolean;
}) {
  return (
    <span
      className={cn(
        "pointer-events-none absolute top-[calc(50%-2.5px)] left-[calc(var(--s)*100%/var(--ui-twc-range))] h-[5px] w-[max(2px,calc(var(--d)*100%/var(--ui-twc-range)))] rounded-[1.5px] bg-[var(--k-mark)] transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none @max-[560px]:top-[calc(50%-2px)] @max-[560px]:h-1",
        kindTokenClass(kind, status),
        visible ? "scale-y-100 opacity-90 delay-[140ms]" : "scale-y-[0.2] opacity-0",
      )}
      data-kind={kind}
      data-status={status}
      style={{ "--s": start, "--d": dur } as CSSProperties}
      aria-hidden="true"
    />
  );
});

const SpanRow = memo(function SpanRow({
  span: s,
  depth,
  hidden,
  leaving: leaveDelay,
  folded: isFolded,
  open,
  focusable,
  slowest: isSlowest,
  now,
  range,
  trackW,
  delay,
  formatCost,
  on,
}: RowProps) {
  const kids = s.children ?? [];
  const leaving = leaveDelay !== undefined;
  const endOf = (x: TraceSpan) =>
    x.end ?? (x.status === "running" ? Math.max(now ?? x.start, x.start) : x.start);
  const durOf = (x: TraceSpan) => Math.max(0, endOf(x) - x.start);
  const dur = durOf(s);
  const cost = kids.length ? costOf(s) : s.cost;
  const showCost = cost !== undefined && cost > 0 && (s.kind !== "tool" || s.cost !== undefined);
  const label = `${took(dur)}${showCost ? ` · ${formatCost(cost!)}` : ""}`;

  const px = (v: number) => (v / range) * trackW;
  const need = label.length * 6.4 + (isSlowest ? 58 : 0) + 8;
  const side =
    !trackW || px(s.start + dur) + 6 + need <= trackW
      ? "after"
      : px(dur) >= need + 10
        ? "inside"
        : px(s.start) >= need + 6
          ? "before"
          : "inside";
  const hiddenCount = isFolded ? walk(s).length - 1 : 0;
  const marks =
    isFolded || kids.length
      ? walk(s)
          .slice(1)
          .filter((c) => c.kind === "llm" || c.kind === "tool")
      : [];
  const vars = { "--s": s.start, "--d": dur } as CSSProperties;
  const tokens = kindTokenClass(s.kind, s.status);

  return (
    <div
      ref={leaving ? undefined : (el) => on.current?.el(s.id, el)}
      data-slot="trace-waterfall-row"
      className={cn(
        "group/row grid grid-cols-[var(--ui-twc-name)_minmax(0,1fr)] gap-x-[var(--ui-twc-gap)] ps-[var(--ui-twc-pad)] pe-[var(--ui-twc-end)] overflow-hidden outline-none cursor-pointer transition-[height,opacity,background-color] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] focus-visible:shadow-[inset_0_0_0_2px_var(--ring)] motion-reduce:transition-none motion-reduce:animate-none @max-[560px]:grid-cols-[minmax(0,1fr)] @max-[560px]:grid-rows-[28px_12px] @max-[560px]:gap-x-0 forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-[Highlight]",
        tokens,
        open ? "bg-info/6 dark:bg-info/10" : "hover:bg-muted/45",
        hidden
          ? "h-0 opacity-0 pointer-events-none"
          : leaving
            ? "h-0 pointer-events-none motion-safe:animate-out motion-safe:fade-out-0 motion-safe:duration-[280ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
            : "h-[var(--ui-twc-row)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
      )}
      role="treeitem"
      aria-level={depth + 1}
      aria-expanded={kids.length ? !isFolded : undefined}
      aria-selected={open}
      aria-hidden={hidden || leaving || undefined}
      aria-description={`${s.name}, ${KIND[s.kind]}, ${STATUS[s.status]}, ${label}`}
      tabIndex={focusable ? 0 : -1}
      data-kind={s.kind}
      data-status={s.status}
      data-parent={kids.length ? "" : undefined}
      data-hidden={hidden ? "" : undefined}
      data-folded={isFolded ? "" : undefined}
      data-leaving={leaving ? "" : undefined}
      data-open={open ? "" : undefined}
      style={{ animationDelay: `${leaving ? leaveDelay : delay}ms` }}
      onClick={() => !leaving && on.current?.click(s.id)}
      onFocus={(e) => e.target === e.currentTarget && on.current?.focus(s.id)}
      onKeyDown={(e) => on.current?.key(e, s.id)}
    >
      <div className="flex items-center min-w-0 h-[var(--ui-twc-row)] @max-[560px]:h-7">
        {depth > 0 && (
          <span
            className="flex-none self-stretch [background:repeating-linear-gradient(90deg,transparent_0_7.75px,color-mix(in_srgb,var(--foreground)_8%,transparent)_7.75px_8.25px,transparent_8.25px_var(--ui-twc-indent))] dark:[background:repeating-linear-gradient(90deg,transparent_0_7.75px,color-mix(in_srgb,var(--foreground)_10%,transparent)_7.75px_8.25px,transparent_8.25px_var(--ui-twc-indent))]"
            style={{ width: `calc(min(${depth}, var(--ui-twc-depth)) * var(--ui-twc-indent))` }}
            aria-hidden="true"
          />
        )}
        <span
          className={cn(
            "grid flex-none place-items-center w-4 h-5 me-1 rounded-[4px] text-muted-foreground transition-[background-color,color] duration-150 motion-reduce:transition-none [@media(pointer:coarse)]:w-6 [@media(pointer:coarse)]:h-7 [@media(pointer:coarse)]:-ms-1",
            kids.length > 0 && "hover:bg-muted hover:text-foreground",
          )}
          data-leaf={kids.length ? undefined : ""}
          aria-hidden="true"
          onClick={(e) => {
            if (!kids.length || leaving) return;
            e.stopPropagation();
            on.current?.fold(s.id);
          }}
        >
          {kids.length > 0 && <Chevron folded={isFolded} />}
        </span>
        <span
          className="grid flex-none place-items-center size-5 me-2 rounded-[5px] border border-border/60 bg-card shadow-xs [&>svg]:block [&>svg]:size-3 [&>svg]:flex-none"
          data-logo={s.icon ? "" : undefined}
        >
          {s.icon ?? <span className="size-2 rounded-[2px] bg-[var(--k-mark)]" />}
        </span>
        <span className="flex items-baseline gap-1.5 flex-1 min-w-0 overflow-hidden whitespace-nowrap">
          <span
            className={cn(
              "flex-none max-w-full truncate",
              kids.length > 0 ? "font-medium text-foreground" : "text-foreground/90",
            )}
            dir="auto"
          >
            {s.name}
          </span>
          {s.detail && (
            <span
              className="min-w-0 truncate text-[12px] text-muted-foreground @max-[360px]:hidden"
              dir="auto"
            >
              {s.detail}
            </span>
          )}
        </span>
        {hiddenCount > 0 && (
          <span
            className={cn(
              "flex-none h-[18px] ms-1.5 px-[5px] rounded-[4px] bg-muted text-[11px] font-medium leading-[18px] text-foreground/80 tabular-nums",
              !leaving &&
                "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:duration-[220ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none",
            )}
          >
            +{count(hiddenCount)}
          </span>
        )}
        {s.status === "running" && !kids.length && (
          <span
            className="grid flex-none place-items-center w-4 ms-1 text-info"
            data-status="running"
          >
            <Spinner />
          </span>
        )}
        {s.status === "failed" && (
          <span
            className="grid flex-none place-items-center w-4 ms-1 text-destructive"
            data-status="failed"
          >
            <Warning />
          </span>
        )}
        <span
          className={cn(
            "hidden flex-none items-center gap-1.5 ms-2 text-[12px] leading-4 whitespace-nowrap tabular-nums @max-[560px]:flex",
            s.status === "failed" ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {isSlowest && (
            <span
              className={cn(
                "flex-none h-4 px-[5px] rounded-[4px] bg-warning-soft text-[10px] font-medium leading-4 tracking-[0.3px] uppercase text-warning @max-[400px]:size-1.5 @max-[400px]:p-0 @max-[400px]:rounded-full @max-[400px]:bg-warning @max-[400px]:text-[0px] forced-colors:border forced-colors:border-[CanvasText]",
                !leaving &&
                  "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none",
              )}
              title="Slowest"
            >
              Slowest
            </span>
          )}
          <span
            className={cn(s.status === "running" && LIVE_SHIMMER_CLASS)}
            data-live={s.status === "running" ? "" : undefined}
          >
            {took(dur)}
            {showCost && <span className="@max-[400px]:hidden"> · {formatCost(cost!)}</span>}
          </span>
        </span>
      </div>
      <div className="relative min-w-0 h-[var(--ui-twc-row)] overflow-hidden @max-[560px]:h-3">
        <span
          className={cn(
            "absolute top-[calc(50%-var(--ui-twc-bar)/2)] left-[calc(var(--s)*100%/var(--ui-twc-range))] w-[max(3px,calc(var(--d)*100%/var(--ui-twc-range)))] h-[var(--ui-twc-bar)] overflow-hidden rounded-[4px] bg-[var(--k-bg)] transition-[box-shadow,background-color,opacity] duration-200 motion-reduce:transition-none motion-reduce:animate-none @max-[560px]:rounded-[3px] forced-colors:border forced-colors:border-[CanvasText]",
            open
              ? "shadow-[inset_0_0_0_1px_var(--k-mark)]"
              : "shadow-[inset_0_0_0_0.5px_var(--k-edge)] group-hover/row:shadow-[inset_0_0_0_1px_var(--k-mark)]",
            isFolded && "opacity-75",
            !leaving &&
              "motion-safe:animate-[clip-reveal_560ms_cubic-bezier(0.32,0.72,0.24,1)_backwards]",
            s.status === "running" &&
              "before:content-[''] before:absolute before:inset-0 before:[background:linear-gradient(90deg,transparent,var(--card),transparent)_-60px_0/60px_100%_no-repeat] before:opacity-70 motion-safe:before:animate-[shimmer-glint_1500ms_linear_infinite] motion-reduce:before:animate-none after:content-[''] after:absolute after:top-0 after:right-0 after:bottom-0 after:w-[min(28px,100%)] after:bg-[linear-gradient(90deg,transparent,var(--k-edge))] motion-safe:after:animate-[fade-half_1100ms_ease-in-out_infinite_alternate] motion-reduce:after:animate-none",
          )}
          data-bar=""
          data-kind={s.kind}
          data-status={s.status}
          style={{ ...vars, animationDelay: `${delay + 60}ms` }}
        />
        {marks.map((m) => (
          <Mark
            key={m.id}
            kind={m.kind}
            status={m.status}
            start={m.start}
            dur={durOf(m)}
            visible={isFolded}
          />
        ))}
        <span
          className={cn(
            "pointer-events-none absolute top-[calc(50%-9px)] flex items-center gap-1.5 h-[18px] px-1 rounded-[4px] text-[12px] leading-4 whitespace-nowrap tabular-nums @max-[560px]:hidden",
            side === "after" && "left-[calc((var(--s)+var(--d))*100%/var(--ui-twc-range)+2px)]",
            side === "inside" &&
              "right-[calc(100%-(var(--s)+var(--d))*100%/var(--ui-twc-range)+2px)] flex-row-reverse bg-transparent text-[var(--k-ink)]",
            side === "before" &&
              "right-[calc(100%-var(--s)*100%/var(--ui-twc-range)+2px)] flex-row-reverse",
            side !== "inside" && (open ? "bg-transparent" : "bg-card"),
            s.status === "failed"
              ? "text-destructive"
              : side !== "inside" && "text-muted-foreground",
          )}
          data-side={side}
          style={vars}
        >
          <span
            className={cn(s.status === "running" && LIVE_SHIMMER_CLASS)}
            data-live={s.status === "running" ? "" : undefined}
          >
            {label}
          </span>
          {isSlowest && (
            <span
              className={cn(
                "flex-none h-4 px-[5px] rounded-[4px] bg-warning-soft text-[10px] font-medium leading-4 tracking-[0.3px] uppercase text-warning forced-colors:border forced-colors:border-[CanvasText]",
                !leaving &&
                  "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none",
              )}
            >
              Slowest
            </span>
          )}
        </span>
      </div>
    </div>
  );
});

export function TraceWaterfall({
  root,
  now: nowProp,
  startedAt,
  collapsed,
  defaultCollapsed = [],
  onCollapsedChange,
  openId,
  defaultOpenId = null,
  onOpenChange,
  markSlowest = true,
  minRange = 10 * SEC,
  formatCost = dollars,
  title = "Trace",
  className,
}: TraceWaterfallProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const rowsRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const rowEls = useRef(new Map<string, HTMLDivElement>());

  const [innerCollapsed, setInnerCollapsed] = useState<string[]>(defaultCollapsed);
  const folded = collapsed ?? innerCollapsed;
  const toggle = (id: string) => {
    const next = folded.includes(id) ? folded.filter((c) => c !== id) : [...folded, id];
    setInnerCollapsed(next);
    onCollapsedChange?.(next);
  };
  const [innerOpen, setInnerOpen] = useState<string | null>(defaultOpenId);
  const all = walk(root);
  const wantOpen = openId === undefined ? innerOpen : openId;
  const openSpan = wantOpen ? all.find((s) => s.id === wantOpen) : undefined;
  const setOpen = (id: string | null) => {
    setInnerOpen(id);
    onOpenChange?.(id, id ? all.find((s) => s.id === id) : undefined);
  };

  const live = all.some((s) => s.status === "running");
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (nowProp !== undefined || startedAt === undefined || !live) return;
    const t = window.setInterval(() => setTick(Date.now()), 100);
    return () => window.clearInterval(t);
  }, [live, nowProp, startedAt]);
  const lastEnd = Math.max(0, ...all.map((s) => s.end ?? s.start));
  const now = nowProp ?? (startedAt !== undefined && live ? tick - startedAt : lastEnd);
  const endOf = (s: TraceSpan) =>
    s.end ?? (s.status === "running" ? Math.max(now, s.start) : s.start);
  const durOf = (s: TraceSpan) => Math.max(0, endOf(s) - s.start);

  const [trackW, setTrackW] = useState(0);
  const latest = Math.max(live ? now : 0, ...all.map(endOf));
  const want = Math.max(minRange, latest * 1.2);
  const range = RANGES.find((r) => r >= want) ?? Math.ceil(want / 3_600_000) * 3_600_000;
  const fit = Math.min(8, Math.max(3, Math.round((trackW || 600) / 96)));
  const step = STEPS.find((s) => range / s <= fit) ?? range / fit;
  const ticks: number[] = [];
  for (let v = 0; v < range - 1; v += step) ticks.push(v);

  const prevTicks = useRef<number[]>([]);
  const [fading, setFading] = useState<number[]>([]);
  const tickKey = ticks.join(",");
  useLayoutEffect(() => {
    const gone = prevTicks.current.filter((v) => !ticks.includes(v));
    prevTicks.current = ticks;
    if (!gone.length || reduced()) return;
    setFading((f) => [...f.filter((v) => !ticks.includes(v) && !gone.includes(v)), ...gone]);
    window.setTimeout(
      () => setFading((f) => f.filter((v) => !gone.includes(v) || prevTicks.current.includes(v))),
      520,
    );
  }, [tickKey]);

  const shownRange = useRef(range);
  const rangeRaf = useRef(0);
  const firstRange = useRef(true);
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const set = (v: number) => {
      shownRange.current = v;
      el.style.setProperty("--ui-twc-range", String(v));
    };
    cancelAnimationFrame(rangeRaf.current);
    if (firstRange.current || reduced()) {
      firstRange.current = false;
      set(range);
      return;
    }
    const from = shownRange.current;
    if (from === range) return;
    const t0 = performance.now();
    const frame = () => {
      const p = Math.min(1, (performance.now() - t0) / RESCALE);
      set(from + (range - from) * ease(p));
      if (p < 1) rangeRaf.current = requestAnimationFrame(frame);
    };
    rangeRaf.current = requestAnimationFrame(frame);
  }, [range]);
  useEffect(() => () => cancelAnimationFrame(rangeRaf.current), []);

  useLayoutEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    const ro = new ResizeObserver(() => setTrackW(layer.offsetWidth));
    ro.observe(layer);
    return () => ro.disconnect();
  }, []);

  const flat: Row[] = [];
  const visit = (s: TraceSpan, depth: number, parentId: string | undefined, hidden: boolean) => {
    flat.push({ span: s, depth, parentId, hidden });
    const shut = hidden || folded.includes(s.id);
    for (const c of s.children ?? []) visit(c, depth + 1, s.id, shut);
  };
  visit(root, 0, undefined, false);
  const ids = new Set(flat.map((r) => r.span.id));

  const [ghosts, setGhosts] = useState<{ row: Row; index: number }[]>([]);
  const prevFlat = useRef<Row[]>([]);
  useLayoutEffect(() => {
    const prev = prevFlat.current;
    prevFlat.current = flat;
    if (reduced()) return;
    const gone = prev.filter((r) => !ids.has(r.span.id));
    if (!gone.length) return;
    const batch = gone.map((r, i) => ({
      row: { ...r, leaving: Math.min(240, (gone.length - 1 - i) * 22) },
      index: prev.indexOf(r),
    }));
    const out = new Set(batch.map((g) => g.row.span.id));
    setGhosts((g) => [...g.filter((x) => !out.has(x.row.span.id)), ...batch]);
    window.setTimeout(() => setGhosts((g) => g.filter((x) => !out.has(x.row.span.id))), EXIT + 300);
  });
  const rows = [...flat];
  const staying = ghosts.filter((g) => !ids.has(g.row.span.id)).sort((a, b) => a.index - b.index);

  const newRun = staying.some((g) => g.row.depth === 0);
  for (const g of staying) {
    if (newRun) rows.push(g.row);
    else rows.splice(Math.min(g.index, rows.length), 0, g.row);
  }
  const shownRows = rows.filter((r) => !r.hidden && r.leaving === undefined);

  const enterDelay = useRef(new Map<string, number>());
  const mounted = useRef(false);
  let newcomers = 0;
  for (const r of rows) {
    if (r.leaving !== undefined || enterDelay.current.has(r.span.id)) continue;
    enterDelay.current.set(
      r.span.id,
      Math.min(400, (mounted.current ? 0 : 60) + newcomers++ * STAGGER),
    );
  }
  useLayoutEffect(() => {
    mounted.current = true;
    const here = new Set(rows.filter((r) => r.leaving === undefined).map((r) => r.span.id));
    for (const id of [...enterDelay.current.keys()])
      if (!here.has(id)) enterDelay.current.delete(id);
  });

  const [active, setActive] = useState(root.id);
  const findRow = (id?: string) => rows.find((r) => r.span.id === id);
  let activeId = active;

  for (
    let r = findRow(activeId);
    r && (r.hidden || r.leaving !== undefined);
    r = findRow(r.parentId)
  )
    activeId = r.parentId ?? root.id;
  if (!shownRows.some((r) => r.span.id === activeId)) activeId = shownRows[0]?.span.id ?? root.id;
  const focusRow = (r?: Row) => {
    if (!r) return;
    setActive(r.span.id);
    rowEls.current.get(r.span.id)?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>, r: Row) => {
    if (e.target !== e.currentTarget) return;
    const i = shownRows.findIndex((x) => x.span.id === r.span.id);
    const kids = (r.span.children ?? []).length > 0;
    const isFolded = folded.includes(r.span.id);
    const keys: Record<string, () => void> = {
      ArrowDown: () => focusRow(shownRows[i + 1]),
      ArrowUp: () => focusRow(shownRows[i - 1]),
      Home: () => focusRow(shownRows[0]),
      End: () => focusRow(shownRows[shownRows.length - 1]),
      ArrowRight: () =>
        kids && isFolded ? toggle(r.span.id) : kids ? focusRow(shownRows[i + 1]) : undefined,
      ArrowLeft: () => (kids && !isFolded ? toggle(r.span.id) : focusRow(findRow(r.parentId))),
      Enter: () => setOpen(wantOpen === r.span.id ? null : r.span.id),
      " ": () => setOpen(wantOpen === r.span.id ? null : r.span.id),
      Escape: () => wantOpen && setOpen(null),
    };
    if (!keys[e.key]) return;
    e.preventDefault();
    keys[e.key]();
  };

  const [closing, setClosing] = useState<TraceSpan | null>(null);
  const lastOpen = useRef<TraceSpan | undefined>(undefined);
  useLayoutEffect(() => {
    const was = lastOpen.current;
    lastOpen.current = openSpan;
    if (was && !openSpan && !reduced()) {
      setClosing(was);
      const t = window.setTimeout(() => setClosing(null), 170);
      return () => window.clearTimeout(t);
    }
    if (openSpan) setClosing(null);
  }, [openSpan?.id]);
  const popSpan = openSpan ?? closing ?? undefined;

  useEffect(() => {
    if (!openSpan) return;
    const away = (e: PointerEvent) => {
      const t = getEventTarget(e) as Node;
      if (popRef.current?.contains(t) || rowsRef.current?.contains(t)) return;
      setOpen(null);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  });

  useLayoutEffect(() => {
    const pop = popRef.current;
    const body = bodyRef.current;
    const row = popSpan ? rowEls.current.get(popSpan.id) : undefined;
    if (!pop || !body || !row) return;
    const b = body.getBoundingClientRect();
    const scale = body.offsetWidth ? b.width / body.offsetWidth : 1;
    const r = row.getBoundingClientRect();
    const bar = row.querySelector<HTMLElement>("[data-bar]")?.getBoundingClientRect();
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    const rowTop = (r.top - b.top) / scale;
    const rowBottom = (r.bottom - b.top) / scale;
    const below = rowBottom + 6;

    const rowH = row.offsetHeight || 1;
    const first = rowsRef.current
      ? (rowsRef.current.getBoundingClientRect().top - b.top) / scale + 4
      : 0;
    const raw = rowTop - h - 6;
    const snapped = first + Math.floor((raw - first) / rowH) * rowH;
    const up = snapped >= first ? snapped : raw;
    const top = below + h > body.offsetHeight + 24 && up > 0 ? up : below;
    const start = bar ? (bar.left - b.left) / scale : 8;
    pop.style.left = `${Math.max(8, Math.min(start, body.offsetWidth - w - 8))}px`;
    pop.style.top = `${top}px`;
    pop.dataset.side = top === up ? "above" : "below";
  });

  const leaves = all.filter((s) => s.kind === "llm" || s.kind === "tool");
  const [tin, tout] = tokensOf(root);
  const errors = all.filter((s) => s.status === "failed").length;
  const finished = leaves.filter((s) => s.status !== "running" && s.end !== undefined);
  const slowest =
    markSlowest && finished.length > 1
      ? finished.reduce((a, b) => (durOf(b) > durOf(a) ? b : a))
      : undefined;
  const state: TraceSpanStatus =
    root.status === "running" || live ? "running" : root.status === "failed" ? "failed" : "done";

  const liveIds = new Set<string>();
  const markLive = (s: TraceSpan): boolean => {
    let running = s.status === "running";
    for (const c of s.children ?? []) if (markLive(c)) running = true;
    if (running) liveIds.add(s.id);
    return running;
  };
  markLive(root);

  const on = useRef<RowHandlers | null>(null);
  on.current = {
    click: (id) => {
      setActive(id);
      setOpen(wantOpen === id ? null : id);
    },
    fold: (id) => {
      setActive(id);
      toggle(id);
    },
    focus: (id) => setActive(id),
    key: (e, id) => {
      const r = findRow(id);
      if (r && r.leaving === undefined) onKey(e, r);
    },
    el: (id, el) => {
      if (el) rowEls.current.set(id, el);
      else rowEls.current.delete(id);
    },
  };

  const details = (s: TraceSpan) => {
    const kids = (s.children ?? []).length > 0;
    const [i, o] = tokensOf(s);
    const cost = kids ? costOf(s) : s.cost;
    const stats: [string, string][] = [
      ["Duration", took(durOf(s))],
      ["Started", `+${took(s.start)}`],
      ...(cost !== undefined && cost > 0 ? [["Cost", formatCost(cost)] as [string, string]] : []),
      ...(i > 0 ? [["Tokens in", tokens(i)] as [string, string]] : []),
      ...(o > 0 ? [["Tokens out", tokens(o)] as [string, string]] : []),
      ...(kids ? [["Spans", count(walk(s).length - 1)] as [string, string]] : []),
    ];
    const isClosing = !openSpan;
    return (
      <div
        ref={popRef}
        data-slot="trace-waterfall-popover"
        className={cn(
          "absolute top-0 left-0 z-5 grid gap-2.5 w-[min(320px,calc(100%-16px))] p-3 rounded-lg border border-border/80 bg-popover shadow-float cursor-auto [transform-origin:24px_top] data-[side=above]:[transform-origin:24px_bottom] forced-colors:border-[CanvasText]",
          kindTokenClass(s.kind, s.status),
          isClosing
            ? "pointer-events-none motion-safe:animate-out motion-safe:fade-out-0 motion-safe:slide-out-to-top-1 motion-safe:zoom-out-95 motion-safe:duration-[160ms] motion-safe:ease-in-out motion-safe:fill-mode-both motion-reduce:animate-none"
            : "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:duration-[220ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none",
        )}
        role="dialog"
        aria-label={`${s.name} details`}
        data-closing={isClosing ? "" : undefined}
        data-kind={s.kind}
        data-status={s.status}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          e.stopPropagation();
          setOpen(null);
          rowEls.current.get(s.id)?.focus();
        }}
      >
        <div className="flex items-center min-w-0">
          <span
            className="grid flex-none place-items-center size-7 me-2.5 rounded-sm border border-border/60 bg-card shadow-xs [&>svg]:block [&>svg]:size-[15px] [&>svg]:flex-none"
            data-logo={s.icon ? "" : undefined}
          >
            {s.icon ?? <span className="size-2 rounded-[2px] bg-[var(--k-mark)]" />}
          </span>
          <span className="grid flex-1 min-w-0">
            <span
              className="overflow-hidden font-medium leading-[18px] text-foreground [overflow-wrap:anywhere]"
              dir="auto"
            >
              {s.name}
            </span>
            <span className="overflow-hidden text-[12px] leading-4 text-muted-foreground [overflow-wrap:anywhere]">
              {KIND[s.kind]}
              {s.model ? ` · ${s.model}` : s.detail ? ` · ${s.detail}` : ""}
            </span>
          </span>
          <span
            className={cn(
              pillVariants({ status: s.status }),
              "ms-2 h-[18px] px-1.5 rounded-[4px] text-[11px]",
            )}
            data-status={s.status}
          >
            {STATUS[s.status]}
          </span>
          <button
            type="button"
            data-slot="trace-waterfall-close"
            className="grid flex-none place-items-center size-7 -mt-0.5 ms-1 -me-1 rounded-sm border-0 bg-transparent text-muted-foreground cursor-pointer transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
            aria-label="Close details"
            onClick={() => {
              setOpen(null);
              rowEls.current.get(s.id)?.focus();
            }}
          >
            <Cancel />
          </button>
        </div>
        <dl className="m-0 grid grid-cols-3 gap-2 rounded-md border border-border/70 bg-muted/45 px-2.5 py-2 @max-[560px]:grid-cols-2">
          {stats.map(([k, v]) => (
            <div key={k}>
              <dt className="text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-muted-foreground">
                {k}
              </dt>
              <dd className="m-0 font-medium leading-5 text-foreground tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        {s.error && (
          <p className="m-0 flex gap-2 rounded-md bg-destructive-soft px-2.5 py-2 text-[12px] leading-4 text-destructive forced-colors:border forced-colors:border-[CanvasText]">
            <Warning className="mt-0.5" />
            <span className="min-w-0 [overflow-wrap:anywhere]" dir="auto">
              {s.error}
            </span>
          </p>
        )}
        {s.input && (
          <div className="grid gap-0.5">
            <span className="text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-muted-foreground">
              Input
            </span>
            <p
              className="m-0 line-clamp-3 [overflow-wrap:anywhere] text-[12px] leading-4 text-foreground/80"
              dir="auto"
            >
              {s.input}
            </p>
          </div>
        )}
        {s.output && (
          <div className="grid gap-0.5">
            <span className="text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-muted-foreground">
              Output
            </span>
            <p
              className="m-0 line-clamp-3 [overflow-wrap:anywhere] text-[12px] leading-4 text-foreground/80"
              dir="auto"
            >
              {s.output}
            </p>
          </div>
        )}
      </div>
    );
  };

  const stats: { label: string; value: string; live?: boolean; kind?: string }[] = [
    { label: "Duration", value: took(durOf(root)), live: state === "running" },
    { label: "Cost", value: formatCost(costOf(root)), live: state === "running" },
    { label: "Tokens", value: tokens(tin + tout), live: state === "running" },
    { label: "LLM calls", value: count(all.filter((s) => s.kind === "llm").length) },
    { label: "Tool calls", value: count(all.filter((s) => s.kind === "tool").length) },
    { label: "Errors", value: count(errors), kind: errors ? "failed" : undefined },
  ];

  const tickList = [
    ...ticks.map((v) => ({ v, leaving: false })),
    ...fading.filter((v) => !ticks.includes(v)).map((v) => ({ v, leaving: true })),
  ];

  return (
    <div
      ref={rootRef}
      data-slot="trace-waterfall"
      className={cn(
        "@container relative box-border w-full rounded-panel border border-border/70 bg-card shadow-card font-sans text-[13px] font-normal leading-5 text-start text-muted-foreground antialiased [--ui-twc-range:10000] forced-colors:border-[CanvasText]",
        className,
      )}
      data-live={state === "running" ? "" : undefined}
      style={{ "--ui-twc-at": now } as CSSProperties}
    >
      <header
        data-slot="trace-waterfall-head"
        className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-border/70 py-3 ps-4 pe-3.5 @max-[560px]:px-3 @max-[560px]:py-2.5"
      >
        <span className="grid flex-none place-items-center w-4 text-info">
          <Spark />
        </span>
        <span
          className="max-w-[calc(100%-1.5rem)] min-w-0 wrap-anywhere font-medium text-foreground"
          title={title}
        >
          {title}
        </span>
        <span
          className="min-w-[min(8rem,100%)] flex-1 wrap-anywhere text-muted-foreground"
          dir="auto"
        >
          {root.input ?? root.name}
        </span>
        <span className={pillVariants({ status: state })} data-status={state} aria-live="polite">
          {state === "running" && (
            <span
              className="size-1.5 rounded-full bg-current motion-safe:animate-[pulse-soft_1400ms_ease-in-out_infinite] motion-reduce:animate-none"
              aria-hidden="true"
            />
          )}
          {state === "running" ? "Live" : STATUS[state]}
        </span>
      </header>

      <div data-slot="trace-waterfall-card">
        <dl
          data-slot="trace-waterfall-stats"
          className="m-0 grid grid-cols-6 border-b border-border/70 py-3 @max-[560px]:grid-cols-3 @max-[560px]:gap-y-2.5 @max-[560px]:py-2.5"
        >
          {stats.map((s, idx) => (
            <div
              key={s.label}
              className={cn(
                "grid gap-0.5 min-w-0 px-4 @max-[560px]:px-3 @max-[400px]:px-2.5",
                idx === 0 && "ps-[22px] @max-[560px]:ps-4 @max-[400px]:ps-3.5",
                idx === 2 && "@max-[560px]:pe-2",
                idx === 3 &&
                  "border-s border-border/70 @max-[560px]:border-s-0 @max-[560px]:ps-4 @max-[400px]:ps-3.5",
                idx > 0 && idx !== 3 && "border-s border-border/70",
                idx === stats.length - 1 && "pe-2.5 @max-[560px]:pe-2",
              )}
              data-kind={s.kind}
            >
              <dt className="truncate text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-muted-foreground @max-[400px]:tracking-[0.2px]">
                {s.label}
              </dt>
              <dd
                className={cn(
                  "m-0 overflow-hidden text-[15px] font-medium leading-6 whitespace-nowrap tabular-nums",
                  s.kind === "failed" ? "text-destructive" : "text-foreground",
                )}
              >
                <span
                  className={cn(s.live && LIVE_SHIMMER_CLASS)}
                  data-live={s.live ? "" : undefined}
                >
                  {s.value}
                </span>
              </dd>
            </div>
          ))}
        </dl>

        <div
          ref={bodyRef}
          data-slot="trace-waterfall-body"
          className="relative pb-[18px] [--ui-twc-row:30px] [--ui-twc-bar:14px] [--ui-twc-axis:30px] [--ui-twc-name:232px] [--ui-twc-pad:10px] [--ui-twc-gap:14px] [--ui-twc-end:16px] [--ui-twc-indent:14px] [--ui-twc-depth:8] @max-[560px]:[--ui-twc-row:46px] @max-[560px]:[--ui-twc-depth:6] @max-[560px]:[--ui-twc-bar:10px] @max-[560px]:[--ui-twc-end:12px]"
        >
          <div
            ref={layerRef}
            className="pointer-events-none absolute top-0 bottom-0 left-[calc(var(--ui-twc-pad)+var(--ui-twc-name)+var(--ui-twc-gap))] right-[var(--ui-twc-end)] overflow-hidden @max-[560px]:left-[var(--ui-twc-pad)]"
            aria-hidden="true"
          >
            {tickList.map(({ v, leaving }) => (
              <span
                key={v}
                className={cn(
                  "absolute top-0 bottom-0 left-[calc(var(--v)*100%/var(--ui-twc-range))] w-[0.5px] transition-opacity duration-[420ms] motion-safe:animate-[fade-in_420ms_ease_both] motion-reduce:animate-none motion-reduce:transition-none @max-[560px]:bottom-auto @max-[560px]:h-[var(--ui-twc-axis)]",
                  v === 0 ? "bg-foreground/10 dark:bg-foreground/12" : "bg-foreground/5",
                  leaving && "opacity-0",
                )}
                data-zero={v === 0 ? "" : undefined}
                data-leaving={leaving ? "" : undefined}
                style={{ "--v": v } as CSSProperties}
              >
                <span className="absolute top-[7px] left-1.5 text-[12px] leading-4 text-muted-foreground whitespace-nowrap tabular-nums">
                  {tickLabel(v)}
                </span>
              </span>
            ))}
            {state === "running" && (
              <span className="absolute top-0 bottom-0 left-[calc(var(--ui-twc-at)*100%/var(--ui-twc-range))] w-px bg-info/45 dark:bg-info/55 before:content-[''] before:absolute before:top-[calc(var(--ui-twc-axis)-2.5px)] before:-left-0.5 before:size-[5px] before:rounded-full before:bg-info before:shadow-[0_0_0_3px_var(--card)] @max-[560px]:bottom-auto @max-[560px]:h-[var(--ui-twc-axis)]" />
            )}
          </div>
          <div
            className="flex items-center h-[var(--ui-twc-axis)] border-b border-border/70 ps-[calc(var(--ui-twc-pad)+6px)] text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-muted-foreground"
            aria-hidden="true"
          >
            <span className="@max-[560px]:hidden">Span</span>
          </div>
          <div
            ref={rowsRef}
            data-slot="trace-waterfall-rows"
            className="relative pt-1"
            role="tree"
            aria-label={title}
          >
            {rows.map((r) => (
              <SpanRow
                key={r.leaving !== undefined ? `${r.span.id}~out` : r.span.id}
                span={r.span}
                depth={r.depth}
                hidden={r.hidden}
                leaving={r.leaving}
                folded={(r.span.children ?? []).length > 0 && folded.includes(r.span.id)}
                open={wantOpen === r.span.id}
                focusable={!r.hidden && r.leaving === undefined && activeId === r.span.id}
                slowest={slowest?.id === r.span.id}
                now={liveIds.has(r.span.id) ? now : undefined}
                range={range}
                trackW={trackW}
                delay={enterDelay.current.get(r.span.id) ?? 0}
                formatCost={formatCost}
                on={on}
              />
            ))}
          </div>
          {popSpan && details(popSpan)}
        </div>
      </div>
    </div>
  );
}
