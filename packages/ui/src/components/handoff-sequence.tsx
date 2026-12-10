"use client";

import { cva } from "class-variance-authority";
import {
  isValidElement,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getEventTarget } from "../lib/dom";
import { cancelMotionFrame, scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { isReducedMotion as reduced } from "../internal/reduced-motion";

/*
 * Handoff Relay – one task passed from agent to agent like a baton, played back live, in a single self-contained file.
 *   · every agent sits on one line, a small white tile with its own pixel mark in its color: the one holding the baton
 *     twinkles and its name shimmers, the ones still waiting step back
 *   · the line between two agents fills in light blue once the baton passed – at every handoff a spark runs along
 *     it, a line on the line, full at its head and fading to nothing at its tail; later sparks run now and then
 *   · the log underneath fills in as the run goes, every line with the logo of the tool it used (or its agent's
 *     mark) and the time on the right; the result lands as a small badge
 *   · the last line says who works on what right now, with Pause / Resume / Replay and Restart beside it
 *   · click an agent (or the arrow keys on the agents, then Enter) for a small card: its status, role and model, the
 *     tools it used, who it got the task from and passed it to, how long it held it, its steps and what it cost –
 *     and a button that jumps to the moment it got the baton
 */

export type RelayAgent = {
  id: string;
  name: string;
  /** A short role under the name, e.g. "Router" */
  role?: string;
  /** What it does while it holds the baton – shown on the last line, e.g. "pulling 6 sources" */
  doing?: string;
  /** Its mark's color – defaults to the next one of the palette (one agent alone is blue) */
  color?: string;
  /** The model it runs on, e.g. "Opus 5.5" – read out and shown when you point at the tile */
  model?: string;
};
export type RelayEvent = {
  /** When it happened, in ms from the start of the run */
  at: number;
  /** Who logged it – for a handoff, who passed the baton on */
  agent: string;
  /** What happened, a few words – for a handoff, why or what went along */
  text: string;
  /** A handoff: the agent that gets the baton */
  to?: string;
  /** The run ends here – "approved" shows as a green badge, "failed" as a red one */
  end?: "approved" | "failed";
  /** A muted note after the text */
  note?: string;
  /** What this step cost, e.g. 0.0042 – added up into the run's cost on the top right */
  cost?: number;
  /** The logo of the tool this step used, e.g. Notion – without it the line shows its agent's mark */
  logo?: ReactNode;
  /** The logo is a full square of its own (e.g. Intercom's blue tile) – it fills the whole tile, edge to edge */
  logoFill?: boolean;
};
export type HandoffSequenceProps = {
  agents: RelayAgent[];
  events: RelayEvent[];
  /** What the run is about, next to the title – e.g. "Summarize churn drivers from Q2 tickets" */
  task?: string;
  title?: string;
  /** Drive it from your own run: the elapsed time in ms – the clock and the controls step aside */
  time?: number;
  /** Starts playing on mount (default true) */
  autoPlay?: boolean;
  /** Playback speed (default 1) */
  speed?: number;
  /** A handoff just happened during playback */
  onHandoff?: (from: RelayAgent, to: RelayAgent) => void;
  /** The run reached its end during playback */
  onFinish?: () => void;
  /** Formats the cost – defaults to dollars, e.g. "$0.42" */
  formatCost?: (amount: number) => string;
  className?: string;
};

/* ---------- Variants & Helpers ---------- */

const badgeVariants = cva(
  "inline-block max-w-full h-[18px] px-1.5 rounded-[5px] text-[11px] font-medium leading-[18px] align-middle truncate motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:animation-duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      kind: {
        approved: "bg-success-soft text-success",
        failed: "bg-destructive-soft text-destructive",
      },
    },
    defaultVariants: {
      kind: "approved",
    },
  },
);

const chipVariants = cva(
  "flex-none h-[18px] px-1.5 py-0 rounded-[5px] text-[11px] font-medium leading-[18px] forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      status: {
        active: "bg-info-soft text-info",
        done: "bg-success-soft text-success",
        failed: "bg-destructive-soft text-destructive",
        waiting: "bg-muted text-muted-foreground",
      },
    },
    defaultVariants: {
      status: "waiting",
    },
  },
);

/** Semantic tokens for the mark colors, in order. */
const PALETTE = [
  "var(--info)",
  "var(--chart-5)",
  "var(--chart-1)",
  "var(--success)",
  "var(--ui-pink)",
  "var(--ui-cyan)",
  "var(--ui-teal)",
  "var(--chart-4)",
];

/** A broken value (NaN, Infinity, negative) counts as the start */
const ms = (n: number) => (Number.isFinite(n) ? Math.max(0, n) : 0);
const dollars = (n: number) =>
  n === 0
    ? "$0.00"
    : n < 0.01
      ? "<$0.01"
      : n < 1000
        ? `$${n.toFixed(2)}`
        : `$${Math.round(n).toLocaleString("en-US")}`;
const secs = (t: number) => {
  const s = ms(t) / 1000;
  if (s < 60) return `${s.toFixed(1)}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(Math.floor(s % 60)).padStart(2, "0")}s`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
};

/** An agent's mark: its pixel pattern in its color – it twinkles while the agent works */
function Mark({ id, busy, small }: { id: string; busy?: boolean; small?: boolean }) {
  return (
    <span
      data-slot="handoff-relay-mark"
      className={cn(
        "grid [place-content:center]",
        small
          ? "[grid-template-columns:repeat(3,2.5px)] [grid-auto-rows:2.5px] gap-px size-3"
          : "[grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px] size-4",
      )}
      data-busy={busy ? "" : undefined}
      data-small={small ? "" : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] bg-current transition-opacity duration-240 motion-reduce:transition-none",
            on ? "opacity-100" : "opacity-0",
            busy && on && "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]",
          )}
          style={{
            animationDelay: `${WAVE[i]}ms`,
          }}
        />
      ))}
    </span>
  );
}

