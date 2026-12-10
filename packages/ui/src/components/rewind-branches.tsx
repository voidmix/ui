"use client";

import { formatSeconds as clock } from "../internal/duration";
import { PauseIcon as Pause, PlayIcon as Play } from "../internal/inline-icons";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cancelMotionFrame, scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

/*
 * Rewind Branches – one agent run that goes wrong, is rewound to a checkpoint and tried again from there, drawn like a
 * git graph, in a single self-contained file.
 *   · the first attempt runs along the top lane, its checkpoints as small squares on the line
 *   · when it fails, the playhead sweeps back to a checkpoint; what came after it turns gray and dashed – the old future
 *   · a new lane branches off at that checkpoint in its own colour and runs on from there, as often as it takes
 *   · each attempt ends in a small tag: what went wrong, or that it passed
 * Point at an attempt (or focus its name) to light its branch. Pause stops the clock.
 */

export type RewindTone = "blue" | "purple" | "teal" | "orange" | "pink" | "green";

export type RewindCheckpoint = {
  id: string;
  /** Seconds into the run */
  at: number;
  /** What was true at that point – "Migration written" */
  label: string;
};

export type RewindTask = {
  id: string;
  label: string;
  /** Seconds into the run – a retry carries on the parent's clock from its checkpoint */
  start: number;
  end: number;
  failed?: boolean;
  /** Tokens the task adds to the agent's context – they come in as it runs */
  tokens?: number;
  /** A small logo before the label – the tool it used */
  tool?: ReactNode;
};

export type RewindBranch = {
  id: string;
  /** "Attempt 1", "Retry with backfill" */
  name: string;
  /** The attempt it was rewound from – leave it out for the first */
  parent?: string;
  /** The checkpoint on the parent it starts again from */
  checkpoint?: string;
  tasks: RewindTask[];
  /** Checkpoints saved along this attempt */
  checkpoints?: RewindCheckpoint[];
  /** How it ended – a short tag after its last task */
  result?: {
    ok: boolean;
    label: string;
  };
  /** Its colour – taken in turn from the palette when left out */
  tone?: RewindTone;
  /** Tokens it starts with: the instructions for the first attempt (3k by default), for a retry what it's told about
   * the failure on top of the context restored from its checkpoint (1.5k by default) */
  base?: number;
};

export type RewindBranchesProps = {
  /** The run's name, in the bar */
  title: string;
  /** The attempts in the order they ran – each one after the first is a rewind */
  branches: RewindBranch[];
  /** The agent that runs them – its pixel mark is drawn from it */
  agentId?: string;
  /** Plays the run, the rewinds and the retries again and again – on by default; reduced motion shows the end */
  autoPlay?: boolean;
  /** How much faster than real time it plays – 5 by default */
  speed?: number;
  /** The agent's context window, in tokens – 200k by default */
  contextLimit?: number;
  className?: string;
};

/* ---------- Helpers ---------- */

type Lane = {
  b: RewindBranch;
  row: number;
  tone: RewindTone;
  /** Where it starts on the run's clock – its checkpoint's time for a retry */
  from: number;
  end: number;
  parentRow: number | null;
  /** The checkpoint it starts from, on its parent */
  cp?: RewindCheckpoint;
};

type Step = {
  kind: "play" | "rewind";
  lane: number;
  start: number;
  dur: number;
  from: number;
  to: number;
};

const ROW = 52; // a lane: its name above, its line and blocks below
const LINE_Y = 34; // where the line runs inside a lane
const R = 10; // the rounded corner where a branch turns into its lane
const LEAD = 16; // the straight bit a retry runs along its lane before its first task, so the turn reads
const TAIL = 112; // room on the right for the last tag
const SPARK = 0.18;
const TONES: RewindTone[] = ["blue", "purple", "teal", "orange", "pink", "green"];
const REWIND = 1.5; // real seconds the playhead takes to sweep back
const FORK = 0.5; // real seconds the new branch takes to curve out
const HOLD = 4; // real seconds the end stays before it plays again
const FADE = 0.45; // the last part of the hold, fading out

