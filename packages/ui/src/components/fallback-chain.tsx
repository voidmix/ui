"use client";

import { chars } from "../internal/text";
import { useEffect, useId, useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type AttemptStatus = "waiting" | "trying" | "failed" | "answered" | "skipped";

export type ChainDetail = { label: string; value: ReactNode };

export type FallbackAttempt = {
  id: string;
  model: string;
  provider?: string;
  logo?: ReactNode;
  status?: AttemptStatus;
  startedAt?: number | Date;
  duration?: number;
  timeout?: number;
  cost?: number;
  reason?: string;
  note?: string;
  providerLogo?: ReactNode;
  region?: string;
  details?: ChainDetail[];
};

export type ChainEnd = {
  name?: string;
  logo?: ReactNode;
  text?: string;
  details?: ChainDetail[];
};

export type FallbackChainProps = {
  attempts: FallbackAttempt[];
  title?: string;
  route?: string;
  request?: ChainEnd;
  response?: ChainEnd;
  now?: number;
  onRetry?: () => void;
  className?: string;
};

const ROW = 60;
const GAP = 10;
const LINK = 48;

const ms = (d: number | Date | undefined) =>
  typeof d === "number" ? d : d instanceof Date ? d.getTime() : NaN;

const secs = (n: number) => {
  const v = Number.isFinite(n) ? Math.max(0, n) : 0;
  if (v < 1000) return `${Math.round(v / 10) * 10}ms`;
  if (v < 60_000) return `${(v / 1000).toFixed(1)}s`;
  const s = Math.round(v / 1000);
  if (s < 3600) return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
  const m = Math.round(s / 60);
  return `${Math.floor(m / 60).toLocaleString("en-US")}h ${String(m % 60).padStart(2, "0")}m`;
};
const usd = (n: number) => {
  const v = Math.max(0, Number.isFinite(n) ? n : 0);
  return v === 0
    ? "$0"
    : v < 0.0001
      ? "<$0.0001"
      : v < 0.01
        ? `$${v.toFixed(4)}`
        : v < 1
          ? `$${v.toFixed(3)}`
          : `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const initials = (name: string) => {
  const words = String(name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const letters = words.filter((w) => /^\p{L}/u.test(w));
  return (letters.length ? letters : words)
    .slice(0, 2)
    .map((w) => chars(w)[0])
    .join("")
    .toUpperCase();
};
const STATUSES = ["waiting", "trying", "failed", "answered", "skipped"];
const limitOf = (a: FallbackAttempt) =>
  typeof a.timeout === "number" && Number.isFinite(a.timeout) && a.timeout > 0 ? a.timeout : 10_000;
const hide = (e: SyntheticEvent<HTMLElement>) => (e.currentTarget.style.display = "none");

const HOVER_REVEAL =
  "outline-none cursor-default hover:z-20 focus-visible:z-20 focus-visible:shadow-[0_0_0_2px_var(--ring)] [&:is(:hover,:focus-visible)>[data-slot=fallback-chain-pop]]:opacity-100 [&:is(:hover,:focus-visible)>[data-slot=fallback-chain-pop]]:visible [&:is(:hover,:focus-visible)>[data-slot=fallback-chain-pop]]:translate-y-0 [&:is(:hover,:focus-visible)>[data-slot=fallback-chain-pop]]:[transition:opacity_160ms_ease_140ms,translate_220ms_cubic-bezier(0.22,1,0.36,1)_140ms,visibility_0s]";

const POP_PLACE_CLASSES: Record<string, string> = {
  below:
    "top-[calc(100%+8px)] left-1/2 -translate-x-1/2 -translate-y-1 @max-[520px]:left-auto @max-[520px]:right-0 @max-[520px]:translate-x-0",
  above:
    "bottom-[calc(100%+8px)] left-1/2 -translate-x-1/2 translate-y-1 @max-[520px]:left-auto @max-[520px]:right-0 @max-[520px]:translate-x-0 @max-[520px]:-translate-y-1",
  start: "top-[calc(100%+8px)] left-0 -translate-y-1",
  end: "top-[calc(100%+8px)] right-0 -translate-y-1",
};

const POP_TONE_CLASSES: Record<string, string> = {
  trying: "bg-info-soft text-info",
  failed: "bg-destructive-soft text-destructive",
  answered: "bg-success-soft text-success",
};

const SHIMMER_INK_CLASS =
  "bg-[linear-gradient(100deg,var(--foreground)_0_40%,color-mix(in_srgb,var(--muted-foreground)_45%,transparent)_50%,var(--foreground)_60%_100%)] bg-[position:100%_0] bg-[length:300%_100%] bg-no-repeat bg-clip-text text-transparent animate-[shimmer_2600ms_ease-in-out_infinite] motion-reduce:animate-none motion-reduce:bg-none motion-reduce:text-foreground";

const SHIMMER_MUTED_CLASS =
  "bg-[linear-gradient(100deg,var(--muted-foreground)_0_40%,color-mix(in_srgb,var(--muted-foreground)_35%,transparent)_50%,var(--muted-foreground)_60%_100%)] bg-[position:100%_0] bg-[length:300%_100%] bg-no-repeat bg-clip-text text-transparent animate-[shimmer_2600ms_ease-in-out_infinite] motion-reduce:animate-none motion-reduce:bg-none motion-reduce:text-muted-foreground";

function Mark({ logo, model }: { logo?: ReactNode; model: string }) {
  const [broken, setBroken] = useState(false);
  const show = logo && !broken;
  return (
    <span
      className="grid place-items-center [&_img]:h-3.5 [&_img]:w-3.5 [&_img]:object-contain [&_svg]:h-3.5 [&_svg]:w-3.5"
      data-logo={show ? "" : undefined}
      onErrorCapture={() => setBroken(true)}
    >
      {show ? logo : initials(model)}
    </span>
  );
}

const BLOCK = 5;
const BLOCK_GAP = 2;

const curve = (y1: number, y2: number, w: number) =>
  `M0 ${y1}C${w * 0.55} ${y1} ${w * 0.45} ${y2} ${w} ${y2}`;
const branch = (y: number, x: number) =>
  `M${x} 0V${Math.max(0, y - 10)}Q${x} ${y} ${x + 10} ${y}H${x + 22}`;

const RouteIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="3.5" cy="3.5" r="1.75" fill="currentColor" opacity="0.45" />
    <circle cx="12.5" cy="8" r="1.75" fill="currentColor" opacity="0.45" />
    <circle cx="3.5" cy="12.5" r="2.25" fill="currentColor" />
    <path
      d="M5.2 3.5h4.3a3 3 0 0 1 0 6H6.3a1.5 1.5 0 0 0 0 3"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      opacity="0.7"
    />
  </svg>
);

const ReplyIcon = ({ filled }: { filled?: boolean }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M3 4.5A1.5 1.5 0 0 1 4.5 3h7A1.5 1.5 0 0 1 13 4.5v5a1.5 1.5 0 0 1-1.5 1.5H8l-3 2.5V11h-.5A1.5 1.5 0 0 1 3 9.5v-5Z"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
    <path
      d="M5.75 6.25h4.5M5.75 8.25h2.75"
      stroke={filled ? "var(--card)" : "currentColor"}
      strokeWidth="1.3"
      strokeLinecap="round"
    />
  </svg>
);

const STATUS_LABEL: Record<AttemptStatus, string> = {
  waiting: "Waiting",
  trying: "Trying",
  failed: "Failed",
  answered: "Answered",
  skipped: "Not needed",
};

function Pop({
  id,
  logo,
  title,
  sub,
  badge,
  tone,
  quote,
  rows,
  place,
}: {
  id: string;
  logo?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  badge?: string;
  tone?: string;
  quote?: string;
  rows: ChainDetail[];
  place: string;
}) {
  return (
    <span
      data-slot="fallback-chain-pop"
      className={cn(
        "pointer-events-none invisible absolute z-30 grid w-[280px] gap-2.5 rounded-panel border border-border/80 bg-popover p-3 text-start opacity-0 shadow-float [transition:opacity_160ms_ease,translate_200ms_cubic-bezier(0.22,1,0.36,1),visibility_0s_linear_200ms] @max-[520px]:w-[min(280px,calc(100cqw-24px))] forced-colors:border-[CanvasText] motion-reduce:transition-none",
        POP_PLACE_CLASSES[place],
      )}
      id={id}
      role="tooltip"
      data-place={place}
    >
      <span className="flex min-w-0 items-center gap-[9px]">
        {logo && (
          <span
            className="grid h-7 w-7 flex-none place-items-center rounded-md border border-border/70 bg-card text-muted-foreground shadow-xs [&_img]:h-4 [&_img]:w-4 [&_img]:object-contain [&_svg]:h-4 [&_svg]:w-4"
            onErrorCapture={hide}
          >
            {logo}
          </span>
        )}
        <span className="grid min-w-0 flex-1">
          <span className="truncate text-[12.5px] leading-[17px] font-medium text-popover-foreground">
            {title}
          </span>
          {sub && (
            <span className="truncate text-[11.5px] leading-4 text-muted-foreground">{sub}</span>
          )}
        </span>
        {badge && (
          <span
            className={cn(
              "h-5 flex-none rounded-sm px-[7px] text-[11px] leading-5 font-medium whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
              (tone && POP_TONE_CLASSES[tone]) || "bg-muted text-muted-foreground",
            )}
            data-tone={tone}
          >
            {badge}
          </span>
        )}
      </span>
      {quote && (
        <span className="block rounded-md bg-muted/70 px-2.5 py-2 text-[12px] leading-[17px] text-muted-foreground">
          <span className="line-clamp-3 [overflow-wrap:anywhere]">{quote}</span>
        </span>
      )}
      {rows.length > 0 && (
        <span className="grid gap-[5px] border-t border-border/70 pt-2.5">
          {rows.map((r, i) => (
            <span
              key={`${r.label}-${i}`}
              className="flex min-w-0 items-baseline gap-3 text-[12px] leading-4"
            >
              <span className="flex-none text-muted-foreground">{r.label}</span>
              <span className="line-clamp-3 min-w-0 flex-1 text-end tabular-nums text-popover-foreground [overflow-wrap:anywhere]">
                {r.value}
              </span>
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

function Light({
  id,
  d,
  size,
  vertical,
}: {
  id: string;
  d: string;
  size: number;
  vertical?: boolean;
}) {
  const band = Math.min(size * 0.7, 120);
  const axis = vertical ? { x1: 0, y1: 0, x2: 0, y2: band } : { x1: 0, y1: 0, x2: band, y2: 0 };
  const move = vertical ? [`0 ${-band}`, `0 ${size}`] : [`${-band} 0`, `${size} 0`];
  return (
    <>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" {...axis}>
          <stop offset="0" style={{ stopColor: "var(--info)", stopOpacity: 0 }} />
          <stop offset="0.5" style={{ stopColor: "var(--info)", stopOpacity: 1 }} />
          <stop offset="1" style={{ stopColor: "var(--info)", stopOpacity: 0 }} />
          <animateTransform
            attributeName="gradientTransform"
            type="translate"
            from={move[0]}
            to={move[1]}
            dur="1.4s"
            repeatCount="indefinite"
            calcMode="spline"
            keyTimes="0;1"
            keySplines="0.45 0 0.55 1"
          />
        </linearGradient>
      </defs>
      <path
        className="fill-none stroke-[2.5] [stroke-linecap:round] [vector-effect:non-scaling-stroke] animate-[fade-in_400ms_ease_300ms_both] motion-reduce:hidden"
        d={d}
        stroke={`url(#${id})`}
      />
    </>
  );
}

function linkPathClass(status: AttemptStatus | "idle", outgoing?: boolean) {
  return cn(
    "fill-none stroke-[1.25] [stroke-linecap:round] [vector-effect:non-scaling-stroke]",
    (status === "waiting" || status === "idle") && "stroke-border [stroke-dasharray:0.012_0.03]",
    status === "skipped" && "stroke-border opacity-50 [stroke-dasharray:0.012_0.03]",
    status === "trying" &&
      "stroke-[color-mix(in_srgb,var(--info)_45%,transparent)] [stroke-dasharray:1_1] animate-[stroke-draw_600ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none",
    status === "failed" &&
      "stroke-[color-mix(in_srgb,var(--destructive)_45%,transparent)] [stroke-dasharray:0.035_0.035] animate-[fade-in_500ms_ease_both] motion-reduce:animate-none",
    status === "answered" &&
      "stroke-success stroke-[1.5] [stroke-dasharray:1_1] animate-[stroke-draw_500ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none",
    outgoing && status === "answered" && "[animation-delay:300ms]",
  );
}

export function FallbackChain({
  attempts,
  title = "Request",
  route,
  request,
  response,
  now: nowProp,
  onRetry,
  className,
}: FallbackChainProps) {
  const uid = "fcc" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  attempts = (Array.isArray(attempts) ? attempts : []).filter(Boolean);
  const statusOf = (a: FallbackAttempt): AttemptStatus =>
    STATUSES.includes(a.status as string) ? a.status! : "waiting";
  const live = attempts.some((a) => statusOf(a) === "trying" && Number.isFinite(ms(a.startedAt)));

  const models = useRef<HTMLOListElement>(null);
  const [blocks, setBlocks] = useState(30);
  useLayoutEffect(() => {
    const row = models.current?.querySelector<HTMLElement>('[data-slot="fallback-chain-blocks"]');
    if (!row) return;
    const fit = () =>
      setBlocks(Math.max(8, Math.floor((row.clientWidth + BLOCK_GAP) / (BLOCK + BLOCK_GAP))));
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(fit);
    ro.observe(row);
    return () => ro.disconnect();
  }, [attempts.length]);

  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (nowProp !== undefined || !live) return;
    const id = window.setInterval(() => setTick(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [nowProp, live]);
  const now = nowProp ?? tick;

  const ran = (a: FallbackAttempt) => ["trying", "failed", "answered"].includes(statusOf(a));
  const took = (a: FallbackAttempt) => {
    const s = statusOf(a);
    const t =
      s === "trying"
        ? now - ms(a.startedAt)
        : s === "failed" || s === "answered"
          ? Number(a.duration)
          : 0;
    return Number.isFinite(t) ? Math.max(0, t) : 0;
  };

  const tryingAt = attempts.findIndex((a) => statusOf(a) === "trying");
  const answeredAt = attempts.findIndex((a) => statusOf(a) === "answered");
  const tried = attempts.filter(ran);
  const allFailed =
    attempts.length > 0 &&
    attempts.every((a) => ["failed", "skipped"].includes(statusOf(a))) &&
    attempts.some((a) => statusOf(a) === "failed");
  const time = tried.reduce((n, a) => n + took(a), 0);
  const costOf = (a: FallbackAttempt) =>
    typeof a.cost === "number" && Number.isFinite(a.cost) ? Math.max(0, a.cost) : 0;
  const spent = tried.reduce((n, a) => n + costOf(a), 0);
  const winner = answeredAt >= 0 ? attempts[answeredAt] : undefined;
  const state = winner ? "answered" : allFailed ? "failed" : tryingAt >= 0 ? "trying" : "waiting";

  const n = Math.max(1, attempts.length);
  const height = n * ROW + (n - 1) * GAP;
  const mid = height / 2;
  const rowY = (i: number) => i * (ROW + GAP) + ROW / 2;

  const lineOf = (a: FallbackAttempt, i: number) => {
    const s = statusOf(a);
    if (s === "trying") return "Trying…";
    if (s === "failed") return a.reason || "Failed";
    if (s === "answered") return a.note ? `Answered · ${a.note}` : "Answered";
    if (s === "skipped") return "Not needed";
    return i === tried.length && state === "trying" ? "Up next" : "Waiting";
  };

  const inLinks = (shape: (y: number) => string, size: number, vertical?: boolean) =>
    attempts.map((a, i) => {
      const s = statusOf(a);
      const d = shape(rowY(i));
      return (
        <g key={i}>
          <path className={linkPathClass(s)} data-status={s} d={d} key={s} pathLength={1} />
          {s === "trying" && (
            <Light
              id={`${uid}-${vertical ? "t" : "w"}${i}`}
              d={d}
              size={size}
              vertical={vertical}
            />
          )}
        </g>
      );
    });

  const isWaitingEnd = state === "waiting" || state === "trying";

  return (
    <div
      data-slot="fallback-chain"
      className={cn(
        "@container relative box-border w-full max-w-[740px] font-sans text-[13px] leading-5 font-normal text-start text-muted-foreground antialiased [&_b]:font-medium [&_svg]:block [&_svg]:flex-none",
        className,
      )}
    >
      <header
        data-slot="fallback-chain-bar"
        className="mb-2.5 flex min-h-7 min-w-0 items-center gap-3 px-0.5 @max-[520px]:flex-wrap @max-[520px]:gap-y-1"
      >
        <span
          data-slot="fallback-chain-title"
          className="min-w-0 flex-1 truncate font-medium text-foreground @max-[520px]:basis-full"
          title={title}
        >
          {title}
        </span>
        <span
          data-slot="fallback-chain-summary"
          className="flex flex-none items-center gap-3 text-[12px] leading-4 whitespace-nowrap tabular-nums text-muted-foreground"
          data-state={state}
          role="status"
        >
          <span
            className={cn(
              "inline-flex items-center gap-1.5 animate-in fade-in-0 slide-in-from-bottom-1 duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] fill-mode-both before:block before:h-1.5 before:w-1.5 before:rounded-full before:transition-colors before:duration-300 before:content-[''] [&_b]:text-foreground motion-reduce:animate-none motion-reduce:before:transition-none",
              state === "waiting" && "before:bg-muted-foreground/45",
              state === "trying" &&
                "before:bg-info before:animate-[fade-half_1200ms_ease-in-out_infinite_alternate] motion-reduce:before:animate-none",
              state === "answered" && "text-success before:bg-success",
              state === "failed" && "text-destructive before:bg-destructive",
            )}
            key={state}
          >
            {state === "answered" ? (
              "Answered"
            ) : state === "failed" ? (
              "No model answered"
            ) : state === "trying" ? (
              <>
                Attempt <b key={tryingAt}>{tryingAt + 1}</b> of {attempts.length}
              </>
            ) : (
              "Waiting"
            )}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 border-s border-border ps-3 text-foreground [&_svg]:text-muted-foreground/50",
              state === "trying" && SHIMMER_INK_CLASS,
            )}
            aria-label="Time so far"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <circle cx="6" cy="6" r="4.6" stroke="currentColor" strokeWidth="1.2" />
              <path
                d="M6 3.6V6l1.6 1"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </svg>
            {secs(time)}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 border-s border-border ps-3 text-foreground",
              state === "trying" && SHIMMER_INK_CLASS,
            )}
            aria-label="Cost so far"
          >
            {usd(spent)}
          </span>
        </span>
        {state === "failed" && onRetry && (
          <button
            type="button"
            data-slot="fallback-chain-retry"
            className="h-7 flex-none cursor-pointer rounded-sm border border-border/70 bg-card px-2.5 font-medium text-foreground shadow-xs [-webkit-tap-highlight-color:transparent] transition-colors duration-150 ease-out hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none"
            onClick={onRetry}
          >
            Retry
          </button>
        )}
      </header>

      <div
        data-slot="fallback-chain-card"
        className="rounded-panel border border-border/70 bg-muted/35 shadow-xs forced-colors:border-[CanvasText]"
      >
        <div
          data-slot="fallback-chain-flow"
          className="grid grid-cols-[140px_48px_minmax(0,1fr)_48px_140px] items-center rounded-[inherit] px-4 py-[22px] [background-image:radial-gradient(circle,color-mix(in_srgb,var(--foreground)_7%,transparent)_0.9px,transparent_1.1px)] [background-size:12px_12px] [background-position:6px_6px] @max-[520px]:grid-cols-[44px_minmax(0,1fr)] @max-[520px]:py-4 @max-[520px]:ps-3.5 @max-[520px]:pe-3"
        >
          <div
            data-slot="fallback-chain-node-from"
            className={cn(
              "relative z-[1] flex h-[52px] min-w-0 items-center gap-2 rounded-lg border border-border/70 bg-card px-2 py-0 shadow-xs transition-[background-color,box-shadow] duration-400 ease-out @max-[520px]:col-span-full @max-[520px]:mb-3 @max-[520px]:min-w-[150px] @max-[520px]:justify-self-start forced-colors:border-[CanvasText] motion-reduce:transition-none",
              HOVER_REVEAL,
            )}
            tabIndex={0}
            aria-describedby={`${uid}-req`}
          >
            <span className="grid h-6 w-6 flex-none place-items-center rounded-[7px] bg-info-soft text-info transition-[background-color,color] duration-400 ease-out motion-reduce:transition-none">
              <RouteIcon />
            </span>
            <span className="grid min-w-0">
              <span className="truncate text-[12.5px] leading-[17px] font-medium text-foreground transition-colors duration-400 ease-out motion-reduce:transition-none">
                Request
              </span>
              {route && (
                <span
                  className="truncate font-mono text-[10px] leading-[15px] tracking-[-0.1px] tabular-nums text-muted-foreground"
                  title={route}
                >
                  {route}
                </span>
              )}
            </span>
            <Pop
              id={`${uid}-req`}
              place="start"
              logo={request?.logo ?? <RouteIcon />}
              title={request?.name ?? "Request"}
              sub={route}
              quote={request?.text}
              rows={[
                ...(request?.details ?? []),
                {
                  label: "Tried so far",
                  value: `${tried.length.toLocaleString("en-US")} of ${attempts.length.toLocaleString("en-US")}`,
                },
              ]}
            />
          </div>

          <svg
            className="overflow-visible @max-[520px]:hidden"
            width={LINK}
            height={height}
            viewBox={`0 0 ${LINK} ${height}`}
            aria-hidden="true"
          >
            {inLinks((y) => curve(mid, y, LINK), LINK)}
          </svg>
          <svg
            className="hidden overflow-visible @max-[520px]:-mt-3 @max-[520px]:block @max-[520px]:self-start"
            width="44"
            height={height}
            viewBox={`0 0 44 ${height}`}
            aria-hidden="true"
          >
            {inLinks((y) => branch(y, 20), height, true)}
          </svg>

          <ol
            ref={models}
            data-slot="fallback-chain-models"
            className="m-0 grid min-w-0 list-none gap-[10px] p-0 [grid-auto-rows:60px]"
            aria-label="Models, in the order they're tried"
          >
            {attempts.length === 0 && (
              <li className="grid h-[60px] place-items-center text-[12px] text-muted-foreground">
                No models in this chain
              </li>
            )}
            {attempts.map((a, i) => {
              const s = statusOf(a);
              const share = Math.min(1, took(a) / limitOf(a));
              const filled = Math.round(share * blocks);
              const isInactive = s === "waiting" || s === "skipped";
              return (
                <li
                  key={i}
                  data-slot="fallback-chain-model"
                  className={cn(
                    "relative grid min-w-0 grid-cols-[26px_minmax(0,1fr)_auto] grid-rows-[auto_auto] content-center items-center gap-x-2.5 gap-y-[7px] rounded-lg border border-border/70 bg-card py-0 pe-3 ps-2.5 shadow-xs transition-[box-shadow,opacity] duration-400 ease-out forced-colors:border-[CanvasText] motion-reduce:transition-none",
                    HOVER_REVEAL,
                    s === "trying" &&
                      "border-transparent shadow-[0_0_0_1px_color-mix(in_srgb,var(--info)_45%,transparent),0_0_0_4px_var(--info-soft),var(--shadow-xs)]",
                    s === "answered" &&
                      "border-transparent shadow-[0_0_0_1px_color-mix(in_srgb,var(--success)_45%,transparent),0_0_0_4px_var(--success-soft),var(--shadow-xs)]",
                    s === "skipped" && "[&>:not([data-slot=fallback-chain-pop])]:opacity-50",
                  )}
                  data-status={s}
                  tabIndex={0}
                  aria-describedby={`${uid}-m${i}`}
                >
                  <span
                    className={cn(
                      "relative row-span-2 grid h-[26px] w-[26px] place-items-center rounded-[7px] bg-muted text-[10px] font-medium tracking-[0.3px] text-muted-foreground transition-opacity duration-400 ease-out has-[>[data-logo]]:border has-[>[data-logo]]:border-border/70 has-[>[data-logo]]:bg-card has-[>[data-logo]]:shadow-xs motion-reduce:transition-none",
                      s === "waiting" && "opacity-60",
                    )}
                  >
                    <Mark logo={a.logo} model={a.model} />
                    <span
                      className={cn(
                        "absolute -right-[5px] -bottom-1 grid h-[13px] min-w-[13px] place-items-center rounded-[7px] px-[3px] text-[8.5px] leading-[13px] font-medium tabular-nums transition-[background-color,color] duration-300 ease-out motion-reduce:transition-none",
                        s === "trying"
                          ? "bg-info text-info-foreground shadow-none"
                          : s === "failed"
                            ? "bg-destructive text-destructive-foreground shadow-none"
                            : s === "answered"
                              ? "bg-success text-success-foreground shadow-none"
                              : "border border-border/70 bg-card text-muted-foreground shadow-xs",
                      )}
                    >
                      {i + 1}
                    </span>
                  </span>
                  <span className="grid min-w-0">
                    <span className="flex min-w-0 items-baseline gap-1.5">
                      <span
                        className={cn(
                          "min-w-0 flex-[0_1_auto] truncate text-[12.5px] leading-[17px] font-medium text-foreground transition-opacity duration-400 ease-out motion-reduce:transition-none",
                          s === "waiting" && "opacity-60",
                        )}
                        title={a.model}
                      >
                        {a.model}
                      </span>
                      {a.provider && (
                        <span className="min-w-0 flex-[0_1000_auto] truncate text-[11px] leading-4 text-muted-foreground/60 @max-[680px]:hidden">
                          {a.provider}
                        </span>
                      )}
                    </span>
                    <span
                      className={cn(
                        "min-w-0 truncate text-[11.5px] leading-4 animate-in fade-in-0 slide-in-from-bottom-1 duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] fill-mode-both motion-reduce:animate-none",
                        s === "trying"
                          ? "text-info"
                          : s === "failed"
                            ? "text-destructive"
                            : s === "answered"
                              ? "text-success"
                              : "text-muted-foreground",
                      )}
                      key={s}
                      title={lineOf(a, i)}
                    >
                      {lineOf(a, i)}
                    </span>
                  </span>
                  <span className="grid justify-items-end text-[11.5px] leading-4 whitespace-nowrap tabular-nums text-muted-foreground">
                    <span
                      className={cn(
                        "leading-[17px]",
                        isInactive ? "text-muted-foreground/50" : "text-foreground",
                        s === "trying" && SHIMMER_INK_CLASS,
                      )}
                    >
                      {ran(a) ? secs(took(a)) : "–"}
                    </span>
                    <span className={cn(s === "trying" && SHIMMER_MUTED_CLASS)}>
                      {ran(a) ? usd(costOf(a)) : ""}
                    </span>
                  </span>
                  <span
                    data-slot="fallback-chain-blocks"
                    className="col-[2/4] flex min-w-0 justify-between gap-0.5 overflow-hidden"
                    aria-hidden="true"
                  >
                    {Array.from({ length: blocks }, (_, k) => {
                      const on = k < filled;
                      const head = s === "trying" && k === filled - 1;
                      return (
                        <i
                          key={k}
                          data-on={on || undefined}
                          data-head={head || undefined}
                          className={cn(
                            "block h-[5px] w-[5px] flex-none rounded-[1.25px] bg-muted transition-[background-color,opacity] duration-200 ease-out motion-reduce:transition-none",
                            isInactive && "opacity-55",
                            on && s === "trying" && "bg-info opacity-70",
                            on && s === "failed" && "bg-destructive/50",
                            on && s === "answered" && "bg-success/55",
                            head &&
                              "animate-[fade-half_700ms_ease-in-out_infinite_alternate] motion-reduce:animate-none",
                          )}
                        />
                      );
                    })}
                  </span>
                  <Pop
                    id={`${uid}-m${i}`}
                    place={i < n / 2 ? "below" : "above"}
                    logo={a.providerLogo ?? a.logo}
                    title={a.provider ?? a.model}
                    sub={a.region}
                    badge={STATUS_LABEL[s]}
                    tone={s}
                    rows={[
                      { label: "Model", value: a.model },
                      {
                        label: "Time",
                        value: ran(a)
                          ? `${secs(took(a))} of ${secs(limitOf(a))}`
                          : `up to ${secs(limitOf(a))}`,
                      },
                      ...(ran(a) ? [{ label: "Cost", value: usd(costOf(a)) }] : []),
                      ...(Array.isArray(a.details) ? a.details.filter(Boolean) : []),
                      ...(s === "failed"
                        ? [
                            {
                              label: "Why",
                              value: (
                                <span className="text-destructive">{a.reason || "Failed"}</span>
                              ),
                            },
                          ]
                        : []),
                    ]}
                  />
                </li>
              );
            })}
          </ol>

          <svg
            className="overflow-visible @max-[520px]:hidden"
            width={LINK}
            height={height}
            viewBox={`0 0 ${LINK} ${height}`}
            aria-hidden="true"
          >
            {attempts.map((_, i) => {
              const outStatus = i === answeredAt ? "answered" : "idle";
              return (
                <path
                  key={`${i}-${i === answeredAt}`}
                  className={linkPathClass(outStatus, true)}
                  data-status={outStatus}
                  d={curve(rowY(i), mid, LINK)}
                  pathLength={1}
                />
              );
            })}
          </svg>

          <div
            data-slot="fallback-chain-node-to"
            className={cn(
              "relative z-[1] flex h-[52px] min-w-0 items-center gap-2 rounded-lg border border-border/70 px-2 py-0 shadow-xs transition-[background-color,box-shadow] duration-400 ease-out @max-[520px]:hidden forced-colors:border-[CanvasText] motion-reduce:transition-none",
              HOVER_REVEAL,
              isWaitingEnd ? "bg-muted/75" : "bg-card",
              state === "answered" &&
                "border-transparent shadow-[0_0_0_1px_color-mix(in_srgb,var(--success)_45%,transparent),0_0_0_4px_var(--success-soft),var(--shadow-xs)] delay-500",
              state === "failed" &&
                "border-transparent shadow-[0_0_0_1px_color-mix(in_srgb,var(--destructive)_45%,transparent),var(--shadow-xs)]",
            )}
            data-state={state}
            tabIndex={0}
            aria-describedby={`${uid}-res`}
          >
            <span
              className={cn(
                "grid h-6 w-6 flex-none place-items-center rounded-[7px] transition-[background-color,color] duration-400 ease-out motion-reduce:transition-none",
                isWaitingEnd &&
                  "border border-border/70 bg-card text-muted-foreground/50 shadow-xs",
                state === "answered" && "bg-success-soft text-success delay-500",
                state === "failed" && "bg-destructive-soft text-destructive",
              )}
            >
              <ReplyIcon filled={state === "answered"} />
            </span>
            <span className="grid min-w-0">
              <span
                className={cn(
                  "truncate text-[12.5px] leading-[17px] font-medium transition-colors duration-400 ease-out motion-reduce:transition-none",
                  isWaitingEnd ? "text-muted-foreground" : "text-foreground",
                )}
              >
                {state === "failed" ? "No answer" : "Response"}
              </span>
              {(() => {
                const sub =
                  state === "answered"
                    ? winner?.note || winner?.model
                    : state === "failed"
                      ? `${attempts.filter((a) => statusOf(a) === "failed").length.toLocaleString("en-US")} failed`
                      : "Waiting…";
                return (
                  <span
                    className={cn(
                      "truncate text-[11px] leading-[15px] tabular-nums animate-in fade-in-0 slide-in-from-bottom-1 duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] fill-mode-both motion-reduce:animate-none",
                      state === "answered"
                        ? "text-success"
                        : state === "failed"
                          ? "text-destructive"
                          : "text-muted-foreground",
                    )}
                    key={state}
                    title={sub}
                  >
                    {sub}
                  </span>
                );
              })()}
            </span>
            <Pop
              id={`${uid}-res`}
              place="end"
              logo={response?.logo ?? <ReplyIcon filled={state === "answered"} />}
              title={response?.name ?? "Response"}
              sub={
                state === "answered"
                  ? `from ${winner?.model}`
                  : state === "failed"
                    ? "No model answered"
                    : "Waiting for an answer"
              }
              badge={state === "answered" ? "Delivered" : state === "failed" ? "Failed" : "Pending"}
              tone={state === "answered" ? "answered" : state === "failed" ? "failed" : "waiting"}
              quote={state === "answered" ? response?.text : undefined}
              rows={[
                { label: "Total time", value: secs(time) },
                { label: "Total cost", value: usd(spent) },
                {
                  label: "Attempts",
                  value: `${tried.length.toLocaleString("en-US")} of ${attempts.length.toLocaleString("en-US")}`,
                },
                ...(state === "answered" ? (response?.details ?? []) : []),
              ]}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