/** A spark running along a segment – ambient on lit lines, or a one-shot burst on handoff */
function RelaySpark({
  index,
  burst,
  running,
}: {
  index: number;
  burst?: boolean;
  running: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const animRef = useRef<Animation | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || typeof el.animate !== "function") return;
    const anim = burst
      ? el.animate(
          [
            { left: "-20px", opacity: 0, offset: 0 },
            { opacity: 1, offset: 0.12 },
            { opacity: 1, offset: 0.8 },
            { left: "100%", opacity: 0, offset: 1 },
          ],
          {
            duration: 700,
            easing: "cubic-bezier(0.32, 0.72, 0.24, 1)",
            fill: "both",
          },
        )
      : el.animate(
          [
            { left: "-20px", opacity: 0, offset: 0 },
            { opacity: 1, offset: 0.04 },
            { opacity: 1, offset: 0.24 },
            { left: "100%", opacity: 0, offset: 0.3 },
            { left: "100%", opacity: 0, offset: 1 },
          ],
          {
            duration: 3400,
            delay: index * 1300 + 900,
            easing: "linear",
            iterations: Infinity,
          },
        );
    animRef.current = anim;
    if (!burst && !running) anim.pause();
    return () => {
      anim.cancel();
      animRef.current = null;
    };
  }, [burst, index]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const anim = animRef.current;
    if (!anim || burst) return;
    if (running) anim.play();
    else anim.pause();
  }, [running, burst]);

  return (
    <span
      ref={ref}
      data-slot="handoff-relay-spark"
      data-burst={burst ? "" : undefined}
      className="absolute -top-[0.25px] left-0 w-5 h-0.5 rounded-[2px] opacity-0 [background:linear-gradient(90deg,transparent,var(--info))] motion-reduce:hidden"
    />
  );
}

/** An agent's tile – scales briefly when taking the baton */
function AgentTile({
  active,
  st,
  isOpen,
  children,
}: {
  active: boolean;
  st: "active" | "done" | "failed" | "waiting";
  isOpen: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const wasActive = useRef(active);
  useEffect(() => {
    const el = ref.current;
    if (active && !wasActive.current && el && !reduced() && typeof el.animate === "function") {
      el.animate(
        [
          { transform: "scale(1)" },
          { transform: "scale(1.12)", offset: 0.45 },
          { transform: "scale(1)" },
        ],
        { duration: 520, easing: "cubic-bezier(0.32, 0.72, 0.24, 1)" },
      );
    }
    wasActive.current = active;
  }, [active]);

  return (
    <span
      ref={ref}
      data-slot="handoff-relay-tile"
      className={cn(
        "relative grid place-items-center size-[var(--hr-tile)] mb-2.5 rounded-[9px] bg-card shadow-xs ring-1 ring-border/75 transition-[transform,box-shadow] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
        st === "waiting"
          ? "text-muted-foreground/45"
          : st === "failed"
            ? "text-destructive"
            : "[color:var(--c)]",
        isOpen && "shadow-card ring-input",
      )}
    >
      {children}
    </span>
  );
}

/* ---------- Icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com) ---------- */

const PauseIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M4 7C4 5.58579 4 4.87868 4.43934 4.43934C4.87868 4 5.58579 4 7 4C8.41421 4 9.12132 4 9.56066 4.43934C10 4.87868 10 5.58579 10 7V17C10 18.4142 10 19.1213 9.56066 19.5607C9.12132 20 8.41421 20 7 20C5.58579 20 4.87868 20 4.43934 19.5607C4 19.1213 4 18.4142 4 17V7Z"
      fill="currentColor"
    />
    <path
      d="M14 7C14 5.58579 14 4.87868 14.4393 4.43934C14.8787 4 15.5858 4 17 4C18.4142 4 19.1213 4 19.5607 4.43934C20 4.87868 20 5.58579 20 7V17C20 18.4142 20 19.1213 19.5607 19.5607C19.1213 20 18.4142 20 17 20C15.5858 20 14.8787 20 14.4393 19.5607C14 19.1213 14 18.4142 14 17V7Z"
      fill="currentColor"
    />
  </svg>
);

const PlayIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M18.8906 12.846C18.5371 14.189 16.8667 15.138 13.5257 17.0361C10.296 18.8709 8.6812 19.7884 7.37983 19.4196C6.8418 19.2671 6.35159 18.9776 5.95624 18.5787C5 17.6139 5 15.7426 5 12C5 8.2574 5 6.3861 5.95624 5.42132C6.35159 5.02245 6.8418 4.73288 7.37983 4.58042C8.6812 4.21165 10.296 5.12907 13.5257 6.96393C16.8667 8.86197 18.5371 9.811 18.8906 11.154C19.0365 11.7084 19.0365 12.2916 18.8906 12.846Z"
      fill="currentColor"
    />
  </svg>
);

const RestartIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M3.99984 2V5.13219C3.99984 5.42605 4.36724 5.55908 4.55534 5.33333C6.38644 3.2875 9.04734 2 12.0091 2C17.532 2 22.0091 6.47715 22.0091 12C22.0091 17.5228 17.532 22 12.0091 22C6.48624 22 2.00909 17.5228 2.00909 12"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const CloseIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M18 6L6 18M6 6L18 18"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ArrowIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none [&:dir(rtl)]:scale-x-[-1]"
  >
    <path
      d="M20 12L4 12M20 12L15 17M20 12L15 7"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* ---------- The card: in the top layer, so no edge cuts it – as in Agent Loop ---------- */

