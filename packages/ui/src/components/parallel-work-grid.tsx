"use client";

import { cva } from "class-variance-authority";
import {
  memo,
  useCallback,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type FanoutStatus = "queued" | "running" | "retrying" | "done" | "failed";

export type FanoutTask = {
  id: string;
  label: string;
  status: FanoutStatus;
  worker?: string;
  start?: number;
  end?: number;
  cost?: number;
  attempts?: number;
  result?: string;
  error?: string;
};

export type ParallelWorkGridProps = {
  tasks: FanoutTask[];
  job?: string;
  workers?: number;
  now?: number;
  onRetry?: (ids: string[]) => void;
  onSelect?: (task: FanoutTask | null) => void;
  formatCost?: (amount: number) => string;
  title?: string;
  icon?: ReactNode;
  className?: string;
};

const ORDER: FanoutStatus[] = ["done", "running", "retrying", "failed", "queued"];
const SHOWN: FanoutStatus[] = ["done", "running", "retrying", "failed"];
const LABEL: Record<FanoutStatus, string> = {
  queued: "Queued",
  running: "Running",
  retrying: "Retrying",
  done: "Done",
  failed: "Failed",
};
const SEC = 1000;

const num = (n: number | undefined) => (n !== undefined && Number.isFinite(n) ? n : undefined);
const dollars = (n: number) =>
  n === 0
    ? "$0"
    : n < 0.001
      ? "<$0.001"
      : n < 0.01
        ? `$${n.toFixed(3)}`
        : n < 100
          ? `$${n.toFixed(2)}`
          : `$${Math.round(n).toLocaleString("en-US")}`;
const took = (time: number) => {
  const ms = Number.isFinite(time) ? Math.max(0, time) : 0;
  if (ms < SEC) return `${Math.round(ms)}ms`;
  if (ms < 10 * SEC) return `${(ms / SEC).toFixed(1)}s`;
  const s = Math.round(ms / SEC);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, "0")}s`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ${String(m % 60).padStart(2, "0")}m` : `${Math.floor(h / 24)}d ${h % 24}h`;
};
const fmt = (n: number) => n.toLocaleString("en-US");

const statusTokenVariants = cva("", {
  variants: {
    status: {
      queued:
        "[--k-bg:color-mix(in_srgb,var(--foreground)_4%,transparent)] dark:[--k-bg:color-mix(in_srgb,var(--foreground)_6%,transparent)] [--k-edge:color-mix(in_srgb,var(--foreground)_9%,transparent)] dark:[--k-edge:color-mix(in_srgb,var(--foreground)_12%,transparent)] [--k-ink:var(--muted-foreground)]",
      running:
        "[--k-bg:color-mix(in_srgb,var(--info)_15%,transparent)] dark:[--k-bg:color-mix(in_srgb,var(--info)_22%,transparent)] [--k-edge:color-mix(in_srgb,var(--info)_40%,transparent)] dark:[--k-edge:color-mix(in_srgb,var(--info)_50%,transparent)] [--k-ink:var(--info)]",
      retrying:
        "[--k-bg:color-mix(in_srgb,var(--warning)_20%,transparent)] dark:[--k-bg:color-mix(in_srgb,var(--warning)_24%,transparent)] [--k-edge:color-mix(in_srgb,var(--warning)_46%,transparent)] dark:[--k-edge:color-mix(in_srgb,var(--warning)_52%,transparent)] [--k-ink:var(--warning)]",
      done: "[--k-bg:color-mix(in_srgb,var(--success)_20%,transparent)] dark:[--k-bg:color-mix(in_srgb,var(--success)_22%,transparent)] [--k-edge:color-mix(in_srgb,var(--success)_40%,transparent)] dark:[--k-edge:color-mix(in_srgb,var(--success)_45%,transparent)] [--k-ink:var(--success)]",
      failed:
        "[--k-bg:color-mix(in_srgb,var(--destructive)_18%,transparent)] dark:[--k-bg:color-mix(in_srgb,var(--destructive)_24%,transparent)] [--k-edge:color-mix(in_srgb,var(--destructive)_46%,transparent)] dark:[--k-edge:color-mix(in_srgb,var(--destructive)_52%,transparent)] [--k-ink:var(--destructive)]",
    },
  },
});

