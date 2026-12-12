"use client";
import { useSchedule } from "../internal/use-schedule";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { getEventTarget } from "../lib/dom";
import { cancelMotionFrame, scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern } from "../internal/pixel-pattern";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

/*
 * Critical Path – what decides when an agent run ends, and what happens if a step gets faster, in a single
 * self-contained file. Every agent is a lane, every span a tinted bar on a shared timeline; thin curves show which
 * span waits for which. A span starts when everything it depends on has ended and the span before it on its lane
 * is done – the chain that ends last is the critical path: its spans in full tint and its arrows solid, the rest
 * fades back. A quiet line on top says how much of the run it is.
 *   · what-if: drag the end of any span to make it shorter or longer – every span that waits for it slides along,
 *     the end of the run moves, and the critical path hops to another chain when that one now ends last
 *   · drag a span up or down onto another lane to run it on that agent – it stops waiting for its old lane
 *   · a pill at the end says what it did ("Run ends 3.4 s earlier"), a faint line keeps the original end;
 *     edited spans keep a small dot, Reset brings everything back
 *   · click a span (or press Enter) for its card: name, agent, the duration before and after, its slack, what it
 *     waits for and unblocks – click it again, click elsewhere or press Esc to close it
 *   · keyboard: one tab stop, ←/→ along a lane, ↑/↓ across lanes, Enter selects, ⇧←/⇧→ shorten and lengthen in
 *     0.5 s steps, ⌥↑/⌥↓ move it to another lane, Esc deselects, R resets
 * The timeline always fits its width – it never scrolls sideways; narrow, the lanes keep only their pixel marks.
 */

export type CriticalSpanKind = "llm" | "tool" | "agent";
export type CriticalSpan = {
  id: string;
  name: string;
  /** The lane (agent) it ran on */
  lane: string;
  kind: CriticalSpanKind;
  /** How long it took, in ms */
  duration: number;
  /**
   * When it started, in ms from the start of the run. Time it sat waiting after it could have started (a handoff,
   * a queue) is kept when the spans before it change. Leave it out and it starts as soon as it can.
   */
  start?: number;
  /** Ids of the spans it waits for – it starts when the last of them ends */
  deps?: string[];
  /** A small mark on the bar, e.g. the tool's logo */
  logo?: ReactNode;
  /** A few words shown on its card – the query, the file, the target */
  detail?: string;
  /** Tints it red */
  failed?: boolean;
};
export type CriticalLane = {
  id: string;
  name: string;
  /** The model it runs on – shown on the cards */
  model?: string;
  /** The model maker's logo, shown after the name */
  logo?: ReactNode;
  /** The pixel mark's color – the first lane is blue, the others take a palette */
  color?: string;
  /** A person: the full 9-square mark in the ink color */
  person?: boolean;
};
export type CriticalWhatIf = {
  /** Durations that differ from the original, by span id */
  durations: Record<string, number>;
  /** Spans moved to another lane, by span id */
  lanes: Record<string, string>;
  /** When the run ends now, and when it ended */
  end: number;
  baseEnd: number;
  /** The ids on the critical path, in order */
  critical: string[];
};
export type CriticalPathProps = {
  lanes: CriticalLane[];
  spans: CriticalSpan[];
  title?: string;
  /** The keyboard step for ⇧← / ⇧→, in ms (default 500) */
  step?: number;
  /** A quiet hint until the first edit – false hides it */
  hint?: ReactNode | false;
  /** Called after every edit and on reset */
  onChange?: (whatIf: CriticalWhatIf) => void;
  /** Formats every duration – defaults to "3.4 s", "1m 42s" */
  formatDuration?: (ms: number) => string;
  className?: string;
};

/* ---------- Internal types ---------- */

type Span = CriticalSpan & {
  index: number;
  key: number;
};
type Schedule = {
  start: Map<string, number>;
  end: Map<string, number>;
  /** What each span really waits for – after cycles are broken */
  preds: Map<string, string[]>;
  succs: Map<string, string[]>;
  /** Time it sat waiting after it was ready */
  delay: Map<string, number>;
  slack: Map<string, number>;
  /** The spans of each lane, in order */
  rows: Map<string, string[]>;
  chain: string[];
  end_: number;
};
type Pos = {
  s: number;
  d: number;
  y: number;
};
type Tween = {
  from: Pos;
  to: Pos;
  t0: number;
  ms: number;
  ease: (p: number) => number;
};
type Drag =
  | {
      mode: "edge";
      id: string;
      x0: number;
      d0: number;
      perMs: number;
      max: number;
      ms: number;
      moved: boolean;
    }
  | {
      mode: "lane";
      id: string;
      x0: number;
      y0: number;
      lane0: number;
      y: number;
      moved: boolean;
    };

/* ---------- Constants & helpers ---------- */

/* Geometry, px */
const LANE = 36;
const AXIS = 28;
const FOOT = 36;
const BAR = 22;
/* Lines: corners round up to 6px, down to 2px – tighter than that, the line drops onto the target's edge */
const LINE_R = 6;
const MIN_R = 2;
/* Motion: a step cascades span by span; a drag follows closely, the deeper spans a little later */
const STEP_MS = 560;
const STEP_STAGGER = 46;
const DRAG_MS = 170;
const DRAG_DEPTH = 45;
const SNAP = 100;

const KIND: Record<CriticalSpanKind, string> = {
  llm: "LLM call",
  tool: "Tool call",
  agent: "Agent step",
};

const COLORS = [
  "var(--ui-violet)",
  "var(--ui-teal)",
  "var(--ui-pink)",
  "var(--chart-4)",
  "var(--ui-indigo)",
  "var(--chart-3)",
];

/** Steps between ticks, in seconds */
const STEPS = [
  0.5, 1, 2, 5, 10, 15, 20, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 10800, 21600, 43200,
  86400,
];

const SPAN_TONE = {
  agent: {
    fill: "bg-foreground/[0.045] dark:bg-foreground/[0.07]",
    edgeSoft: "shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--foreground)_12%,transparent)]",
    edgeStrong: "shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_16%,transparent)]",
    ink: "text-muted-foreground",
    grip: "after:bg-muted-foreground",
  },
  llm: {
    fill: "bg-[color-mix(in_srgb,var(--ui-indigo)_10%,transparent)] dark:bg-[color-mix(in_srgb,var(--ui-indigo)_16%,transparent)]",
    edgeSoft: "shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--ui-indigo)_32%,transparent)]",
    edgeStrong: "shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--ui-indigo)_40%,transparent)]",
    ink: "text-[var(--ui-indigo)]",
    grip: "after:bg-[var(--ui-indigo)]",
  },
  tool: {
    fill: "bg-[color-mix(in_srgb,var(--ui-cyan)_9%,transparent)] dark:bg-[color-mix(in_srgb,var(--ui-cyan)_14%,transparent)]",
    edgeSoft: "shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--ui-cyan)_30%,transparent)]",
    edgeStrong: "shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--ui-cyan)_38%,transparent)]",
    ink: "text-[var(--ui-cyan)]",
    grip: "after:bg-[var(--ui-cyan)]",
  },
  failed: {
    fill: "bg-destructive-soft",
    edgeSoft: "shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--destructive)_34%,transparent)]",
    edgeStrong: "shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--destructive)_42%,transparent)]",
    ink: "text-destructive",
    grip: "after:bg-destructive",
  },
} as const;