function Card({
  anchor,
  label,
  focusIn,
  onClose,
  children,
}: {
  anchor: HTMLElement;
  label: string;
  focusIn?: boolean;
  onClose: (back?: boolean) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusIn)
      ref.current?.querySelector<HTMLElement>('[data-slot="handoff-relay-card-close"]')?.focus();
  }, [focusIn]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    try {
      el.showPopover?.();
    } catch {
      /* already open */
    }
    // Under its agent, centered on the tile; above it when there's no room below
    const put = () => {
      const tile = anchor.querySelector('[data-slot="handoff-relay-tile"]') ?? anchor;
      const a = tile.getBoundingClientRect();
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const left = Math.min(
        Math.max(a.left + a.width / 2 - w / 2, 8),
        Math.max(8, window.innerWidth - 8 - w),
      );
      const below = anchor.getBoundingClientRect().bottom + 6;
      let top = below;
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
  }, [anchor]);

  // A click anywhere else closes it – another agent opens its own; Esc closes it and goes back to the agent
  useEffect(() => {
    const down = (e: PointerEvent) => {
      const t = getEventTarget(e) as Element;
      if (ref.current?.contains(t) || t.closest?.('[data-slot="handoff-relay-agent"]')) return;
      onClose();
    };
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") onClose(true);
    };
    // Tab past its last button closes it – the focus goes on to the log, as it reads
    const focus = (e: FocusEvent) => {
      const t = getEventTarget(e) as Element;
      if (ref.current?.contains(t) || t.closest?.('[data-slot="handoff-relay-agent"]')) return;
      onClose();
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    document.addEventListener("focusin", focus);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
      document.removeEventListener("focusin", focus);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      popover="manual"
      role="dialog"
      aria-label={label}
      data-slot="handoff-relay-card"
      className="fixed inset-auto m-0 overflow-visible grid gap-2.5 w-[min(264px,calc(100vw-24px))] p-2.5 border-0 rounded-md bg-popover text-popover-foreground shadow-float ring-1 ring-border font-sans text-[12px] leading-4 text-left antialiased [&:not(:popover-open)]:hidden motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:slide-in-from-top-1 data-[side=above]:motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
    >
      {children}
    </div>
  );
}

/* ---------- Component ---------- */