const TONE_CLASS: Record<RewindTone, string> = {
  blue: "[--tone:var(--info)]",
  purple: "[--tone:var(--chart-5)]",
  teal: "[--tone:var(--ui-teal)]",
  orange: "[--tone:var(--chart-1)]",
  pink: "[--tone:var(--ui-pink)]",
  green: "[--tone:var(--success)]",
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const num = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const ease = (p: number) => 1 - Math.pow(1 - clamp(p, 0, 1), 3);

function Mark({ id, busy, gone }: { id: string; busy?: boolean; gone?: boolean }) {
  return (
    <span
      data-slot="rewind-branches-mark"
      className="grid flex-none [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px] place-content-center w-3.5 h-3.5"
      data-busy={busy ? "" : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] transition-colors duration-300 motion-reduce:transition-none",
            gone ? "bg-muted-foreground/45" : "[background:var(--tone)]",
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

const History = ({ size = 16, className }: { size?: number; className?: string }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={cn("block flex-none", className)}
    aria-hidden="true"
  >
    <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9" />
    <path d="M4.5 4.5V9H9M12 8v4l2.5 2" />
  </svg>
);

const Check = () => (
  <svg
    width="10"
    height="10"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="block flex-none"
    aria-hidden="true"
  >
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

const Cross = () => (
  <svg
    width="10"
    height="10"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.6"
    strokeLinecap="round"
    className="block flex-none"
    aria-hidden="true"
  >
    <path d="M7 7l10 10M17 7 7 17" />
  </svg>
);

/** A spark running once along a line – a few dashes, each a little shorter, for a soft tail; p is how far it got */
function Spark({ d, p, tone }: { d: string; p: number; tone: RewindTone }) {
  return (
    <g
      data-slot="rewind-branches-spark"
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
            className="fill-none [stroke:var(--tone)] [stroke-width:2.25] [stroke-linecap:round] [stroke-opacity:0.5]"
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

export function RewindBranches({
  title,
  branches,
  agentId = "agent",
  autoPlay = true,
  speed = 5,
  contextLimit = 200000,
  className,
}: RewindBranchesProps) {
  // The run laid out: every attempt's lane, where it branches off, and the order it all plays in
  const plan = useMemo(() => {
    const lanes: Lane[] = [];
    const seen = new Set<string>();
    branches.forEach((b, i) => {
      if (seen.has(b.id)) return; // an id given twice – the first one counts
      seen.add(b.id);
      // A task without a start time can't be placed – it's left out; one without an end takes no time
      const tasks = (b.tasks ?? []).filter((t) => Number.isFinite(t.start));
      const parent =
        i > 0 ? (lanes.find((l) => l.b.id === b.parent) ?? lanes[lanes.length - 1]) : undefined;
      const cp = parent
        ? ((parent.b.checkpoints ?? []).find((c) => c.id === b.checkpoint) ??
          (parent.b.checkpoints ?? [])[0])
        : undefined;
      const from = parent ? clamp(num(cp?.at, parent.from), parent.from, parent.end) : 0;
      const end = Math.max(from, ...tasks.map((t) => num(t.end)));
      lanes.push({
        b: {
          ...b,
          tasks,
        },
        row: lanes.length,
        tone: b.tone ?? TONES[lanes.length % TONES.length],
        from,
        end,
        parentRow: parent ? parent.row : null,
        cp,
      });
    });
    const total = Math.max(1, ...lanes.map((l) => l.end));
    // What each rewind leaves behind: from the checkpoint on, the attempt it came from (and those between) turn gray
    const gone: {
      lane: number;
      from: number;
      at: number;
    }[] = [];
    lanes.forEach((l, i) => {
      if (i === 0) return;
      const target = l.parentRow ?? 0;
      // The chain from the attempt that just ran up to the one it was rewound to
      let k: number | null = i - 1;
      const guard = new Set<number>();
      while (k !== null && !guard.has(k)) {
        guard.add(k);
        gone.push({
          lane: k,
          from: l.from,
          at: i,
        });
        if (k === target) break;
        k = lanes[k].parentRow;
      }
    });
    return {
      lanes,
      total,
      gone,
    };
  }, [branches]);

  const sp = Math.max(0.1, num(speed, 5));

  // The schedule, in real seconds: an attempt plays, the playhead sweeps back, the next one curves out and plays
  const steps = useMemo(() => {
    const out: Step[] = [];
    let g = 0;
    plan.lanes.forEach((l, i) => {
      if (i > 0) {
        const prev = plan.lanes[i - 1];
        out.push({
          kind: "rewind",
          lane: i,
          start: g,
          dur: REWIND,
          from: prev.end,
          to: l.from,
        });
        g += REWIND;
      }
      const dur = (l.end - l.from) / sp + (i > 0 ? FORK : 0);
      out.push({
        kind: "play",
        lane: i,
        start: g,
        dur,
        from: l.from,
        to: l.end,
      });
      g += dur;
    });
    return {
      list: out,
      end: g,
    };
  }, [plan, sp]);

  const cycle = steps.end + HOLD;
  const [still, setStill] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setStill(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const [playing, setPlaying] = useState(autoPlay);
  // It opens a little into the first attempt, so there's work on the line from the start
  const [G, setG] = useState(0.6);
  const gRef = useRef(G);
  gRef.current = G;

  useEffect(() => {
    if (still || !playing || !plan.lanes.length) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(100, now - last) / 1000;
      last = now;
      setG((gRef.current + dt) % cycle);
      raf = scheduleMotionFrame(tick);
    };
    raf = scheduleMotionFrame(tick);
    return () => cancelMotionFrame(raf);
  }, [still, playing, cycle, plan.lanes.length]);

  const g = still ? steps.end : G;

  // Where everything stands at g: how far each lane has played, where the playhead is, what's gray
  const cur =
    steps.list.find((s) => g >= s.start && g < s.start + s.dur) ??
    steps.list[steps.list.length - 1];
  const finished = g >= steps.end;
  const fading = !still && g > cycle - FADE;

  const played = (i: number) => {
    const l = plan.lanes[i];
    if (finished || !cur) return l.end;
    if (i < cur.lane) return l.end;
    if (i > cur.lane) return -1;
    if (cur.kind === "rewind") return -1; // the lane being rewound into hasn't started
    const local = (g - cur.start) * sp - (i > 0 ? FORK * sp : 0);
    return clamp(l.from + local, l.from, l.end);
  };

  // How far a fresh branch has curved out of its checkpoint, 0–1
  const forked = (i: number) => {
    if (i === 0) return 1;
    if (finished || !cur || i < cur.lane) return 1;
    if (i > cur.lane || cur.kind === "rewind") return 0;
    return clamp((g - cur.start) / FORK, 0, 1);
  };

  const rewinding = !finished && cur?.kind === "rewind";
  const rp = rewinding && cur ? ease((g - cur.start) / cur.dur) : 1;
  const head = !cur
    ? 0
    : finished
      ? (plan.lanes[plan.lanes.length - 1]?.end ?? 0)
      : rewinding
        ? cur.from + (cur.to - cur.from) * rp
        : played(cur.lane);

  // Gray from a checkpoint on, once the playhead has swept back past it
  const goneFrom = (lane: number) => {
    let at = Infinity;
    plan.gone.forEach((x) => {
      if (x.lane !== lane) return;
      const s = steps.list.find((st) => st.kind === "rewind" && st.lane === x.at);
      if (!s) return;
      if (finished || g >= s.start + s.dur * 0.35) at = Math.min(at, x.from);
    });
    return at;
  };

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

  const inner = Math.max(40, w - TAIL);
  const X = (s: number) => (clamp(s, 0, plan.total) / plan.total) * inner;
  const Y = (row: number) => row * ROW + LINE_Y;

  const [hot, setHot] = useState<string | null>(null);
  const lineage = (id: string) => {
    const set = new Set<string>();
    let l = plan.lanes.find((x) => x.b.id === id);
    while (l && !set.has(l.b.id)) {
      set.add(l.b.id);
      l = l.parentRow === null ? undefined : plan.lanes[l.parentRow];
    }
    return set;
  };
  const lit = hot ? lineage(hot) : null;

  // Ticks along the top: round steps of the run's clock
  const stepS =
    [1, 2, 5, 10, 15, 20, 30, 60, 120, 300, 600, 900, 1800, 3600].find(
      (k) => plan.total / k <= 6,
    ) ?? plan.total;
  const ticks = Array.from(
    {
      length: Math.floor(plan.total / stepS) + 1,
    },
    (_, i) => i * stepS,
  ).filter((s) => s <= plan.total);

  // Context: what the agent holds on each attempt. A rewind restores it to what it was at the checkpoint – what came
  // after is dropped – and the retry starts from there with a note on what went wrong
  const limit = Math.max(1000, num(contextLimit, 200000));
  const ctxAt = (i: number, t: number, depth = 0): number => {
    const l = plan.lanes[i];
    if (!l || depth > plan.lanes.length) return 0;
    const from = l.parentRow === null ? 0 : ctxAt(l.parentRow, l.from, depth + 1);
    let used = from + Math.max(0, num(l.b.base, l.parentRow === null ? 3000 : 1500));
    (l.b.tasks ?? []).forEach((task) => {
      const s0 = num(task.start);
      const e0 = Math.max(s0, num(task.end, s0));
      const f = e0 > s0 ? clamp((t - s0) / (e0 - s0), 0, 1) : t >= s0 ? 1 : 0;
      used += f * Math.max(0, num(task.tokens));
    });
    return used;
  };

  const context = plan.lanes.map((l, i) => {
    const p = played(i);
    const started = p >= 0;
    const used = started ? ctxAt(i, p) : 0;
    const restored = l.parentRow === null ? 0 : ctxAt(l.parentRow, l.from);
    const gone = goneFrom(i);
    const kept = started && gone < Infinity ? Math.min(used, ctxAt(i, gone)) : used;
    return {
      lane: l,
      used,
      restored: started ? restored : 0,
      kept,
      started,
      busy: started && !finished && !rewinding && cur?.lane === i && p < l.end,
    };
  });

  // While it rewinds: how much of the context goes
  const dropped =
    rewinding && cur && cur.lane > 0
      ? Math.max(
          0,
          ctxAt(cur.lane - 1, plan.lanes[cur.lane - 1].end) -
            ctxAt(plan.lanes[cur.lane].parentRow ?? 0, plan.lanes[cur.lane].from),
        )
      : 0;

  const tok = (n: number) =>
    n >= 1e6
      ? `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M`
      : n >= 1000
        ? `${Math.round(n / 1000)}k`
        : `${Math.round(n)}`;
  const pct = (n: number) => `${clamp(n / limit, 0, 1) * 100}%`;

  const last = plan.lanes[plan.lanes.length - 1];
  const curLane = cur ? plan.lanes[cur.lane] : undefined;
  const status: {
    kind: string;
    text: string;
    pre?: string;
    who?: string;
    post?: string;
  } = !last
    ? {
        kind: "done",
        text: "",
      }
    : finished
      ? last.b.result?.ok
        ? {
            kind: "done",
            text:
              plan.lanes.length > 1
                ? `Passed after ${plan.lanes.length - 1} ${plan.lanes.length === 2 ? "rewind" : "rewinds"}`
                : "Passed",
          }
        : {
            kind: "stopped",
            text: `Stopped after ${plan.lanes.length} ${plan.lanes.length === 1 ? "attempt" : "attempts"}`,
          }
      : rewinding
        ? {
            kind: "rewind",
            text: `Rewinding to ${curLane?.cp?.label ?? "the start"}`,
            pre: "Rewinding to ",
            who: curLane?.cp?.label ?? "the start",
          }
        : {
            kind: "running",
            text: `${curLane?.b.name ?? "Attempt"} at work`,
            who: curLane?.b.name ?? "Attempt",
            post: " at work",
          };

  if (!plan.lanes.length) {
    return (
      <section
        data-slot="rewind-branches"
        className={cn(
          "@container relative box-border w-full font-sans text-[13px] leading-5 text-left tabular-nums text-muted-foreground antialiased [direction:ltr]",
          className,
        )}
        aria-label={`${title} – rewind branches`}
      >
        <div
          data-slot="rewind-branches-card"
          className="rounded-panel border border-border/70 bg-card shadow-card"
        >
          <p
            data-slot="rewind-branches-empty"
            className="m-0 px-4 py-12 text-center text-muted-foreground"
          >
            No attempts yet
          </p>
        </div>
      </section>
    );
  }

  return (
    <section
      data-slot="rewind-branches"
      className={cn(
        "@container relative box-border w-full font-sans text-[13px] leading-5 text-left tabular-nums text-muted-foreground antialiased [direction:ltr]",
        className,
      )}
      aria-label={`${title} – rewind branches`}
    >
      <div data-slot="rewind-branches-frame" className="relative">
        <div
          data-slot="rewind-branches-card"
          className="relative z-1 rounded-panel border border-border/70 bg-card shadow-card"
        >
          <div
            data-slot="rewind-branches-bar"
            className="flex items-center gap-2.5 min-w-0 py-3 pe-3 ps-4 border-b border-border/70"
          >
            <span
              data-slot="rewind-branches-icon"
              className="grid flex-none place-items-center text-muted-foreground"
            >
              <History />
            </span>
            <b
              data-slot="rewind-branches-title"
              className="flex-[0_1_auto] max-w-[50%] @max-[560px]:max-w-none min-w-0 truncate font-medium text-foreground"
              title={title}
            >
              {title}
            </b>
            <span
              data-slot="rewind-branches-summary"
              className="flex flex-1 min-w-0 overflow-hidden text-[12px] leading-4 whitespace-nowrap text-muted-foreground @max-[560px]:hidden"
            >
              {status.text && (
                <span
                  key={status.kind + status.text}
                  data-kind={status.kind}
                  className={cn(
                    "inline-flex items-center gap-1.5 min-w-0 truncate motion-safe:animate-[fade-in_260ms_ease_both]",
                    status.kind === "running" &&
                      "before:content-[''] before:flex-none before:w-[9px] before:h-[9px] before:rounded-full before:border-[1.5px] before:border-info/25 before:border-t-info before:motion-safe:animate-[spin_800ms_linear_infinite]",
                    status.kind === "rewind" && "text-warning",
                    status.kind === "done" &&
                      "before:content-[''] before:flex-none before:w-1.5 before:h-1.5 before:rounded-full before:bg-success",
                    status.kind === "stopped" &&
                      "before:content-[''] before:flex-none before:w-1.5 before:h-1.5 before:rounded-full before:bg-muted-foreground/45",
                  )}
                >
                  {status.kind === "rewind" && (
                    <History
                      size={12}
                      className="motion-safe:animate-[spin_900ms_linear_infinite_reverse]"
                    />
                  )}
                  {status.who !== undefined ? (
                    <span className="min-w-0 truncate">
                      {status.pre}
                      <bdi>{status.who}</bdi>
                      {status.post}
                    </span>
                  ) : (
                    status.text
                  )}
                </span>
              )}
            </span>
            <span
              data-slot="rewind-branches-clock"
              className="flex-none px-[7px] py-px rounded-sm bg-muted text-muted-foreground text-[12px] font-medium leading-4"
            >
              {clock(head)} / {clock(plan.total)}
            </span>
            {!still && (
              <ControlButton
                type="button"
                data-slot="rewind-branches-toggle"
                className="grid flex-none place-items-center w-[26px] h-[26px] [@media(pointer:coarse)]:w-9 [@media(pointer:coarse)]:h-9 p-0 border-0 rounded-[7px] bg-transparent text-muted-foreground cursor-pointer transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                aria-label={playing ? "Pause" : "Play"}
                onClick={() => setPlaying((p) => !p)}
              >
                {playing ? <Pause /> : <Play />}
              </ControlButton>
            )}
          </div>
          <div
            data-slot="rewind-branches-body"
            className="[--rwbc-pad:20px] @max-[560px]:[--rwbc-pad:12px] pt-[30px] pb-4 px-(--rwbc-pad) transition-opacity duration-[400ms] ease-in-out data-[fading]:opacity-0 motion-reduce:transition-none"
            data-fading={fading ? "" : undefined}
          >
            <div data-slot="rewind-branches-ticks" className="relative h-0" aria-hidden="true">
              {ticks.map((s) => (
                <span
                  key={s}
                  className="absolute bottom-2 text-[11px] leading-[14px] text-muted-foreground whitespace-nowrap -translate-x-1/2 first:translate-x-0"
                  style={{
                    left: X(s),
                  }}
                >
                  {clock(s)}
                </span>
              ))}
            </div>
            <div
              ref={trackRef}
              data-slot="rewind-branches-track"
              className="relative before:content-[''] before:absolute before:top-0 before:bottom-0 before:[inset-inline:calc(var(--rwbc-pad)*-1)] before:[background:repeating-linear-gradient(to_bottom,transparent_0,transparent_51.5px,var(--border)_51.5px,var(--border)_52px)] before:[mask-image:linear-gradient(to_bottom,#000_calc(100%-1px),transparent_calc(100%-1px))] before:pointer-events-none"
              style={{
                height: plan.lanes.length * ROW,
              }}
              data-hot={hot ? "" : undefined}
            >
              <div
                data-slot="rewind-branches-grid"
                className="absolute inset-0 pointer-events-none"
                aria-hidden="true"
              >
                {ticks.map((s) => (
                  <i
                    key={s}
                    className="absolute top-0 bottom-0 w-0 border-l-[0.5px] border-dashed border-border"
                    style={{
                      left: X(s),
                    }}
                  />
                ))}
              </div>
              <svg
                data-slot="rewind-branches-lines"
                className="block flex-none absolute top-0 left-0 overflow-visible pointer-events-none"
                width={w}
                height={plan.lanes.length * ROW}
                aria-hidden="true"
              >
                {plan.lanes.map((l, i) => {
                  const p = played(i);
                  const f = forked(i);
                  if (p < 0 && f <= 0) return null;
                  const y = Y(l.row);
                  const faded = lit && !lit.has(l.b.id);
                  const gone = goneFrom(i);
                  const toneClass = TONE_CLASS[l.tone];
                  const paths: ReactNode[] = [];
                  const startX = l.parentRow === null ? 0 : X(l.from) + R + LEAD;
                  if (l.parentRow !== null) {
                    const d = `M${X(l.from)} ${Y(l.parentRow)}V${y - R}Q${X(l.from)} ${y} ${X(l.from) + R} ${y}H${startX}`;
                    paths.push(
                      <path
                        key="out"
                        d={d}
                        pathLength={1}
                        className={cn(
                          "fill-none [stroke:color-mix(in_srgb,var(--tone)_60%,transparent)] [stroke-width:1.5] [stroke-linecap:round] [stroke-dasharray:1]",
                          toneClass,
                        )}
                        data-tone={l.tone}
                        style={{
                          strokeDashoffset: 1 - f,
                        }}
                      />,
                    );
                    if (!still && f > 0 && f < 1)
                      paths.push(
                        <Spark key="spark" d={`${d}H${startX + 40}`} p={f} tone={l.tone} />,
                      );
                  }
                  if (p >= 0) {
                    const a = startX;
                    const mid = Math.max(a, Math.min(X(p), X(gone)));
                    if (mid > a)
                      paths.push(
                        <path
                          key="live"
                          d={`M${a} ${y}H${mid}`}
                          className={cn(
                            "fill-none [stroke:color-mix(in_srgb,var(--tone)_50%,transparent)] [stroke-width:1.5] [stroke-linecap:round] [transition:stroke_300ms_ease] motion-reduce:transition-none",
                            toneClass,
                          )}
                          data-tone={l.tone}
                        />,
                      );
                    if (X(p) > mid)
                      paths.push(
                        <path
                          key="gone"
                          d={`M${mid} ${y}H${X(p)}`}
                          className={cn(
                            "fill-none [stroke:color-mix(in_srgb,var(--foreground)_22%,transparent)] dark:[stroke:color-mix(in_srgb,var(--foreground)_24%,transparent)] [stroke-width:1.5] [stroke-linecap:round] [stroke-dasharray:2_4] [transition:stroke_300ms_ease] motion-reduce:transition-none",
                            toneClass,
                          )}
                          data-gone=""
                          data-tone={l.tone}
                        />,
                      );
                  }
                  return (
                    <g
                      key={l.b.id}
                      className="transition-opacity duration-200 ease-in-out data-[faded]:opacity-25 motion-reduce:transition-none"
                      data-faded={faded ? "" : undefined}
                    >
                      {paths}
                    </g>
                  );
                })}
              </svg>
              {plan.lanes.map((l, i) => {
                const p = played(i);
                if (p < 0) return null;
                const gone = goneFrom(i);
                const faded = lit && !lit.has(l.b.id);
                const busy = !finished && !rewinding && cur?.lane === i && p < l.end;
                const nameLeft = l.parentRow === null ? 0 : X(l.from) + R + 4;
                const ended = p >= l.end;
                const whoGone = gone <= l.from;
                return (
                  <div
                    key={l.b.id}
                    data-slot="rewind-branches-lane"
                    className={cn(
                      "absolute inset-x-0 z-1 h-[52px] transition-opacity duration-200 ease-in-out data-[faded]:opacity-35 motion-reduce:transition-none",
                      TONE_CLASS[l.tone],
                    )}
                    data-tone={l.tone}
                    data-faded={faded ? "" : undefined}
                    style={{
                      top: l.row * ROW,
                    }}
                  >
                    <ControlButton
                      type="button"
                      data-slot="rewind-branches-who"
                      className="absolute top-0.5 inline-flex items-center gap-1.5 max-w-[240px] h-[18px] m-0 ps-0.5 pe-1 py-0 border-0 rounded-[5px] bg-transparent font-[inherit] text-[12px] font-medium leading-[18px] text-foreground data-[gone]:text-muted-foreground whitespace-nowrap cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-1 motion-safe:duration-300 motion-safe:fill-mode-both"
                      style={{
                        left: nameLeft,
                      }}
                      data-gone={whoGone ? "" : undefined}
                      aria-label={`${l.b.name}${l.cp ? `, from ${l.cp.label}` : ""}${busy ? ", running" : ended && l.b.result ? `, ${l.b.result.ok ? "passed" : "failed"}: ${l.b.result.label}` : ""}`}
                      onPointerEnter={() => setHot(l.b.id)}
                      onPointerLeave={() => setHot(null)}
                      onFocus={() => setHot(l.b.id)}
                      onBlur={() => setHot(null)}
                    >
                      <Mark id={agentId} busy={busy} gone={whoGone} />
                      <span dir="auto" className="min-w-0 truncate @max-[560px]:hidden">
                        {l.b.name}
                      </span>
                    </ControlButton>
                    {(l.b.tasks ?? [])
                      .map((t, k) => ({
                        t,
                        k,
                      }))
                      .filter(({ t }) => num(t.start) < p)
                      .map(({ t, k }) => {
                        const s = num(t.start);
                        const e = Math.max(s, num(t.end, s));
                        const live = busy && e > p;
                        const failed = !!(t.failed && !live);
                        const isGone = s >= gone;
                        const left = Math.max(
                          X(s) + 1,
                          l.parentRow === null ? 0 : X(l.from) + R + LEAD + 1,
                        );
                        const width = Math.max(2, X(Math.min(e, p)) - left - 1);
                        return (
                          <span
                            key={`${t.id}-${k}`}
                            data-slot="rewind-branches-block"
                            className={cn(
                              "absolute flex items-center gap-[5px] h-[22px] px-[7px] py-0 overflow-hidden rounded-sm text-[11.5px] font-medium leading-4 whitespace-nowrap [transition:background-color_400ms_ease,color_400ms_ease,box-shadow_400ms_ease,opacity_400ms_ease] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                              failed && "[--tone:var(--destructive)]",
                              isGone
                                ? "[background:color-mix(in_srgb,var(--foreground)_4%,var(--card))] [box-shadow:inset_0_0_0_0.5px_var(--border)] text-muted-foreground/55"
                                : cn(
                                    "[background:color-mix(in_srgb,var(--tone)_11%,var(--card))] dark:[background:color-mix(in_srgb,var(--tone)_18%,var(--card))] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,var(--tone)_30%,transparent)] [color:color-mix(in_srgb,var(--tone)_70%,#000)] dark:[color:color-mix(in_srgb,var(--tone)_65%,#fff)]",
                                    live &&
                                      "[background:color-mix(in_srgb,var(--tone)_16%,var(--card))] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,var(--tone)_45%,transparent)] after:content-[''] after:absolute after:inset-0 after:[background:linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.55)_50%,transparent_100%)_0_0/50%_100%_no-repeat] dark:after:[background-image:linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.12)_50%,transparent_100%)] after:motion-safe:animate-[shimmer-sweep_2000ms_ease-in-out_infinite] motion-reduce:after:hidden",
                                  ),
                            )}
                            data-live={live ? "" : undefined}
                            data-failed={failed ? "" : undefined}
                            data-gone={isGone ? "" : undefined}
                            style={{
                              left,
                              width,
                              top: LINE_Y - 11,
                            }}
                            title={`${t.label} · ${clock(s)}–${live ? "now" : clock(e)}`}
                          >
                            {t.tool && (
                              <span
                                data-slot="rewind-branches-tool"
                                className="grid flex-none place-items-center w-3 h-3 [&>svg]:w-3 [&>svg]:h-3"
                              >
                                {t.tool}
                              </span>
                            )}
                            <span
                              data-slot="rewind-branches-label"
                              className="min-w-0 truncate @max-[560px]:hidden"
                              dir="auto"
                            >
                              {t.label}
                            </span>
                          </span>
                        );
                      })}
                    {(l.b.checkpoints ?? [])
                      .map((c, k) => ({
                        c,
                        k,
                      }))
                      .filter(({ c }) => num(c.at) <= p && num(c.at) >= l.from)
                      .map(({ c, k }) => {
                        const target = rewinding && curLane?.cp === c;
                        const used = plan.lanes.some(
                          (x, j) => x.cp === c && (finished || (cur && j <= cur.lane)),
                        );
                        const cpGone = num(c.at) > gone;
                        return (
                          <i
                            key={`${c.id}-${k}`}
                            data-slot="rewind-branches-cp"
                            className={cn(
                              "absolute z-2 w-[9px] h-[9px] rounded-[2px] -translate-x-1/2 -translate-y-1/2 [transition:background-color_300ms_ease,box-shadow_300ms_ease] motion-reduce:transition-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]",
                              used
                                ? "[background:color-mix(in_srgb,var(--tone)_70%,var(--card))]"
                                : "bg-card",
                              cpGone
                                ? "[box-shadow:inset_0_0_0_1.5px_color-mix(in_srgb,var(--foreground)_22%,transparent)] dark:[box-shadow:inset_0_0_0_1.5px_color-mix(in_srgb,var(--foreground)_24%,transparent)]"
                                : "[box-shadow:inset_0_0_0_1.5px_color-mix(in_srgb,var(--tone)_70%,transparent)]",
                              target &&
                                "overflow-hidden after:content-[''] after:absolute after:inset-0 after:rounded-[inherit] after:[background:linear-gradient(110deg,transparent_25%,rgba(255,255,255,0.95)_50%,transparent_75%)_0_0/250%_100%_no-repeat] dark:after:[background:linear-gradient(110deg,transparent_25%,rgba(255,255,255,0.6)_50%,transparent_75%)_0_0/250%_100%_no-repeat] after:motion-safe:animate-[shimmer_900ms_ease-in-out_infinite] motion-reduce:after:hidden",
                            )}
                            data-target={target ? "" : undefined}
                            data-used={used ? "" : undefined}
                            data-gone={cpGone ? "" : undefined}
                            style={{
                              left: X(num(c.at)),
                              top: LINE_Y,
                            }}
                            title={`Checkpoint · ${c.label} · ${clock(num(c.at))}`}
                            aria-hidden="true"
                          />
                        );
                      })}
                    {rewinding && curLane?.parentRow === l.row && curLane.cp && (
                      <span
                        data-slot="rewind-branches-cp-label"
                        className="absolute z-3 mt-2.5 px-1.5 py-0 rounded-[5px] bg-warning-soft text-warning text-[10.5px] font-medium leading-4 whitespace-nowrap -translate-x-1/2 motion-safe:animate-[fade-in_220ms_ease_both] forced-colors:border forced-colors:border-[CanvasText]"
                        style={{
                          left: X(curLane.cp.at),
                          top: LINE_Y,
                        }}
                        dir="auto"
                      >
                        {curLane.cp.label}
                      </span>
                    )}
                    {ended && l.b.result && (
                      <span
                        data-slot="rewind-branches-result"
                        className={cn(
                          "absolute z-2 inline-flex items-center gap-1 max-w-[100px] ps-[5px] pe-1.5 py-0 rounded-[5px] text-[10.5px] font-medium leading-[18px] whitespace-nowrap -translate-y-1/2 transition-opacity duration-300 ease-in-out motion-reduce:transition-none motion-safe:animate-[fade-in_260ms_ease_both] forced-colors:border forced-colors:border-[CanvasText]",
                          l.b.result.ok
                            ? "bg-success-soft text-success"
                            : "bg-destructive-soft text-destructive",
                          gone < l.end && "opacity-55",
                        )}
                        data-ok={l.b.result.ok ? "" : undefined}
                        data-gone={gone < l.end ? "" : undefined}
                        style={{
                          left: X(l.end) + 8,
                          top: LINE_Y,
                        }}
                        title={l.b.result.label}
                      >
                        {l.b.result.ok ? <Check /> : <Cross />}
                        <span dir="auto" className="min-w-0 truncate">
                          {l.b.result.label}
                        </span>
                      </span>
                    )}
                  </div>
                );
              })}
              {!finished && (
                <span
                  data-slot="rewind-branches-head"
                  className={cn(
                    "absolute -top-1.5 bottom-0 z-3 w-0 pointer-events-none border-l",
                    rewinding ? "border-warning/60" : "border-info/45",
                  )}
                  data-rewind={rewinding ? "" : undefined}
                  style={{
                    left: X(head),
                  }}
                  aria-hidden="true"
                >
                  <span
                    className={cn(
                      "absolute bottom-full left-0 grid place-items-center min-w-[18px] h-[14px] mb-0.5 px-[5px] rounded-[4px] text-[10px] font-medium leading-[14px] -translate-x-1/2",
                      rewinding ? "bg-warning-soft text-warning" : "bg-info-soft text-info",
                    )}
                  >
                    {rewinding ? (
                      <History
                        size={10}
                        className="motion-safe:animate-[spin_900ms_linear_infinite_reverse]"
                      />
                    ) : (
                      "now"
                    )}
                  </span>
                </span>
              )}
            </div>
          </div>
        </div>
        <div
          data-slot="rewind-branches-context"
          className="relative z-0 -mt-3.5 pt-6 px-4 @max-[560px]:px-3 pb-3 border border-border rounded-panel [background:color-mix(in_srgb,var(--foreground)_4%,var(--card))] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-2 motion-safe:duration-500 motion-safe:delay-200 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both [&>*]:transition-opacity [&>*]:duration-[400ms] [&>*]:ease-in-out data-[fading]:[&>*]:opacity-0 motion-reduce:[&>*]:transition-none"
          role="group"
          aria-label="Context"
          data-fading={fading ? "" : undefined}
        >
          <div
            data-slot="rewind-branches-context-head"
            className="flex justify-between gap-3 mb-1.5 text-[11px] leading-4 text-muted-foreground"
          >
            <span className="font-medium text-foreground/75 motion-safe:animate-[fade-in_220ms_ease_both]">
              Context
            </span>
            {dropped > 0 ? (
              <span
                key="drop"
                data-drop=""
                className="font-medium text-warning motion-safe:animate-[fade-in_220ms_ease_both]"
              >
                Rewind drops {tok(dropped)}
              </span>
            ) : (
              <span key="window" className="motion-safe:animate-[fade-in_220ms_ease_both]">
                {tok(limit)} window
              </span>
            )}
          </div>
          <ul data-slot="rewind-branches-context-list" className="grid m-0 p-0 list-none">
            {context.map((c) => {
              const full = c.used > limit;
              return (
                <li
                  key={c.lane.b.id}
                  className={cn(
                    "flex items-center gap-2 min-w-0 h-[22px] transition-opacity duration-200 ease-in-out data-[idle]:opacity-45 data-[faded]:opacity-45 motion-reduce:transition-none",
                    TONE_CLASS[c.lane.tone],
                  )}
                  data-tone={c.lane.tone}
                  data-full={full ? "" : undefined}
                  data-idle={c.started ? undefined : ""}
                  data-faded={lit && !lit.has(c.lane.b.id) ? "" : undefined}
                >
                  <Mark id={agentId} busy={c.busy} />
                  <span
                    data-slot="rewind-branches-context-name"
                    className="flex-none w-[104px] @max-[560px]:w-[76px] truncate text-[11.5px] text-muted-foreground"
                    dir="auto"
                    title={c.lane.b.name}
                  >
                    {c.lane.b.name}
                  </span>
                  <span
                    data-slot="rewind-branches-context-bar"
                    className="flex flex-1 min-w-6 h-[5px] overflow-hidden rounded-[3px] [background:color-mix(in_srgb,var(--foreground)_7%,transparent)]"
                    aria-hidden="true"
                  >
                    <i
                      data-part="restored"
                      className="block flex-none h-full [background:color-mix(in_srgb,var(--tone)_30%,transparent)] [transition:width_240ms_linear,background-color_300ms_ease] motion-reduce:transition-none"
                      style={{
                        width: pct(c.restored),
                      }}
                    />
                    <i
                      data-part="own"
                      className="block flex-none h-full [background:color-mix(in_srgb,var(--tone)_70%,transparent)] [transition:width_240ms_linear,background-color_300ms_ease] motion-reduce:transition-none"
                      style={{
                        width: pct(Math.max(0, c.kept - c.restored)),
                      }}
                    />
                    <i
                      data-part="dropped"
                      className="block flex-none h-full [background:color-mix(in_srgb,var(--foreground)_22%,transparent)] dark:[background:color-mix(in_srgb,var(--foreground)_24%,transparent)] [transition:width_240ms_linear,background-color_300ms_ease] motion-reduce:transition-none"
                      style={{
                        width: pct(Math.max(0, c.used - Math.max(c.kept, c.restored))),
                      }}
                    />
                  </span>
                  <span
                    data-slot="rewind-branches-context-num"
                    className={cn(
                      "flex-none min-w-[30px] text-[11px] font-medium text-right",
                      full ? "text-destructive" : "text-foreground",
                    )}
                    aria-label={
                      c.started
                        ? `${tok(c.used)} of ${tok(limit)} tokens${c.restored ? `, ${tok(c.restored)} restored from the checkpoint` : ""}${c.used > c.kept ? `, ${tok(c.used - c.kept)} dropped by a rewind` : ""}`
                        : "Not started"
                    }
                    title={full ? "Over the context window" : undefined}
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
        {rewinding
          ? `Rewinding to ${curLane?.cp ? `checkpoint ${curLane.cp.label}` : "the start"}`
          : finished
            ? `${title}: ${status.text}`
            : ""}
      </p>
    </section>
  );
}

export default RewindBranches;