const cellVariants = cva(
  "relative size-[var(--fogc-cell)] cursor-pointer overflow-hidden rounded-[3px] bg-[var(--k-bg)] shadow-[inset_0_0_0_0.5px_var(--k-edge)] transition-[background-color,box-shadow,opacity,transform] duration-[220ms] ease-out hover:z-[1] hover:scale-[1.3] hover:shadow-[inset_0_0_0_1px_var(--k-ink)] motion-reduce:animate-none motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      status: {
        queued: "motion-safe:animate-[fade-in_420ms_cubic-bezier(0.32,0.72,0.24,1)_backwards]",
        running:
          "motion-safe:animate-[fade-in_420ms_cubic-bezier(0.32,0.72,0.24,1)_backwards] before:absolute before:inset-0 before:bg-[linear-gradient(110deg,transparent_25%,color-mix(in_srgb,var(--card)_85%,transparent)_50%,transparent_75%)] dark:before:bg-[linear-gradient(110deg,transparent_25%,rgba(255,255,255,0.3)_50%,transparent_75%)] before:bg-[length:300%_100%] before:opacity-75 before:content-[''] motion-safe:before:animate-[shimmer-sweep_1300ms_linear_infinite] before:[animation-delay:calc(var(--i,0)*-97ms)] motion-reduce:before:animate-none",
        retrying: "motion-safe:animate-[fade-half_1100ms_ease-in-out_infinite_alternate]",
        done: "motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)]",
        failed:
          "motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)]",
      },
    },
  },
);

const pillVariants = cva(
  "ms-auto mt-px h-[18px] flex-none rounded-[4px] px-1.5 text-[11px] leading-[18px] font-medium forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      status: {
        queued: "bg-muted text-muted-foreground",
        running: "bg-info-soft text-info",
        retrying: "bg-warning-soft text-warning",
        done: "bg-success-soft text-success",
        failed: "bg-destructive-soft text-destructive",
      },
    },
  },
);

const Cell = memo(function Cell({
  i,
  status,
  dim,
  on,
  pinned,
  setRef,
  onEnter,
  onPick,
}: {
  i: number;
  status: FanoutStatus;
  dim: boolean;
  on: boolean;
  pinned: boolean;
  setRef: (i: number, el: HTMLSpanElement | null) => void;
  onEnter: (i: number) => void;
  onPick: (i: number) => void;
}) {
  const stagger = status === "queued" || status === "running";
  return (
    <span
      ref={(el) => setRef(i, el)}
      data-slot="fan-out-grid-cell"
      className={cn(
        statusTokenVariants({ status }),
        cellVariants({ status }),
        on &&
          "z-[1] scale-[1.3] shadow-[inset_0_0_0_1px_var(--k-ink)] forced-colors:outline forced-colors:outline-2 forced-colors:outline-[Highlight]",
        pinned &&
          "z-[1] scale-[1.3] shadow-[inset_0_0_0_1px_var(--k-ink),0_0_0_2px_color-mix(in_srgb,var(--ring)_45%,transparent)] hover:shadow-[inset_0_0_0_1px_var(--k-ink),0_0_0_2px_color-mix(in_srgb,var(--ring)_45%,transparent)] forced-colors:outline forced-colors:outline-2 forced-colors:outline-[Highlight]",
        dim && "opacity-[0.18]",
      )}
      data-status={status}
      data-dim={dim ? "" : undefined}
      data-on={on ? "" : undefined}
      data-pinned={pinned ? "" : undefined}
      style={
        {
          "--i": i,
          "--d": Math.min(i, 240),
          ...(stagger ? { animationDelay: `${Math.min(i, 240) * 2}ms` } : null),
        } as CSSProperties
      }
      onMouseEnter={() => onEnter(i)}
      onClick={() => onPick(i)}
    />
  );
});

const FanMark = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="3" cy="8" r="1.9" fill="currentColor" />
    <rect x="10.2" y="1.6" width="3.6" height="3.6" rx="1" fill="currentColor" opacity="0.9" />
    <rect x="10.2" y="6.2" width="3.6" height="3.6" rx="1" fill="currentColor" opacity="0.6" />
    <rect x="10.2" y="10.8" width="3.6" height="3.6" rx="1" fill="currentColor" opacity="0.3" />
    <path
      d="M4.9 8H7c.6 0 .9-.3 1-.9l.4-2.4c.1-.6.4-.9 1-.9h.6M4.9 8h5.1M4.9 8H7c.6 0 .9.3 1 .9l.4 2.4c.1.6.4.9 1 .9h.6"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
    />
  </svg>
);

