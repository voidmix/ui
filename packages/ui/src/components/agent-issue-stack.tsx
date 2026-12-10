"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { cancelMotionFrame, scheduleMotionFrame } from "../lib/motion-frame";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

/*
 * Agent Issue Stack – issues your agents found or are working on, one at a time.
 *   · a card shows one piece of work: a tinted tile with its kind icon, the pull request, merge or branch it lives in
 *     and when it came in, the title, two lines of what's going on, and at the foot its priority, how many users it
 *     touches or the size of the change, and who's on it – an agent's pixel mark, twinkling while it works
 *   · two ways to show them, both going on by themselves (hover, focus and reduced motion pause it):
 *     "stack" – stacked like toasts, the cards behind peeking out above; the front card slides down and away and
 *               joins the back while the next moves up. Click, swipe, the arrows or the buttons to go yourself
 *     "cycle" – the next issue waits above as a compact strip, the one before below; the strip above opens into the
 *               full card while the open one folds into the strip below. Click a strip or use the arrows
 */

export type IssuePriority = "urgent" | "high" | "medium" | "low";

/** The agent on it – its pixel mark comes from its id, in its color, twinkling while it works */
export type IssueOwner = {
  kind?: "agent";
  id: string;
  name: string;
  color?: string;
  working?: boolean;
};

export type AgentIssue = {
  id: string;
  /** Where the work lives – an open pull request, a merge or a branch, with its label as given ("#412", "feat/csv-export") */
  ref?: {
    kind: "pr" | "merged" | "branch";
    label: string;
  };
  title: string;
  /** What happened – two lines, the rest ends in … */
  text?: string;
  /** A small glyph for the kind of work, on a tile tinted with color */
  icon?: ReactNode;
  /** The tile's tint – any CSS color, the icon's own color works best */
  color?: string;
  /** When it came in, as shown – "12 min ago" */
  time?: string;
  priority?: IssuePriority;
  /** How many users it touches */
  users?: number;
  /** The size of the change – lines added and removed */
  diff?: {
    add: number;
    del: number;
  };
  owner?: IssueOwner;
};

export type AgentIssueStackProps = {
  issues: AgentIssue[];
  /** "stack" – toasts on top of each other; "cycle" – strips above and below the open card */
  variant?: "stack" | "cycle";
  /** Go on to the next issue by itself – on by default; hover, focus and reduced motion pause it */
  autoPlay?: boolean;
  /** How long each issue stays in front, in ms – 3200 by default */
  interval?: number;
  /** The heading for screen readers – "Issues" by default */
  label?: string;
  /** The issue in front changed */
  onChange?: (issue: AgentIssue, index: number) => void;
  className?: string;
};

/* ---------- Helpers ---------- */

const FULL = 164; // a card's height
const COMPACT = 44; // a strip's height, in the cycle
const GAP = 8;
const SHOWN = 3; // cards visible behind the front one, in the stack

/* The cycle's places, top to bottom – a card always moves one way through them */
const SLOTS = {
  above: -22,
  top: 0,
  open: COMPACT + GAP,
  bottom: COMPACT + GAP * 2 + FULL,
  below: COMPACT + GAP * 2 + FULL + 22,
} as const;

type Slot = keyof typeof SLOTS;

const ORDER: Slot[] = ["above", "top", "open", "bottom", "below"];

/** Where a card sits in the cycle, from how far it is after the open one */
const slotOf = (rel: number, n: number): Slot => {
  if (rel === 0) return "open";
  if (rel === 1) return "top";
  if (n >= 4 && rel === n - 1) return "bottom";
  if (n >= 3 && rel === (n >= 4 ? n - 2 : n - 1)) return "below";
  return "above";
};

const PRIORITY: Record<
  IssuePriority,
  {
    label: string;
    level: number;
  }
> = {
  urgent: { label: "Urgent", level: 4 },
  high: { label: "High", level: 3 },
  medium: { label: "Medium", level: 2 },
  low: { label: "Low", level: 1 },
};