const num = (v: unknown, min = 0) =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(min, v) : min;
const trim = (n: number) => n.toFixed(1).replace(/\.0$/, "");
const seconds = (ms: number) => {
  const s = Math.max(0, ms) / 1000;
  if (s < 59.95) return `${trim(s)} s`;
  const r = Math.round(s);
  const m = Math.floor(r / 60);
  if (m < 60) return `${m}m ${String(r % 60).padStart(2, "0")}s`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${String(m % 60).padStart(2, "0")}m`;
  const d = Math.floor(h / 24);
  return d < 1000 ? `${d}d ${h % 24}h` : `${d.toLocaleString("en-US")}d`;
};
const tickLabel = (ms: number) => {
  const s = Math.round(ms / 100) / 10;
  if (s < 60) return `${trim(s)}s`;
  const r = Math.round(s);
  if (r < 3600) return r % 60 ? `${Math.floor(r / 60)}m ${r % 60}s` : `${r / 60}m`;
  if (r < 86400)
    return r % 3600 ? `${Math.floor(r / 3600)}h ${Math.floor((r % 3600) / 60)}m` : `${r / 3600}h`;
  return `${Math.round(r / 86400)}d`;
};

const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
const easeStep = (p: number) => 1 - Math.pow(1 - p, 4);

function Mark({ id, color, person }: { id: string; color: string; person?: boolean }) {
  const cells = person ? Array(9).fill(1) : pixelPattern(id);
  return (
    <span
      data-slot="critical-path-mark"
      className="grid flex-none [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px] [place-content:center] size-4"
      style={{ "--c": person ? "var(--foreground)" : color } as CSSProperties}
      aria-hidden="true"
    >
      {cells.map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn("rounded-[0.75px] bg-[var(--c)]", on ? "opacity-100" : "opacity-0")}
        />
      ))}
    </span>
  );
}

/* Reset: Hugeicons Free (MIT, © Hugeicons, hugeicons.com), redrawn at 14px */
const ResetIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M4.5 4.5v4h4"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* ---------- The schedule: earliest starts over the dependencies, the longest chain, and the slack ---------- */

function schedule(
  spans: Span[],
  laneOf: (s: Span) => string,
  durOf: (s: Span) => number,
  fixedDelay?: Map<string, number>,
): Schedule {
  const byId = new Map(spans.map((s) => [s.id, s]));
  // Lanes are sequential: each span waits for the one before it on its lane
  const rows = new Map<string, string[]>();
  for (const s of [...spans].sort((a, b) => a.key - b.key || a.index - b.index)) {
    const l = laneOf(s);
    if (!rows.has(l)) rows.set(l, []);
    rows.get(l)!.push(s.id);
  }
  const lanePrev = new Map<string, string>();
  for (const ids of rows.values()) ids.forEach((id, i) => i > 0 && lanePrev.set(id, ids[i - 1]));
  const raw = (s: Span) => {
    const out = (s.deps ?? []).filter((d, i, a) => d !== s.id && byId.has(d) && a.indexOf(d) === i);
    const p = lanePrev.get(s.id);
    if (p && !out.includes(p)) out.push(p);
    return out;
  };
  // A depth-first walk gives the order; an edge back into the walk would close a cycle, so it is left out
  const state = new Map<string, 1 | 2>();
  const preds = new Map<string, string[]>();
  const order: string[] = [];
  const visit = (root: Span) => {
    const stack: {
      s: Span;
      ps: string[];
      i: number;
      kept: string[];
    }[] = [
      {
        s: root,
        ps: raw(root),
        i: 0,
        kept: [],
      },
    ];
    state.set(root.id, 1);
    while (stack.length) {
      const top = stack[stack.length - 1];
      if (top.i < top.ps.length) {
        const p = top.ps[top.i++];
        const st = state.get(p);
        if (st === 1) continue;
        top.kept.push(p);
        if (!st) {
          const ps = byId.get(p)!;
          state.set(p, 1);
          stack.push({
            s: ps,
            ps: raw(ps),
            i: 0,
            kept: [],
          });
        }
        continue;
      }
      state.set(top.s.id, 2);
      preds.set(top.s.id, top.kept);
      order.push(top.s.id);
      stack.pop();
    }
  };
  for (const s of spans) if (!state.has(s.id)) visit(s);
  const start = new Map<string, number>();
  const end = new Map<string, number>();
  const delay = new Map<string, number>();
  for (const id of order) {
    const s = byId.get(id)!;
    const ready = Math.max(0, ...preds.get(id)!.map((p) => end.get(p)!));
    const wait = fixedDelay ? (fixedDelay.get(id) ?? 0) : Math.max(0, (s.start ?? ready) - ready);
    delay.set(id, wait);
    start.set(id, ready + wait);
    end.set(id, ready + wait + durOf(s));
  }
  const runEnd = Math.max(0, ...end.values());
  const succs = new Map<string, string[]>(order.map((id) => [id, []]));
  for (const id of order) for (const p of preds.get(id)!) succs.get(p)!.push(id);

  // The critical path: back from the span that ends last, always through what it waited for longest
  const chain: string[] = [];
  let at = order.reduce<string | undefined>(
    (best, id) => (best === undefined || end.get(id)! > end.get(best)! + 1e-6 ? id : best),
    undefined,
  );
  while (at !== undefined) {
    chain.unshift(at);
    const ps = preds.get(at)!;
    at = ps.length ? ps.reduce((a, b) => (end.get(b)! > end.get(a)! + 1e-6 ? b : a)) : undefined;
  }

  // Slack: how much longer a span could take before the end moves
  const latest = new Map<string, number>();
  for (let i = order.length - 1; i >= 0; i--) {
    const id = order[i];
    let lf = runEnd;
    for (const n of succs.get(id)!)
      lf = Math.min(lf, latest.get(n)! - durOf(byId.get(n)!) - delay.get(n)!);
    latest.set(id, lf);
  }
  const slack = new Map(order.map((id) => [id, Math.max(0, latest.get(id)! - end.get(id)!)]));
  return {
    start,
    end,
    preds,
    succs,
    delay,
    slack,
    rows,
    chain,
    end_: runEnd,
  };
}

/** A path through the points with round corners – each corner as round as its shorter side allows */
const route = (pts: [number, number][], R: number) => {
  const p = pts.filter(
    (q, i) => i === 0 || Math.abs(q[0] - pts[i - 1][0]) + Math.abs(q[1] - pts[i - 1][1]) > 0.01,
  );
  const f = (n: number) => Math.round(n * 100) / 100;
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [ax, ay] = p[i - 1];
    const [cx, cy] = p[i];
    const [bx, by] = p[i + 1];
    const l1 = Math.hypot(cx - ax, cy - ay);
    const l2 = Math.hypot(bx - cx, by - cy);
    const r = Math.max(0, Math.min(R, i === 1 ? l1 : l1 / 2, i === p.length - 2 ? l2 : l2 / 2));
    d += `L${f(cx - ((cx - ax) / l1) * r)} ${f(cy - ((cy - ay) / l1) * r)}Q${f(cx)} ${f(cy)} ${f(cx + ((bx - cx) / l2) * r)} ${f(cy + ((by - cy) / l2) * r)}`;
  }
  const last = p[p.length - 1];
  return `${d}L${f(last[0])} ${f(last[1])}`;
};

/* ---------- Motion: every span glides from where it is to where it should be ---------- */

const posAt = (t: Tween, now: number): Pos => {
  if (t.ms <= 0 || now >= t.t0 + t.ms) return t.to;
  if (now <= t.t0) return t.from;
  const e = t.ease((now - t.t0) / t.ms);
  return {
    s: t.from.s + (t.to.s - t.from.s) * e,
    d: t.from.d + (t.to.d - t.from.d) * e,
    y: t.from.y + (t.to.y - t.from.y) * e,
  };
};
const same = (a: Pos, b: Pos) =>
  Math.abs(a.s - b.s) < 1e-3 && Math.abs(a.d - b.d) < 1e-3 && Math.abs(a.y - b.y) < 1e-4;

/* ---------- Component ---------- */

export function CriticalPath({
  lanes: laneProp,
  spans: spanProp,
  title = "Agent run",
  step = 500,
  hint = "Drag the end of a span to try a what-if",
  onChange,
  formatDuration = seconds,
  className,
}: CriticalPathProps) {
  const jobs = useSchedule();

  const fmt = formatDuration;
  const rootRef = useRef<HTMLDivElement>(null);
  const plotRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const spanEls = useRef(new Map<string, HTMLDivElement>());

  /* ---------- The data, made safe: unique ids, numbers that are numbers, every lane known ---------- */

  const { spans, lanes } = useMemo(() => {
    const seen = new Set<string>();
    let lastKey = 0;
    const list: Span[] = (Array.isArray(spanProp) ? spanProp : []).map((s, index) => {
      let id = String(s.id ?? index);
      for (let n = 2; seen.has(id); n++) id = `${s.id}~${n}`;
      seen.add(id);
      const start = s.start === undefined ? undefined : num(s.start);
      lastKey = start ?? lastKey;
      return {
        ...s,
        id,
        index,
        name: String(s.name ?? ""),
        lane: String(s.lane ?? ""),
        duration: num(s.duration),
        start,
        key: lastKey,
      };
    });
    const ls = (Array.isArray(laneProp) ? laneProp : []).filter(
      (l, i, a) => a.findIndex((x) => x.id === l.id) === i,
    );
    // A span on a lane that wasn't passed gets a lane of its own
    for (const s of list)
      if (!ls.some((l) => l.id === s.lane))
        ls.push({
          id: s.lane,
          name: s.lane || "Unknown",
        });
    return {
      spans: list,
      lanes: ls,
    };
  }, [spanProp, laneProp]);
  const byId = useMemo(() => new Map(spans.map((s) => [s.id, s])), [spans]);
  const laneIndex = useMemo(() => new Map(lanes.map((l, i) => [l.id, i])), [lanes]);
  const colorOf = (i: number) =>
    lanes[i]?.color ?? (i === 0 ? "var(--info)" : COLORS[(i - 1) % COLORS.length]);

  /* ---------- The what-if: durations and lanes that differ from the run ---------- */

  const [durs, setDurs] = useState<Record<string, number>>({});
  const [moved, setMoved] = useState<Record<string, string>>({});
  // A new run starts clean
  const lastSpans = useRef(spans);
  useEffect(() => {
    if (lastSpans.current === spans) return;
    lastSpans.current = spans;
    setDurs({});
    setMoved({});
  }, [spans]);
  const base = useMemo(
    () =>
      schedule(
        spans,
        (s) => s.lane,
        (s) => s.duration,
      ),
    [spans],
  );
  const durOf = (s: Span) => durs[s.id] ?? s.duration;
  const laneOf = (s: Span) => moved[s.id] ?? s.lane;
  const cur = useMemo(
    () =>
      schedule(
        spans,
        (s) => moved[s.id] ?? s.lane,
        (s) => durs[s.id] ?? s.duration,
        base.delay,
      ),
    [spans, durs, moved, base],
  );
  const chainSet = new Set(cur.chain);
  const edited = (id: string) =>
    (durs[id] !== undefined && Math.abs(durs[id] - byId.get(id)!.duration) > 0.5) ||
    (moved[id] !== undefined && moved[id] !== byId.get(id)!.lane);
  const anyEdit = spans.some((s) => edited(s.id));
  const delta = cur.end_ - base.end_;
  const work = cur.chain.reduce((sum, id) => sum + durOf(byId.get(id)!), 0);

  /* ---------- Width, and the range of the axis ---------- */

  const [W, setW] = useState(0);
  useLayoutEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.offsetWidth));
    ro.observe(el);
    setW(el.offsetWidth);
    return () => ro.disconnect();
  }, []);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  dragRef.current = drag;
  // Room to lengthen spans; the range holds still while a span is dragged, so the edge stays under the pointer
  const baseRange = Math.max(1000, base.end_ * 1.18);
  const wantRange = Math.max(baseRange, cur.end_ * 1.06);
  const heldRange = useRef(wantRange);
  if (!drag) heldRange.current = wantRange;
  const range = drag ? heldRange.current : wantRange;

  /* ---------- Motion ---------- */

  const tweens = useRef(new Map<string, Tween>());
  const rangeTween = useRef<{
    from: number;
    to: number;
    t0: number;
    ms: number;
  } | null>(null);
  const [, setFrame] = useState(0);
  const raf = useRef(0);
  const cause = useRef<{
    id?: string;
    kind: "drag" | "step";
  } | null>(null);
  const mountDelay = useRef(new Map<string, number>());
  const now = typeof performance !== "undefined" ? performance.now() : 0;
  // Mount: the bars grow in from the left, one after another – set once, before the first paint, never changed
  if (spans.some((s) => !mountDelay.current.has(s.id))) {
    let n = 0;
    for (const s of [...spans].sort(
      (a, b) => (base.start.get(a.id) ?? 0) - (base.start.get(b.id) ?? 0),
    )) {
      if (!mountDelay.current.has(s.id))
        mountDelay.current.set(
          s.id,
          mountDelay.current.size && !n ? 0 : Math.min(700, 80 + n++ * 32),
        );
    }
  }
  const targetOf = (s: Span): Pos => ({
    s: cur.start.get(s.id) ?? 0,
    d: durOf(s),
    y: laneIndex.get(laneOf(s)) ?? 0,
  });
  const shownOf = (s: Span): Pos => {
    const t = tweens.current.get(s.id);
    const p = t ? posAt(t, now) : targetOf(s);
    if (drag?.id === s.id)
      return drag.mode === "edge"
        ? {
            ...p,
            d: durOf(s),
          }
        : {
            ...p,
            y: drag.y,
          };
    return p;
  };
  const rt = rangeTween.current;
  const shownRange =
    !rt || rt.ms <= 0 || now >= rt.t0 + rt.ms
      ? range
      : rt.from + (rt.to - rt.from) * easeStep(Math.max(0, (now - rt.t0) / rt.ms));
  useLayoutEffect(() => {
    const t = performance.now();
    const quiet = reduced();
    const c = cause.current;
    cause.current = null;
    // How far each span is from the one that changed – deeper ones follow a beat later
    const depth = new Map<string, number>();
    if (c?.id) {
      const q = [c.id];
      depth.set(c.id, 0);
      while (q.length) {
        const id = q.shift()!;
        for (const n of cur.succs.get(id) ?? [])
          if (!depth.has(n)) (depth.set(n, depth.get(id)! + 1), q.push(n));
      }
    }
    const changed: {
      s: Span;
      from: Pos;
      to: Pos;
    }[] = [];
    for (const s of spans) {
      const to = targetOf(s);
      const tw = tweens.current.get(s.id);
      if (!tw) {
        tweens.current.set(s.id, {
          from: to,
          to,
          t0: t,
          ms: 0,
          ease: easeOut,
        });
        continue;
      }
      if (same(tw.to, to)) continue;
      const from = {
        ...posAt(tw, t),
      };
      if (drag?.id === s.id && drag.mode === "edge") from.d = to.d;
      changed.push({
        s,
        from,
        to,
      });
    }
    changed.sort((a, b) => a.to.s - b.to.s);
    changed.forEach(({ s, from, to }, i) => {
      const dragging = c?.kind === "drag";
      const d = depth.get(s.id) ?? 1;
      tweens.current.set(s.id, {
        from,
        to,
        t0: t + (quiet || dragging || s.id === c?.id ? 0 : Math.min(500, i * STEP_STAGGER)),
        ms: quiet ? 0 : dragging ? DRAG_MS + d * DRAG_DEPTH : STEP_MS,
        ease: dragging ? easeOut : easeStep,
      });
    });
    for (const id of [...tweens.current.keys()]) if (!byId.has(id)) tweens.current.delete(id);
    const r = rangeTween.current;
    if (!r || Math.abs(r.to - range) > 1e-6) {
      rangeTween.current = {
        from: r ? shownRange : range,
        to: range,
        t0: t,
        ms: !r || quiet ? 0 : STEP_MS,
      };
    }
    // Keep drawing while anything still moves
    const busy = () => {
      const t2 = performance.now();
      for (const tw of tweens.current.values()) if (t2 < tw.t0 + tw.ms) return true;
      const rr = rangeTween.current;
      return !!rr && t2 < rr.t0 + rr.ms;
    };
    if (busy() && !raf.current) {
      const frame = () => {
        raf.current = 0;
        setFrame((f) => f + 1);
        if (busy()) raf.current = scheduleMotionFrame(frame);
        else setFrame((f) => f + 1);
      };
      raf.current = scheduleMotionFrame(frame);
    }
  });
  useEffect(() => () => cancelMotionFrame(raf.current), []);

  /* ---------- Edits ---------- */

  const [live, setLive] = useState("");
  const [tried, setTried] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const setDur = (id: string, ms: number, kind: "drag" | "step") => {
    const s = byId.get(id);
    if (!s) return;
    cause.current = {
      id,
      kind,
    };
    setTried(true);
    setDurs((d) => {
      const next = {
        ...d,
      };
      if (Math.abs(ms - s.duration) < 0.5) delete next[id];
      else next[id] = ms;
      return next;
    });
  };
  const setLane = (id: string, laneId: string) => {
    const s = byId.get(id);
    if (!s) return;
    cause.current = {
      id,
      kind: "step",
    };
    setTried(true);
    setMoved((m) => {
      const next = {
        ...m,
      };
      if (laneId === s.lane) delete next[id];
      else next[id] = laneId;
      return next;
    });
  };
  const reset = () => {
    cause.current = {
      kind: "step",
    };
    setDurs({});
    setMoved({});
  };

  // Tell the outside world (and screen readers) once an edit lands – not on every pointer move
  const seen = useRef({
    durs,
    moved,
  });
  useEffect(() => {
    if (drag || (seen.current.durs === durs && seen.current.moved === moved)) return;
    seen.current = {
      durs,
      moved,
    };
    const d: Record<string, number> = {};
    for (const [k, v] of Object.entries(durs)) d[k] = v;
    onChange?.({
      durations: d,
      lanes: {
        ...moved,
      },
      end: cur.end_,
      baseEnd: base.end_,
      critical: cur.chain,
    });
    const names = cur.chain.map((id) => byId.get(id)?.name).join(", ");
    setLive(
      `${Math.abs(delta) < 50 ? "Run ends at the same time" : `Run ends ${fmt(Math.abs(delta))} ${delta < 0 ? "earlier" : "later"}`}. Critical path: ${names}.`,
    );
  }, [durs, moved, drag === null]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- Pointer: the end of a span resizes it, the span itself moves to another lane ---------- */

  const lastPointer = useRef("");
  const dragged = useRef(false);
  const clickSpan = (id: string) => {
    setActive(id);
    // Focus for the keyboard to carry on from – without the focus ring a pointer never shows
    spanEls.current.get(id)?.focus({
      preventScroll: true,
      focusVisible: false,
    } as FocusOptions);
    setSelected((x) => (x === id ? null : id));
  };
  const scaleOf = () => {
    const el = plotRef.current;
    return el && el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1;
  };
  const startDrag = (e: ReactPointerEvent<HTMLElement>, s: Span, mode: "edge" | "lane") => {
    lastPointer.current = e.pointerType;
    if (e.button !== 0) return;
    if (mode === "lane" && e.pointerType === "touch") return; // a finger on a bar scrolls the page – a tap opens its card
    // No focus and no selection from the pointer: a drag only changes the what-if
    e.preventDefault();
    e.stopPropagation();
    const perMs = W / range;
    const d: Drag =
      mode === "edge"
        ? {
            mode,
            id: s.id,
            x0: e.clientX,
            d0: durOf(s),
            perMs,
            max: durOf(s) + Math.max(0, range * 0.995 - cur.end_),
            ms: durOf(s),
            moved: false,
          }
        : {
            mode,
            id: s.id,
            x0: e.clientX,
            y0: e.clientY,
            lane0: laneIndex.get(laneOf(s)) ?? 0,
            y: laneIndex.get(laneOf(s)) ?? 0,
            moved: false,
          };
    dragRef.current = d;
    setDrag(d);
    const sc = scaleOf();
    const move = (ev: PointerEvent) => {
      const cd = dragRef.current;
      if (!cd) return;
      if (cd.mode === "edge") {
        const dx = (ev.clientX - cd.x0) / sc;
        if (!cd.moved && Math.abs(dx) < 3) return;
        const ms = Math.min(
          cd.max,
          Math.max(0, Math.round((cd.d0 + dx / (cd.perMs || 1)) / SNAP) * SNAP),
        );
        if (cd.moved && ms === cd.ms) return;
        if (!cd.moved) setSelected(null);
        const next = {
          ...cd,
          ms,
          moved: true,
        };
        dragRef.current = next;
        setDrag(next);
        setDur(cd.id, ms, "drag");
      } else {
        const dy = (ev.clientY - cd.y0) / sc;
        if (!cd.moved && Math.abs(dy) < 6) return;
        const y = Math.max(0, Math.min(lanes.length - 1, cd.lane0 + dy / LANE));
        if (!cd.moved) setSelected(null);
        const next = {
          ...cd,
          y,
          moved: true,
        };
        dragRef.current = next;
        setDrag(next);
      }
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      const cd = dragRef.current;
      dragRef.current = null;
      setDrag(null);
      if (!cd) return;
      if (!cd.moved) {
        // A click: it opens the span's card, or closes it when it is open – a touch does that in its click
        if (ev.type === "pointerup" && ev.pointerType !== "touch") clickSpan(cd.id);
        return;
      }
      // The click the browser sends after a drag counts for nothing
      dragged.current = true;
      jobs.delay(() => (dragged.current = false), 0);
      if (cd.mode === "lane") {
        // It glides from where it was let go into its lane – no jump, no replayed animation
        const tw = tweens.current.get(cd.id);
        const span = byId.get(cd.id)!;
        const at = tw ? posAt(tw, performance.now()) : targetOf(span);
        const p = {
          ...at,
          y: cd.y,
        };
        tweens.current.set(cd.id, {
          from: p,
          to: p,
          t0: performance.now(),
          ms: 0,
          ease: easeOut,
        });
        const target = lanes[Math.round(cd.y)];
        if (target && ev.type === "pointerup") setLane(cd.id, target.id);
        else setFrame((f) => f + 1);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  /* ---------- Keyboard: one tab stop; arrows move along and across lanes ---------- */

  const rowOf = (id: string) => cur.rows.get(laneOf(byId.get(id)!)) ?? [];
  const focusId = active && byId.has(active) ? active : (cur.chain[0] ?? spans[0]?.id ?? null);
  const focusSpan = (id?: string) => {
    if (!id) return;
    setActive(id);
    spanEls.current.get(id)?.focus();
  };
  const across = (id: string, dir: 1 | -1) => {
    const s = byId.get(id)!;
    const mid = (cur.start.get(id)! + cur.end.get(id)!) / 2;
    for (let i = (laneIndex.get(laneOf(s)) ?? 0) + dir; i >= 0 && i < lanes.length; i += dir) {
      const row = cur.rows.get(lanes[i].id);
      if (!row?.length) continue;
      return row.reduce((a, b) =>
        Math.abs((cur.start.get(b)! + cur.end.get(b)!) / 2 - mid) <
        Math.abs((cur.start.get(a)! + cur.end.get(a)!) / 2 - mid)
          ? b
          : a,
      );
    }
  };
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>, s: Span) => {
    const row = rowOf(s.id);
    const i = row.indexOf(s.id);
    const li = laneIndex.get(laneOf(s)) ?? 0;
    let handled = true;
    if (e.shiftKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      setDur(s.id, Math.max(0, durOf(s) + (e.key === "ArrowLeft" ? -step : step)), "step");
    } else if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      const to = lanes[li + (e.key === "ArrowUp" ? -1 : 1)];
      if (to) setLane(s.id, to.id);
    } else if (e.key === "ArrowLeft") focusSpan(row[i - 1]);
    else if (e.key === "ArrowRight") focusSpan(row[i + 1]);
    else if (e.key === "Home") focusSpan(row[0]);
    else if (e.key === "End") focusSpan(row[row.length - 1]);
    else if (e.key === "ArrowUp") focusSpan(across(s.id, -1));
    else if (e.key === "ArrowDown") focusSpan(across(s.id, 1));
    else if (e.key === "Enter" || e.key === " ") setSelected((x) => (x === s.id ? null : s.id));
    else if (e.key === "Escape") {
      handled = !!selected;
      setSelected(null);
    } else if ((e.key === "r" || e.key === "R") && !e.metaKey && !e.ctrlKey && !e.altKey) reset();
    else handled = false;
    if (handled) e.preventDefault();
  };

  /* ---------- The card: opens on a click or Enter, closes on another click, a click elsewhere or Esc ---------- */

  const cardId = drag?.moved || !selected || !byId.has(selected) ? null : selected;
  useEffect(() => {
    if (!selected) return;
    const away = (e: PointerEvent) => {
      if (!rootRef.current?.contains(getEventTarget(e) as Node)) setSelected(null);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !rootRef.current?.contains(getEventTarget(e) as Node))
        setSelected(null);
    };
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away, true);
      document.removeEventListener("keydown", esc);
    };
  }, [selected]);
  const cardSpan = cardId ? byId.get(cardId) : undefined;

  // The card follows its span while the page scrolls
  useEffect(() => {
    if (!cardId) return;
    const again = () => setFrame((f) => f + 1);
    window.addEventListener("scroll", again, true);
    window.addEventListener("resize", again);
    return () => {
      window.removeEventListener("scroll", again, true);
      window.removeEventListener("resize", again);
    };
  }, [cardId]);
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const el = cardSpan ? spanEls.current.get(cardSpan.id) : undefined;
    if (!el) {
      if (card.matches?.(":popover-open")) card.hidePopover();
      return;
    }
    if ("showPopover" in card && !card.matches(":popover-open")) card.showPopover();
    const r = el.getBoundingClientRect();
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = window.innerHeight;
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    // The card stays inside the component (and the window): below the span, above it only when there's no room below
    const box = rootRef.current?.getBoundingClientRect();
    const minY = Math.max(8, (box?.top ?? 0) + 8);
    const maxY = Math.min(vh - 8, (box?.bottom ?? vh) - 8);
    let top = r.bottom + 8;
    let side = "below";
    if (top + h > maxY) {
      const up = r.top - h - 8;
      if (up >= minY || r.top - minY > maxY - r.bottom) {
        top = up;
        side = "above";
      }
    }
    top = Math.max(minY, Math.min(top, maxY - h));
    const left = Math.max(
      Math.max(8, (box?.left ?? 0) + 8),
      Math.min(r.left, Math.min(vw, box?.right ?? vw) - w - 8),
    );
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
    card.dataset.side = side;
  });

  /* ---------- Geometry for this frame ---------- */

  const X = (t: number) => (W ? (t / shownRange) * W : 0);
  const shown = new Map(spans.map((s) => [s.id, shownOf(s)]));
  const shownEnd = Math.max(0, ...[...shown.values()].map((p) => p.s + p.d));
  const yMid = (y: number) => AXIS + y * LANE + LANE / 2;
  const sel = selected && byId.has(selected) ? selected : null;
  const related = new Set<string>();
  if (sel) {
    related.add(sel);
    for (const d of byId.get(sel)!.deps ?? []) related.add(d);
    for (const s of spans) if (s.deps?.includes(sel)) related.add(s.id);
  }
  const dropLane = drag?.mode === "lane" && drag.moved ? Math.round(drag.y) : -1;
  const isDragging = !!drag?.moved;

  // Ticks, as many as fit
  const fit = Math.max(2, Math.floor((W || 600) / 84));
  const stepS =
    STEPS.find((v) => shownRange / 1000 / v <= fit) ??
    Math.ceil(shownRange / 1000 / fit / 86400) * 86400;
  const ticks: number[] = [];
  for (let v = 0; v <= shownRange && ticks.length < 200; v += stepS * 1000) ticks.push(v);

  // The arrows: from the end of what it waits for to its own start – a lane's own order needs none.
  // Only straight runs with round corners: out of the end, down (or up) in a free gap, into the start
  const bars = new Map<
    number,
    {
      id: string;
      l: number;
      r: number;
    }[]
  >();
  for (const s of spans) {
    const p = shown.get(s.id)!;
    const li = Math.round(p.y);
    if (!bars.has(li)) bars.set(li, []);
    bars.get(li)!.push({
      id: s.id,
      l: X(p.s),
      r: X(p.s + p.d),
    });
  }
  const edges: {
    key: string;
    from: string;
    to: string;
    d: string;
    head: string;
    critical: boolean;
    hidden: boolean;
    dim: boolean;
  }[] = [];
  const chainLinks = new Set(cur.chain.slice(1).map((id, i) => `${cur.chain[i]}>${id}`));
  for (const s of spans) {
    for (const dep of new Set(s.deps ?? [])) {
      if (dep === s.id || !byId.has(dep)) continue;
      const a = shown.get(dep)!;
      const b = shown.get(s.id)!;
      const x1 = Math.round(X(a.s + a.d)) + 0.5;
      const x2 = Math.round(X(b.s)) - 0.5;
      const y1 = yMid(a.y);
      const y2 = yMid(b.y);
      const xe = x2 - 6;
      const flat = Math.abs(y1 - y2) < 0.5;
      let pts: [number, number][];
      let head = `M${x2 - 7} ${y2 - 4}L${x2} ${y2}L${x2 - 7} ${y2 + 4}Z`;
      if (flat)
        pts = [
          [x1, y1],
          [xe, y2],
        ];
      else if (xe - 1 - (x1 + 3) >= 2 * MIN_R) {
        // The vertical sits in the first spot that is free on both lanes – after the source's end, before the target's start
        const r = Math.min(LINE_R, (xe - 1 - (x1 + 3)) / 2);
        const next = Math.min(
          Infinity,
          ...(bars.get(Math.round(a.y)) ?? [])
            .filter((o) => o.id !== dep && o.l >= x1 - 1)
            .map((o) => o.l),
        );
        const prev = Math.max(
          -Infinity,
          ...(bars.get(Math.round(b.y)) ?? [])
            .filter((o) => o.id !== s.id && o.r <= x2 + 1)
            .map((o) => o.r),
        );
        const lo = x1 + 3 + r;
        const hi = xe - 1 - r;
        const want = Math.max(lo, prev + 2);
        const mx = Math.round(want <= Math.min(hi, next - 2) ? want : lo) + 0.5;
        pts = [
          [x1, y1],
          [mx, y1],
          [mx, y2],
          [xe, y2],
        ];
      } else {
        // No room for two corners: out of the end, one corner, and down (or up) onto the target's edge near its start
        const dir = y2 > y1 ? 1 : -1;
        const w = X(b.s + b.d) - X(b.s);
        const xv = Math.round(Math.max(x1 + 3 + LINE_R, Math.min(x2 + 8, x2 + w / 2))) + 0.5;
        const tip = y2 - (dir * BAR) / 2 - dir * 0.5;
        pts = [
          [x1, y1],
          [xv, y1],
          [xv, tip - dir * 6],
        ];
        head = `M${xv - 4} ${tip - dir * 7}L${xv} ${tip}L${xv + 4} ${tip - dir * 7}Z`;
      }
      const d = route(pts, LINE_R);
      // Wrong way round (a broken cycle) or too short to see on one lane – drawn, but not shown
      const hidden = !(cur.preds.get(s.id) ?? []).includes(dep) || (flat && x2 - x1 < 14);
      edges.push({
        key: `${dep}>${s.id}`,
        from: dep,
        to: s.id,
        d,
        head,
        critical: chainLinks.has(`${dep}>${s.id}`),
        hidden,
        dim: !!sel && dep !== sel && s.id !== sel,
      });
    }
  }
  const resultText =
    Math.abs(delta) < 50
      ? "Run ends at the same time"
      : `Run ends ${fmt(Math.abs(delta))} ${delta < 0 ? "earlier" : "later"}`;
  const result = !anyEdit
    ? "none"
    : Math.abs(delta) < 50
      ? "same"
      : delta < 0
        ? "earlier"
        : "later";
  // The pill sits on the end line, kept inside the timeline
  useLayoutEffect(() => {
    const p = pillRef.current;
    if (!p) return;
    const w = p.offsetWidth;
    p.style.left = `${Math.round(Math.max(0, Math.min(X(shownEnd) - w / 2, W - w)))}px`;
  });
  const plotH = AXIS + lanes.length * LANE + FOOT;
  const info = cardSpan ? cardInfo(cardSpan) : null;
  function cardInfo(s: Span) {
    const l = lanes[laneIndex.get(laneOf(s)) ?? 0];
    const was =
      moved[s.id] && moved[s.id] !== s.lane ? lanes[laneIndex.get(s.lane) ?? 0] : undefined;
    const deps = (s.deps ?? [])
      .filter((d, i, a) => d !== s.id && byId.has(d) && a.indexOf(d) === i)
      .map((d) => byId.get(d)!.name);
    const unblocks = spans
      .filter((x) => x.id !== s.id && x.deps?.includes(s.id))
      .map((x) => x.name);
    const slack = cur.slack.get(s.id) ?? 0;
    return {
      l,
      li: laneIndex.get(l.id) ?? 0,
      was,
      deps,
      unblocks,
      slack,
      critical: chainSet.has(s.id),
      d0: s.duration,
      d1: durOf(s),
    };
  }

  return (
    <div
      ref={rootRef}
      data-slot="critical-path"
      className={cn(
        "@container relative box-border w-full min-w-0 rounded-panel bg-card shadow-card ring-[0.5px] ring-border/70 font-sans text-[13px] font-normal leading-5 text-start text-muted-foreground antialiased [&_svg]:block [&_svg]:flex-none forced-colors:border forced-colors:border-[CanvasText]",
        "data-[dragging=edge]:cursor-ew-resize data-[dragging=edge]:[&_*]:cursor-ew-resize",
        "data-[dragging=lane]:cursor-grabbing data-[dragging=lane]:[&_*]:cursor-grabbing",
        className,
      )}
      data-selecting={sel ? "" : undefined}
      data-dragging={drag?.moved ? drag.mode : undefined}
      onPointerDown={(e) => {
        // A click on the empty timeline clears the selection
        if (
          sel &&
          !(e.target as Element).closest?.(
            '[data-slot="critical-path-span"], [data-slot="critical-path-reset"]',
          )
        )
          setSelected(null);
      }}
    >
      <header
        data-slot="critical-path-head"
        className="flex items-center gap-3 min-w-0 py-3 pr-3 pl-4 border-b-[0.5px] border-border @max-[520px]:py-2.5 @max-[520px]:pr-2.5 @max-[520px]:pl-3"
      >
        <div className="grid flex-1 min-w-0">
          <span
            className="overflow-hidden font-medium whitespace-nowrap text-ellipsis text-foreground"
            dir="auto"
            title={title}
          >
            {title}
          </span>
          <span className="overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis tabular-nums text-muted-foreground/85">
            <span className="text-muted-foreground">Critical path</span>
            {` · ${cur.chain.length.toLocaleString("en-US")} ${cur.chain.length === 1 ? "span" : "spans"} · ${fmt(work)} of ${fmt(cur.end_)}`}
          </span>
        </div>
        <ControlButton
          type="button"
          data-slot="critical-path-reset"
          className="inline-flex flex-none items-center gap-1.5 h-7 pr-2.5 pl-2 rounded-sm bg-card shadow-xs ring-[0.5px] ring-border/80 text-[13px] font-medium leading-5 text-foreground cursor-pointer [-webkit-tap-highlight-color:transparent] transition-[opacity,background-color] duration-200 motion-reduce:transition-none hover:not-disabled:bg-muted/70 disabled:cursor-default disabled:opacity-45 [&>svg]:text-muted-foreground"
          disabled={!anyEdit}
          onClick={(e) => {
            reset();
            // The button turns off – focus goes on to the timeline instead of falling to the page (a ring only for the keyboard)
            const id = focusId;
            if (id)
              spanEls.current.get(id)?.focus({
                preventScroll: true,
                focusVisible: e.detail === 0,
              } as FocusOptions);
          }}
        >
          <ResetIcon />
          Reset
        </ControlButton>
      </header>

      <div
        data-slot="critical-path-body"
        className="relative select-none [--crpc-lab:168px] [--crpc-gap:12px] [--crpc-end-pad:18px] @max-[520px]:[--crpc-lab:36px] @max-[520px]:[--crpc-gap:6px] @max-[520px]:[--crpc-end-pad:12px]"
        role="group"
        aria-label={`${title} – timeline`}
        style={{ height: plotH }}
      >
        <div
          className="absolute top-0 left-0 flex items-center h-7 w-[var(--crpc-lab)] pl-4 text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-muted-foreground @max-[520px]:invisible"
          aria-hidden="true"
        >
          Agent
        </div>

        {lanes.map((l, i) => (
          <div
            key={l.id}
            data-slot="critical-path-lane"
            className="absolute inset-x-0 h-9 border-t-[0.5px] border-border transition-[background-color] duration-150 motion-reduce:transition-none data-last:border-b-[0.5px] data-drop:bg-info/8"
            data-last={i === lanes.length - 1 ? "" : undefined}
            data-drop={
              dropLane === i && drag?.mode === "lane" && Math.round(drag.y) !== drag.lane0
                ? ""
                : undefined
            }
            style={{ top: AXIS + i * LANE }}
          >
            <div
              className="flex items-center gap-2 h-full w-[var(--crpc-lab)] pr-2.5 pl-4 @max-[520px]:justify-center @max-[520px]:pr-0 @max-[520px]:pl-1"
              title={l.model ? `${l.name} · ${l.model}` : l.name}
            >
              <Mark id={l.id} color={colorOf(i)} person={l.person} />
              <span
                className="flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis text-foreground @max-[520px]:hidden"
                dir="auto"
              >
                {l.name}
              </span>
              {l.logo && (
                <span className="grid flex-none place-items-center size-3.5 text-foreground [&>svg]:size-full @max-[520px]:hidden">
                  {l.logo}
                </span>
              )}
            </div>
          </div>
        ))}

        <div
          ref={plotRef}
          data-slot="critical-path-plot"
          className="absolute top-0 left-[calc(var(--crpc-lab)+var(--crpc-gap))] right-[var(--crpc-end-pad)]"
          style={{ height: plotH }}
        >
          <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
            {ticks.map((v) => (
              <span
                key={v}
                className="absolute top-7 left-0 w-[0.5px] bg-foreground/[0.05] data-zero:bg-foreground/[0.12]"
                data-zero={v === 0 ? "" : undefined}
                style={{
                  transform: `translateX(${Math.round(X(v))}px)`,
                  height: lanes.length * LANE,
                }}
              >
                {X(v) < W - 34 && (
                  <span className="absolute bottom-full left-[5px] mb-1.5 text-[12px] leading-4 text-muted-foreground whitespace-nowrap tabular-nums">
                    {tickLabel(v)}
                  </span>
                )}
              </span>
            ))}
          </div>

          <span
            data-slot="critical-path-ghost"
            className="absolute top-6 left-0 w-px -ml-[0.5px] pointer-events-none opacity-0 data-show:opacity-100 transition-opacity duration-[240ms] motion-reduce:transition-none [background:repeating-linear-gradient(180deg,color-mix(in_srgb,var(--foreground)_24%,transparent)_0_3px,transparent_3px_6px)]"
            data-show={anyEdit && Math.abs(delta) >= 50 ? "" : undefined}
            style={{
              transform: `translateX(${Math.round(X(base.end_))}px)`,
              height: lanes.length * LANE + 10,
            }}
            aria-hidden="true"
          />

          {spans.length > 0 && (
            <span
              data-slot="critical-path-end"
              className="absolute top-6 left-0 z-4 w-px -ml-[0.5px] pointer-events-none bg-foreground/50 before:content-[''] before:absolute before:-top-[2px] before:-left-[2px] before:size-[5px] before:rounded-full before:bg-foreground/50"
              style={{
                transform: `translateX(${Math.round(X(shownEnd))}px)`,
                height: lanes.length * LANE + 10,
              }}
              aria-hidden="true"
            />
          )}

          <svg
            data-slot="critical-path-lines"
            className="absolute top-0 left-0 z-1 overflow-visible pointer-events-none motion-safe:animate-[fade-in_400ms_ease_520ms_backwards]"
            width={W}
            height={plotH}
            aria-hidden="true"
          >
            {edges.map((e) => (
              <g
                key={e.key}
                className={cn(
                  "transition-[color,opacity] duration-300 motion-reduce:transition-none",
                  e.critical ? "text-foreground/55" : "text-foreground/20",
                  e.hidden ? "opacity-0" : e.dim ? "opacity-25" : "opacity-100",
                )}
                data-critical={e.critical ? "" : undefined}
                data-hidden={e.hidden ? "" : undefined}
                data-dim={e.dim ? "" : undefined}
              >
                <path
                  d={e.d}
                  className={cn(
                    "fill-none stroke-current [stroke-width:1.5] [stroke-linecap:round] [stroke-linejoin:round]",
                    !e.critical && "[stroke-dasharray:3_4]",
                  )}
                />
                <path d={e.head} className="fill-current stroke-none" />
              </g>
            ))}
          </svg>

          {spans.map((s) => {
            const p = shown.get(s.id)!;
            const x = Math.round(X(p.s));
            const w = Math.max(3, Math.round(X(p.s + p.d)) - x);
            const crit = chainSet.has(s.id);
            const isEdited = edited(s.id);
            const isSelected = sel === s.id;
            const isDim = !!sel && !related.has(s.id);
            const dragMode = drag?.id === s.id && drag.moved ? drag.mode : undefined;
            const labelMode =
              w < 18 ? "none" : s.logo && w < 60 ? "logo" : w < 42 ? "none" : undefined;
            const slack = cur.slack.get(s.id) ?? 0;
            const l = lanes[laneIndex.get(laneOf(s)) ?? 0];
            const tone = SPAN_TONE[s.failed ? "failed" : s.kind];
            const critDelay =
              crit && !isDim && !isSelected && !dragMode ? cur.chain.indexOf(s.id) * 45 : 0;

            const fillOpacity =
              isSelected || dragMode
                ? "opacity-100"
                : isDim
                  ? crit
                    ? "opacity-50"
                    : "opacity-[0.22]"
                  : crit
                    ? "opacity-100"
                    : "opacity-50";

            const labelOpacity =
              isSelected || dragMode
                ? "opacity-100"
                : isDim
                  ? crit
                    ? "opacity-60"
                    : "opacity-30"
                  : crit
                    ? "opacity-100"
                    : "opacity-60";

            return (
              <div
                key={s.id}
                ref={(el) => {
                  if (el) spanEls.current.set(s.id, el);
                  else spanEls.current.delete(s.id);
                }}
                data-slot="critical-path-span"
                className={cn(
                  "group/span absolute top-0 left-0 z-2 h-[22px] rounded-[4px] bg-card outline-none cursor-pointer touch-pan-y focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 motion-safe:animate-[clip-reveal_560ms_cubic-bezier(0.32,0.72,0.24,1)_var(--in)_backwards] forced-colors:border forced-colors:border-[CanvasText]",
                  dragMode === "lane" &&
                    "z-5 cursor-grabbing shadow-[0_6px_16px_-6px_rgba(0,0,0,0.22)] dark:shadow-[0_6px_16px_-6px_rgba(0,0,0,0.6)]",
                )}
                role="button"
                tabIndex={focusId === s.id ? 0 : -1}
                aria-pressed={isSelected}
                aria-label={`${s.name}, ${l?.name ?? ""}, ${fmt(durOf(s))}${isEdited && Math.abs(durOf(s) - s.duration) > 0.5 ? `, was ${fmt(s.duration)}` : ""}, ${crit ? "on the critical path" : `${fmt(slack)} slack`}`}
                data-kind={s.kind}
                data-failed={s.failed ? "" : undefined}
                data-critical={crit ? "" : undefined}
                data-selected={isSelected ? "" : undefined}
                data-dim={isDim ? "" : undefined}
                data-drag={dragMode}
                data-label={labelMode}
                style={
                  {
                    transform: `translate(${x}px, ${Math.round(yMid(p.y) - BAR / 2)}px)`,
                    width: w,
                    "--in": `${mountDelay.current.get(s.id) ?? 0}ms`,
                  } as CSSProperties
                }
                onKeyDown={(e) => onKey(e, s)}
                onFocus={() => setActive(s.id)}
                onPointerDown={(e) => startDrag(e, s, "lane")}
                onClick={() => {
                  // A tap on a touch screen opens the card – the mouse already did on pointer up, a drag does nothing
                  if (dragged.current) return;
                  if (lastPointer.current === "touch") clickSpan(s.id);
                }}
              >
                <span
                  data-slot="critical-path-fill"
                  className={cn(
                    "absolute inset-0 rounded-[inherit] transition-[opacity,box-shadow] duration-300 motion-reduce:transition-none",
                    tone.fill,
                    crit || isSelected ? tone.edgeStrong : tone.edgeSoft,
                    fillOpacity,
                    !isDragging && "group-hover/span:opacity-100 group-hover/span:delay-0",
                  )}
                  style={critDelay ? { transitionDelay: `${critDelay}ms` } : undefined}
                />
                <span
                  data-slot="critical-path-label"
                  className={cn(
                    "absolute inset-y-0 flex items-center gap-[5px] overflow-hidden text-[12px] leading-4 whitespace-nowrap transition-opacity duration-300 motion-reduce:transition-none",
                    tone.ink,
                    labelMode ? "justify-center inset-x-[2px]" : "inset-x-1.5",
                    labelMode === "none" && "hidden",
                    labelOpacity,
                    !isDragging && "group-hover/span:opacity-100 group-hover/span:delay-0",
                  )}
                  style={critDelay ? { transitionDelay: `${critDelay}ms` } : undefined}
                  dir="auto"
                >
                  {s.logo && (
                    <span className="grid flex-none place-items-center size-3 [&>svg]:size-full">
                      {s.logo}
                    </span>
                  )}
                  <span
                    className={cn(
                      "min-w-0 overflow-hidden text-ellipsis",
                      labelMode === "logo" && "hidden",
                    )}
                  >
                    {s.name}
                  </span>
                </span>
                {isEdited && (
                  <span
                    data-slot="critical-path-edited"
                    className="absolute -top-[3px] -right-[3px] size-[7px] rounded-full bg-info ring-[1.5px] ring-card pointer-events-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:duration-[220ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
                    aria-hidden="true"
                  />
                )}
                <span
                  data-slot="critical-path-grip"
                  className={cn(
                    "absolute -top-1 -right-1.5 -bottom-1 z-1 w-3 cursor-ew-resize touch-none [@media(pointer:coarse)]:-right-3 [@media(pointer:coarse)]:w-6 [@media(pointer:coarse)]:-top-[7px] [@media(pointer:coarse)]:-bottom-[7px]",
                    "after:content-[''] after:absolute after:top-[9px] after:left-[5px] after:w-[2px] after:h-3 after:rounded-[1px] after:opacity-0 after:transition-opacity after:duration-150 motion-reduce:after:transition-none [@media(pointer:coarse)]:after:left-[11px] [@media(pointer:coarse)]:after:top-3",
                    tone.grip,
                    "group-hover/span:after:opacity-55",
                    (isSelected || dragMode === "edge") && "after:opacity-55",
                  )}
                  aria-hidden="true"
                  onPointerDown={(e) => startDrag(e, s, "edge")}
                />
              </div>
            );
          })}

          <svg
            data-slot="critical-path-dots"
            className="absolute top-0 left-0 z-3 overflow-visible pointer-events-none motion-safe:animate-[fade-in_400ms_ease_520ms_backwards]"
            width={W}
            height={plotH}
            aria-hidden="true"
          >
            {[...new Map(edges.filter((e) => !e.hidden).map((e) => [e.from, e])).values()].map(
              (e) => {
                const a = shown.get(e.from)!;
                const dotCrit = edges.some((o) => o.from === e.from && o.critical);
                const dotDim = !!sel && !related.has(e.from);
                return (
                  <circle
                    key={e.from}
                    cx={Math.round(X(a.s + a.d)) + 0.5}
                    cy={yMid(a.y)}
                    r={3.25}
                    className={cn(
                      "fill-card [stroke-width:1.5] transition-[stroke,opacity] duration-300 motion-reduce:transition-none",
                      dotCrit ? "stroke-foreground/55" : "stroke-foreground/20",
                      dotDim && "opacity-25",
                    )}
                    data-critical={dotCrit ? "" : undefined}
                    data-dim={dotDim ? "" : undefined}
                  />
                );
              },
            )}
          </svg>

          {!spans.length && (
            <p className="absolute top-7 inset-x-0 m-0 pt-2 text-[12px] leading-4 text-center text-muted-foreground">
              No spans in this run yet
            </p>
          )}

          <div
            data-slot="critical-path-foot"
            className="absolute inset-x-0 h-9 pointer-events-none"
            style={{ top: AXIS + lanes.length * LANE }}
          >
            {hint !== false && spans.length > 0 && (
              <span
                className="absolute top-2.5 left-0 overflow-hidden max-w-[60%] text-[12px] leading-4 whitespace-nowrap text-ellipsis text-muted-foreground/65 transition-opacity duration-300 motion-reduce:transition-none data-gone:opacity-0 @max-[520px]:hidden"
                data-gone={tried ? "" : undefined}
              >
                {hint}
              </span>
            )}
            <span
              ref={pillRef}
              data-slot="critical-path-pill"
              className={cn(
                "absolute top-2 left-0 inline-flex items-center h-5 px-[7px] rounded-[5px] text-[12px] font-medium leading-4 whitespace-nowrap tabular-nums transition-[opacity,transform,background-color,color] duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                result === "none" &&
                  "opacity-0 -translate-y-[3px] scale-[0.96] bg-muted text-muted-foreground",
                result === "same" && "bg-muted text-muted-foreground",
                result === "earlier" && "bg-success-soft text-success",
                result === "later" && "bg-warning-soft text-warning",
              )}
              data-result={result}
              aria-hidden="true"
            >
              {resultText}
            </span>
          </div>
        </div>
      </div>

      <p
        className="absolute size-px overflow-hidden [clip-path:inset(50%)] whitespace-nowrap m-0"
        aria-live="polite"
      >
        {live}
      </p>

      <div
        ref={cardRef}
        data-slot="critical-path-card"
        popover="manual"
        className="fixed inset-auto m-0 w-[min(264px,calc(100vw-16px))] pt-2.5 px-3 pb-[11px] border-0 rounded-lg bg-popover shadow-float ring-[0.5px] ring-border font-sans text-[12px] leading-4 text-start text-muted-foreground antialiased overflow-visible grid gap-2 pointer-events-none transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none [&:not(:popover-open)]:hidden starting:opacity-0 starting:translate-y-[3px] starting:scale-[0.98] data-[side=below]:[transform-origin:24px_top] forced-colors:border forced-colors:border-[CanvasText]"
        aria-hidden="true"
      >
        {cardSpan && info && (
          <>
            <div className="flex items-baseline gap-2 min-w-0">
              <span
                className="flex-1 min-w-0 overflow-hidden text-[13px] font-medium leading-5 whitespace-nowrap text-ellipsis text-foreground"
                dir="auto"
              >
                {cardSpan.name}
              </span>
              <span className="flex-none text-muted-foreground">{KIND[cardSpan.kind] ?? ""}</span>
            </div>
            <div className="flex items-center gap-1.5 min-w-0 -mt-1 whitespace-nowrap text-muted-foreground">
              <Mark id={info.l.id} color={colorOf(info.li)} person={info.l.person} />
              <span className="min-w-0 overflow-hidden text-ellipsis" dir="auto">
                {info.l.name}
              </span>
              {info.l.model && (
                <>
                  <span className="text-muted-foreground/60">·</span>
                  {info.l.logo && (
                    <span className="grid flex-none place-items-center size-3 text-foreground [&>svg]:size-full">
                      {info.l.logo}
                    </span>
                  )}
                  <span className="min-w-0 overflow-hidden text-ellipsis" dir="auto">
                    {info.l.model}
                  </span>
                </>
              )}
              {info.was && (
                <span className="flex-none ml-auto px-[5px] rounded-[4px] bg-muted text-muted-foreground text-[11px]">
                  was {info.was.name}
                </span>
              )}
            </div>
            {cardSpan.detail && (
              <p className="m-0 line-clamp-2 wrap-anywhere text-muted-foreground" dir="auto">
                {cardSpan.detail}
              </p>
            )}
            <dl className="grid gap-1 m-0 pt-2 border-t-[0.5px] border-border [&>div]:grid [&>div]:grid-cols-[64px_minmax(0,1fr)] [&>div]:gap-2 [&_dt]:text-muted-foreground [&_dd]:m-0 [&_dd]:line-clamp-2 [&_dd]:wrap-anywhere [&_dd]:text-foreground [&_dd]:tabular-nums [&_dd_s]:text-muted-foreground [&_dd_s]:decoration-muted-foreground/50">
              <div>
                <dt>Duration</dt>
                <dd>
                  {Math.abs(info.d1 - info.d0) > 0.5 ? (
                    <>
                      <s>{fmt(info.d0)}</s> → {fmt(info.d1)}
                    </>
                  ) : (
                    fmt(info.d1)
                  )}
                </dd>
              </div>
              <div>
                <dt>Slack</dt>
                <dd data-critical={info.critical ? "" : undefined}>
                  {info.critical
                    ? "None – it is on the critical path"
                    : info.slack < 50
                      ? "None – as long as the critical path"
                      : `Could take ${fmt(info.slack)} longer without delaying the run`}
                </dd>
              </div>
              {info.deps.length > 0 && (
                <div>
                  <dt>After</dt>
                  <dd dir="auto">{info.deps.join(", ")}</dd>
                </div>
              )}
              {info.unblocks.length > 0 && (
                <div>
                  <dt>Unblocks</dt>
                  <dd dir="auto">{info.unblocks.join(", ")}</dd>
                </div>
              )}
            </dl>
          </>
        )}
      </div>
    </div>
  );
}

export default CriticalPath;
