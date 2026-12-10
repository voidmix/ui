"use client";

import { formatElapsed as took } from "../internal/duration";
import { formatCount as num } from "../internal/values";
import { cva } from "class-variance-authority";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { getEventTarget } from "../lib/dom";
import { cancelMotionFrame, scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { SmallCloseIcon as CloseIcon } from "../internal/inline-icons";

/*
 * Agent Loop – a run of agents working in steps, in a single self-contained file.
 *   · every step is a card in one row – Plan, Build, QA, Review, Security – with the agent's pixel mark, its
 *     model's logo, its status, a line on what it did, the time and the tokens
 *   · the running step takes a soft wash of the agent's blue and fills a progress bar with a glowing leading edge
 *   · every time the run went back – QA back to Build – is an arc underneath with a count
 *   · short blue sparks run along the lines the run has taken, fading from the head to the tail; when the run goes
 *     back, one runs back along that arc at once and its count rolls up
 *   · under the row sit the run's artifacts – browser screenshots and logs – each tied to the step that made it
 * Point at a step and its loops and artifacts come forward; click a step, a count or an artifact and its card opens.
 * Short of room (a phone) the steps stack and the arcs run down the right side.
 */

export type LoopStatus = "queued" | "running" | "done" | "failed";
export type LoopStep = {
  id: string;
  label: string;
  status: LoopStatus;
  /** The agent doing it – its pixel mark comes from its id (by default the step's id) */
  agent?: {
    id?: string;
    name?: string;
    /** Its pixel mark's color – by default one per step from a quiet palette */
    color?: string;
  };
  /** The model it runs on, with the maker's logo before it */
  model?: string;
  logo?: ReactNode;
  /** One line on what it did, or is doing */
  summary?: string;
  /** Time spent on it so far, ms – all runs together */
  time?: number;
  tokens?: number;
  /** 0–1 while running; left out, the bar sweeps */
  progress?: number;
  /** The tools it works with – small overlapping tiles with their logos on the card, by name in its card */
  tools?: {
    name: string;
    logo?: ReactNode;
  }[];
};
export type LoopBack = {
  /** By default from->to */
  id?: string;
  /** The step that sent the run back … */
  from: string;
  /** … and the earlier step it went back to – the same step is a retry */
  to: string;
  /** How often the run went back this way */
  count: number;
  /** What made it go back – "tests failed", "changes requested" */
  label?: string;
  /** Why, one per time, oldest first – listed in its card */
  reasons?: string[];
};
export type LoopArtifact = {
  id: string;
  title: string;
  /** A screenshot shows an image (src) or your own preview; a log shows its last lines */
  kind: "screenshot" | "log";
  /** The step that made it */
  step?: string;
  status?: "pass" | "fail" | "pending";
  src?: string;
  preview?: ReactNode;
  /** Log lines – ones starting with ✗, FAIL or error read red, ✓, PASS or ok green */
  lines?: string[];
  /** A line under the title in its card – the viewport, the duration */
  meta?: string;
  /** Where it comes from – the browser, the CI – a small logo before its title */
  logo?: ReactNode;
};
export type ExecutionLoopProps = {
  steps: LoopStep[];
  loops?: LoopBack[];
  artifacts?: LoopArtifact[];
  title?: string;
  /** Next to the title – the repo, the branch */
  subtitle?: string;
  /** Before the subtitle – e.g. the GitHub logo for a repo */
  logo?: ReactNode;
  /** By default 1 + every time the run went back */
  iteration?: number;
  /** A step, a loop or an artifact opened – null when its card closes */
  onSelect?: (
    item:
      | {
          step: LoopStep;
        }
      | {
          loop: LoopBack;
        }
      | {
          artifact: LoopArtifact;
        }
      | null,
  ) => void;
  /** Anything else under the artifacts – open issues, actions */
  children?: ReactNode;
  /** Formats a time – 12s, 2m 05s by default */
  formatTime?: (ms: number) => string;
  className?: string;
};

/* ---------- Helpers ---------- */

type SparkLine = {
  id: string;
  w: number;
};
type Box = {
  s: LoopStep;
  i: number;
  x: number;
  y: number;
  w: number;
};
type Arc = {
  l: LoopBack;
  id: string;
  from: Box;
  to: Box;
  d: string;
  head: string;
  chip: [number, number];
  room: number;
};
type Link = {
  i: number;
  head: string;
};

const ok = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/** Tokens short – 840, 48K, 1.2M */
const tok = (n: number) =>
  n >= 1000
    ? new Intl.NumberFormat("en", {
        notation: "compact",
        maximumFractionDigits: n >= 10_000 ? 0 : 1,
      }).format(Math.max(0, n))
    : num(n);
const lid = (l: LoopBack) => l.id ?? `${l.from}->${l.to}`;
const STATUS: Record<LoopStatus, string> = {
  queued: "Queued",
  running: "Running",
  done: "Done",
  failed: "Failed",
};
const tone = (line: string) =>
  /^\s*(✗|×|fail|err)/i.test(line) ? "bad" : /^\s*(✓|pass|ok\b)/i.test(line) ? "ok" : undefined;

/** One color per agent, so you can tell them apart */
const COLORS = [
  "var(--ui-violet)",
  "var(--success)",
  "var(--chart-1)",
  "var(--info)",
  "var(--ui-pink)",
  "var(--ui-teal)",
  "var(--chart-4)",
  "var(--ui-cyan)",
];

const TILE_CLASS =
  "grid size-4 flex-none place-items-center rounded-[4px] bg-card shadow-[0_0_0_0.5px_var(--border),0_1px_1px_rgb(0_0_0/0.04)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.4)] [&>img]:size-2.5 [&>svg]:size-2.5 [&>b]:text-[9px] [&>b]:leading-none [&>b]:font-medium [&>b]:text-muted-foreground forced-colors:border forced-colors:border-[CanvasText]";

const headerBadgeVariants = cva(
  "inline-flex h-5 min-w-0 flex-[0_1_auto] items-center gap-[5px] overflow-hidden rounded-[5px] px-[7px] py-0 font-medium whitespace-nowrap text-ellipsis forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      state: {
        active: "bg-info-soft text-info",
        done: "bg-success-soft text-success",
        failed: "bg-destructive-soft text-destructive",
        paused: "bg-foreground/[0.045] dark:bg-foreground/[0.08] text-muted-foreground",
        idle: "bg-foreground/[0.045] dark:bg-foreground/[0.08] text-muted-foreground",
      },
    },
    defaultVariants: {
      state: "idle",
    },
  },
);

const stepCardVariants = cva(
  "@container/step absolute z-2 grid h-[92px] cursor-pointer grid-rows-[20px_18px_18px] content-start gap-1 overflow-hidden rounded-lg border-0 px-3 pt-[11px] pb-0 text-left font-inherit tracking-inherit text-card-foreground transition-[box-shadow,opacity,background-color] duration-200 hover:shadow-[0_0_0_0.5px_var(--input),0_1px_1px_-1px_rgb(0_0_0/0.12),0_2px_4px_0_rgb(0_0_0/0.06)] dark:hover:shadow-[0_0_0_0.5px_rgb(255_255_255/0.2),0_1px_3px_rgb(0_0_0/0.5)] aria-[expanded=true]:shadow-[0_0_0_0.5px_var(--input),0_1px_1px_-1px_rgb(0_0_0/0.12),0_2px_4px_0_rgb(0_0_0/0.06)] dark:aria-[expanded=true]:shadow-[0_0_0_0.5px_rgb(255_255_255/0.2),0_1px_3px_rgb(0_0_0/0.5)] data-[dim]:opacity-45 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      status: {
        queued:
          "bg-foreground/[0.025] dark:bg-foreground/[0.04] shadow-[0_0_0_0.5px_var(--border)]",
        running:
          "bg-[radial-gradient(90%_130%_at_0%_0%,color-mix(in_srgb,var(--info)_14%,transparent),transparent_70%),radial-gradient(70%_120%_at_100%_100%,color-mix(in_srgb,var(--info)_8%,transparent),transparent_70%)] bg-card shadow-[0_0_0_0.5px_var(--input),0_1px_1px_-1px_rgb(0_0_0/0.12),0_2px_4px_0_rgb(0_0_0/0.06)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.18),0_1px_3px_rgb(0_0_0/0.5)] after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:bg-[linear-gradient(100deg,transparent_30%,color-mix(in_srgb,var(--info)_11%,transparent)_50%,transparent_70%)] after:bg-[length:250%_100%] after:content-[''] motion-safe:after:[animation:shimmer-sweep_1.8s_ease-in-out_infinite]",
        done: "bg-card shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_rgb(0_0_0/0.4)]",
        failed: "bg-card shadow-[0_0_0_1px_color-mix(in_srgb,var(--destructive)_50%,transparent)]",
      },
    },
  },
);

