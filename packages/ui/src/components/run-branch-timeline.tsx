"use client";

import { formatSeconds as clock } from "../internal/duration";
import { PauseIcon as Pause, PlayIcon as Play } from "../internal/inline-icons";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cancelMotionFrame, scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

/*
 * Agent Branches – one agent run that forks into sub-agents and joins back, drawn like a git graph.
 *   · one card like Agent Lanes: the lead agent's lane along the top, "now" on the right edge, the past sliding
 *     left and fading out there – the run plays again and again, so the lanes are always full
 *   · when the lead splits the work, new lanes curve out of its lane – one per sub-agent, each in its own colour
 *   · every lane carries its tasks as blocks; the running one grows into "now" and shimmers
 *   · a sub-agent that's done curves back into the lead's lane; the join counts 2/3, 3/3 and the lead goes on
 *   · lanes free again are reused by the next fork, so the card stays as tall as the most agents at once
 * Point at an agent (or focus its name) to light its branch. Pause stops the clock.
 */

export type BranchTone = "blue" | "purple" | "teal" | "orange" | "pink" | "green";

export type BranchAgent = {
  id: string;
  name: string;
  /** The agent it branches off – leave it out for the lead */
  parent?: string;
  /** Seconds into the run that it branches off its parent (sub-agents) */
  start?: number;
  /** Seconds into the run that it's done and returns (sub-agents) – the end of its last task when left out */
  end?: number;
  /** Its colour – taken in turn from the palette when left out */
  tone?: BranchTone;
  /** Tokens in its context before it starts – its instructions; 3k for the lead, 1.5k for a sub-agent by default */
  base?: number;
  /** Tokens it hands back to its parent at the join – the summary; 2k by default */
  summary?: number;
};

export type BranchTask = {
  id: string;
  agent: string;
  label: string;
  /** Seconds into the run */
  start: number;
  end: number;
  failed?: boolean;
  /** Tokens the task adds to its agent's context – they come in as it runs */
  tokens?: number;
  /** A small logo before the label – the tool it used */
  tool?: ReactNode;
};

export type RunBranchTimelineProps = {
  /** The run's name, in the bar */
  title: string;
  agents: BranchAgent[];
  tasks: BranchTask[];
  /** The run's length in seconds – the end of the last task when left out */
  duration?: number;
  /** Seconds into the run it opens at – halfway into the first fork when left out, so the lanes are full from the start */
  startAt?: number;
  /** How many seconds the card shows, "now" on its right edge – three quarters of the run by default */
  window?: number;
  /** Plays the run again and again, the window sliding with the clock – on by default; reduced motion keeps it still */
  autoPlay?: boolean;
  /** Every agent's context window, in tokens – 200k by default */
  contextLimit?: number;
  /** How much faster than real time it plays – 4 by default */
  speed?: number;
  className?: string;
};

/* ---------- Helpers ---------- */

type Lane = {
  agent: BranchAgent;
  row: number;
  tone: BranchTone;
  from: number;
  to: number;
  joinAt: number;
  parentRow: number | null;
  nth: number;
  of: number;
};

type Group = {
  key: string;
  parent: string;
  at: number;
  joinAt: number;
  kids: string[];
};

const ROW = 52; // a lane: its name above, its line and blocks below
const LINE_Y = 34; // where the line runs inside a lane
const R = 10; // the rounded corners where a line turns
const GAP = 6; // between the vertical lines of one fork, so none lies on another
const SPARK = 0.16; // the length of the spark running along a line, as a share of it
const TONES: BranchTone[] = ["blue", "purple", "teal", "orange", "pink", "green"];
const BETWEEN = 2.5; // seconds between one run and the next

const TONE_CLASS: Record<BranchTone, string> = {
  blue: "[--tone:var(--info)]",
  purple: "[--tone:var(--chart-5)]",
  teal: "[--tone:var(--ui-teal)]",
  orange: "[--tone:var(--chart-1)]",
  pink: "[--tone:var(--ui-pink)]",
  green: "[--tone:var(--success)]",
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const num = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);