const Retry = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M20.0092 2V5.13219C20.0092 5.42605 19.6418 5.55908 19.4537 5.33333C17.6226 3.2875 14.9617 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);

export function ParallelWorkGrid({
  tasks,
  job,
  workers,
  now = 0,
  onRetry,
  onSelect,
  formatCost = dollars,
  title = "Fan-out",
  icon,
  className,
}: ParallelWorkGridProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const cellEls = useRef<(HTMLSpanElement | null)[]>([]);
  const tipId = `${useId()}-tip`;

  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [filter, setFilter] = useState<FanoutStatus | null>(null);

  const count = Object.fromEntries(ORDER.map((s) => [s, 0])) as Record<FanoutStatus, number>;
  for (const t of tasks) count[t.status]++;
  const total = tasks.length;
  const settled = count.done + count.failed;
  const cost = tasks.reduce((sum, t) => sum + (num(t.cost) ?? 0), 0);
  const finished = total > 0 && settled === total;
  const durations = tasks
    .filter((t) => t.status === "done" && num(t.start) !== undefined && num(t.end) !== undefined)
    .map((t) => t.end! - t.start!);
  const avg = durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : 0;
  const busy = count.running + count.retrying;
  const left = total - settled;
  const lanes = Math.max(1, num(workers) ?? busy);
  const eta = durations.length >= 3 && left > 0 ? (avg * left) / lanes : null;
  const elapsed = finished
    ? tasks.reduce((max, t) => Math.max(max, num(t.end) ?? 0), 0)
    : (num(now) ?? 0);

  const pinnedIndex = pinned ? tasks.findIndex((t) => t.id === pinned) : -1;
  const shown = pinnedIndex >= 0 ? pinnedIndex : (hover ?? active);
  const task = shown !== null && shown >= 0 ? tasks[shown] : undefined;
  const pick = (i: number | null) => {
    const t = i === null ? undefined : tasks[i];
    const next = t && t.id !== pinned ? t.id : null;
    setPinned(next);
    onSelect?.(next ? t! : null);
  };

  const pickRef = useRef(pick);
  pickRef.current = pick;
  const onPick = useCallback((i: number) => pickRef.current(i), []);
  const setCell = useCallback((i: number, el: HTMLSpanElement | null) => {
    cellEls.current[i] = el;
  }, []);

  useLayoutEffect(() => {
    const tip = tipRef.current;
    const panel = panelRef.current;
    const cell = shown !== null ? cellEls.current[shown] : null;
    if (!tip || !panel || !cell) return;
    const p = panel.getBoundingClientRect();
    const scale = panel.offsetWidth ? p.width / panel.offsetWidth : 1;
    const c = cell.getBoundingClientRect();
    const cx = (c.left + c.width / 2 - p.left) / scale;
    const top = (c.top - p.top) / scale;
    const bottom = (c.bottom - p.top) / scale;
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;

    const below = top - h - 10 < 4;
    const x = Math.max(8, Math.min(cx - w / 2, panel.offsetWidth - w - 8));
    tip.style.left = `${x}px`;
    tip.style.top = `${below ? bottom + 10 : top - h - 10}px`;
    tip.style.setProperty("--x", `${cx - x}px`);
    tip.dataset.side = below ? "below" : "above";
  });

  const columns = () => {
    const first = cellEls.current[0];
    const grid = gridRef.current;
    if (!first || !grid) return 1;
    const top = first.offsetTop;
    let n = 0;
    for (const el of cellEls.current) {
      if (!el || el.offsetTop !== top) break;
      n++;
    }
    return Math.max(1, n);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!total) return;
    const cols = columns();
    const at = active ?? 0;
    const moves: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: cols,
      ArrowUp: -cols,
      Home: -at,
      End: total - 1 - at,
    };
    if (e.key in moves) {
      e.preventDefault();
      setPinned(null);
      setActive(Math.max(0, Math.min(total - 1, active === null ? 0 : at + moves[e.key])));
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(at);
    } else if (e.key === "Escape") {
      setPinned(null);
      setActive(null);
      onSelect?.(null);
    }
  };

  const step = total ? Math.floor((settled / total) * 10) : 0;
  const said = finished
    ? `Finished: ${fmt(count.done)} done, ${fmt(count.failed)} failed, ${formatCost(cost)}.`
    : `${fmt(count.done)} of ${fmt(total)} done${count.failed ? `, ${fmt(count.failed)} failed` : ""}.`;

  return (
    <div
      data-slot="fan-out-grid"
      className={cn(
        "@container relative box-border w-full min-w-0 font-sans text-[13px] leading-5 font-normal text-start text-muted-foreground antialiased",
        className,
      )}
    >
      <header
        data-slot="fan-out-grid-header"
        className="mb-4 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
      >
        <span
          data-slot="fan-out-grid-mark"
          className="grid w-4 flex-none place-items-center text-info [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none"
        >
          {icon ?? <FanMark />}
        </span>
        <span
          data-slot="fan-out-grid-title"
          className="min-w-0 flex-[0_1_auto] truncate font-medium text-foreground"
          title={title}
        >
          {title}
        </span>
        {job && (
          <span
            data-slot="fan-out-grid-job"
            className="min-w-0 truncate text-muted-foreground"
            dir="auto"
            title={job}
          >
            {job}
          </span>
        )}
        <span
          data-slot="fan-out-grid-summary"
          className="ms-auto flex flex-wrap items-center gap-x-3.5 gap-y-0.5 text-xs leading-4 whitespace-nowrap text-muted-foreground tabular-nums @max-[520px]:ms-0 @max-[520px]:basis-full @max-[520px]:justify-between [&_b]:font-medium [&_b]:text-foreground"
        >
          <span>
            <b>{fmt(count.done)}</b> / {fmt(total)}
          </span>
          <span>
            <b>{formatCost(cost)}</b>
          </span>
          <span
            data-slot="fan-out-grid-time"
            className="data-[done]:text-success"
            data-done={finished ? "" : undefined}
          >
            {finished
              ? `Finished in ${took(elapsed)}`
              : eta !== null
                ? `~${took(eta)} left`
                : `${took(elapsed)} so far`}
          </span>
        </span>
      </header>

      <div
        ref={panelRef}
        data-slot="fan-out-grid-panel"
        className="relative grid gap-3.5 rounded-lg border border-border/70 bg-card px-4 pt-4 pb-3.5 shadow-card [--fogc-cell:12px] [--fogc-gap:4px] @max-[520px]:p-3 @max-[520px]:[--fogc-cell:10px] @max-[520px]:[--fogc-gap:3px] forced-colors:border-[CanvasText]"
      >
        <div
          ref={gridRef}
          data-slot="fan-out-grid-cells"
          className="-m-0.5 grid grid-cols-[repeat(auto-fill,var(--fogc-cell))] justify-between gap-[var(--fogc-gap)] rounded-sm p-0.5 outline-none focus-visible:shadow-[0_0_0_2px_color-mix(in_srgb,var(--ring)_45%,transparent)] forced-colors:focus-visible:outline forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-[Highlight]"
          role="group"
          aria-label={`${fmt(total)} tasks – arrow keys move, Enter keeps the details`}
          aria-describedby={task ? tipId : undefined}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onMouseLeave={() => setHover(null)}
          onBlur={() => setActive(null)}
        >
          {tasks.map((t, i) => (
            <Cell
              key={t.id}
              i={i}
              status={t.status}
              dim={!!filter && filter !== t.status}
              on={shown === i}
              pinned={pinned === t.id}
              setRef={setCell}
              onEnter={setHover}
              onPick={onPick}
            />
          ))}
        </div>

        <div
          data-slot="fan-out-grid-footer"
          className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1"
        >
          <div
            data-slot="fan-out-grid-legend"
            className="-mx-1.5 -my-[3px] flex flex-wrap gap-x-0.5 @max-[520px]:grid @max-[520px]:grid-cols-[repeat(2,max-content)]"
            role="group"
            aria-label="Show only"
          >
            {SHOWN.map((st) => (
              <button
                key={st}
                type="button"
                data-slot="fan-out-grid-key"
                className={cn(
                  statusTokenVariants({ status: st }),
                  "inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-sm border-0 bg-transparent px-1.5 text-xs leading-4 text-muted-foreground [-webkit-tap-highlight-color:transparent] transition-[background-color,color,opacity] duration-[160ms] hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-pressed:bg-muted aria-pressed:text-foreground data-[off]:opacity-45 data-[zero]:hidden @max-[520px]:data-[zero]:inline-flex @max-[520px]:data-[zero]:opacity-45 [@media(pointer:coarse)]:h-8 [@media(pointer:coarse)]:px-2 motion-reduce:transition-none",
                )}
                data-status={st}
                aria-pressed={filter === st}
                data-off={filter && filter !== st ? "" : undefined}
                data-zero={count[st] === 0 && st !== "done" ? "" : undefined}
                onClick={() => setFilter((f) => (f === st ? null : st))}
              >
                <span
                  data-slot="fan-out-grid-swatch"
                  className="size-2 rounded-[2.5px] bg-[var(--k-bg)] shadow-[inset_0_0_0_0.5px_var(--k-edge)] forced-colors:border forced-colors:border-[CanvasText]"
                  aria-hidden="true"
                />
                <span className="text-foreground tabular-nums">{fmt(count[st])}</span>{" "}
                {LABEL[st].toLowerCase()}
              </button>
            ))}
          </div>
          {onRetry && count.failed > 0 && (
            <button
              type="button"
              data-slot="fan-out-grid-retry"
              className="ms-auto -me-1.5 -my-[3px] inline-flex h-6 flex-none cursor-pointer items-center gap-[5px] rounded-sm border-0 bg-transparent px-1.5 text-xs font-medium text-destructive [-webkit-tap-highlight-color:transparent] transition-colors duration-[160ms] hover:bg-destructive-soft focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(pointer:coarse)]:h-8 [@media(pointer:coarse)]:px-2 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:transition-none [&_svg]:block [&_svg]:size-[13px] [&_svg]:flex-none"
              onClick={() => onRetry(tasks.filter((t) => t.status === "failed").map((t) => t.id))}
            >
              <Retry />
              Retry failed
            </button>
          )}
        </div>

        {task && (
          <div
            ref={tipRef}
            id={tipId}
            role="tooltip"
            data-slot="fan-out-grid-tooltip"
            className="pointer-events-none absolute top-0 left-0 z-[5] grid w-max max-w-[min(280px,calc(100%-16px))] gap-[3px] rounded-lg border border-border/70 bg-popover px-3 pt-[9px] pb-2.5 shadow-float [transform-origin:var(--x,50%)_bottom] data-[side=below]:[transform-origin:var(--x,50%)_top] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[160ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border-[CanvasText]"
            data-status={task.status}
            key={task.id}
          >
            <span className="flex min-w-0 items-start gap-2">
              <span
                className="line-clamp-2 min-w-0 text-start font-medium text-popover-foreground wrap-anywhere"
                dir="auto"
              >
                {task.label}
              </span>
              <span
                data-slot="fan-out-grid-pill"
                className={pillVariants({ status: task.status })}
                data-status={task.status}
              >
                {LABEL[task.status]}
              </span>
            </span>
            <span className="text-xs leading-4 text-muted-foreground tabular-nums wrap-anywhere">
              {[
                task.worker,
                num(task.start) !== undefined
                  ? took((num(task.end) ?? Math.max(num(now) ?? 0, task.start!)) - task.start!)
                  : undefined,
                num(task.cost) ? formatCost(task.cost!) : undefined,
                (num(task.attempts) ?? 1) > 1 ? `${fmt(task.attempts!)} attempts` : undefined,
              ]
                .filter(Boolean)
                .join(" · ") || "Waiting for a worker"}
            </span>
            {task.error && (task.status === "failed" || task.status === "retrying") && (
              <span
                className="line-clamp-4 text-start text-[12.5px] leading-[18px] whitespace-pre-line text-destructive wrap-anywhere"
                dir="auto"
              >
                {task.error}
              </span>
            )}
            {task.result && task.status === "done" && (
              <span
                className="line-clamp-4 text-start text-[12.5px] leading-[18px] whitespace-pre-line text-muted-foreground wrap-anywhere"
                dir="auto"
              >
                {task.result}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="sr-only" aria-live="polite" aria-atomic="true" data-step={step}>
        {said}
      </div>
    </div>
  );
}