const statusTagVariants = cva(
  "flex-none rounded-[5px] px-1.5 py-0 text-[11px] leading-[18px] font-medium whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      status: {
        running: "bg-info-soft text-info",
        done: "bg-success-soft text-success",
        failed: "bg-destructive-soft text-destructive",
        queued: "bg-transparent text-muted-foreground ring-1 ring-inset ring-border",
      },
    },
  },
);

function Mark({
  id,
  busy,
  color,
  compact,
  dim,
}: {
  id: string;
  busy?: boolean;
  color?: string;
  compact?: boolean;
  dim?: boolean;
}) {
  return (
    <span
      data-slot="agent-loop-mark"
      className={cn(
        "grid flex-none place-content-center [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px]",
        compact ? "size-3.5 gap-px" : "size-4 gap-[1.5px]",
        dim && "opacity-45",
      )}
      data-busy={busy ? "" : undefined}
      aria-hidden="true"
      style={
        color
          ? ({
              "--alpc-mark": color,
            } as CSSProperties)
          : undefined
      }
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          className={cn(
            "rounded-[0.75px] [background:var(--alpc-mark,var(--info))]",
            on ? "opacity-100" : busy ? "opacity-[0.16]" : "opacity-0",
            busy && "motion-safe:[animation:blink_1.2s_ease-in-out_infinite_both]",
          )}
          data-on={on ? "" : undefined}
          style={{
            animationDelay: `${WAVE[i]}ms`,
          }}
        />
      ))}
    </span>
  );
}

/* Icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com), redrawn at 12px */

const ArrowIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M5 12h14m-5-5 5 5-5 5"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** A step's status, quiet and grey: a dashed ring waiting, a check done, a cross failed – running has its bar */
const StatusIcon = ({ status }: { status: LoopStatus }) =>
  status === "running" ? null : (
    <svg
      data-slot="agent-loop-status-icon"
      className={cn(
        "ml-auto box-content flex-none pl-0.5",
        status === "queued"
          ? "text-muted-foreground/55"
          : status === "failed"
            ? "text-destructive"
            : "text-muted-foreground",
      )}
      data-status={status}
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      {status === "queued" ? (
        <circle
          cx="12"
          cy="12"
          r="9"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="3.5 3.2"
        />
      ) : (
        <>
          <circle cx="12" cy="12" r="10" fill="currentColor" />
          <path
            d={status === "done" ? "M7.5 12.5l3 3 6-6.5" : "M9 9l6 6M15 9l-6 6"}
            stroke="var(--card)"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );

/* ---------- Sparks along the lines ---------- */

const POOL = 4;
const TAIL = 46;
function Sparks({
  svg,
  lines,
  burst,
}: {
  svg: {
    current: SVGSVGElement | null;
  };
  lines: SparkLine[];
  burst: {
    id: string;
    n: number;
  } | null;
}) {
  const uid = "alpc-sp" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const paths = useRef<(SVGPathElement | null)[]>([]);
  const grads = useRef<(SVGLinearGradientElement | null)[]>([]);
  const linesRef = useRef(lines);
  linesRef.current = lines;
  // The last slot is kept for the spark that answers the run going back
  const sparks = useRef(
    Array.from(
      {
        length: POOL + 1,
      },
      () => ({
        id: "",
        start: Infinity,
        dur: 1000,
      }),
    ),
  ).current;
  useEffect(() => {
    if (!burst) return;
    sparks[POOL] = {
      id: burst.id,
      start: performance.now(),
      dur: 0,
    };
  }, [burst, sparks]);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const pick = () => {
      const list = linesRef.current;
      const total = list.reduce((n, l) => n + l.w, 0);
      let r = Math.random() * total;
      return list.find((l) => (r -= l.w) < 0)?.id ?? "";
    };
    const now0 = performance.now();
    sparks.forEach(
      (sp, k) =>
        k < POOL &&
        Object.assign(sp, {
          id: "",
          start: now0 + 400 + Math.random() * 2400,
        }),
    );
    let frame = 0;
    const tick = (now: number) => {
      sparks.forEach((sp, k) => {
        const path = paths.current[k];
        const grad = grads.current[k];
        if (!path || !grad) return;
        if (now < sp.start) return void (path.style.opacity = "0");
        if (!sp.id && k < POOL) sp.id = pick();
        const line = sp.id
          ? svg.current?.querySelector<SVGPathElement>(`[data-spark="${CSS.escape(sp.id)}"]`)
          : null;
        const len = line?.getTotalLength() ?? 0;
        if (!line || len < 4) {
          path.style.opacity = "0";
          if (k < POOL)
            Object.assign(sp, {
              id: "",
              start: now + 600 + Math.random() * 1200,
            });
          else sp.start = Infinity;
          return;
        }
        // Its speed follows the length of the line – 0.7 to 1.5 s
        if (!sp.dur) sp.dur = Math.max(700, Math.min(1500, len * 4));
        const p = (now - sp.start) / sp.dur;
        if (p >= 1) {
          path.style.opacity = "0";
          if (k < POOL)
            Object.assign(sp, {
              id: "",
              start: now + 500 + Math.random() * 2000,
              dur: 0,
            });
          else sp.start = Infinity;
          return;
        }
        const tail = Math.min(TAIL, len * 0.6);
        const run = p * (len + tail);
        const head = Math.min(len, run);
        const from = Math.max(0, Math.min(len, run - tail));
        if (head - from < 0.5) return void (path.style.opacity = "0");
        const pts = Array.from(
          {
            length: 10,
          },
          (_, j) => line.getPointAtLength(from + ((head - from) * j) / 9),
        );
        path.setAttribute(
          "d",
          "M" + pts.map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(" L"),
        );
        const a = pts[0];
        const z = pts[pts.length - 1];
        grad.setAttribute("x1", a.x.toFixed(1));
        grad.setAttribute("y1", a.y.toFixed(1));
        grad.setAttribute("x2", z.x.toFixed(1));
        grad.setAttribute("y2", z.y.toFixed(1));
        path.style.opacity = String(Math.max(0, Math.min(1, p / 0.08, (1 - p) / 0.1)));
      });
      frame = scheduleMotionFrame(tick);
    };
    frame = scheduleMotionFrame(tick);
    return () => cancelMotionFrame(frame);
  }, [svg, sparks]);
  return (
    <g data-slot="agent-loop-sparks" className="motion-reduce:hidden">
      <defs>
        {sparks.map((_, k) => (
          <linearGradient
            key={k}
            id={`${uid}-${k}`}
            gradientUnits="userSpaceOnUse"
            ref={(el) => void (grads.current[k] = el)}
          >
            <stop
              offset="0"
              style={{
                stopColor: "var(--info)",
                stopOpacity: 0,
              }}
            />
            <stop
              offset="1"
              style={{
                stopColor: "var(--info)",
                stopOpacity: 1,
              }}
            />
          </linearGradient>
        ))}
      </defs>
      {sparks.map((_, k) => (
        <path
          key={k}
          className="fill-none [stroke-width:2] [stroke-linecap:round] [stroke-linejoin:round]"
          stroke={`url(#${uid}-${k})`}
          ref={(el) => void (paths.current[k] = el)}
          style={{
            opacity: 0,
          }}
        />
      ))}
    </g>
  );
}