function Mark({ id, busy }: { id: string; busy?: boolean }) {
  return (
    <span
      data-slot="agent-branches-mark"
      className="grid flex-none [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px] place-content-center w-3.5 h-3.5"
      data-busy={busy ? "" : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] [background:var(--tone)]",
            on ? "opacity-100" : busy ? "opacity-[0.16]" : "opacity-0",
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

/* Icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com), redrawn at 16px */

const Branch = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="block flex-none"
    aria-hidden="true"
  >
    <circle cx="6" cy="5.5" r="2" />
    <circle cx="6" cy="18.5" r="2" />
    <circle cx="18" cy="8.5" r="2" />
    <path d="M6 7.5v9M18 10.5c0 4-6 3.5-11 6.5" />
  </svg>
);

/** A spark running once along a line – a few dashes, each a little shorter, for a soft tail; p is how far it got */
function Spark({ d, p, tone }: { d: string; p: number; tone: BranchTone }) {
  return (
    <g
      data-slot="agent-branches-spark"
      className={cn(
        "[filter:drop-shadow(0_0_3px_color-mix(in_srgb,var(--tone)_70%,transparent))]",
        TONE_CLASS[tone],
      )}
      data-tone={tone}
    >
      {[1, 0.66, 0.33].map((k) => {
        const len = SPARK * k;
        return (
          <path
            key={k}
            d={d}
            pathLength={1}
            className="fill-none [stroke:var(--tone)] [stroke-width:2.25] [stroke-linecap:round] [stroke-opacity:0.45]"
            style={{
              strokeDasharray: `${len} 2`,
              strokeDashoffset: len - p * (1 + len),
            }}
          />
        );
      })}
    </g>
  );
}

/* ---------- The component ---------- */

export function RunBranchTimeline({
  title,
  agents,
  tasks,
  duration,
  startAt,
  window: windowS,
  contextLimit = 200000,
  autoPlay = true,
  speed = 4,
  className,
}: RunBranchTimelineProps) {
  // The run laid out: who forks off whom and when, where every lane sits, when each group joins back
  const plan = useMemo(() => {
    const byId = new Map(agents.map((a) => [a.id, a]));
    const lead = agents.find((a) => !a.parent || !byId.has(a.parent)) ?? agents[0];
    const lastOf = (id: string) =>
      Math.max(0, ...tasks.filter((t) => t.agent === id).map((t) => num(t.end)));
    const firstOf = (id: string) =>
      Math.min(...tasks.filter((t) => t.agent === id).map((t) => num(t.start)), Infinity);
    const total = Math.max(1, num(duration, 0) || Math.max(1, ...tasks.map((t) => num(t.end))));
    // Sub-agents grouped by fork: same parent, same moment
    const subs = agents.filter((a) => a !== lead && a.parent && byId.has(a.parent));
    const groups = new Map<string, Group>();
    subs.forEach((a) => {
      const at = num(a.start, Math.max(0, firstOf(a.id) - 1));
      const key = `${a.parent}@${at}`;
      const g = groups.get(key) ?? {
        key,
        parent: a.parent!,
        at,
        joinAt: at,
        kids: [],
      };
      g.kids.push(a.id);
      g.joinAt = Math.max(g.joinAt, num(a.end, lastOf(a.id)));
      groups.set(key, g);
    });
    // A little time after the slowest returns, the join happens
    groups.forEach((g) => (g.joinAt = Math.min(total, g.joinAt + total * 0.012)));
    // Rows: the lead on top; every sub-agent takes the first row free from its fork until its group joins
    const lanes: Lane[] = [];
    const busyUntil: number[] = [Infinity];
    if (lead)
      lanes.push({
        agent: lead,
        row: 0,
        tone: lead.tone ?? "blue",
        from: 0,
        to: total,
        joinAt: total,
        parentRow: null,
        nth: 0,
        of: 1,
      });
    const ordered = [...groups.values()].sort((a, b) => a.at - b.at);
    let k = 1;
    ordered.forEach((g) => {
      g.kids.forEach((id) => {
        const a = byId.get(id)!;
        let row = 1;
        while (row < busyUntil.length && busyUntil[row] > g.at) row++;
        busyUntil[row] = g.joinAt;
        const parentLane = lanes.find((l) => l.agent.id === g.parent);
        lanes.push({
          agent: a,
          row,
          tone: a.tone ?? TONES[k++ % TONES.length],
          from: g.at,
          to: num(a.end, lastOf(id)),
          joinAt: g.joinAt,
          parentRow: parentLane?.row ?? 0,
          nth: 0,
          of: g.kids.length,
        });
      });
      // Top to bottom: the slot of each in its fork
      lanes
        .filter((l) => g.kids.includes(l.agent.id))
        .sort((a, b) => a.row - b.row)
        .forEach((l, i) => (l.nth = i));
    });
    return {
      lead,
      lanes,
      groups: ordered,
      total,
      rows: Math.max(1, busyUntil.length),
    };
  }, [agents, tasks, duration]);

  // The clock never stops: like Agent Lanes the window slides with it – "now" on the right edge, the past moving left and
  // fading out there. The run plays again and again, a short pause between two, so the lanes are always full
  const [still, setStill] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setStill(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const [playing, setPlaying] = useState(autoPlay);
  const span = plan.total + BETWEEN; // one run and the pause after it
  const win = clamp(num(windowS, plan.total * 0.75), 5, plan.total * 2); // how much time the card shows
  // It opens with work on the lanes: halfway into the first fork (or at startAt)
  const first = plan.groups[0];
  const opening = clamp(num(startAt, first ? (first.at + first.joinAt) / 2 : 0), 0, plan.total);
  const [T, setT] = useState(opening);
  const tRef = useRef(opening);
  tRef.current = T;
  useEffect(() => {
    if (still || !playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(100, now - last);
      last = now;
      setT(tRef.current + (dt / 1000) * Math.max(0.1, speed));
      raf = scheduleMotionFrame(tick);
    };
    raf = scheduleMotionFrame(tick);
    return () => cancelMotionFrame(raf);
  }, [still, playing, speed]);

  // The track's width, for the x of every moment
  const trackRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const sync = () => setW(el.clientWidth);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  /** x of a moment on the run's endless clock – now on the right edge */
  const X = (abs: number) => w * (1 - (T - abs) / win);
  const y = (row: number) => row * ROW + LINE_Y;

  // Pointing at an agent's name lights its branch; the others fade
  const [hot, setHot] = useState<string | null>(null);
  const laneOf = (id: string) => plan.lanes.find((l) => l.agent.id === id);

  // The run playing now, and where it is
  const kNow = Math.floor(T / span);
  const lt = T - kNow * span;
  const done = lt >= plan.total;
  const tNow = Math.min(lt, plan.total);
  const activeAgents = new Set(
    tasks.filter((k) => num(k.start) <= tNow && num(k.end) > tNow && !done).map((k) => k.agent),
  );
  const subsRunning = done
    ? 0
    : plan.lanes.filter((l) => l.row > 0 && l.from <= tNow && tNow < l.to).length;
  const openGroup = done ? undefined : plan.groups.find((g) => g.at <= tNow && tNow < g.joinAt);
  const back = openGroup ? openGroup.kids.filter((id) => (laneOf(id)?.to ?? 0) <= tNow).length : 0;

  // Context: what each agent holds right now – its instructions, what its tasks brought in so far, and for a parent the
  // summaries its sub-agents handed back at the join. The sub-agents read the bulk; the lead only gets their summaries
  const limit = Math.max(1000, num(contextLimit, 200000));
  const context = plan.lanes.map((l) => {
    const a = l.agent;
    const started = l.row === 0 || tNow >= l.from;
    let used = started ? num(a.base, l.row === 0 ? 3000 : 1500) : 0;
    tasks
      .filter((task) => task.agent === a.id)
      .forEach((task) => {
        const s0 = num(task.start);
        const e0 = num(task.end, s0);
        const f = e0 > s0 ? clamp((tNow - s0) / (e0 - s0), 0, 1) : tNow >= s0 ? 1 : 0;
        used += f * Math.max(0, num(task.tokens));
      });
    plan.groups
      .filter((g) => g.parent === a.id && tNow >= g.joinAt)
      .forEach((g) =>
        g.kids.forEach(
          (id) =>
            (used += Math.max(
              0,
              num(plan.lanes.find((x) => x.agent.id === id)?.agent.summary, 2000),
            )),
        ),
      );
    return {
      lane: l,
      used,
      started,
      busy: activeAgents.has(a.id),
    };
  });
  const tok = (n: number) =>
    n >= 1e6
      ? `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M`
      : n >= 1000
        ? `${Math.round(n / 1000)}k`
        : `${Math.round(n)}`;

  // Ticks: round steps back from now – fixed on the card while the work slides under them
  const stepS =
    [1, 2, 5, 10, 15, 20, 30, 60, 120, 300, 600, 900, 1800, 3600].find((k) => win / k <= 4) ?? win;
  const ticks = Array.from(
    {
      length: Math.floor(win / stepS),
    },
    (_, i) => (i + 1) * stepS,
  ).filter((s) => w * (1 - s / win) > 24);

  /** One run on the clock: its lines, fork and join points and lanes, as far as it got */
  const drawRun = (k: number) => {
    const off = k * span;
    const t = clamp(T - off, 0, plan.total);
    const x = (s: number) => X(s + off);
    const progress = (a: number, b: number) =>
      b <= a ? (t >= a ? 1 : 0) : clamp((t - a) / (b - a), 0, 1);
    const busyHere = k === kNow ? activeAgents : new Set<string>();
    const lines = plan.lanes.map((l) => {
      const id = l.agent.id;
      const on =
        hot === id || (hot && l.agent.parent === hot) || (hot && laneOf(hot)?.agent.parent === id);
      const toneClass = TONE_CLASS[l.tone];
      // A fork's vertical lines sit side by side: out, the deepest lane turns first (left), so none crosses another's
      // corner; back, the deepest turns last (right)
      const outX = x(l.from) + (l.of - 1 - l.nth) * GAP;
      const backX = x(l.joinAt) - (l.of - 1 - l.nth) * GAP;
      const startX = l.row === 0 ? x(0) : x(l.from) + 28 + (l.of - 1) * GAP;
      const paths: ReactNode[] = [];
      // Out: from the parent's line straight down, a rounded corner, along into its own lane – a spark runs down it
      if (l.parentRow !== null && t >= l.from) {
        const y0 = y(l.parentRow);
        const y1 = y(l.row);
        const d = `M${outX} ${y0}V${y1 - R}Q${outX} ${y1} ${outX + R} ${y1}H${startX}`;
        const p = progress(l.from, l.from + plan.total * 0.03);
        paths.push(
          <path
            key="out"
            d={d}
            pathLength={1}
            className={cn(
              "fill-none [stroke:color-mix(in_srgb,var(--tone)_55%,transparent)] data-[hot]:[stroke:var(--tone)] [stroke-width:1.5] [stroke-linecap:round] [stroke-dasharray:1] [transition:stroke_200ms_ease] motion-reduce:transition-none",
              toneClass,
            )}
            data-tone={l.tone}
            data-hot={on ? "" : undefined}
            style={{
              strokeDashoffset: 1 - p,
            }}
          />,
        );
        const sp = progress(l.from, l.from + plan.total * 0.045);
        if (!still && sp > 0 && sp < 1)
          paths.push(<Spark key="out-spark" d={d} p={sp} tone={l.tone} />);
      }
      // Along: its own line, up to now or its end – but not where it waits on a fork of its own: that stretch is
      // dashed, and a solid line under it would show through
      const ownGroups = plan.groups.filter((g) => g.parent === id);
      const until = Math.min(t, l.row === 0 ? plan.total : l.to);
      let from = l.row === 0 ? 0 : l.from;
      const segs: [number, number][] = [];
      ownGroups.forEach((g) => {
        if (g.at > from) segs.push([from, Math.min(g.at, until)]);
        from = Math.max(from, g.joinAt);
      });
      if (until > from) segs.push([from, until]);
      segs.forEach(([a, b], i) => {
        const xa = Math.max(startX, x(a));
        const xb = x(b);
        if (xb > xa)
          paths.push(
            <path
              key={`along-${i}`}
              d={`M${xa} ${y(l.row)}H${xb}`}
              className={cn(
                "fill-none [stroke:color-mix(in_srgb,var(--tone)_45%,transparent)] data-[hot]:[stroke:var(--tone)] [stroke-width:1.5] [stroke-linecap:round] [transition:stroke_200ms_ease] motion-reduce:transition-none",
                toneClass,
              )}
              data-tone={l.tone}
              data-hot={on ? "" : undefined}
            />,
          );
      });
      // The lead's line goes on, quieter, into the next run
      if (l.row === 0 && t >= plan.total && T - off > plan.total) {
        const xa = x(plan.total);
        const xb = Math.min(x(span), X(T));
        if (xb > xa)
          paths.push(
            <path
              key="between"
              d={`M${xa} ${y(0)}H${xb}`}
              className={cn(
                "fill-none [stroke:color-mix(in_srgb,var(--tone)_45%,transparent)] [stroke-width:1.5] [stroke-linecap:round] [stroke-dasharray:2_4] [transition:stroke_200ms_ease] motion-reduce:transition-none",
                toneClass,
              )}
              data-wait=""
              data-tone={l.tone}
            />,
          );
      }
      // Back: done, it waits dotted along its lane up to now; at the join a rounded corner turns it straight up into
      // the parent – all of a fork's lanes turn together, the moment the last one is back, and a spark runs up
      if (l.parentRow !== null && t >= l.to) {
        const x1 = x(l.to);
        const y1 = y(l.row);
        const y0 = y(l.parentRow);
        const bend = Math.max(x1, backX - R);
        const waitTo = Math.min(x(t), bend);
        if (waitTo > x1)
          paths.push(
            <path
              key="wait"
              d={`M${x1} ${y1}H${waitTo}`}
              className={cn(
                "fill-none [stroke:color-mix(in_srgb,var(--tone)_45%,transparent)] data-[hot]:[stroke:var(--tone)] [stroke-width:1.5] [stroke-linecap:round] [stroke-dasharray:2_4] [transition:stroke_200ms_ease] motion-reduce:transition-none",
                toneClass,
              )}
              data-wait=""
              data-tone={l.tone}
              data-hot={on ? "" : undefined}
            />,
          );
        const turn = l.joinAt - plan.total * 0.012;
        if (t >= turn) {
          const d = `M${bend} ${y1}Q${backX} ${y1} ${backX} ${y1 - R}V${y0}`;
          paths.push(
            <path
              key="back"
              d={d}
              pathLength={1}
              className={cn(
                "fill-none [stroke:color-mix(in_srgb,var(--tone)_55%,transparent)] data-[hot]:[stroke:var(--tone)] [stroke-width:1.5] [stroke-linecap:round] [stroke-dasharray:1] [transition:stroke_200ms_ease] motion-reduce:transition-none",
                toneClass,
              )}
              data-tone={l.tone}
              data-hot={on ? "" : undefined}
              style={{
                strokeDashoffset: 1 - progress(turn, l.joinAt),
              }}
            />,
          );
          const sp = progress(turn, l.joinAt + plan.total * 0.012);
          if (!still && sp > 0 && sp < 1)
            paths.push(<Spark key="back-spark" d={d} p={sp} tone={l.tone} />);
        }
      }
      return (
        <g
          key={`${k}-${id}`}
          data-faded={hot && !on ? "" : undefined}
          className="transition-opacity duration-200 ease-in-out data-[faded]:opacity-25 motion-reduce:transition-none"
        >
          {paths}
        </g>
      );
    });
    // The parent's wait: dashed between a fork and its join
    const waits = plan.groups.map((g) => {
      const pl = laneOf(g.parent);
      if (!pl || t < g.at) return null;
      return (
        <path
          key={`${k}-${g.key}`}
          d={`M${x(g.at)} ${y(pl.row)}H${x(Math.min(t, g.joinAt))}`}
          className={cn(
            "fill-none [stroke:color-mix(in_srgb,var(--tone)_40%,transparent)] [stroke-width:1.5] [stroke-dasharray:2_4] [stroke-linecap:round]",
            TONE_CLASS[pl.tone],
          )}
          data-tone={pl.tone}
        />
      );
    });
    // Fork and join points on the parent's line
    const points = plan.groups.map((g) => {
      const pl = laneOf(g.parent);
      if (!pl || t < g.at) return null;
      const joined = t >= g.joinAt;
      const n = g.kids.filter((id) => (laneOf(id)?.to ?? 0) <= t).length;
      const toneClass = TONE_CLASS[pl.tone];
      return (
        <span key={`${k}-${g.key}`}>
          <i
            data-slot="agent-branches-node"
            className={cn(
              "absolute z-2 w-[9px] h-[9px] rounded-full bg-card [box-shadow:inset_0_0_0_1.5px_color-mix(in_srgb,var(--tone)_70%,transparent)] -translate-x-1/2 -translate-y-1/2 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
              toneClass,
            )}
            data-tone={pl.tone}
            style={{
              left: x(g.at),
              top: y(pl.row),
            }}
            aria-hidden="true"
          />
          <span
            data-slot="agent-branches-join"
            className={cn(
              "absolute z-2 px-[5px] py-0 rounded-[5px] bg-card [box-shadow:inset_0_0_0_1px_var(--border)] text-muted-foreground text-[10.5px] font-medium leading-4 whitespace-nowrap -translate-x-1/2 -translate-y-1/2 [transition:background-color_300ms_ease,color_300ms_ease,box-shadow_300ms_ease] motion-reduce:transition-none data-[joined]:[background:color-mix(in_srgb,var(--tone)_12%,var(--card))] data-[joined]:shadow-none data-[joined]:[color:color-mix(in_srgb,var(--tone)_80%,#000)] dark:data-[joined]:[color:color-mix(in_srgb,var(--tone)_70%,#fff)] forced-colors:border forced-colors:border-[CanvasText]",
              toneClass,
            )}
            data-joined={joined ? "" : undefined}
            data-tone={pl.tone}
            style={{
              left: x(g.joinAt),
              top: y(pl.row),
            }}
            title={`${n} of ${g.kids.length} back`}
          >
            {n}/{g.kids.length}
          </span>
        </span>
      );
    });
    // The lanes: a name where a sub-agent's begins (the lead's sits fixed on the left), its tasks as blocks
    const lanes = plan.lanes.map((l) => {
      const id = l.agent.id;
      if (l.row > 0 && t < l.from) return null;
      const on = !hot || hot === id || l.agent.parent === hot || laneOf(hot)?.agent.parent === id;
      const busy = busyHere.has(id);
      const labelLeft = x(l.from) + 30 + (l.of - 1) * GAP;
      const labelInset = Math.max(0, Math.min(labelLeft, w - 20));
      const showLabel = l.row > 0 && w >= 20 && labelLeft < w && labelLeft > -110;
      return (
        <div
          key={`${k}-${id}`}
          data-slot="agent-branches-lane"
          className={cn(
            "absolute inset-x-0 z-1 h-[52px] transition-opacity duration-200 ease-in-out data-[faded]:opacity-35 motion-reduce:transition-none",
            TONE_CLASS[l.tone],
          )}
          data-tone={l.tone}
          data-faded={on ? undefined : ""}
          style={{
            top: l.row * ROW,
          }}
        >
          {showLabel && (
            <ControlButton
              type="button"
              data-slot="agent-branches-who"
              className="absolute top-0.5 inline-flex items-center gap-1.5 max-w-[220px] h-[18px] m-0 ps-0.5 pe-1 py-0 border-0 rounded-[5px] bg-transparent text-[12px] font-medium leading-[18px] text-foreground whitespace-nowrap cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-1 motion-safe:duration-300 motion-safe:fill-mode-both"
              style={{
                left: labelInset,
                maxWidth: Math.min(220, w - labelInset),
              }}
              tabIndex={k === kNow ? 0 : -1}
              data-busy={busy ? "" : undefined}
              aria-label={`${l.agent.name}${busy ? ", working" : t >= l.to ? ", done" : ""}`}
              onPointerEnter={() => setHot(id)}
              onPointerLeave={() => setHot(null)}
              onFocus={() => setHot(id)}
              onBlur={() => setHot(null)}
            >
              <Mark id={id} busy={busy} />
              <span dir="auto" className="min-w-0 truncate @max-[560px]:hidden">
                {l.agent.name}
              </span>
            </ControlButton>
          )}
          {tasks
            .filter((task) => task.agent === id && num(task.start) < t)
            .map((task) => {
              const s = num(task.start);
              const e = num(task.end, s);
              const live = e > t;
              const left = x(s);
              const width = Math.max(2, x(Math.min(e, t)) - left - 2);
              if (left + width < 0) return null;
              return (
                <span
                  key={task.id}
                  data-slot="agent-branches-block"
                  className={cn(
                    "absolute flex items-center gap-[5px] h-[22px] px-[7px] py-0 overflow-hidden rounded-sm text-[11.5px] font-medium leading-4 whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
                    "[background:color-mix(in_srgb,var(--tone)_11%,var(--card))] dark:[background:color-mix(in_srgb,var(--tone)_18%,var(--card))] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,var(--tone)_30%,transparent)] [color:color-mix(in_srgb,var(--tone)_70%,#000)] dark:[color:color-mix(in_srgb,var(--tone)_65%,#fff)]",
                    "data-[failed]:[--tone:var(--destructive)]",
                    "data-[live]:[background:color-mix(in_srgb,var(--tone)_16%,var(--card))] data-[live]:[box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,var(--tone)_45%,transparent),inset_-2px_0_0_var(--tone)]",
                    "data-[live]:after:content-[''] data-[live]:after:absolute data-[live]:after:inset-0 data-[live]:after:[background:linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.55)_50%,transparent_100%)_0_0/50%_100%_no-repeat] dark:data-[live]:after:[background-image:linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.12)_50%,transparent_100%)] data-[live]:after:motion-safe:animate-[shimmer-sweep_2000ms_ease-in-out_infinite] motion-reduce:data-[live]:after:hidden",
                  )}
                  data-live={live ? "" : undefined}
                  data-failed={task.failed && !live ? "" : undefined}
                  style={{
                    left,
                    width,
                    top: LINE_Y - 11,
                  }}
                  title={`${task.label} · ${clock(s)}–${live ? "now" : clock(e)}`}
                >
                  {task.tool && (
                    <span
                      data-slot="agent-branches-tool"
                      className="grid flex-none place-items-center w-3 h-3 [&>svg]:w-3 [&>svg]:h-3"
                    >
                      {task.tool}
                    </span>
                  )}
                  <span
                    data-slot="agent-branches-label"
                    className="min-w-0 truncate @max-[560px]:hidden"
                    dir="auto"
                  >
                    {task.label}
                  </span>
                </span>
              );
            })}
        </div>
      );
    });
    return {
      lines,
      waits,
      points,
      lanes,
    };
  };

  // Every run that reaches into the window – usually the one playing and the end of the one before
  const runs: number[] = [];
  for (let k = Math.floor((T - win) / span); k <= kNow; k++) runs.push(k);
  const drawn = runs.map(drawRun);
  const lead = plan.lanes[0];
  const leadBusy = !!lead && activeAgents.has(lead.agent.id);

  if (!plan.lead)
    return (
      <section
        data-slot="agent-branches"
        className={cn(
          "@container relative box-border w-full font-sans text-[13px] leading-5 text-start tabular-nums text-muted-foreground antialiased",
          className,
        )}
        aria-label={`${title} – agent branches`}
      >
        <div
          data-slot="agent-branches-card"
          className="rounded-panel bg-card shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_rgb(0_0_0/0.4)]"
        >
          <p
            data-slot="agent-branches-empty"
            className="m-0 px-4 py-12 text-center text-muted-foreground"
          >
            No agents in this run yet
          </p>
        </div>
      </section>
    );

  return (
    <section
      data-slot="agent-branches"
      className={cn(
        "@container relative box-border w-full font-sans text-[13px] leading-5 text-start tabular-nums text-muted-foreground antialiased",
        className,
      )}
      aria-label={`${title} – agent branches`}
    >
      <div data-slot="agent-branches-frame" className="relative">
        <div
          data-slot="agent-branches-card"
          className="relative z-1 rounded-panel bg-card shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_rgb(0_0_0/0.4)]"
        >
          <div
            data-slot="agent-branches-bar"
            className="flex items-center gap-2.5 min-w-0 py-3 pe-3 ps-4 border-b-[0.5px] border-border"
          >
            <span
              data-slot="agent-branches-icon"
              className="grid flex-none place-items-center text-muted-foreground"
            >
              <Branch />
            </span>
            <b
              data-slot="agent-branches-title"
              className="flex-[0_1_auto] max-w-[55%] @max-[560px]:max-w-none min-w-0 truncate font-medium text-foreground"
              title={title}
            >
              {title}
            </b>
            <span
              data-slot="agent-branches-summary"
              className="flex flex-1 min-w-0 overflow-hidden text-[12px] leading-4 whitespace-nowrap text-muted-foreground @max-[560px]:hidden"
            >
              {done ? (
                <span
                  data-kind="done"
                  className="inline-flex items-center gap-1.5 min-w-0 truncate before:content-[''] before:flex-none before:w-1.5 before:h-1.5 before:rounded-full before:bg-success"
                >
                  Done · {plan.lanes.length - 1} sub-agents
                </span>
              ) : subsRunning ? (
                <span
                  data-kind="running"
                  className="inline-flex items-center gap-1.5 min-w-0 truncate before:content-[''] before:flex-none before:w-[9px] before:h-[9px] before:rounded-full before:border-[1.5px] before:border-info/25 before:border-t-info before:motion-safe:animate-[spin_800ms_linear_infinite]"
                >
                  {subsRunning} {subsRunning === 1 ? "sub-agent" : "sub-agents"} at work
                </span>
              ) : (
                <span
                  data-kind="lead"
                  className="inline-flex items-center gap-1.5 min-w-0 truncate before:content-[''] before:flex-none before:w-[9px] before:h-[9px] before:rounded-full before:border-[1.5px] before:border-info/25 before:border-t-info before:motion-safe:animate-[spin_800ms_linear_infinite]"
                >
                  {plan.lead?.name ?? "Lead"} at work
                </span>
              )}
            </span>
            <span
              data-slot="agent-branches-clock"
              className="flex-none px-[7px] py-px rounded-sm bg-foreground/[0.04] dark:bg-foreground/[0.06] text-muted-foreground text-[12px] font-medium leading-4"
            >
              {clock(tNow)} / {clock(plan.total)}
            </span>
            {!still && (
              <ControlButton
                type="button"
                data-slot="agent-branches-toggle"
                className="grid flex-none place-items-center w-[26px] h-[26px] [@media(pointer:coarse)]:w-9 [@media(pointer:coarse)]:h-9 p-0 border-0 rounded-[7px] bg-transparent text-muted-foreground cursor-pointer transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                aria-label={playing ? "Pause" : "Play"}
                onClick={() => setPlaying((p) => !p)}
              >
                {playing ? <Pause /> : <Play />}
              </ControlButton>
            )}
          </div>
          <div
            data-slot="agent-branches-body"
            className="[--abrc-pad:20px] @max-[560px]:[--abrc-pad:12px] pt-[30px] pb-4 px-(--abrc-pad)"
          >
            <div data-slot="agent-branches-ticks" className="relative h-0" aria-hidden="true">
              {ticks.map((s) => (
                <span
                  key={s}
                  className="absolute bottom-2 text-[11px] leading-[14px] text-muted-foreground whitespace-nowrap -translate-x-1/2"
                  style={{
                    left: w * (1 - s / win),
                  }}
                >
                  −{s < 60 ? `${s}s` : clock(s)}
                </span>
              ))}
            </div>
            <div
              ref={trackRef}
              data-slot="agent-branches-track"
              className="relative transition-[height] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none before:content-[''] before:absolute before:top-0 before:bottom-0 before:[inset-inline:calc(var(--abrc-pad)*-1)] before:[background:repeating-linear-gradient(to_bottom,transparent_0,transparent_51.5px,var(--border)_51.5px,var(--border)_52px)] before:[mask-image:linear-gradient(to_bottom,#000_calc(100%-1px),transparent_calc(100%-1px))] before:pointer-events-none"
              style={{
                height: plan.rows * ROW,
              }}
              data-hot={hot ? "" : undefined}
            >
              <div
                data-slot="agent-branches-grid"
                className="absolute inset-0 pointer-events-none"
                aria-hidden="true"
              >
                {ticks.map((s) => (
                  <i
                    key={s}
                    className="absolute top-0 bottom-0 w-0 border-l-[0.5px] border-dashed border-border"
                    style={{
                      left: w * (1 - s / win),
                    }}
                  />
                ))}
              </div>
              {lead && (
                <div
                  data-slot="agent-branches-lead-lane"
                  className={cn(
                    "absolute inset-x-0 top-0 z-1 h-[52px] pointer-events-none transition-opacity duration-200 ease-in-out data-[faded]:opacity-35 motion-reduce:transition-none",
                    TONE_CLASS[lead.tone],
                  )}
                  data-tone={lead.tone}
                  data-faded={
                    !hot || hot === lead.agent.id || laneOf(hot)?.agent.parent === lead.agent.id
                      ? undefined
                      : ""
                  }
                >
                  <ControlButton
                    type="button"
                    data-slot="agent-branches-who"
                    className="pointer-events-auto absolute top-0.5 inline-flex items-center gap-1.5 max-w-[220px] h-[18px] m-0 ps-0.5 pe-1.5 py-0 border-0 rounded-[5px] bg-card text-[12px] font-medium leading-[18px] text-foreground whitespace-nowrap cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-1 motion-safe:duration-300 motion-safe:fill-mode-both"
                    style={{
                      left: 0,
                    }}
                    data-busy={leadBusy ? "" : undefined}
                    aria-label={`${lead.agent.name}${leadBusy ? ", working" : ""}`}
                    onPointerEnter={() => setHot(lead.agent.id)}
                    onPointerLeave={() => setHot(null)}
                    onFocus={() => setHot(lead.agent.id)}
                    onBlur={() => setHot(null)}
                  >
                    <Mark id={lead.agent.id} busy={leadBusy} />
                    <span dir="auto" className="min-w-0 truncate @max-[560px]:hidden">
                      {lead.agent.name}
                    </span>
                  </ControlButton>
                </div>
              )}
              <div
                data-slot="agent-branches-clip"
                className="absolute inset-x-0 -top-1.5 bottom-0 overflow-hidden [mask-image:linear-gradient(to_right,transparent_0,#000_56px)] [&>*]:translate-y-1.5"
              >
                <svg
                  data-slot="agent-branches-lines"
                  className="block flex-none absolute top-0 left-0 overflow-visible pointer-events-none"
                  width={w}
                  height={plan.rows * ROW}
                  aria-hidden="true"
                >
                  {drawn.map((d) => d.lines)}
                  {drawn.map((d) => d.waits)}
                </svg>
                {drawn.map((d) => d.points)}
                {drawn.map((d) => d.lanes)}
              </div>
              <span
                data-slot="agent-branches-now"
                className="absolute -top-1.5 right-0 bottom-0 z-3 w-0 pointer-events-none border-l border-info/45"
                aria-hidden="true"
              >
                <span className="absolute bottom-full left-0 mb-0.5 -translate-x-1/2 px-[5px] py-0 rounded-[4px] bg-info-soft text-info text-[10px] font-medium leading-[14px]">
                  now
                </span>
              </span>
            </div>
          </div>
        </div>
        <div
          data-slot="agent-branches-context"
          className="relative z-0 -mt-3.5 pt-6 px-4 pb-3 border border-border rounded-panel [background:color-mix(in_srgb,var(--foreground)_4%,var(--card))] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-2 motion-safe:duration-500 motion-safe:delay-200 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
          role="group"
          aria-label="Context windows"
        >
          <div
            data-slot="agent-branches-context-head"
            className="flex justify-between gap-3 mb-1.5 text-[11px] leading-4 text-muted-foreground [&>span:first-child]:text-foreground/75 [&>span:first-child]:font-medium"
          >
            <span>Context</span>
            <span>{tok(limit)} window each</span>
          </div>
          <ul
            data-slot="agent-branches-context-list"
            className="grid grid-cols-2 @max-[560px]:grid-cols-1 gap-x-6 m-0 p-0 list-none"
          >
            {context.map((c) => {
              const full = c.used > limit;
              return (
                <li
                  key={c.lane.agent.id}
                  className={cn(
                    "flex items-center gap-2 min-w-0 h-[22px] transition-opacity duration-200 ease-in-out data-[idle]:[&>svg]:opacity-45 data-[faded]:[&>svg]:opacity-45 motion-reduce:transition-none",
                    TONE_CLASS[c.lane.tone],
                  )}
                  data-tone={c.lane.tone}
                  data-full={full ? "" : undefined}
                  data-idle={c.started ? undefined : ""}
                  data-faded={hot && hot !== c.lane.agent.id ? "" : undefined}
                >
                  <Mark id={c.lane.agent.id} busy={c.busy} />
                  <span
                    data-slot="agent-branches-context-name"
                    className="flex-none w-[104px] @max-[560px]:w-[84px] truncate text-[11.5px] text-muted-foreground"
                    dir="auto"
                    title={c.lane.agent.name}
                  >
                    {c.lane.agent.name}
                  </span>
                  <span
                    data-slot="agent-branches-context-bar"
                    className="flex-1 min-w-6 h-[5px] overflow-hidden rounded-[3px] [background:color-mix(in_srgb,var(--foreground)_7%,transparent)]"
                    aria-hidden="true"
                  >
                    <i
                      className={cn(
                        "block h-full rounded-[inherit] transition-[width] duration-[240ms] ease-linear motion-reduce:transition-none",
                        full
                          ? "bg-destructive"
                          : "[background:color-mix(in_srgb,var(--tone)_70%,transparent)]",
                      )}
                      style={
                        {
                          width: `${clamp(c.used / limit, 0, 1) * 100}%`,
                        } as CSSProperties
                      }
                    />
                  </span>
                  <span
                    data-slot="agent-branches-context-num"
                    className={cn(
                      "flex-none min-w-[30px] text-[11px] font-medium text-end",
                      full ? "text-destructive" : "text-foreground",
                    )}
                    aria-label={`${tok(c.used)} of ${tok(limit)} tokens${full ? ", over the window" : ""}`}
                    title={full ? "Over its context window" : undefined}
                  >
                    {c.started ? tok(c.used) : "–"}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {done
          ? `${title}: done in ${clock(plan.total)} with ${plan.lanes.length - 1} sub-agents`
          : openGroup && back === openGroup.kids.length
            ? `All ${back} sub-agents are back`
            : ""}
      </p>
    </section>
  );
}

export default RunBranchTimeline;