const num = (n: number) =>
  new Intl.NumberFormat("en", {
    notation: n >= 1e5 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(Math.max(0, Math.round(n)));

/** Goes on by itself unless it's off, hovered, focused, in a hidden tab or motion is reduced */
function useAutoPlay(on: boolean, interval: number, step: () => void, key: number) {
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [still, setStill] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setStill(mq.matches);
    const vis = () => setHidden(document.hidden);
    sync();
    vis();
    mq.addEventListener("change", sync);
    document.addEventListener("visibilitychange", vis);
    return () => {
      mq.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);
  const paused = !on || hover || focus || hidden || still;
  const stepRef = useRef(step);
  stepRef.current = step;
  useEffect(() => {
    if (paused) return;
    const t = window.setTimeout(
      () => stepRef.current(),
      Math.max(1200, Number.isFinite(interval) ? interval : 3200),
    );
    return () => window.clearTimeout(t);
  }, [paused, key, interval]);
  return {
    paused,
    hoverProps: {
      onPointerEnter: (e: ReactPointerEvent) => e.pointerType === "mouse" && setHover(true),
      onPointerLeave: () => setHover(false),
    },
    focusProps: {
      onFocus: () => setFocus(true),
      onBlur: (e: FocusEvent<HTMLElement>) =>
        !e.currentTarget.contains(e.relatedTarget as Node | null) && setFocus(false),
    },
  };
}

/* ---------- Pieces ---------- */

/** Who's on it: the agent's pixel mark in its color */
function Owner({ owner }: { owner: IssueOwner }) {
  const cells = pixelPattern(owner.id);
  return (
    <span
      data-slot="agent-issue-stack-mark"
      className="grid flex-none [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px] place-content-center w-4 h-4 [--ais-agent:var(--info)]"
      data-working={owner.working ? "" : undefined}
      style={
        owner.color
          ? ({
              "--ais-agent": owner.color,
            } as CSSProperties)
          : undefined
      }
      aria-hidden="true"
    >
      {cells.map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] [background:var(--ais-agent)]",
            on ? "opacity-100" : owner.working ? "opacity-[0.16]" : "opacity-0",
            owner.working && on && "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]",
          )}
          style={{
            animationDelay: `${WAVE[i]}ms`,
          }}
        />
      ))}
    </span>
  );
}

/** Priority as signal bars – one, two or three lit; urgent lights all three in red-orange */
const PriorityIcon = ({ level }: { level: number }) => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 14 14"
    aria-hidden="true"
    className={cn("block flex-none", level >= 4 ? "text-destructive" : "text-foreground/65")}
  >
    {[0, 1, 2].map((i) => (
      <rect
        key={i}
        x={1.5 + i * 4}
        y={9 - i * 3}
        width="3"
        height={4 + i * 3}
        rx="0.9"
        fill="currentColor"
        opacity={i < level ? 1 : 0.3}
      />
    ))}
  </svg>
);

/* Icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com), redrawn at 16px */
const UsersIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="currentColor"
    className="block flex-none text-muted-foreground"
    aria-hidden="true"
  >
    <circle cx="12" cy="7.5" r="3.5" />
    <path d="M5.5 19.2c.4-3.3 3.1-5.7 6.5-5.7s6.1 2.4 6.5 5.7c.1.7-.5 1.3-1.2 1.3H6.7c-.7 0-1.3-.6-1.2-1.3Z" />
    <circle cx="5.2" cy="9.3" r="2.4" opacity="0.7" />
    <circle cx="18.8" cy="9.3" r="2.4" opacity="0.7" />
    <path
      d="M1.6 17.4c.3-2.2 1.9-3.8 4-4-1.2 1.2-2 2.8-2.2 4.6l-.1.9H2.7c-.7 0-1.2-.7-1.1-1.5ZM22.4 17.4c-.3-2.2-1.9-3.8-4-4 1.2 1.2 2 2.8 2.2 4.6l.1.9h.6c.7 0 1.2-.7 1.1-1.5Z"
      opacity="0.7"
    />
  </svg>
);