/* ---------- The card: in the top layer, so no edge cuts it ---------- */

function Card({
  anchor,
  bounds,
  label,
  focusIn,
  wide,
  onClose,
  children,
}: {
  anchor: HTMLElement;
  bounds: {
    current: HTMLElement | null;
  };
  label: string;
  focusIn?: boolean;
  wide?: boolean;
  onClose: (back?: boolean) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusIn)
      ref.current?.querySelector<HTMLElement>('[data-slot="agent-loop-card-close"]')?.focus();
  }, [focusIn]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    try {
      el.showPopover?.();
    } catch {
      /* already open */
    }
    const put = () => {
      const a = anchor.getBoundingClientRect();
      const box = (bounds.current ?? document.body).getBoundingClientRect();
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const lo = Math.max(8, box.left);
      const hi = Math.min(window.innerWidth - 8, box.right);
      const left = Math.min(Math.max(a.left + a.width / 2 - w / 2, lo), Math.max(lo, hi - w));
      let top = a.bottom + 8;
      let side = "below";
      if (top + h > window.innerHeight - 8 && a.top - 8 - h > 8) {
        top = a.top - 8 - h;
        side = "above";
      }
      el.style.left = `${Math.round(left)}px`;
      el.style.top = `${Math.round(top)}px`;
      el.dataset.side = side;
    };
    put();
    const ro = new ResizeObserver(put);
    ro.observe(el);
    window.addEventListener("scroll", put, true);
    window.addEventListener("resize", put);
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", put, true);
      window.removeEventListener("resize", put);
      try {
        el.hidePopover?.();
      } catch {
        /* already closed */
      }
    };
  }, [anchor, bounds]);
  // A click anywhere else closes it – a step, a count or an artifact opens its own; Esc closes it from anywhere
  useEffect(() => {
    const down = (e: PointerEvent) => {
      const t = getEventTarget(e) as Element;
      if (
        ref.current?.contains(t) ||
        anchor.contains(t) ||
        t.closest?.(
          '[data-slot="agent-loop-step"], [data-slot="agent-loop-count"], [data-slot="agent-loop-art"]',
        )
      )
        return;
      onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(true);
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [anchor, onClose]);
  return (
    <div
      ref={ref}
      popover="manual"
      role="dialog"
      aria-label={label}
      data-slot="agent-loop-card"
      className={cn(
        "fixed inset-auto m-0 grid gap-2 overflow-visible rounded-md border-0 bg-popover px-2.5 pt-2.5 pb-[11px] text-left font-sans text-[12px] leading-4 tracking-[-0.15px] text-muted-foreground shadow-[0_0_0_0.5px_var(--border),0_12px_28px_-10px_rgb(0_0_0/0.18),0_1px_2px_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_12px_28px_-10px_rgb(0_0_0/0.6)] antialiased [&:not(:popover-open)]:hidden [&_p]:m-0 [&_svg]:block [&_svg]:flex-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 data-[side=below]:motion-safe:slide-in-from-top-1 data-[side=above]:motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]",
        wide ? "w-[min(360px,calc(100vw-24px))]" : "w-[min(264px,calc(100vw-24px))]",
      )}
      data-wide={wide ? "" : undefined}
    >
      {children}
    </div>
  );
}

/* An artifact's picture – the screenshot, or the log's last lines */
function Thumb({
  a,
  lines = 6,
  inCard = false,
}: {
  a: LoopArtifact;
  lines?: number;
  inCard?: boolean;
}) {
  if (a.status === "pending")
    return (
      <span
        data-slot="agent-loop-thumb"
        className={cn(
          "relative block aspect-[16/10] w-full overflow-hidden rounded-md bg-foreground/[0.03] dark:bg-foreground/[0.05] shadow-[0_0_0_0.5px_var(--border)] bg-[linear-gradient(100deg,transparent_30%,color-mix(in_srgb,var(--foreground)_5%,transparent)_50%,transparent_70%)] bg-[length:250%_100%] motion-safe:[animation:shimmer-sweep_1.6s_ease-in-out_infinite]",
          inCard && "mt-0.5",
        )}
        data-pending=""
        aria-hidden="true"
      />
    );
  if (a.kind === "log")
    return (
      <span
        data-slot="agent-loop-thumb"
        className={cn(
          "relative flex w-full overflow-hidden rounded-md bg-foreground/[0.03] dark:bg-foreground/[0.05] px-3 pt-3 pb-0 shadow-[0_0_0_0.5px_var(--border)]",
          inCard ? "mt-0.5 aspect-auto max-h-[240px]" : "aspect-[16/10]",
        )}
        aria-hidden="true"
      >
        <span
          data-slot="agent-loop-log"
          className={cn(
            "flex min-w-0 flex-1 flex-col gap-px rounded-t-[6px] bg-card px-2 py-[7px] font-mono tracking-normal shadow-[0_0_0_0.5px_var(--border),0_1px_2px_rgb(0_0_0/0.04)]",
            inCard
              ? "justify-start text-[11px] leading-4 text-card-foreground/80"
              : "justify-end text-[8.5px] leading-3 text-muted-foreground",
          )}
        >
          {(a.lines ?? []).slice(-lines).map((l, i) => {
            const t = tone(l);
            return (
              <span
                key={i}
                className={cn(
                  "overflow-hidden whitespace-pre text-ellipsis",
                  inCard && t === "bad" && "text-destructive",
                  inCard && t === "ok" && "text-success",
                )}
                data-tone={t}
                dir="auto"
              >
                {l || " "}
              </span>
            );
          })}
        </span>
      </span>
    );
  return (
    <span
      data-slot="agent-loop-thumb"
      className={cn(
        "relative block aspect-[16/10] w-full overflow-hidden rounded-md bg-foreground/[0.03] dark:bg-foreground/[0.05] shadow-[0_0_0_0.5px_var(--border)] [&>img]:block [&>img]:size-full [&>img]:object-cover [&>img]:object-top",
        inCard && "mt-0.5",
      )}
      aria-hidden="true"
    >
      {a.src ? <img src={a.src} alt="" loading="lazy" /> : a.preview}
    </span>
  );
}

/* ---------- The loop ---------- */

/* Geometry, px */
const NODE_H = 92;
const GAP = 18;
const MIN_W = 124;
const MAX_W = 260;
const LEVEL = 26;
/** Room around the cards inside the track – for their edges, shadows and focus rings */
const PAD = 6;
/** Room between a card and the lines that leave or reach it */
const EDGE = 6;
/** Narrower than this, the steps stack */
const STACK = 560;

export function ExecutionLoop({
  steps,
  loops = [],
  artifacts = [],
  title = "Agent loop",
  subtitle,
  logo,
  iteration,
  onSelect,
  children,
  formatTime = took,
  className,
}: ExecutionLoopProps) {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    // The track pads the cards on every side so their edges, shadows and focus rings are never cut
    const ro = new ResizeObserver(() => setW(el.clientWidth - 2 * PAD));
    ro.observe(el);
    setW(el.clientWidth - 2 * PAD);
    return () => ro.disconnect();
  }, []);
  const layout = useMemo(() => {
    const seen = new Set<string>();
    const list = steps.filter((s) => !seen.has(s.id) && seen.add(s.id));
    const at = new Map(list.map((s, i) => [s.id, i]));
    // Only loops back to an earlier step (or the same one), once each – the shorter ones inside, so they don't cross
    const ids = new Set<string>();
    const shown = loops
      .filter(
        (l) =>
          at.has(l.from) &&
          at.has(l.to) &&
          at.get(l.to)! <= at.get(l.from)! &&
          !ids.has(lid(l)) &&
          ids.add(lid(l)),
      )
      .sort(
        (p, q) =>
          at.get(p.from)! - at.get(p.to)! - (at.get(q.from)! - at.get(q.to)!) ||
          at.get(p.to)! - at.get(q.to)!,
      );
    const n = list.length;
    const L = shown.length;
    const room = w || 900;
    const stacked = room < STACK;
    const r = 5;
    let boxes: Box[];
    let width: number;
    let height: number;
    let arcs: Arc[];
    let links: Link[];
    if (!stacked) {
      // One row: the cards share the width; short of room it scales down to fit
      // Short of room the gaps narrow first, down to 14px
      const gap = n > 1 ? Math.max(14, Math.min(GAP, (room - n * MIN_W) / (n - 1))) : GAP;
      const nodeW = n ? Math.max(MIN_W, Math.min(MAX_W, (room - (n - 1) * gap) / n)) : 0;
      boxes = list.map((s, i) => ({
        s,
        i,
        x: i * (nodeW + gap),
        y: 0,
        w: nodeW,
      }));
      width = n ? n * nodeW + (n - 1) * gap : 0;
      // Between two cards just an arrowhead, in the middle of the gap
      links = boxes.slice(1).map((b, k) => {
        const x = (boxes[k].x + nodeW + b.x) / 2;
        const y = NODE_H / 2;
        return {
          i: k,
          head: `M${x - 2.5} ${y - 4}L${x + 3} ${y}L${x - 2.5} ${y + 4}Z`,
        };
      });
      // Underneath: down from the step that sent it back, along, up into the step it went back to
      arcs = shown.map((l, k) => {
        const a = boxes[at.get(l.from)!];
        const b = boxes[at.get(l.to)!];
        const outs = shown.filter((o) => o.from === l.from);
        const ins = shown.filter((o) => o.to === l.to);
        const sx = a.x + nodeW / 2 + 14 + outs.indexOf(l) * 10;
        const ex = b.x + nodeW / 2 - 14 - ins.indexOf(l) * 10;
        const y = NODE_H + EDGE;
        const ly = NODE_H + 30 + k * LEVEL;
        return {
          l,
          id: lid(l),
          from: a,
          to: b,
          d: `M${sx} ${y}V${ly - r}Q${sx} ${ly} ${sx - r} ${ly}H${ex + r}Q${ex} ${ly} ${ex} ${ly - r}V${y + 6}`,
          head: `M${ex - 3.5} ${y + 6}L${ex} ${y}L${ex + 3.5} ${y + 6}Z`,
          chip: [(sx + ex) / 2, ly],
          room: Math.max(0, sx - ex - 16),
        };
      });
      height = NODE_H + (L ? 30 + (L - 1) * LEVEL + 14 : 2);
    } else {
      // Stacked: the cards one under the other, the arcs down the right side
      const side = L ? 32 + (L - 1) * 22 + 22 : 0;
      const nodeW = Math.max(160, room - side);
      const G = 22;
      boxes = list.map((s, i) => ({
        s,
        i,
        x: 0,
        y: i * (NODE_H + G),
        w: nodeW,
      }));
      width = nodeW + side;
      links = boxes.slice(1).map((b, k) => {
        const x = 28;
        const y = (boxes[k].y + NODE_H + b.y) / 2;
        return {
          i: k,
          head: `M${x - 4} ${y - 2.5}L${x} ${y + 3}L${x + 4} ${y - 2.5}Z`,
        };
      });
      arcs = shown.map((l, k) => {
        const a = boxes[at.get(l.from)!];
        const b = boxes[at.get(l.to)!];
        const outs = shown.filter((o) => o.from === l.from);
        const ins = shown.filter((o) => o.to === l.to);
        const sy = a.y + NODE_H / 2 + 12 + outs.indexOf(l) * 9;
        const ey = b.y + NODE_H / 2 - 12 - ins.indexOf(l) * 9;
        const x = nodeW + EDGE;
        const lx = nodeW + 26 + k * 22;
        return {
          l,
          id: lid(l),
          from: a,
          to: b,
          d: `M${x} ${sy}H${lx - r}Q${lx} ${sy} ${lx} ${sy - r}V${ey + r}Q${lx} ${ey} ${lx - r} ${ey}H${x + 6}`,
          head: `M${x + 6} ${ey - 3.5}L${x} ${ey}L${x + 6} ${ey + 3.5}Z`,
          chip: [lx, (sy + ey) / 2],
          room: 0,
        };
      });
      height = n ? n * NODE_H + (n - 1) * G : 0;
    }
    const fit = !stacked && w && width > w ? w / width : 1;
    return {
      boxes,
      arcs,
      links,
      width,
      height,
      fit,
      stacked,
    };
  }, [steps, loops, w]);

  // How often each step ran: once, plus every time the run went back over it
  const runs = useMemo(() => {
    const m = new Map<string, number>();
    layout.boxes.forEach((b) => {
      const back = layout.arcs.reduce(
        (n, a) => n + (a.to.i <= b.i && b.i <= a.from.i ? Math.max(0, a.l.count) : 0),
        0,
      );
      // A step waiting to run again hasn't had that run yet
      m.set(b.s.id, b.s.status === "queued" ? back : 1 + back);
    });
    return m;
  }, [layout]);

  // Sparks run along the lines the run has taken – most often into the step at work; when the run goes back, or the
  // next step starts, one runs along that line at once
  const svg = useRef<SVGSVGElement>(null);
  const running = layout.boxes.find((b) => b.s.status === "running");
  const sparkLines = useMemo<SparkLine[]>(
    () => [
      ...layout.arcs
        .filter((a) => a.l.count > 0)
        .map((a) => ({
          id: a.id,
          w: 1,
        })),
    ],
    [layout],
  );
  const prevRun = useRef<number | undefined>(running?.i);
  const prevCounts = useRef(new Map(layout.arcs.map((a) => [a.id, a.l.count])));
  const [burst, setBurst] = useState<{
    id: string;
    n: number;
  } | null>(null);
  useEffect(() => {
    const before = prevCounts.current;
    const up = layout.arcs.find((a) => (before.get(a.id) ?? a.l.count) < a.l.count);
    if (up)
      setBurst((o) => ({
        id: up.id,
        n: (o?.n ?? 0) + 1,
      }));
    prevRun.current = running?.i;
    prevCounts.current = new Map(layout.arcs.map((a) => [a.id, a.l.count]));
  }, [layout.arcs, running]);

  // Pointing at a step brings its loops and artifacts forward; pointing at a count, its two steps
  const [hover, setHover] = useState<{
    step?: string;
    loop?: string;
  } | null>(null);
  const [open, setOpen] = useState<{
    kind: "step" | "loop" | "art";
    id: string;
    el: HTMLElement;
    kb?: boolean;
  } | null>(null);
  const close = useCallback(
    (back?: boolean) => {
      setOpen((o) => {
        if (back && o) scheduleMotionFrame(() => o.el.focus());
        if (o) onSelect?.(null);
        return null;
      });
    },
    [onSelect],
  );
  const focusStep = open?.kind === "step" ? open.id : hover?.step;
  const focusLoop =
    open?.kind === "loop"
      ? layout.arcs.find((a) => a.id === open.id)
      : hover?.loop
        ? layout.arcs.find((a) => a.id === hover.loop)
        : undefined;
  const litArc = (a: Arc) =>
    focusStep
      ? a.l.from === focusStep || a.l.to === focusStep
      : focusLoop
        ? a === focusLoop
        : false;
  const dimStep = (b: Box) =>
    focusLoop ? b.s.id !== focusLoop.l.from && b.s.id !== focusLoop.l.to : false;
  const focused = !!(focusStep || focusLoop);

  // The run as a whole
  const failed = layout.boxes.find((b) => b.s.status === "failed");
  const all = layout.boxes.length;
  const doneAll = all > 0 && layout.boxes.every((b) => b.s.status === "done");
  const state = failed
    ? "failed"
    : running
      ? "active"
      : doneAll
        ? "done"
        : layout.boxes.some((b) => b.s.status === "done")
          ? "paused"
          : "idle";
  const badge = {
    failed: `Failed · ${failed?.s.label}`,
    active: `Running · ${running?.s.label}`,
    done: "Done",
    paused: "Paused",
    idle: "Not started",
  }[state];
  const backs = layout.arcs.reduce((n, a) => n + Math.max(0, a.l.count), 0);
  const iter = ok(iteration) ? Math.max(1, Math.round(iteration)) : 1 + backs;
  const time = layout.boxes.reduce((n, b) => n + (ok(b.s.time) ? Math.max(0, b.s.time) : 0), 0);
  const tokens = layout.boxes.reduce(
    (n, b) => n + (ok(b.s.tokens) ? Math.max(0, b.s.tokens) : 0),
    0,
  );
  const stepLabel = (id?: string) => layout.boxes.find((b) => b.s.id === id)?.s.label;

  // Arrow keys move between the steps
  const stepRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const onStepKey = (e: ReactKeyboardEvent, i: number) => {
    const next = {
      ArrowRight: i + 1,
      ArrowDown: i + 1,
      ArrowLeft: i - 1,
      ArrowUp: i - 1,
      Home: 0,
      End: all - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    stepRefs.current[Math.max(0, Math.min(all - 1, next))]?.focus();
  };
  const openStep = open?.kind === "step" ? layout.boxes.find((b) => b.s.id === open.id) : undefined;
  const openArc = open?.kind === "loop" ? layout.arcs.find((a) => a.id === open.id) : undefined;
  const openArt = open?.kind === "art" ? artifacts.find((a) => a.id === open.id) : undefined;
  const toggle = (
    kind: "step" | "loop" | "art",
    id: string,
    el: HTMLElement,
    kb: boolean,
    item: Parameters<NonNullable<ExecutionLoopProps["onSelect"]>>[0],
  ) => {
    const isOpen = open?.kind === kind && open.id === id;
    setOpen(
      isOpen
        ? null
        : {
            kind,
            id,
            el,
            kb,
          },
    );
    onSelect?.(isOpen ? null : item);
  };

  return (
    <section
      ref={root}
      data-slot="agent-loop"
      className={cn(
        "relative box-border grid w-full gap-6 rounded-panel bg-card px-6 pt-[22px] pb-6 text-left font-sans text-[13px] leading-5 tracking-[-0.15px] text-muted-foreground shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_0_rgb(0_0_0/0.4)] antialiased [--alpc-edge:color-mix(in_srgb,var(--foreground)_30%,var(--card))] [--alpc-edge-never:color-mix(in_srgb,var(--foreground)_16%,var(--card))] [--alpc-edge-strong:color-mix(in_srgb,var(--foreground)_52%,var(--card))] [&_b]:font-medium [&_b]:text-foreground [&_p]:m-0 [&_svg]:block [&_svg]:flex-none forced-colors:border forced-colors:border-[CanvasText]",
        className,
      )}
      aria-label={title}
    >
      <div
        data-slot="agent-loop-head"
        className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5"
      >
        <span className="flex max-w-full min-w-[min(160px,100%)] flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <b className="max-w-full min-w-0 wrap-anywhere" dir="auto">
            {title}
          </b>
          {subtitle ? (
            <span
              className="inline-flex max-w-full min-w-0 items-center gap-1.5 text-[12px] text-muted-foreground"
              dir="auto"
            >
              {logo ? (
                <span className={TILE_CLASS} aria-hidden="true">
                  {logo}
                </span>
              ) : null}
              <span className="min-w-0 wrap-anywhere">{subtitle}</span>
            </span>
          ) : null}
        </span>
        {all ? (
          <span className="ml-auto inline-flex max-w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[12px] leading-4">
            <span className="inline-flex min-w-0 gap-2.5 whitespace-nowrap text-muted-foreground tabular-nums">
              <span>Iteration {num(iter)}</span>
              {time ? <span>{formatTime(time)}</span> : null}
              {tokens ? <span>{tok(tokens)} tokens</span> : null}
            </span>
            <span
              data-slot="agent-loop-badge"
              className={headerBadgeVariants({ state })}
              data-state={state}
              role="status"
            >
              {state === "active" ? (
                <span
                  className="size-1.5 flex-none rounded-full bg-current motion-safe:[animation:pulse-soft_1.6s_ease-in-out_infinite]"
                  aria-hidden="true"
                />
              ) : null}
              {badge}
            </span>
          </span>
        ) : null}
      </div>
      <div
        ref={track}
        data-slot="agent-loop-track"
        className="-m-1.5 min-w-0 overflow-hidden p-1.5"
      >
        {all ? (
          <div
            data-slot="agent-loop-canvas"
            className="relative [direction:ltr]"
            data-stacked={layout.stacked ? "" : undefined}
            data-focus={focused ? "" : undefined}
            style={
              {
                width: layout.width,
                height: layout.height,
                zoom: layout.fit < 1 ? layout.fit : undefined,
              } as CSSProperties
            }
          >
            <svg
              ref={svg}
              data-slot="agent-loop-lines"
              className="pointer-events-none absolute inset-0 z-1 overflow-visible"
              width={layout.width}
              height={layout.height}
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              aria-hidden="true"
            >
              {layout.links.map((k) => {
                const reached = layout.boxes[k.i + 1].s.status !== "queued";
                return (
                  <g
                    key={`l${k.i}`}
                    data-slot="agent-loop-link"
                    className={cn(
                      "transition-[color,opacity] duration-[280ms] ease-out motion-reduce:transition-none",
                      reached ? "[color:var(--alpc-edge)]" : "[color:var(--alpc-edge-never)]",
                    )}
                    data-state={reached ? "done" : "never"}
                  >
                    <path
                      className="fill-current stroke-none motion-safe:[animation:fade-in_240ms_ease_backwards]"
                      style={{ animationDelay: `${560 + k.i * 50}ms` }}
                      d={k.head}
                    />
                  </g>
                );
              })}
              {layout.arcs.map((a, i) => {
                const never = a.l.count <= 0;
                const lit = litArc(a);
                const idx = i + layout.links.length;
                return (
                  <g
                    key={a.id}
                    data-slot="agent-loop-arc"
                    className={cn(
                      "transition-[color,opacity] duration-[280ms] ease-out motion-reduce:transition-none",
                      focused && lit
                        ? "[color:var(--alpc-edge-strong)]"
                        : never
                          ? "[color:var(--alpc-edge-never)]"
                          : "[color:var(--alpc-edge)]",
                      focused && !lit && "opacity-30",
                    )}
                    data-state={never ? "never" : "done"}
                    data-lit={lit ? "" : undefined}
                  >
                    <path
                      d={a.d}
                      pathLength={1}
                      data-spark={a.id}
                      className={cn(
                        "fill-none stroke-current [stroke-width:1.5] [stroke-linecap:butt] [stroke-linejoin:round]",
                        never
                          ? "[stroke-dasharray:3_4]"
                          : "[stroke-dasharray:1] motion-safe:[animation:stroke-draw_560ms_cubic-bezier(0.32,0.72,0.24,1)_backwards]",
                      )}
                      style={never ? undefined : { animationDelay: `${160 + idx * 50}ms` }}
                    />
                    <path
                      className="fill-current stroke-none motion-safe:[animation:fade-in_240ms_ease_backwards]"
                      style={{ animationDelay: `${560 + idx * 50}ms` }}
                      d={a.head}
                    />
                  </g>
                );
              })}
              <Sparks svg={svg} lines={sparkLines} burst={burst} />
            </svg>
            {layout.boxes.map((b) => {
              const s = b.s;
              const n = runs.get(s.id) ?? 0;
              const isOpen = open?.kind === "step" && open.id === s.id;
              // On the card only the tokens – the time is in its card and the header
              const meta = ok(s.tokens) ? `${tok(s.tokens)} tokens` : "";
              const p = ok(s.progress) ? Math.max(0, Math.min(1, s.progress)) : undefined;
              const queued = s.status === "queued";
              return (
                <ControlButton
                  key={s.id}
                  ref={(el) => void (stepRefs.current[b.i] = el)}
                  type="button"
                  data-slot="agent-loop-step"
                  className={stepCardVariants({ status: s.status })}
                  data-status={s.status}
                  data-dim={dimStep(b) ? "" : undefined}
                  style={{
                    left: b.x,
                    top: b.y,
                    width: b.w,
                    animationDelay: `${60 + b.i * 60}ms`,
                  }}
                  aria-expanded={isOpen}
                  aria-description={`${s.label}, step ${b.i + 1} of ${all}: ${STATUS[s.status]}${s.model ? `, ${s.model}` : ""}${s.summary ? `. ${s.summary}` : ""}${ok(s.time) ? `. ${formatTime(s.time)}` : ""}${meta ? `, ${meta}` : ""}${n > 1 ? `, ran ${num(n)} times` : ""}${s.tools?.length ? `. Tools: ${s.tools.map((t) => t.name).join(", ")}` : ""}`}
                  onPointerEnter={() =>
                    setHover({
                      step: s.id,
                    })
                  }
                  onPointerLeave={() => setHover(null)}
                  onFocus={() =>
                    setHover({
                      step: s.id,
                    })
                  }
                  onBlur={() => setHover(null)}
                  onKeyDown={(e) => onStepKey(e, b.i)}
                  onClick={(e) =>
                    toggle("step", s.id, e.currentTarget, e.detail === 0, {
                      step: s,
                    })
                  }
                >
                  <span className="flex min-w-0 items-center gap-[7px]">
                    <Mark
                      id={s.agent?.id ?? s.id}
                      busy={s.status === "running"}
                      color={s.agent?.color ?? (all > 1 ? COLORS[b.i % COLORS.length] : undefined)}
                      compact
                      dim={queued}
                    />
                    <span
                      className={cn(
                        "max-w-[calc(100%-52px)] min-w-0 flex-none overflow-hidden text-[13px] leading-[18px] font-medium whitespace-nowrap text-ellipsis",
                        queued ? "text-muted-foreground" : "text-foreground",
                      )}
                      dir="auto"
                    >
                      {s.label}
                    </span>
                    {s.model || s.logo ? (
                      <span
                        className="-m-[3px] flex min-w-[22px] flex-1 items-center gap-[5px] overflow-hidden p-[3px] text-[11px] leading-4 text-muted-foreground"
                        dir="auto"
                        title={s.model}
                      >
                        {s.logo ? (
                          <span
                            className={cn(TILE_CLASS, queued && "opacity-45")}
                            aria-hidden="true"
                          >
                            {s.logo}
                          </span>
                        ) : null}
                        {s.model ? (
                          <span className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis @max-[168px]/step:hidden">
                            {s.model}
                          </span>
                        ) : null}
                      </span>
                    ) : null}
                    <StatusIcon status={s.status} />
                  </span>
                  <span
                    className="min-w-0 overflow-hidden text-[12px] leading-[18px] whitespace-nowrap text-ellipsis text-muted-foreground"
                    dir="auto"
                  >
                    {s.summary ?? (queued ? "Waiting for its turn" : "\u00a0")}
                  </span>
                  <span className="flex min-w-0 items-center gap-1.5 text-[11px] leading-4 whitespace-nowrap text-muted-foreground tabular-nums">
                    <span className="max-w-full min-w-0 flex-none overflow-hidden text-ellipsis">
                      {meta || "–"}
                    </span>
                    {s.tools?.length ? (
                      <span
                        className="ml-auto -mr-[3px] -my-[3px] inline-flex h-6 min-w-0 flex-[0_1_auto] flex-wrap justify-end overflow-hidden py-1 pr-[3px] pl-1 before:mb-2 before:h-4 before:w-0 before:content-['']"
                        aria-hidden="true"
                      >
                        {s.tools.slice(0, s.tools.length > 3 ? 2 : 3).map((t, k) => (
                          <span
                            key={k}
                            className={cn(
                              TILE_CLASS,
                              "mb-2 [&:not(:first-child)]:-ml-1 [&:nth-child(even)]:-translate-y-[0.5px] [&:nth-child(even)]:rotate-[4deg] [&:nth-child(odd):not(:first-child)]:-rotate-[3deg]",
                              queued && "opacity-45",
                            )}
                            title={t.name}
                          >
                            {t.logo ?? <b>{Array.from(t.name)[0]?.toUpperCase()}</b>}
                          </span>
                        ))}
                        {s.tools.length > 3 ? (
                          <span
                            className={cn(
                              TILE_CLASS,
                              "mb-2 w-auto min-w-4 px-[3px] text-[9px] font-medium text-muted-foreground [&:not(:first-child)]:-ml-1 [&:nth-child(even)]:-translate-y-[0.5px] [&:nth-child(even)]:rotate-[4deg] [&:nth-child(odd):not(:first-child)]:-rotate-[3deg]",
                              queued && "opacity-45",
                            )}
                          >
                            +{s.tools.length - 2}
                          </span>
                        ) : null}
                      </span>
                    ) : null}
                  </span>
                  {s.status === "running" ? (
                    <span
                      data-slot="agent-loop-bar"
                      className="absolute right-[11px] bottom-2 left-[11px] h-1 overflow-hidden rounded-[2px] [background:color-mix(in_srgb,var(--info)_12%,transparent)]"
                      data-sweep={p === undefined ? "" : undefined}
                      aria-hidden="true"
                    >
                      {p === undefined ? (
                        <i className="absolute inset-0 rounded-[inherit] bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--info)_65%,transparent),transparent)] bg-[length:45%_100%] bg-no-repeat motion-safe:[animation:shimmer-sweep_1.4s_ease-in-out_infinite]" />
                      ) : (
                        <i
                          className="absolute inset-y-0 left-0 rounded-[inherit] bg-[linear-gradient(90deg,color-mix(in_srgb,var(--info)_30%,transparent),color-mix(in_srgb,var(--info)_75%,transparent))] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,var(--info)_60%,transparent)] transition-[width] duration-[600ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] before:absolute before:inset-0 before:bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.55),transparent)] before:bg-[length:50%_100%] before:bg-no-repeat before:content-[''] after:absolute after:-top-0.5 after:-right-px after:-bottom-0.5 after:w-[3px] after:rounded-[2px] after:bg-info after:[box-shadow:0_0_6px_1px_color-mix(in_srgb,var(--info)_70%,transparent)] after:content-[''] motion-safe:before:[animation:shimmer-sweep_1.6s_ease-in-out_infinite] motion-reduce:transition-none"
                          style={{
                            width: `${Math.max(4, p * 100)}%`,
                          }}
                        />
                      )}
                    </span>
                  ) : null}
                </ControlButton>
              );
            })}
            {layout.arcs.map((a) => {
              const n = Math.max(0, a.l.count);
              const isOpen = open?.kind === "loop" && open.id === a.id;
              const words = a.l.label && !layout.stacked && a.room > 70;
              const lit = litArc(a);
              return (
                <ControlButton
                  key={a.id}
                  type="button"
                  data-slot="agent-loop-count"
                  className={cn(
                    "absolute z-3 inline-flex h-5 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center gap-[5px] rounded-[10px] border-0 bg-card px-[7px] py-0 font-inherit text-[11px] leading-4 tracking-inherit whitespace-nowrap text-muted-foreground shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_2px_rgb(0_0_0/0.4)] transition-[box-shadow,opacity,color] duration-200 hover:text-foreground hover:shadow-[0_0_0_0.5px_var(--input),0_1px_1px_-1px_rgb(0_0_0/0.12),0_2px_4px_0_rgb(0_0_0/0.06)] aria-[expanded=true]:text-foreground aria-[expanded=true]:shadow-[0_0_0_0.5px_var(--input),0_1px_1px_-1px_rgb(0_0_0/0.12),0_2px_4px_0_rgb(0_0_0/0.06)] data-[never]:text-muted-foreground/55 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:animation-duration-[300ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards motion-reduce:transition-none [@media(pointer:coarse)]:h-6 [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]",
                    focused && !lit && "opacity-35",
                  )}
                  data-never={n ? undefined : ""}
                  data-lit={lit ? "" : undefined}
                  style={{
                    left: a.chip[0],
                    top: a.chip[1],
                    maxWidth: words ? a.room : undefined,
                    animationDelay: "760ms",
                  }}
                  aria-expanded={isOpen}
                  aria-description={`${a.l.label ? `${a.l.label}: ` : ""}${a.from.s.label} back to ${a.to.s.label}, ${n ? `${num(n)} ${n === 1 ? "time" : "times"}` : "never"}`}
                  onPointerEnter={() =>
                    setHover({
                      loop: a.id,
                    })
                  }
                  onPointerLeave={() => setHover(null)}
                  onFocus={() =>
                    setHover({
                      loop: a.id,
                    })
                  }
                  onBlur={() => setHover(null)}
                  onClick={(e) =>
                    toggle("loop", a.id, e.currentTarget, e.detail === 0, {
                      loop: a.l,
                    })
                  }
                >
                  {words ? (
                    <span className="min-w-0 overflow-hidden text-ellipsis" dir="auto">
                      {a.l.label}
                    </span>
                  ) : null}
                  <span
                    key={n}
                    className={cn(
                      "inline-block flex-none font-medium tabular-nums motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
                      n ? "text-foreground" : "text-inherit",
                    )}
                  >
                    {num(n)}×
                  </span>
                </ControlButton>
              );
            })}
          </div>
        ) : (
          <p className="px-0 py-6 text-center text-[13px] text-muted-foreground">No steps yet</p>
        )}
      </div>
      {artifacts.length ? (
        <div
          data-slot="agent-loop-artifacts"
          className="grid min-w-0 gap-3 border-t border-border/70 pt-5.5"
        >
          <p className="flex items-center gap-1.5 text-[12px] leading-4 font-medium text-foreground">
            <span>Artifacts</span>
            <span className="font-normal text-muted-foreground tabular-nums">
              {num(artifacts.length)}
            </span>
          </p>
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(118px,1fr))] gap-2.5 p-0">
            {artifacts.map((a, i) => {
              const from = stepLabel(a.step);
              const dim = focusStep
                ? a.step !== focusStep
                : focusLoop
                  ? a.step !== focusLoop.l.from && a.step !== focusLoop.l.to
                  : false;
              const isOpen = open?.kind === "art" && open.id === a.id;
              return (
                <li
                  key={a.id}
                  className="min-w-0 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards"
                  style={{ animationDelay: `${300 + i * 50}ms` }}
                >
                  <ControlButton
                    type="button"
                    data-slot="agent-loop-art"
                    className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)] gap-0.5 rounded-lg border-0 bg-transparent px-1 pt-1 pb-[7px] text-left font-inherit tracking-inherit transition-[background-color,opacity] duration-150 hover:bg-muted/70 aria-[expanded=true]:bg-muted/70 data-[dim]:opacity-40 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
                    data-dim={dim ? "" : undefined}
                    data-status={a.status}
                    aria-expanded={isOpen}
                    aria-description={`${a.title}${from ? `, from ${from}` : ""}${a.status === "pending" ? ", pending" : a.status ? `, ${a.status === "pass" ? "passed" : "failed"}` : ""}`}
                    onClick={(e) =>
                      toggle("art", a.id, e.currentTarget, e.detail === 0, {
                        artifact: a,
                      })
                    }
                  >
                    <span className="relative block min-w-0">
                      <Thumb a={a} lines={4} />
                      {a.status && a.status !== "pending" ? (
                        <span
                          className={cn(
                            statusTagVariants({
                              status: a.status === "pass" ? "done" : "failed",
                            }),
                            "absolute top-1.5 right-1.5 shadow-[0_0_0_0.5px_var(--border),0_1px_2px_rgb(0_0_0/0.06)]",
                            a.status === "pass"
                              ? "bg-[color-mix(in_srgb,var(--success)_14%,var(--card))]"
                              : "bg-[color-mix(in_srgb,var(--destructive)_12%,var(--card))]",
                          )}
                          data-status={a.status === "pass" ? "done" : "failed"}
                        >
                          {a.status === "pass" ? "Pass" : "Fail"}
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-2 flex min-w-0 items-center gap-1.5 px-0.5 py-0">
                      {a.logo ? (
                        <span className={TILE_CLASS} aria-hidden="true">
                          {a.logo}
                        </span>
                      ) : null}
                      <span
                        className="min-w-0 flex-1 overflow-hidden text-[12px] leading-[18px] font-medium whitespace-nowrap text-ellipsis text-foreground"
                        dir="auto"
                      >
                        {a.title}
                      </span>
                    </span>
                    <span
                      className="min-w-0 overflow-hidden px-0.5 py-0 text-[11px] leading-4 whitespace-nowrap text-ellipsis text-muted-foreground"
                      dir="auto"
                    >
                      {a.status === "pending" ? "Pending" : a.kind === "log" ? "Log" : "Screenshot"}
                      {from ? ` · ${from}` : ""}
                    </span>
                  </ControlButton>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      {children ? (
        <div data-slot="agent-loop-slot" className="min-w-0">
          {children}
        </div>
      ) : null}
      {openStep && open ? (
        <Card
          anchor={open.el}
          bounds={root}
          label={openStep.s.label}
          focusIn={open.kb}
          onClose={close}
        >
          <div className="flex min-h-5 min-w-0 items-center gap-1.5">
            <span
              className={statusTagVariants({ status: openStep.s.status })}
              data-status={openStep.s.status}
            >
              {STATUS[openStep.s.status]}
            </span>
            <span className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis text-muted-foreground">
              Step {openStep.i + 1} of {all}
            </span>
            <ControlButton
              type="button"
              data-slot="agent-loop-card-close"
              className="-my-0.5 -mr-1 ml-auto grid size-[22px] flex-none cursor-pointer place-items-center rounded-[5px] border-0 bg-transparent p-0 text-muted-foreground hover:bg-muted hover:text-foreground [@media(pointer:coarse)]:size-7 [-webkit-tap-highlight-color:transparent]"
              aria-label="Close"
              onClick={() => close(true)}
            >
              <CloseIcon />
            </ControlButton>
          </div>
          <p
            className="wrap-anywhere text-[13px] leading-[18px] font-medium text-foreground"
            dir="auto"
          >
            {openStep.s.label}
          </p>
          {openStep.s.model || openStep.s.agent?.name ? (
            <p className="flex min-w-0 items-center gap-1.5 text-popover-foreground" dir="auto">
              <Mark
                id={openStep.s.agent?.id ?? openStep.s.id}
                busy={openStep.s.status === "running"}
                color={
                  openStep.s.agent?.color ??
                  (all > 1 ? COLORS[openStep.i % COLORS.length] : undefined)
                }
              />
              {openStep.s.agent?.name && openStep.s.agent.name !== openStep.s.label ? (
                <span className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis">
                  {openStep.s.agent.name}
                </span>
              ) : null}
              {openStep.s.logo ? (
                <span className={TILE_CLASS} aria-hidden="true">
                  {openStep.s.logo}
                </span>
              ) : null}
              {openStep.s.model ? (
                <span className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis text-muted-foreground">
                  {openStep.s.model}
                </span>
              ) : null}
            </p>
          ) : null}
          {openStep.s.summary ? (
            <p className="line-clamp-4 wrap-anywhere" dir="auto">
              {openStep.s.summary}
            </p>
          ) : null}
          {openStep.s.tools?.length ? (
            <ul className="m-0 grid list-none gap-1 p-0" aria-label="Tools">
              {openStep.s.tools.map((t, k) => (
                <li key={k} className="flex min-w-0 items-center gap-1.5 text-popover-foreground">
                  <span className={TILE_CLASS} aria-hidden="true">
                    {t.logo ?? <b>{Array.from(t.name)[0]?.toUpperCase()}</b>}
                  </span>
                  <span
                    className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                    dir="auto"
                  >
                    {t.name}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <dl className="m-0 grid grid-cols-3 gap-1.5 border-t border-border/70 pt-2">
            <div className="min-w-0">
              <dt className="text-[11px] leading-[14px] text-muted-foreground">Time</dt>
              <dd className="m-0 overflow-hidden font-medium whitespace-nowrap text-ellipsis text-popover-foreground tabular-nums">
                {ok(openStep.s.time) ? formatTime(openStep.s.time) : "–"}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] leading-[14px] text-muted-foreground">Tokens</dt>
              <dd className="m-0 overflow-hidden font-medium whitespace-nowrap text-ellipsis text-popover-foreground tabular-nums">
                {ok(openStep.s.tokens) ? num(openStep.s.tokens) : "–"}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] leading-[14px] text-muted-foreground">Ran</dt>
              <dd className="m-0 overflow-hidden font-medium whitespace-nowrap text-ellipsis text-popover-foreground tabular-nums">
                {(runs.get(openStep.s.id) ?? 0) ? `${num(runs.get(openStep.s.id)!)}×` : "Not yet"}
              </dd>
            </div>
          </dl>
          {layout.arcs.some((a) => a.l.from === openStep.s.id || a.l.to === openStep.s.id) ? (
            <ul
              className="m-0 grid list-none gap-1 border-t border-border/70 px-0 pt-2 pb-0"
              aria-label="Loops"
            >
              {layout.arcs
                .filter((a) => a.l.from === openStep.s.id || a.l.to === openStep.s.id)
                .map((a) => (
                  <li
                    key={a.id}
                    className="flex min-w-0 items-center gap-[5px] text-muted-foreground"
                  >
                    <span
                      className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis text-popover-foreground"
                      dir="auto"
                    >
                      {a.from.s.label}
                    </span>
                    <ArrowIcon />
                    <span
                      className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis text-popover-foreground"
                      dir="auto"
                    >
                      {a.to.s.label}
                    </span>
                    <span className="ml-auto flex-none text-muted-foreground tabular-nums">
                      {num(a.l.count)}×
                    </span>
                  </li>
                ))}
            </ul>
          ) : null}
        </Card>
      ) : null}
      {openArc && open ? (
        <Card
          anchor={open.el}
          bounds={root}
          label={openArc.l.label ?? `${openArc.from.s.label} back to ${openArc.to.s.label}`}
          focusIn={open.kb}
          onClose={close}
        >
          <div className="flex min-h-5 min-w-0 items-center gap-1.5">
            <span className="flex-none rounded-[5px] bg-muted px-1.5 py-px text-[11px] leading-4 whitespace-nowrap text-muted-foreground forced-colors:border forced-colors:border-[CanvasText]">
              {openArc.from === openArc.to ? "Retry" : "Went back"}
            </span>
            <span className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis text-muted-foreground">
              {openArc.l.count > 0 ? `${num(openArc.l.count)}×` : "Never"}
            </span>
            <ControlButton
              type="button"
              data-slot="agent-loop-card-close"
              className="-my-0.5 -mr-1 ml-auto grid size-[22px] flex-none cursor-pointer place-items-center rounded-[5px] border-0 bg-transparent p-0 text-muted-foreground hover:bg-muted hover:text-foreground [@media(pointer:coarse)]:size-7 [-webkit-tap-highlight-color:transparent]"
              aria-label="Close"
              onClick={() => close(true)}
            >
              <CloseIcon />
            </ControlButton>
          </div>
          {openArc.l.label ? (
            <p
              className="wrap-anywhere text-[13px] leading-[18px] font-medium text-foreground"
              dir="auto"
            >
              {openArc.l.label}
            </p>
          ) : null}
          <p className="flex min-w-0 items-center gap-[5px] text-muted-foreground">
            <span
              className="min-w-0 overflow-hidden font-medium whitespace-nowrap text-ellipsis text-popover-foreground"
              dir="auto"
            >
              {openArc.from.s.label}
            </span>
            <ArrowIcon />
            <span
              className="min-w-0 overflow-hidden font-medium whitespace-nowrap text-ellipsis text-popover-foreground"
              dir="auto"
            >
              {openArc.to.s.label}
            </span>
          </p>
          {openArc.l.reasons?.length ? (
            <ol className="m-0 grid list-none gap-1 border-t border-border/70 px-0 pt-2 pb-0">
              {openArc.l.reasons.map((r, i) => (
                <li key={i} className="flex min-w-0 gap-2 text-popover-foreground">
                  <span className="flex-none text-muted-foreground tabular-nums">#{i + 1}</span>
                  <span className="min-w-0 wrap-anywhere" dir="auto">
                    {r}
                  </span>
                </li>
              ))}
            </ol>
          ) : null}
        </Card>
      ) : null}
      {openArt && open ? (
        <Card
          anchor={open.el}
          bounds={root}
          label={openArt.title}
          focusIn={open.kb}
          onClose={close}
          wide
        >
          <div className="flex min-h-5 min-w-0 items-center gap-1.5">
            <span className="flex-none rounded-[5px] bg-muted px-1.5 py-px text-[11px] leading-4 whitespace-nowrap text-muted-foreground forced-colors:border forced-colors:border-[CanvasText]">
              {openArt.kind === "log" ? "Log" : "Screenshot"}
            </span>
            {openArt.status && openArt.status !== "pending" ? (
              <span
                className={statusTagVariants({
                  status: openArt.status === "pass" ? "done" : "failed",
                })}
                data-status={openArt.status === "pass" ? "done" : "failed"}
              >
                {openArt.status === "pass" ? "Pass" : "Fail"}
              </span>
            ) : null}
            <ControlButton
              type="button"
              data-slot="agent-loop-card-close"
              className="-my-0.5 -mr-1 ml-auto grid size-[22px] flex-none cursor-pointer place-items-center rounded-[5px] border-0 bg-transparent p-0 text-muted-foreground hover:bg-muted hover:text-foreground [@media(pointer:coarse)]:size-7 [-webkit-tap-highlight-color:transparent]"
              aria-label="Close"
              onClick={() => close(true)}
            >
              <CloseIcon />
            </ControlButton>
          </div>
          <p
            className="wrap-anywhere text-[13px] leading-[18px] font-medium text-foreground"
            dir="auto"
          >
            {openArt.title}
          </p>
          {openArt.meta || stepLabel(openArt.step) ? (
            <p
              className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis text-muted-foreground"
              dir="auto"
            >
              {[stepLabel(openArt.step), openArt.meta].filter(Boolean).join(" · ")}
            </p>
          ) : null}
          <Thumb a={openArt} lines={14} inCard />
        </Card>
      ) : null}
    </section>
  );
}

export default ExecutionLoop;