export function HandoffSequence({
  agents,
  events: rawEvents,
  task,
  title = "Handoff Relay",
  time,
  autoPlay = true,
  speed = 1,
  onHandoff,
  onFinish,
  formatCost = dollars,
  className,
}: HandoffSequenceProps) {
  const controlled = time !== undefined;

  /* ---------- The run, in order ---------- */

  const events = useMemo(
    () =>
      [...rawEvents]
        .map((e) => ({
          ...e,
          at: ms(e.at),
        }))
        .sort((a, b) => a.at - b.at),
    [rawEvents],
  );
  const index = useMemo(() => new Map(agents.map((a, i) => [a.id, i])), [agents]);
  const color = (i: number) => agents[i]?.color ?? PALETTE[i % PALETTE.length];
  const endAt = events.length ? events[events.length - 1].at : 0;

  /* ---------- The clock: plays on its own unless `time` is given ---------- */

  const [clock, setClock] = useState(0);
  const [playing, setPlaying] = useState(autoPlay && !controlled);
  const clockRef = useRef(0);
  clockRef.current = clock;
  useEffect(() => {
    if (!playing || controlled) return;
    let raf = 0;
    let last = performance.now();
    let t = clockRef.current;
    const tick = (now: number) => {
      t += (now - last) * (Number.isFinite(speed) && speed > 0 ? speed : 1);
      last = now;
      if (t >= endAt) {
        setClock(endAt);
        setPlaying(false);
        return;
      }
      // A tenth of a second is all the clock shows – no need to render on every frame
      if (Math.floor(t / 100) !== Math.floor(clockRef.current / 100)) setClock(t);
      raf = scheduleMotionFrame(tick);
    };
    raf = scheduleMotionFrame(tick);
    return () => cancelMotionFrame(raf);
  }, [playing, controlled, speed, endAt]);
  const now = controlled ? ms(time!) : clock;

  /* ---------- Where the run stands at `now` ---------- */

  const seen = events.filter((e) => e.at <= now);
  const ended = seen.find((e) => e.end);
  // Who holds the baton: the first agent, then whoever the last handoff went to. Every agent that ever held it is
  // remembered – a hand-back to an earlier agent never undoes the ones that already worked – and so is how long each
  // one held it in all. A handoff to itself doesn't count
  let holder = agents.length ? 0 : -1;
  let handoffs = 0;
  let lastHandoff: (typeof events)[number] | undefined;
  const held = new Map<number, number>();
  const been = new Set<number>(agents.length ? [0] : []);
  let since = 0;
  for (const e of seen) {
    if (e.end) break;
    if (e.to === undefined || !index.has(e.to) || index.get(e.to) === holder) continue;
    held.set(holder, (held.get(holder) ?? 0) + e.at - since);
    holder = index.get(e.to)!;
    since = e.at;
    been.add(holder);
    handoffs++;
    lastHandoff = e;
  }
  if (holder >= 0)
    held.set(holder, (held.get(holder) ?? 0) + Math.max(0, (ended?.at ?? now) - since));
  // The furthest agent the baton reached – the lines up to it stay lit
  const furthest = Math.max(-1, ...been);
  const finished = !!ended;
  // What the run cost so far – a broken value counts as nothing
  const hasCost = events.some((e) => e.cost !== undefined);
  const spent = seen.reduce(
    (sum, e) => sum + (Number.isFinite(e.cost) ? Math.max(0, e.cost!) : 0),
    0,
  );
  const failed = ended?.end === "failed";
  const state: "idle" | "running" | "paused" | "done" = finished
    ? "done"
    : controlled
      ? now > 0
        ? "running"
        : "idle"
      : playing
        ? "running"
        : now > 0
          ? "paused"
          : "idle";
  const latestStep = [...seen]
    .reverse()
    .find((e) => e.agent === agents[holder]?.id && !e.to && !e.end);
  const stateOf = (i: number): "active" | "done" | "failed" | "waiting" =>
    i === holder
      ? failed
        ? "failed"
        : finished
          ? "done"
          : state !== "idle"
            ? "active"
            : "waiting"
      : been.has(i) && state !== "idle"
        ? "done"
        : "waiting";
  /** An agent's name – one without a name is "Agent" everywhere, as on its tile */
  const nameOf = (i: number | undefined, fallback = "Agent") =>
    i === undefined || i < 0 || !agents[i] ? fallback : agents[i].name?.trim() || "Agent";

  /* ---------- Telling the outside about handoffs and the end – only for what happens while it plays ---------- */

  const prev = useRef({
    handoffs,
    finished,
  });
  useEffect(() => {
    const was = prev.current;
    prev.current = {
      handoffs,
      finished,
    };
    if (state !== "running" && !finished) return;
    if (handoffs === was.handoffs + 1 && lastHandoff) {
      const from = agents[index.get(lastHandoff.agent) ?? -1];
      const to = agents[holder];
      if (from && to) onHandoff?.(from, to);
    }
    if (finished && !was.finished) onFinish?.();
  });

  /* ---------- The log keeps to its newest line, unless you scrolled up to read ---------- */

  const logRef = useRef<HTMLOListElement>(null);
  const stick = useRef(true);
  const shownCount = seen.length;
  const lastCount = useRef(shownCount);
  const glide = useRef(0);
  useLayoutEffect(() => {
    const el = logRef.current;
    if (!el) return;
    const grew = shownCount > lastCount.current;
    lastCount.current = shownCount;
    if (!stick.current && grew) return;
    cancelMotionFrame(glide.current);
    const to = el.scrollHeight - el.clientHeight;
    const from = el.scrollTop;
    const still = reduced();
    if (!grew || still || to <= from) {
      el.scrollTop = to;
      return;
    }
    // Its own short glide, in step with the new line rising in – the browser's smooth scroll lags behind
    const start = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / 320);
      el.scrollTop = from + (to - from) * (1 - Math.pow(1 - p, 3));
      if (p < 1) glide.current = scheduleMotionFrame(step);
    };
    glide.current = scheduleMotionFrame(step);
    // A background tab barely runs frames – land on the newest line anyway
    const land = setTimeout(() => {
      if (stick.current) el.scrollTop = el.scrollHeight - el.clientHeight;
    }, 380);
    return () => clearTimeout(land);
  }, [shownCount]);
  useEffect(() => () => cancelMotionFrame(glide.current), []);

  // Only a person scrolling lets go of the newest line – the log's own glide never does
  const touched = useRef(0);
  const byHand = () => {
    touched.current = performance.now();
    cancelMotionFrame(glide.current);
  };
  const onScroll = () => {
    const el = logRef.current;
    if (!el) return;
    const atEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 12;
    if (atEnd) stick.current = true;
    else if (performance.now() - touched.current < 400) stick.current = false;
  };

  /* ---------- Controls ---------- */

  const seek = (t: number) => {
    stick.current = true;
    setClock(Math.min(ms(t), endAt));
  };
  const restart = () => {
    seek(0);
    setPlaying(true);
  };
  const toggle = () => (finished ? restart() : setPlaying((p) => !p));
  // When each agent got the baton: the first at the start, the others at their first handoff
  const gotAt = (i: number) => (i === 0 ? 0 : events.find((e) => e.to === agents[i]?.id)?.at);

  /* An agent's card: opened by a click or Enter on its tile – Esc or Close goes back to the tile */
  const [open, setOpen] = useState<{
    i: number;
    kb: boolean;
  } | null>(null);
  const closeRef = useRef((back?: boolean) => {
    void back;
  });
  closeRef.current = (back?: boolean) => {
    const i = open?.i;
    setOpen(null);
    if (back && i !== undefined) tiles.current[i]?.focus();
  };
  const [onClose] = useState(() => (back?: boolean) => closeRef.current(back));

  /* Agents: one tab stop, arrows walk them, Enter jumps */
  const tiles = useRef<(HTMLButtonElement | null)[]>([]);
  const laneRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({
    l: false,
    r: false,
  });
  const measure = () => {
    const lane = laneRef.current;
    const row = lane?.firstElementChild as HTMLElement | null;
    if (!lane || !row) return;
    const a = lane.getBoundingClientRect();
    const b = row.getBoundingClientRect();
    const l = b.left < a.left - 1;
    const r = b.right > a.right + 1;
    setEdges((e) => (e.l === l && e.r === r ? e : { l, r }));
  };
  useEffect(() => {
    measure();
    const lane = laneRef.current;
    if (!lane) return;
    const ro = new ResizeObserver(measure);
    ro.observe(lane);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agents.length]);

  // When the baton moves to an agent out of sight, the row glides over to it
  useEffect(() => {
    const lane = laneRef.current;
    const tile = tiles.current[holder];
    if (!lane || !tile || lane.scrollWidth <= lane.clientWidth) return;
    const a = lane.getBoundingClientRect();
    const t = tile.getBoundingClientRect();
    if (t.left >= a.left + 8 && t.right <= a.right - 8) return;
    lane.scrollBy({
      left: t.left + t.width / 2 - (a.left + a.width / 2),
      behavior: reduced() ? "auto" : "smooth",
    });
  }, [holder]);

  const [focusAt, setFocusAt] = useState(0);
  const onAgentKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = agents.length;
    const to = {
      ArrowRight: i + 1,
      ArrowLeft: i - 1,
      Home: 0,
      End: n - 1,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(n - 1, to));
    setFocusAt(next);
    tiles.current[next]?.focus();
  };

  /* ---------- What a screen reader hears ---------- */

  const said = finished
    ? `${ended!.text} after ${secs(ended!.at)}${handoffs ? `, ${handoffs} ${handoffs === 1 ? "handoff" : "handoffs"}` : ""}.`
    : holder >= 0 && state !== "idle"
      ? `${nameOf(holder)} has the task.`
      : "";

  /* ---------- The line: filled up to whoever holds the baton ---------- */

  const n = agents.length;
  // The line between agent i and i + 1 is lit once the baton passed it; the newest one gets a spark right away
  const lit = (i: number) => i < furthest && state !== "idle";
  // The line the last handoff ran along – only between neighbours; a jump back or ahead has no line of its own
  const sender = lastHandoff ? (index.get(lastHandoff.agent) ?? -1) : -1;
  const fresh =
    lastHandoff &&
    state === "running" &&
    now - lastHandoff.at < 1200 &&
    Math.abs(sender - holder) === 1
      ? Math.min(sender, holder)
      : -1;
  const label =
    state === "running" ? "Pause" : state === "done" ? "Replay" : now > 0 ? "Resume" : "Start";

  return (
    <div
      data-slot="handoff-relay"
      className={cn(
        "@container/hr [--hr-row:32px] [--hr-rows:5] [--hr-tile:38px] [--hr-gap:14px] relative box-border grid w-full min-w-0 rounded-[12px] bg-card shadow-card ring-1 ring-border/75 font-sans text-[13px] font-normal leading-5 text-left text-muted-foreground antialiased forced-colors:border forced-colors:border-[CanvasText]",
        className,
      )}
      data-state={state}
      style={
        {
          "--hr-n": Math.max(1, n),
        } as CSSProperties
      }
    >
      <header
        data-slot="handoff-relay-head"
        className="flex items-start gap-3 min-w-0 pt-3.5 px-4 pb-0"
      >
        <span className="grid flex-[1_1_0] gap-0.5 min-w-0">
          <span className="min-w-0 truncate font-medium text-foreground" title={title}>
            {title}
          </span>
          {task && (
            <span
              className="flex items-center gap-1.5 min-w-0 text-[12px] leading-4 text-muted-foreground"
              title={task}
            >
              <span className="min-w-0 truncate" dir="auto">
                {task}
              </span>
            </span>
          )}
        </span>
        <span className="flex flex-none gap-2.5 ml-auto pt-0.5 text-[12px] leading-4 text-muted-foreground tabular-nums whitespace-nowrap">
          {/* The run's time and cost – counting up while it plays, the totals once it's through */}
          <span>{secs(finished ? ended!.at : now)}</span>
          {hasCost && <span>{formatCost(spent)}</span>}
        </span>
      </header>

      {n === 0 ? (
        <p className="m-0 px-4 py-7 text-center text-muted-foreground">No agents in this run yet</p>
      ) : (
        <div
          ref={laneRef}
          data-slot="handoff-relay-lane"
          className={cn(
            "min-w-0 overflow-x-auto no-scrollbar [&::-webkit-scrollbar]:hidden pt-[30px] px-2 pb-[26px] shadow-[inset_0_-0.5px_0_var(--border)]",
            edges.l && edges.r
              ? "[mask-image:linear-gradient(to_right,transparent,#000_40px,#000_calc(100%-40px),transparent)] [-webkit-mask-image:linear-gradient(to_right,transparent,#000_40px,#000_calc(100%-40px),transparent)]"
              : edges.r
                ? "[mask-image:linear-gradient(to_right,#000_calc(100%-40px),transparent)] [-webkit-mask-image:linear-gradient(to_right,#000_calc(100%-40px),transparent)]"
                : edges.l
                  ? "[mask-image:linear-gradient(to_left,#000_calc(100%-40px),transparent)] [-webkit-mask-image:linear-gradient(to_left,#000_calc(100%-40px),transparent)]"
                  : "",
          )}
          data-l={edges.l ? "" : undefined}
          data-r={edges.r ? "" : undefined}
          onScroll={measure}
        >
          <div
            data-slot="handoff-relay-agents"
            className="relative grid isolate [grid-template-columns:repeat(var(--hr-n),minmax(72px,1fr))] [min-width:calc(var(--hr-n)*72px)] @max-[420px]/hr:[--hr-gap:6px]"
            role="group"
            aria-label="Agents – Enter opens an agent's card"
          >
            {agents.slice(1).map((_, i) => (
              <span
                key={i}
                data-slot="handoff-relay-seg"
                className="absolute h-[1.5px] overflow-hidden rounded-[2px] bg-border [top:calc(var(--hr-tile)/2-0.75px)] [inset-inline-start:calc((var(--i)+0.5)*100%/var(--hr-n)+var(--hr-tile)/2+var(--hr-gap))] [width:calc(100%/var(--hr-n)-var(--hr-tile)-var(--hr-gap)*2)] [&:dir(rtl)]:scale-x-[-1]"
                data-lit={lit(i) ? "" : undefined}
                style={
                  {
                    "--i": i,
                  } as CSSProperties
                }
                aria-hidden="true"
              >
                <span
                  className={cn(
                    "absolute inset-0 bg-info/60 origin-left transition-transform duration-[700ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                    lit(i) ? "scale-x-100" : "scale-x-0",
                  )}
                />
                {lit(i) && state !== "idle" && (
                  <RelaySpark index={i} running={state === "running"} />
                )}
                {i === fresh && state !== "idle" && (
                  <RelaySpark key={handoffs} index={i} burst running />
                )}
              </span>
            ))}
            {agents.map((a, i) => {
              const st = stateOf(i);
              const isOpen = open?.i === i;
              const isShimmering = state === "running" && st === "active";
              return (
                <ControlButton
                  key={a.id}
                  ref={(el) => {
                    tiles.current[i] = el;
                  }}
                  type="button"
                  data-slot="handoff-relay-agent"
                  className={cn(
                    "grid justify-items-center min-w-0 m-0 px-1 @max-[420px]/hr:px-0.5 py-0 border-0 bg-transparent rounded-[7px] [font-family:inherit] text-inherit cursor-pointer transition-opacity duration-320 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]",
                    st === "waiting" ? "border-dashed" : "opacity-100",
                  )}
                  data-state={st}
                  tabIndex={i === focusAt ? 0 : -1}
                  aria-haspopup="dialog"
                  aria-expanded={isOpen}
                  data-open={isOpen ? "" : undefined}
                  style={
                    {
                      "--c": color(i),
                    } as CSSProperties
                  }
                  onFocus={() => setFocusAt(i)}
                  onKeyDown={(e) => onAgentKey(e, i)}
                  onClick={(e) =>
                    setOpen((o) =>
                      o?.i === i
                        ? null
                        : {
                            i,
                            kb: e.detail === 0,
                          },
                    )
                  }
                  aria-description={`${nameOf(i)}${a.role ? `, ${a.role}` : ""}${a.model ? `, ${a.model}` : ""} – ${st === "active" ? "working" : st === "waiting" ? "waiting" : st}`}
                >
                  <AgentTile active={st === "active"} st={st} isOpen={isOpen}>
                    <Mark id={a.id} busy={st === "active" && state === "running"} />
                  </AgentTile>
                  <span
                    className={cn(
                      "max-w-full truncate @max-[420px]/hr:text-[12px] @max-[420px]/hr:leading-4",
                      isShimmering
                        ? "bg-[linear-gradient(90deg,var(--foreground)_0_40%,color-mix(in_srgb,var(--muted-foreground)_45%,transparent)_50%,var(--foreground)_60%_100%)] bg-[length:250%_100%] bg-clip-text [-webkit-background-clip:text] text-transparent motion-safe:animate-[shimmer_1100ms_linear_infinite] motion-reduce:bg-none motion-reduce:text-foreground"
                        : "text-foreground",
                    )}
                    dir="auto"
                    title={a.name}
                  >
                    {nameOf(i)}
                  </span>
                  <span
                    className={cn(
                      "max-w-full truncate text-[12px] leading-4",
                      st === "failed" ? "text-destructive" : "text-muted-foreground",
                    )}
                    dir="auto"
                  >
                    {st === "failed" ? "Failed" : (a.role ?? "\u00a0")}
                  </span>
                </ControlButton>
              );
            })}
          </div>
        </div>
      )}

      {open &&
        agents[open.i] &&
        tiles.current[open.i] &&
        (() => {
          const i = open.i;
          const a = agents[i];
          const st = stateOf(i);
          const got = gotAt(i);
          const reached = got !== undefined && got <= now && st !== "waiting";
          const mine = seen.filter((e) => e.agent === a.id);
          const steps = mine.filter((e) => !e.to && !e.end).length;
          const cost = mine.reduce(
            (sum, e) => sum + (Number.isFinite(e.cost) ? Math.max(0, e.cost!) : 0),
            0,
          );
          const from = i > 0 ? seen.find((e) => e.to === a.id && e.agent !== a.id) : undefined;
          const out = seen.find(
            (e) => e.agent === a.id && e.to !== undefined && e.to !== a.id && index.has(e.to),
          );
          // The tools it used, each logo once
          const tools: ReactNode[] = [];
          const kinds = new Set<unknown>();
          for (const e of mine) {
            if (!e.logo) continue;
            const kind = isValidElement(e.logo) ? e.logo.type : e.logo;
            if (kinds.has(kind)) continue;
            kinds.add(kind);
            tools.push(
              <span
                key={tools.length}
                className={cn(
                  "grid flex-none place-items-center size-5 overflow-hidden rounded-sm bg-card shadow-xs ring-[1.5px] ring-popover [&+&]:-ml-1 [&>svg]:block [&>svg]:size-full",
                  e.logoFill ? "p-0" : "p-1",
                )}
                data-fill={e.logoFill ? "" : undefined}
              >
                {e.logo}
              </span>,
            );
          }
          const STATUS = {
            active: "Working",
            done: "Done",
            failed: "Failed",
            waiting: "Waiting",
          } as const;
          return (
            <Card anchor={tiles.current[i]!} label={nameOf(i)} focusIn={open.kb} onClose={onClose}>
              <div className="flex items-center gap-1.5 min-w-0 min-h-5">
                <span className={chipVariants({ status: st })} data-status={st}>
                  {STATUS[st]}
                </span>
                <span className="min-w-0 truncate text-muted-foreground">
                  Agent {i + 1} of {n}
                </span>
                <ControlButton
                  type="button"
                  data-slot="handoff-relay-card-close"
                  className="-my-0.5 -mr-1 ml-auto grid place-items-center flex-none size-[22px] [@media(pointer:coarse)]:size-7 p-0 border-0 rounded-[5px] bg-transparent text-muted-foreground cursor-pointer hover:bg-muted hover:text-foreground [-webkit-tap-highlight-color:transparent]"
                  aria-label="Close"
                  onClick={() => onClose(true)}
                >
                  <CloseIcon />
                </ControlButton>
              </div>
              <div
                className="flex items-center gap-2.5 min-w-0"
                style={
                  {
                    "--c": color(i),
                  } as CSSProperties
                }
              >
                <span className="grid flex-none place-items-center size-8 rounded-md bg-card shadow-xs ring-1 ring-border/75 [color:var(--c)]">
                  <Mark id={a.id} busy={st === "active" && state === "running"} />
                </span>
                <span className="grid flex-[1_1_0] min-w-0">
                  <span
                    className="min-w-0 truncate text-[13px] leading-[18px] font-medium text-foreground"
                    dir="auto"
                  >
                    {nameOf(i)}
                  </span>
                  {(a.role || a.model) && (
                    <span className="min-w-0 truncate text-muted-foreground" dir="auto">
                      {[a.role, a.model].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </span>
                {tools.length > 0 && <span className="flex flex-none">{tools}</span>}
              </div>
              {(from || out) && (
                <ul
                  className="grid gap-1 m-0 pt-2 p-0 list-none border-t border-border/75"
                  aria-label="Handoffs"
                >
                  {from && (
                    <li className="flex items-baseline gap-1.5 min-w-0">
                      <span className="flex-none w-[30px] truncate text-muted-foreground">
                        From
                      </span>
                      <span className="flex-none font-medium text-foreground">
                        {nameOf(index.get(from.agent), from.agent)}
                      </span>
                      <span className="min-w-0 truncate text-muted-foreground" dir="auto">
                        {from.text}
                      </span>
                    </li>
                  )}
                  {out && (
                    <li className="flex items-baseline gap-1.5 min-w-0">
                      <span className="flex-none w-[30px] truncate text-muted-foreground">To</span>
                      <span className="flex-none font-medium text-foreground">
                        {nameOf(index.get(out.to!), out.to)}
                      </span>
                      <span className="min-w-0 truncate text-muted-foreground" dir="auto">
                        {out.text}
                      </span>
                    </li>
                  )}
                </ul>
              )}
              <dl className="grid grid-cols-3 gap-1.5 m-0 pt-2 border-t border-border/75">
                <div className="min-w-0">
                  <dt className="text-[11px] leading-[14px] text-muted-foreground">Held it</dt>
                  <dd className="m-0 truncate font-medium text-foreground tabular-nums">
                    {reached ? secs(held.get(i) ?? 0) : "–"}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[11px] leading-[14px] text-muted-foreground">Steps</dt>
                  <dd className="m-0 truncate font-medium text-foreground tabular-nums">
                    {reached ? steps : "–"}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[11px] leading-[14px] text-muted-foreground">Cost</dt>
                  <dd className="m-0 truncate font-medium text-foreground tabular-nums">
                    {reached && hasCost ? formatCost(cost) : "–"}
                  </dd>
                </div>
              </dl>
              {!controlled && got !== undefined && (
                <ControlButton
                  type="button"
                  data-slot="handoff-relay-card-jump"
                  className="inline-flex items-center justify-center gap-1.5 h-7 [@media(pointer:coarse)]:min-h-9 m-0 p-0 border-0 rounded-sm bg-card shadow-xs ring-1 ring-border/75 [font-family:inherit] text-[13px] font-medium text-foreground cursor-pointer transition-[background-color,transform] duration-150 motion-reduce:transition-none hover:bg-muted/70 active:scale-[0.98] [&>svg]:text-muted-foreground [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]"
                  onClick={() => {
                    seek(got);
                    onClose(true);
                  }}
                >
                  <ArrowIcon />
                  Jump to {secs(got)}
                </ControlButton>
              )}
            </Card>
          );
        })()}

      <ol
        ref={logRef}
        data-slot="handoff-relay-log"
        className="grid content-start [height:calc(var(--hr-rows)*var(--hr-row))] mx-0 my-2 p-0 list-none overflow-y-auto overscroll-contain no-scrollbar [&::-webkit-scrollbar]:hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        tabIndex={0}
        aria-label="Handoff log"
        onScroll={onScroll}
        onWheel={byHand}
        onTouchMove={byHand}
        onKeyDown={byHand}
        onPointerDown={byHand}
      >
        {seen.length === 0 && (
          <li className="grid place-items-center [height:calc(var(--hr-rows)*var(--hr-row))] text-muted-foreground/55">
            {events.length ? "Waiting for the first step" : "Nothing logged yet"}
          </li>
        )}
        {seen.map((e, i) => {
          const who = index.get(e.agent);
          const to = e.to !== undefined ? index.get(e.to) : undefined;
          const kind = e.end ? e.end : to !== undefined ? "handoff" : "step";
          const hasLogo = Boolean(e.logo && kind === "step");
          const isStepMark = kind === "step" && !hasLogo;
          return (
            <li
              key={i}
              data-slot="handoff-relay-row"
              className="flex items-center gap-2.5 min-w-0 [height:var(--hr-row)] px-4 py-0 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[220ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
              data-kind={kind}
            >
              {/* The tool's logo on a small white tile – or, for a handoff and a step without a tool, the agent's mark */}
              <span
                className={cn(
                  "grid flex-none place-items-center size-5 overflow-hidden rounded-sm bg-card shadow-xs ring-1 ring-border/75 [&>svg]:block [&>svg]:size-full",
                  hasLogo && e.logoFill ? "p-0" : "p-1",
                  isStepMark ? "text-muted-foreground/50" : "[color:var(--c)]",
                )}
                data-fill={hasLogo && e.logoFill ? "" : undefined}
                style={
                  {
                    "--c": color(to ?? who ?? 0),
                  } as CSSProperties
                }
              >
                {hasLogo ? e.logo : <Mark id={agents[to ?? who ?? -1]?.id ?? e.agent} small />}
              </span>
              <span className="flex-[1_1_0] min-w-0 truncate" dir="auto">
                {kind === "handoff" ? (
                  <>
                    <span className="text-foreground">{nameOf(who, e.agent)}</span>
                    <span
                      className="inline-block mx-[5px] text-muted-foreground/55 [&:dir(rtl)]:scale-x-[-1]"
                      aria-label="to"
                    >
                      →
                    </span>
                    <span className="text-foreground">{nameOf(to)}</span>{" "}
                    <span className="text-muted-foreground">{e.text}</span>
                  </>
                ) : e.end ? (
                  <>
                    <span
                      className={badgeVariants({ kind: e.end })}
                      data-kind={e.end}
                      title={e.text}
                    >
                      {e.text}
                    </span>{" "}
                    {e.note && <span className="text-muted-foreground">{e.note}</span>}
                  </>
                ) : (
                  <>
                    {e.text} {e.note && <span className="text-muted-foreground">{e.note}</span>}
                  </>
                )}
              </span>
              <span className="flex-none min-w-[34px] text-[12px] leading-4 text-right text-muted-foreground tabular-nums">
                {secs(e.at)}
              </span>
            </li>
          );
        })}
      </ol>

      <footer
        data-slot="handoff-relay-foot"
        className="flex items-center gap-2 min-w-0 h-11 pr-2 pl-4 shadow-[inset_0_0.5px_0_var(--border)]"
      >
        <span
          className="min-w-0 truncate motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[220ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
          key={`${state}-${holder}`}
        >
          {state === "done" ? (
            <>
              <span
                className={cn(badgeVariants({ kind: ended!.end }), "max-w-[60%]")}
                data-kind={ended!.end}
                title={ended!.text}
              >
                {ended!.text}
              </span>{" "}
              in <span className="tabular-nums">{secs(ended!.at)}</span>
              {handoffs > 0 && (
                <>
                  <span className="text-muted-foreground/55"> · </span>
                  {handoffs} {handoffs === 1 ? "handoff" : "handoffs"}
                </>
              )}
            </>
          ) : state === "paused" ? (
            <>
              Paused at <span className="tabular-nums">{secs(now)}</span>
            </>
          ) : state === "idle" || holder < 0 ? (
            <>Ready to start</>
          ) : (
            <>
              <span
                className="inline-grid place-items-center w-3 h-5 mr-2 align-top [color:var(--c)]"
                style={
                  {
                    "--c": color(holder),
                  } as CSSProperties
                }
              >
                <Mark id={agents[holder].id} busy={state === "running"} small />
              </span>
              <span className="text-foreground">{nameOf(holder)}</span>
              <span className="text-muted-foreground/55"> · </span>
              <span dir="auto">{agents[holder].doing ?? latestStep?.text ?? "working"}</span>
            </>
          )}
        </span>
        {!controlled && events.length > 0 && (
          <span className="flex flex-none items-center gap-1 ml-auto">
            {state !== "done" && (
              <ControlButton
                type="button"
                data-slot="handoff-relay-restart"
                className="grid place-items-center size-7 [@media(pointer:coarse)]:size-9 m-0 p-0 border-0 rounded-sm bg-transparent text-muted-foreground cursor-pointer transition-[background-color,color,opacity,transform] duration-150 motion-reduce:transition-none not-disabled:hover:bg-muted not-disabled:hover:text-foreground active:scale-[0.97] disabled:cursor-default disabled:opacity-40 [-webkit-tap-highlight-color:transparent]"
                onClick={restart}
                disabled={state === "idle"}
                aria-label="Restart"
                title="Restart"
              >
                <RestartIcon />
              </ControlButton>
            )}
            <ControlButton
              type="button"
              data-slot="handoff-relay-toggle"
              className="inline-flex items-center gap-1.5 h-7 [@media(pointer:coarse)]:min-h-9 m-0 pr-2.5 pl-1.5 py-0 border-0 rounded-sm bg-card shadow-xs ring-1 ring-border/75 [font-family:inherit] text-[13px] font-medium text-foreground cursor-pointer transition-[background-color,transform] duration-150 motion-reduce:transition-none hover:bg-muted/70 active:scale-[0.97] [&>svg]:text-muted-foreground [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]"
              onClick={toggle}
            >
              {state === "running" ? (
                <PauseIcon />
              ) : state === "done" ? (
                <RestartIcon />
              ) : (
                <PlayIcon />
              )}
              {label}
            </ControlButton>
          </span>
        )}
      </footer>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {said}
      </div>
    </div>
  );
}
