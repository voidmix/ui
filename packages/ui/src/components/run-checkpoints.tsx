"use client";

import { formatClock as clock } from "../internal/duration";
import { finiteNumber as num } from "../internal/values";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type CheckpointStatus = "running" | "done" | "failed" | "stopped";

export type Checkpoint = {
  id: string;
  title: string;
  icon?: ReactNode;
  parent?: string;
  status?: CheckpointStatus;
  at?: number;
  files?: number;
  cost?: number;
};

export type RunCheckpointsProps = {
  checkpoints: Checkpoint[];
  head?: string;
  onRewind?: (checkpoint: Checkpoint) => void;
  task?: string;
  formatTime?: (ms: number) => string;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

const ROW = 30;
const LANE = 14;
const PAD = 10;
const RAIL = 22;

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const dollars = (n: number) =>
  n !== 0 && Math.abs(n) < 0.005 ? `${n < 0 ? "-" : ""}<$0.01` : usd.format(n);

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

type Placed = {
  cp: Checkpoint;
  row: number;
  lane: number;
  from?: number;
  fromLane?: number;
  attempt?: number;
};

function layout(checkpoints: Checkpoint[]): Placed[] {
  const rowOf = new Map<string, number>();
  checkpoints.forEach((c, i) => {
    if (!rowOf.has(c.id)) rowOf.set(c.id, i);
  });
  const lastOn: number[] = [];
  const taken = new Set<string>();
  const placed: Placed[] = [];
  let attempts = 1;
  const free = (from: number) => {
    let lane = 0;
    while ((lastOn[lane] ?? -1) >= from) lane++;
    return lane;
  };
  checkpoints.forEach((cp, row) => {
    const from = cp.parent !== undefined ? rowOf.get(cp.parent) : undefined;
    const parent = from !== undefined && from < row ? placed[from] : undefined;
    let lane: number;
    let attempt: number | undefined;
    if (parent && !taken.has(parent.cp.id) && lastOn[parent.lane] === parent.row)
      lane = parent.lane;
    else {
      lane = free(parent ? parent.row : row);
      if (row > 0) attempt = ++attempts;
    }
    if (parent) taken.add(parent.cp.id);
    lastOn[lane] = row;
    placed.push({ cp, row, lane, from: parent?.row, fromLane: parent?.lane, attempt });
  });
  return placed;
}

const x = (lane: number) => RAIL + lane * LANE;
const y = (row: number) => row * ROW + ROW / 2;

const path = (p: Placed) => {
  const x0 = x(p.fromLane!);
  const y0 = y(p.from!);
  const x1 = x(p.lane);
  const y1 = y(p.row);
  if (x0 === x1) return `M${x0} ${y0}V${y1}`;
  const bend = y0 + ROW * 0.85;
  return `M${x0} ${y0}C${x0} ${y0 + ROW * 0.5} ${x1} ${bend - ROW * 0.45} ${x1} ${bend}V${y1}`;
};

const CheckpointMark = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M5 2.5v11"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      opacity="0.45"
    />
    <path
      d="M5 8c0 2 1.6 2.6 3.2 2.6H9"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      opacity="0.45"
    />
    <circle cx="5" cy="5" r="2.25" fill="currentColor" />
    <circle cx="11.25" cy="10.6" r="2.25" fill="currentColor" />
  </svg>
);

const FolderIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 12 12"
    fill="none"
    aria-hidden="true"
    className="block flex-none text-muted-foreground"
  >
    <path
      d="M1.4 3.1c0-.72.58-1.3 1.3-1.3h1.72c.38 0 .73.19.94.5l.6.9h3.34c.72 0 1.3.58 1.3 1.3V6H1.4Z"
      fill="currentColor"
    />
    <path
      d="M1 6.95C.86 6.3 1.36 5.7 2.02 5.7h7.96c.66 0 1.16.6 1.02 1.25l-.5 2.4a1.3 1.3 0 0 1-1.27 1.05H2.77A1.3 1.3 0 0 1 1.5 9.35Z"
      fill="currentColor"
      opacity="0.45"
    />
  </svg>
);

const RewindIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 12 12"
    fill="none"
    aria-hidden="true"
    className="block flex-none text-muted-foreground"
  >
    <path
      d="M2.6 3.6A4 4 0 1 1 2 6.4"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    <path
      d="M2.2 1.6v2.4h2.4"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export function RunCheckpoints({
  checkpoints: given,
  head: givenHead,
  onRewind,
  task,
  formatTime = clock,
  formatCost = dollars,
  title = "Checkpoints",
  className,
}: RunCheckpointsProps) {
  const label = useId();
  const clip = `ackc-${label.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const listRef = useRef<HTMLOListElement>(null);
  const [stop, setStop] = useState<string | null>(null);

  const checkpoints = given.map((c) => ({
    ...c,
    at: num(c.at),
    files: num(c.files),
    cost: num(c.cost),
  }));
  const placed = layout(checkpoints);
  const byId = new Map(placed.map((p) => [p.cp.id, p]));
  const head = (givenHead !== undefined && byId.get(givenHead)) || placed[placed.length - 1];

  const live = new Set<number>();
  for (let p: Placed | undefined = head; p; p = p.from !== undefined ? placed[p.from] : undefined)
    live.add(p.row);

  const lanes = Math.max(1, ...placed.map((p) => p.lane + 1));
  const attempts = 1 + placed.filter((p) => p.attempt).length;
  const hasCost = checkpoints.some((c) => c.cost !== undefined);
  const spent = checkpoints.reduce((n, c) => n + (c.cost ?? 0), 0);

  const current = stop !== null && byId.has(stop) ? stop : head?.cp.id;

  const [max, setMax] = useState(Infinity);
  useLayoutEffect(() => {
    const list = listRef.current;
    if (list) setMax(parseFloat(getComputedStyle(list).maxHeight) || Infinity);
  }, [placed.length > 0]);
  const full = placed.length * ROW + PAD;
  const scrolls = full > max;

  useEffect(() => {
    const list = listRef.current;
    if (!list || !head || !scrolls) return;
    const view = Math.min(full, max);
    const top = head.row * ROW;
    if (top < list.scrollTop) list.scrollTo({ top, behavior: "smooth" });
    else if (top + ROW > list.scrollTop + view - PAD)
      list.scrollTo({ top: top + ROW - view + PAD, behavior: "smooth" });
  }, [head?.cp.id, placed.length, scrolls]);

  const move = (e: KeyboardEvent<HTMLOListElement>) => {
    const at = placed.findIndex((p) => p.cp.id === current);
    const to =
      e.key === "ArrowDown"
        ? at + 1
        : e.key === "ArrowUp"
          ? at - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? placed.length - 1
              : -1;
    if (to < 0 || to >= placed.length || (e.key !== "Home" && e.key !== "End" && at < 0)) return;
    e.preventDefault();
    setStop(placed[to].cp.id);
    listRef.current
      ?.querySelectorAll<HTMLElement>('[data-slot="agent-checkpoints-row"]')
      [to]?.focus();
  };

  const rewind = (p: Placed) => {
    if (onRewind && p !== head) onRewind(p.cp);
  };

  return (
    <div
      data-slot="agent-checkpoints"
      className={cn(
        "@container relative box-border w-full rounded-[10px] bg-card font-sans text-[13px] leading-5 font-normal text-start text-muted-foreground shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_rgb(0_0_0/0.4)] antialiased",
        className,
      )}
      style={{ "--gutter": `${RAIL + (lanes - 1) * LANE + 16}px` } as CSSProperties}
    >
      <header
        data-slot="agent-checkpoints-head"
        className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 pt-3 pe-4 pb-1.5 ps-3.5"
      >
        <span className="grid w-4 flex-none place-items-center text-muted-foreground/80">
          <CheckpointMark />
        </span>
        <span
          className="max-w-[calc(100%-1.5rem)] min-w-0 wrap-anywhere font-medium text-foreground"
          id={label}
          dir="auto"
          title={title}
        >
          {title}
        </span>
        {task && (
          <span
            className="min-w-0 flex-1 truncate text-muted-foreground @max-[420px]:hidden"
            dir="auto"
            title={task}
          >
            {task}
          </span>
        )}
        <span
          className="ms-auto flex-none text-xs leading-4 whitespace-nowrap tabular-nums text-muted-foreground"
          aria-live="polite"
        >
          {plural(placed.length, "checkpoint")}
          {attempts > 1 && <> · {plural(attempts, "attempt")}</>}
          {hasCost && <> · {formatCost(spent)}</>}
        </span>
      </header>

      {placed.length === 0 ? (
        <p
          data-slot="agent-checkpoints-empty"
          className="m-0 px-4 py-7 text-center text-muted-foreground"
        >
          No checkpoints yet
        </p>
      ) : (
        <ol
          ref={listRef}
          data-slot="agent-checkpoints-list"
          className="relative isolate m-0 max-h-[420px] list-none overflow-hidden overscroll-contain p-0 pb-[10px] transition-[height] duration-[220ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] focus:outline-none data-[scrolls]:overflow-y-auto motion-reduce:transition-none [scrollbar-width:thin]"
          style={{ height: `${full}px` }}
          data-scrolls={scrolls ? "" : undefined}
          aria-labelledby={label}
          onKeyDown={move}
        >
          <svg
            data-slot="agent-checkpoints-rail"
            className="pointer-events-none absolute top-0 start-0 block flex-none overflow-visible [&:dir(rtl)]:-scale-x-100"
            width={RAIL + lanes * LANE}
            height={placed.length * ROW}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`${clip}-glint`} x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor="#fff" stopOpacity="0" />
                <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </linearGradient>
            </defs>
            {placed.map(
              (p) =>
                p.from !== undefined && (
                  <path
                    key={`${p.cp.id}:line`}
                    className={cn(
                      "fill-none [stroke-dasharray:1] [stroke-dashoffset:0] [stroke-linecap:round] [stroke-width:1.5] transition-[stroke] duration-200 ease-in-out motion-safe:animate-[stroke-from-one_220ms_cubic-bezier(0.32,0.72,0.24,1)_both] motion-reduce:animate-none motion-reduce:transition-none",
                      p.lane !== p.fromLane && "motion-safe:[animation-duration:380ms]",
                      live.has(p.row)
                        ? "stroke-info/55 dark:stroke-info/80 forced-colors:stroke-[Highlight]"
                        : "stroke-foreground/15 dark:stroke-foreground/20 forced-colors:stroke-[GrayText]",
                    )}
                    d={path(p)}
                    pathLength={1}
                    data-live={live.has(p.row) ? "" : undefined}
                    data-fork={p.lane !== p.fromLane ? "" : undefined}
                  />
                ),
            )}
            {placed.map((p) => {
              const isLive = live.has(p.row);
              const isHead = p === head;
              return (
                <g
                  key={`${p.cp.id}:dot`}
                  className="origin-center [transform-box:fill-box] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none"
                  data-live={isLive ? "" : undefined}
                  data-head={isHead ? "" : undefined}
                  data-status={p.cp.status ?? "done"}
                >
                  <circle
                    cx={x(p.lane)}
                    cy={y(p.row)}
                    r={isHead ? 4.5 : 3.5}
                    className={cn(
                      "[stroke-width:1.5] transition-[fill,stroke] duration-200 ease-in-out motion-reduce:transition-none",
                      isHead
                        ? "fill-info stroke-card forced-colors:fill-[Highlight] forced-colors:stroke-[Canvas]"
                        : isLive
                          ? "fill-info/55 stroke-card dark:fill-info/80 forced-colors:fill-[Highlight] forced-colors:stroke-[Canvas]"
                          : "fill-card stroke-foreground/15 dark:stroke-foreground/20 forced-colors:fill-[Canvas] forced-colors:stroke-[GrayText]",
                    )}
                  />
                  {isHead && (
                    <>
                      <clipPath id={`${clip}-${p.row}`}>
                        <circle cx={x(p.lane)} cy={y(p.row)} r={4.5} />
                      </clipPath>
                      <g clipPath={`url(#${clip}-${p.row})`}>
                        <g transform={`rotate(20 ${x(p.lane)} ${y(p.row)})`}>
                          <rect
                            className="motion-safe:animate-out motion-safe:fade-out-0 motion-safe:slide-out-to-right-3 motion-safe:duration-700 motion-safe:delay-100 motion-safe:ease-in-out motion-safe:fill-mode-both motion-reduce:hidden"
                            x={x(p.lane) - 4}
                            y={y(p.row) - 8}
                            width={8}
                            height={16}
                            fill={`url(#${clip}-glint)`}
                          />
                        </g>
                      </g>
                    </>
                  )}
                </g>
              );
            })}
          </svg>

          {placed.map((p) => {
            const status = p.cp.status ?? "done";
            const isHead = p === head;
            const isLive = live.has(p.row);
            const canRewind = !!onRewind && !isHead;
            const dimClass = !isLive
              ? "text-muted-foreground group-focus-visible/row:text-foreground"
              : undefined;
            return (
              <li
                key={p.cp.id}
                data-slot="agent-checkpoints-row"
                className={cn(
                  "group/row relative flex h-[30px] items-center gap-2 pe-3.5 ps-[var(--gutter)] text-foreground outline-none transition-[padding-inline-start] duration-[240ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:fill-mode-both motion-reduce:animate-none motion-reduce:transition-none",
                  "before:pointer-events-none before:absolute before:inset-x-1.5 before:inset-y-0.5 before:-z-1 before:rounded-md before:bg-foreground/[0.04] dark:before:bg-foreground/[0.06] before:opacity-0 before:transition-opacity before:duration-150 before:content-[''] hover:before:opacity-100 focus-visible:before:opacity-100 focus-visible:before:outline-2 focus-visible:before:-outline-offset-2 focus-visible:before:outline-ring motion-reduce:before:transition-none forced-colors:focus-visible:before:outline-[Highlight]",
                )}
                tabIndex={current === p.cp.id ? 0 : -1}
                data-live={isLive ? "" : undefined}
                data-head={isHead ? "" : undefined}
                data-status={status}
                aria-current={isHead ? "step" : undefined}
                aria-label={`${p.cp.title}${p.attempt ? `, attempt ${p.attempt}` : ""}${status !== "done" ? `, ${status}` : ""}${isHead ? ", current" : isLive ? "" : ", left behind"}${canRewind ? " – press Enter to rewind here" : ""}`}
                onFocus={() => setStop(p.cp.id)}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
                    e.preventDefault();
                    rewind(p);
                  }
                }}
              >
                {p.cp.icon && (
                  <span
                    className={cn(
                      "grid size-[18px] -me-px flex-none place-items-center rounded-[5px] border border-border/60 bg-card shadow-xs [&>svg]:block [&>svg]:size-[11px] [&>svg]:flex-none",
                      dimClass,
                    )}
                  >
                    {p.cp.icon}
                  </span>
                )}
                <span
                  className={cn(
                    "min-w-0 flex-[0_1_auto] truncate transition-opacity duration-200 motion-reduce:transition-none",
                    status === "running" &&
                      "motion-safe:animate-[shimmer_800ms_linear_infinite] motion-safe:bg-[linear-gradient(90deg,var(--foreground)_0_40%,color-mix(in_srgb,var(--muted-foreground)_45%,transparent)_50%,var(--foreground)_60%_100%)] motion-safe:bg-[length:250%_100%] motion-safe:bg-clip-text motion-safe:text-transparent forced-colors:bg-none forced-colors:text-[CanvasText]",
                    status === "stopped" && "text-muted-foreground",
                    dimClass,
                  )}
                  dir="auto"
                  title={p.cp.title}
                >
                  {p.cp.title}
                </span>
                {p.attempt && (
                  <span
                    className={cn(
                      "h-[18px] flex-none rounded-sm bg-foreground/[0.05] dark:bg-foreground/[0.08] px-1.5 text-[11px] leading-[18px] font-medium whitespace-nowrap text-muted-foreground forced-colors:border forced-colors:border-[CanvasText]",
                      dimClass,
                    )}
                  >
                    Attempt {p.attempt}
                  </span>
                )}
                {status === "failed" && (
                  <span
                    className={cn(
                      "h-[18px] flex-none rounded-sm bg-destructive-soft px-1.5 text-[11px] leading-[18px] font-medium whitespace-nowrap text-destructive forced-colors:border forced-colors:border-[CanvasText]",
                      dimClass,
                    )}
                  >
                    Failed
                  </span>
                )}
                <span
                  className={cn(
                    "ms-auto flex flex-none items-center gap-2.5 text-xs leading-4 whitespace-nowrap tabular-nums text-muted-foreground transition-opacity duration-150 motion-reduce:transition-none",
                    dimClass,
                    canRewind && "group-hover/row:opacity-0 group-focus-visible/row:opacity-0",
                  )}
                  aria-hidden="true"
                >
                  {status === "stopped" && <span className="text-muted-foreground">Stopped</span>}
                  {p.cp.files !== undefined && p.cp.files > 0 && (
                    <span className="inline-flex w-[58px] items-center gap-1 text-muted-foreground @max-[420px]:hidden">
                      <FolderIcon />
                      {plural(p.cp.files, "file")}
                    </span>
                  )}
                  {p.cp.at !== undefined && (
                    <span className="min-w-[30px] text-end">{formatTime(p.cp.at)}</span>
                  )}
                </span>
                {canRewind && (
                  <button
                    type="button"
                    data-slot="agent-checkpoints-rewind"
                    className="pointer-events-none absolute top-1/2 end-2 m-0 inline-flex h-[22px] -translate-y-1/2 scale-[0.96] cursor-pointer items-center gap-[5px] rounded-sm border border-border/75 bg-card ps-[7px] pe-[9px] font-[inherit] text-xs leading-4 font-medium text-foreground opacity-0 shadow-xs transition-[opacity,scale,transform] duration-150 group-hover/row:pointer-events-auto group-hover/row:scale-100 group-hover/row:opacity-100 group-focus-visible/row:pointer-events-auto group-focus-visible/row:scale-100 group-focus-visible/row:opacity-100 active:scale-[0.97] motion-reduce:transition-none [@media(hover:none)]:end-1.5 [@media(hover:none)]:h-[26px] [@media(pointer:coarse)]:min-h-7 forced-colors:border-[ButtonText] [-webkit-tap-highlight-color:transparent]"
                    tabIndex={-1}
                    aria-hidden="true"
                    onClick={() => rewind(p)}
                  >
                    <RewindIcon />
                    Rewind
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