const ChevronLeft = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    className="block flex-none"
    aria-hidden="true"
  >
    <path
      d="M15 6l-6 6 6 6"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ChevronRight = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    className="block flex-none"
    aria-hidden="true"
  >
    <path
      d="M9 6l6 6-6 6"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* Where the work lives – Hugeicons Free (MIT), redrawn at 14px */
const RefIcon = ({ kind }: { kind: "pr" | "merged" | "branch" }) => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="block flex-none"
    aria-hidden="true"
  >
    {kind === "pr" ? (
      <>
        <circle cx="6" cy="5.5" r="2.5" />
        <circle cx="6" cy="18.5" r="2.5" />
        <circle cx="18" cy="18.5" r="2.5" />
        <path d="M6 8v8M18 16V9.5a3 3 0 0 0-3-3h-4" />
        <path d="M13 4l-2.5 2.5L13 9" />
      </>
    ) : kind === "merged" ? (
      <>
        <circle cx="6" cy="5.5" r="2.5" />
        <circle cx="6" cy="18.5" r="2.5" />
        <circle cx="18" cy="12" r="2.5" />
        <path d="M6 8v8M6 8c0 2.5 2 4 4.5 4h5" />
      </>
    ) : (
      <>
        <circle cx="6" cy="18.5" r="2.5" />
        <circle cx="18" cy="5.5" r="2.5" />
        <circle cx="6" cy="5.5" r="2.5" />
        <path d="M6 8v8M18 8c0 5-6 4.5-11 9" />
      </>
    )}
  </svg>
);

const REF_LABEL = {
  pr: "Pull request",
  merged: "Merged",
  branch: "Branch",
} as const;

const Ref = ({ issue, inStrip }: { issue: AgentIssue; inStrip?: boolean }) =>
  issue.ref?.label?.trim() ? (
    <span
      data-slot="agent-issue-stack-ref"
      className={cn(
        "inline-flex flex-[0_1_auto] items-center gap-1 min-w-0 text-[12px] leading-4 font-medium tabular-nums text-muted-foreground",
        inStrip && "max-w-[42%] @max-[320px]:hidden",
      )}
      title={`${REF_LABEL[issue.ref.kind] ?? "Branch"} ${issue.ref.label}`}
    >
      <RefIcon kind={issue.ref.kind in REF_LABEL ? issue.ref.kind : "branch"} />
      <span className="min-w-0 truncate" dir="auto">
        {issue.ref.label.trim()}
      </span>
    </span>
  ) : null;

/** An issue without its own icon: a quiet open circle */
const DefaultIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    className="block flex-none"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="8" />
  </svg>
);

/** A tint the browser can't read falls back to the neutral one */
const okColor = (c?: string) => !!c && (typeof CSS === "undefined" || CSS.supports("color", c));

/** The kind icon on its tinted tile */
const Tile = ({ issue, small }: { issue: AgentIssue; small?: boolean }) => (
  <span
    data-slot="agent-issue-stack-tile"
    className={cn(
      "grid flex-none place-items-center rounded-[7px] [--ais-tint:var(--muted-foreground)] [background:color-mix(in_srgb,var(--ais-tint)_12%,transparent)] dark:[background:color-mix(in_srgb,var(--ais-tint)_20%,transparent)]",
      small
        ? "w-[26px] h-[26px] [&>svg]:w-[15px] [&>svg]:h-[15px]"
        : "w-6 h-6 [&>svg]:w-3.5 [&>svg]:h-3.5",
      !issue.icon && "text-muted-foreground",
    )}
    data-small={small ? "" : undefined}
    data-plain={issue.icon ? undefined : ""}
    style={
      okColor(issue.color)
        ? ({
            "--ais-tint": issue.color,
          } as CSSProperties)
        : undefined
    }
  >
    {issue.icon ?? <DefaultIcon />}
  </span>
);

/** One issue's card content – the same in both variants */
function IssueBody({ issue, id }: { issue: AgentIssue; id: string }) {
  const p = PRIORITY[issue.priority ?? "medium"] ?? PRIORITY.medium;
  const owner = issue.owner;
  const who = owner ? owner.name.trim() || "Agent" : "";
  return (
    <>
      <div data-slot="agent-issue-stack-head" className="flex items-center gap-2 h-6 mb-2.5">
        <Tile issue={issue} />
        <Ref issue={issue} />
        {issue.time ? (
          <span
            data-slot="agent-issue-stack-time"
            className="flex-1 min-w-0 truncate text-[12px] leading-4 text-end text-muted-foreground"
            dir="auto"
          >
            {issue.time}
          </span>
        ) : null}
      </div>
      <p
        data-slot="agent-issue-stack-title"
        className="m-0 min-w-0 truncate text-[14px] font-medium leading-5 text-foreground"
        id={id}
        dir="auto"
      >
        {issue.title.trim() || "Untitled issue"}
      </p>
      {issue.text ? (
        <p
          data-slot="agent-issue-stack-text"
          className="m-0 mt-1 line-clamp-2 [overflow-wrap:anywhere] text-muted-foreground"
          dir="auto"
        >
          {issue.text}
        </p>
      ) : null}
      <div
        data-slot="agent-issue-stack-foot"
        className="flex flex-none items-center gap-2.5 h-5 min-w-0 mt-auto mb-3.5 text-[12px] leading-4 tabular-nums"
      >
        <span
          data-slot="agent-issue-stack-prio"
          className="inline-flex flex-none items-center gap-1.5 text-muted-foreground"
          data-priority={issue.priority ?? "medium"}
        >
          <PriorityIcon level={p.level} />
          {p.label}
        </span>
        {issue.users !== undefined && Number.isFinite(issue.users) ? (
          <span
            data-slot="agent-issue-stack-users"
            className="inline-flex flex-none items-center gap-1 text-muted-foreground"
            title={`${num(issue.users)} ${issue.users === 1 ? "user" : "users"} impacted`}
          >
            <UsersIcon />
            {num(issue.users)}
          </span>
        ) : null}
        {issue.diff && Number.isFinite(issue.diff.add) && Number.isFinite(issue.diff.del) ? (
          <span
            data-slot="agent-issue-stack-diff"
            className="inline-flex flex-none gap-1.5 text-muted-foreground"
            title={`${num(issue.diff.add)} lines added, ${num(issue.diff.del)} removed`}
          >
            <b className="font-normal">+{num(issue.diff.add)}</b>
            <i className="not-italic font-normal">−{num(issue.diff.del)}</i>
          </span>
        ) : null}
        {owner ? (
          <span
            data-slot="agent-issue-stack-who"
            className="flex flex-1 items-center justify-end gap-1.5 min-w-0 text-muted-foreground"
            title={who}
          >
            <span className="min-w-0 truncate" dir="auto">
              {owner.working ? `${who} is on it` : who}
            </span>
            <Owner owner={owner} />
          </span>
        ) : null}
      </div>
    </>
  );
}

/* ---------- The component ---------- */

const FRONT_SHADOW =
  "shadow-[0_0_0_0.5px_var(--border),0_10px_28px_-12px_rgba(0,0,0,0.16),0_1px_2px_0_rgba(0,0,0,0.05)] dark:shadow-[0_0_0_0.5px_var(--border),0_10px_28px_-12px_rgba(0,0,0,0.7)]";

export function AgentIssueStack({
  issues,
  variant = "stack",
  autoPlay = true,
  interval = 3200,
  label = "Issues",
  onChange,
  className,
}: AgentIssueStackProps) {
  const uid = useId();
  const n = issues.length;
  const [at, setAt] = useState(0);
  const front = n ? Math.min(at, n - 1) : 0;
  const cycle = variant === "cycle";

  // Stack: the card on its way out slides down and fades, then takes its place at the back
  const [leaving, setLeaving] = useState<string | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Cycle: which way the last move went, and the cards that wrap round – one frame out of sight at the far end, then in
  const [dir, setDir] = useState<1 | -1>(1);
  const [snap, setSnap] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    if (!snap.size) return;
    let b = 0;
    const a = scheduleMotionFrame(() => (b = scheduleMotionFrame(() => setSnap(new Set()))));
    return () => {
      cancelMotionFrame(a);
      cancelMotionFrame(b);
    };
  }, [snap]);

  // A key per issue, even when two share an id
  const keys = (() => {
    const seen = new Map<string, number>();
    return issues.map((issue) => {
      const k = seen.get(issue.id) ?? 0;
      seen.set(issue.id, k + 1);
      return k ? `${issue.id}~${k}` : issue.id;
    });
  })();
  const keyOf = (i: number) => keys[i];

  const go = (to: number, d: 1 | -1) => {
    if (n < 2) return;
    const next = ((to % n) + n) % n;
    if (next === front) return;
    if (cycle) {
      const wrap = new Set<string>();
      issues.forEach((_, i) => {
        const from = ORDER.indexOf(slotOf((i - front + n) % n, n));
        const into = ORDER.indexOf(slotOf((i - next + n) % n, n));
        if ((d === 1 && into < from) || (d === -1 && into > from)) wrap.add(keyOf(i));
      });
      setDir(d);
      setSnap(wrap);
    } else if (d === 1) {
      setLeaving(keyOf(front));
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setLeaving(null), 280);
    } else setLeaving(null);
    setAt(next);
    onChange?.(issues[next], next);
  };
  const next = () => go(front + 1, 1);
  const prev = () => go(front - 1, -1);
  const auto = useAutoPlay(autoPlay && n > 1, interval, next, front);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") return (e.preventDefault(), next());
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") return (e.preventDefault(), prev());
    if (e.key === "Home") return (e.preventDefault(), go(0, -1));
    if (e.key === "End") return (e.preventDefault(), go(n - 1, 1));
  };

  // Stack: a swipe sideways on the front card goes on – left to the next, right back
  const swipe = useRef<{
    x: number;
    y: number;
    id: number;
  } | null>(null);
  const [drag, setDrag] = useState(0);
  const moved = useRef(false);
  const onDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    swipe.current = {
      x: e.clientX,
      y: e.clientY,
      id: e.pointerId,
    };
    moved.current = false;
  };
  const onMove = (e: ReactPointerEvent<HTMLElement>) => {
    const s = swipe.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    if (!moved.current && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(e.clientY - s.y)) {
      moved.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (moved.current) setDrag(dx);
  };
  const onUp = () => {
    const d = drag;
    swipe.current = null;
    setDrag(0);
    if (!moved.current) return;
    if (d < -60) next();
    else if (d > 60) prev();
  };

  const behind = Math.min(SHOWN, Math.max(0, n - 1));

  return (
    <div
      data-slot="agent-issue-stack"
      className={cn(
        "box-border grid justify-items-center gap-3.5 w-full font-sans text-[13px] leading-5 tracking-[-0.15px] text-start text-muted-foreground antialiased",
        className,
      )}
      data-variant={cycle ? "cycle" : "stack"}
      {...auto.hoverProps}
    >
      <div
        data-slot="agent-issue-stack-viewport"
        className={cn(
          "@container relative w-full max-w-[360px] rounded-[16px] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          cycle
            ? "h-[268px] data-[empty]:h-auto"
            : "grid grid-cols-[minmax(0,1fr)] pt-[calc(var(--ais-behind,0)*10px)] touch-pan-y",
        )}
        role="region"
        aria-roledescription="carousel"
        aria-label={label}
        tabIndex={0}
        data-empty={n === 0 ? "" : undefined}
        onKeyDown={onKey}
        {...auto.focusProps}
        style={
          {
            "--ais-behind": behind,
            // Cycle: only as tall as what's shown – no strip above with one issue, none below with fewer than four
            height:
              cycle && n
                ? n === 1
                  ? FULL
                  : n >= 4
                    ? SLOTS.bottom + COMPACT
                    : SLOTS.open + FULL
                : undefined,
          } as CSSProperties
        }
      >
        {n === 0 ? (
          <p
            data-slot="agent-issue-stack-empty"
            className="m-0 py-10 text-center text-muted-foreground"
          >
            No open issues
          </p>
        ) : (
          issues.map((issue, i) => {
            const rel = (i - front + n) % n;
            const title = issue.title.trim() || "Untitled issue";
            const body = <IssueBody issue={issue} id={`${uid}-${i}`} />;
            const common = {
              role: "group",
              "aria-roledescription": "slide",
              "aria-label": `${i + 1} of ${n}: ${title}`,
              "aria-hidden": rel !== 0,
            } as const;
            if (cycle) {
              const wraps = snap.has(keys[i]);
              const slot: Slot = wraps ? (dir === 1 ? "above" : "below") : slotOf(rel, n);
              const isOpen = slot === "open";
              const strip = slot === "top" || slot === "bottom";
              const hiddenEdge = slot === "above" || slot === "below";
              return (
                <article
                  key={keys[i]}
                  data-slot="agent-issue-stack-card"
                  data-position={slot}
                  data-snap={wraps ? "" : undefined}
                  className={cn(
                    "absolute overflow-hidden bg-card border border-border/70 select-none forced-colors:border-[CanvasText]",
                    isOpen
                      ? cn("inset-x-0 h-[164px] rounded-panel", FRONT_SHADOW)
                      : hiddenEdge
                        ? "inset-x-6 h-11 rounded-[11px] shadow-card opacity-0 pointer-events-none"
                        : "inset-x-3.5 h-11 rounded-[11px] shadow-card",
                    strip && "cursor-pointer",
                    wraps
                      ? "transition-none"
                      : "[transition:top_640ms_cubic-bezier(0.32,0.72,0,1),left_640ms_cubic-bezier(0.32,0.72,0,1),right_640ms_cubic-bezier(0.32,0.72,0,1),height_640ms_cubic-bezier(0.32,0.72,0,1),border-radius_640ms_cubic-bezier(0.32,0.72,0,1),box-shadow_640ms_ease,opacity_360ms_ease] motion-reduce:transition-none",
                  )}
                  {...common}
                  style={{
                    top: n === 1 ? 0 : SLOTS[slot],
                    zIndex: isOpen ? 3 : strip ? 2 : 1,
                  }}
                  onClick={() => (slot === "top" ? next() : slot === "bottom" ? prev() : undefined)}
                >
                  <div
                    data-slot="agent-issue-stack-strip"
                    className={cn(
                      "absolute inset-x-0 top-0 flex items-center gap-2 h-11 pe-3 ps-[9px] motion-reduce:transition-none",
                      isOpen
                        ? "opacity-0 blur-[4px] [transition:opacity_160ms_ease,filter_160ms_ease]"
                        : "opacity-100 blur-0 [transition:opacity_260ms_ease_240ms,filter_260ms_ease_240ms]",
                    )}
                  >
                    <Tile issue={issue} small />
                    <span
                      data-slot="agent-issue-stack-name"
                      className="flex-1 min-w-0 truncate text-[12px] font-medium leading-4 text-foreground"
                      dir="auto"
                    >
                      {issue.title.trim() || "Untitled issue"}
                    </span>
                    <Ref issue={issue} inStrip />
                  </div>
                  <div
                    data-slot="agent-issue-stack-full"
                    className={cn(
                      "absolute top-0 left-1/2 w-[100cqw] flex flex-col h-[164px] pt-3.5 px-4 motion-reduce:transition-none",
                      isOpen
                        ? "opacity-100 blur-0 [transform:translate(-50%,0)] [transition:opacity_380ms_ease_180ms,filter_380ms_ease_180ms,transform_480ms_cubic-bezier(0.32,0.72,0,1)_180ms] pointer-events-auto"
                        : "opacity-0 blur-[6px] [transform:translate(-50%,6px)] [transition:opacity_200ms_ease,filter_200ms_ease,transform_200ms_ease] pointer-events-none",
                    )}
                  >
                    {body}
                  </div>
                </article>
              );
            }
            const out = leaving === keys[i];
            const pos = Math.min(rel, SHOWN + 1);
            const isDragging = rel === 0 && Boolean(drag);
            return (
              <article
                key={keys[i]}
                data-slot="agent-issue-stack-card"
                data-pos={pos}
                data-leave={out ? "" : undefined}
                data-drag={isDragging ? "" : undefined}
                className={cn(
                  "col-start-1 row-start-1 min-w-0 rounded-panel bg-card border border-border/70 select-none cursor-pointer origin-top forced-colors:border-[CanvasText] motion-reduce:transition-none",
                  pos === 0 ? FRONT_SHADOW : "shadow-card",
                  pos === 1 && "opacity-85",
                  pos === 2 && "opacity-60",
                  pos === 3 && "opacity-35",
                  pos >= 4 && "opacity-0 pointer-events-none",
                  out
                    ? "opacity-0 [transform:translateY(28px)_scale(0.96)] [transition:transform_280ms_cubic-bezier(0.32,0.72,0,1),opacity_220ms_ease]"
                    : cn(
                        "[transform:translate(var(--ais-drag,0px),calc(var(--ais-pos)*-10px))_scale(calc(1-var(--ais-pos)*0.05))]",
                        isDragging
                          ? "[transition:opacity_320ms_ease]"
                          : "[transition:transform_420ms_cubic-bezier(0.32,0.72,0,1),opacity_320ms_ease,box-shadow_320ms_ease]",
                      ),
                )}
                {...common}
                style={
                  {
                    "--ais-pos": Math.min(rel, SHOWN),
                    "--ais-drag": rel === 0 ? `${drag}px` : "0px",
                    zIndex: out ? n + 1 : n - rel,
                  } as CSSProperties
                }
                onPointerDown={rel === 0 ? onDown : undefined}
                onPointerMove={rel === 0 ? onMove : undefined}
                onPointerUp={rel === 0 ? onUp : undefined}
                onPointerCancel={rel === 0 ? onUp : undefined}
                onClick={() => {
                  if (moved.current) return;
                  if (rel === 0) next();
                  else go(i, -1);
                }}
              >
                <div
                  data-slot="agent-issue-stack-full"
                  className={cn(
                    "flex flex-col h-[164px] pt-3.5 px-4 transition-opacity duration-[240ms] ease-in-out motion-reduce:transition-none",
                    pos !== 0 && !out && "opacity-0",
                  )}
                >
                  {body}
                </div>
              </article>
            );
          })
        )}
      </div>
      {!cycle && n > 1 ? (
        <div data-slot="agent-issue-stack-nav" className="flex items-center gap-2">
          <ControlButton
            type="button"
            data-slot="agent-issue-stack-prev"
            className="grid place-items-center w-7 h-7 [@media(pointer:coarse)]:w-9 [@media(pointer:coarse)]:h-9 p-0 border border-border/70 rounded-sm bg-card shadow-xs text-muted-foreground cursor-pointer transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] forced-colors:border-[CanvasText]"
            aria-label="Previous issue"
            onClick={prev}
          >
            <ChevronLeft />
          </ControlButton>
          <span
            data-slot="agent-issue-stack-count"
            className="min-w-11 text-[12px] leading-4 text-center tabular-nums text-muted-foreground"
            aria-live={auto.paused ? "polite" : "off"}
          >
            {`${front + 1} / ${n}`}
          </span>
          <ControlButton
            type="button"
            data-slot="agent-issue-stack-next"
            className="grid place-items-center w-7 h-7 [@media(pointer:coarse)]:w-9 [@media(pointer:coarse)]:h-9 p-0 border border-border/70 rounded-sm bg-card shadow-xs text-muted-foreground cursor-pointer transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] forced-colors:border-[CanvasText]"
            aria-label="Next issue"
            onClick={next}
          >
            <ChevronRight />
          </ControlButton>
        </div>
      ) : null}
      {cycle ? (
        <span className="sr-only" aria-live={auto.paused ? "polite" : "off"}>
          {n ? `${front + 1} of ${n}: ${issues[front].title}` : ""}
        </span>
      ) : null}
    </div>
  );
}

export default AgentIssueStack;
