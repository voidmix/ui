"use client";

import {
  useId,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

/*
 * Agent Timing – an agent run as a timing diagram, in a single self-contained file.
 * Time runs left to right, every participant – you, every agent – is a row with its own signal line:
 *   · idle, the line rests on the baseline; thinking, it steps up a little; calling a tool, all the way up
 *   · waiting on you, a dashed amber step – the run holds there until you answer
 *   · one line per row, rounded where it steps, gliding up or down to each new level, a soft fill under it fading down – named inside when there's room
 *   · a step still running ends in a pulsing dot on the now line
 *   · a hand-off is a dashed line straight to the receiver's row, drawn in as it happens, a small white dot where it lands
 *   · beside every name, what it does right now
 * Point at a step or a hand-off – or walk them by keyboard – for what it was, when and how long.
 */

export type TimingParticipant = {
  id: string;
  name: string;
  /** person – you or a teammate, the full pixel mark in ink; agent – its own pixel mark (default) */
  kind?: "person" | "agent";
  /** Its color – by default the first agent is blue, the others take the palette in order */
  color?: string;
};

export type TimingSegment = {
  /** Stable id – by default who and start */
  id?: string;
  /** The participant's id */
  who: string;
  /** thinking – a low step; tool – a high one with the tool's name; waiting – a dashed amber step, waiting on you */
  state: "thinking" | "tool" | "waiting";
  /** Seconds from the start of the run */
  start: number;
  /** Seconds from the start – leave it out while it still runs; it then reaches to now */
  end?: number;
  /** The tool or what it thinks about – "search_code", "Planning the fix" */
  label?: string;
};

export type TimingHandoff = {
  id?: string;
  from: string;
  to: string;
  /** Seconds from the start of the run */
  at: number;
  /** What was handed over – "Fix the cart total" */
  label?: string;
};

export type ExecutionTimingChartProps = {
  participants: TimingParticipant[];
  segments?: TimingSegment[];
  handoffs?: TimingHandoff[];
  /** Seconds since the run started – draws the now line; leave it out for a finished run */
  now?: number;
  /** How many seconds the axis shows – by default the run's length, with a little room */
  duration?: number;
  /** The run's name in the bar */
  title?: string;
  className?: string;
};

/* ---------- Helpers ---------- */

/** The agents' colors – the first agent is info, the others take the palette in order */
const COLORS = [
  "var(--ui-violet)",
  "var(--ui-cyan)",
  "var(--chart-3)",
  "var(--ui-pink)",
  "var(--ui-indigo)",
  "var(--ui-teal)",
];

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, v) : null);

/** 0:07 · 1:42 · 1:02:10 */
const clockText = (s: number) => {
  const t = Math.max(0, Math.round(s));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = String(t % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
};

/** 0.4s · 12s · 2m 05s · 1h 02m */
const span = (s: number) => {
  if (s < 10) return `${Math.max(0, s).toFixed(1).replace(/\.0$/, "")}s`;
  if (s < 60) return `${Math.round(s)}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${String(Math.round(s % 60)).padStart(2, "0")}s`;
  return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}m`;
};

/** A tick every 5s, 10s, 15s, 30s, 1m … – about one per 90px */
const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 14400];
const tickStep = (total: number, px: number) =>
  STEPS.find((s) => (total / s) * 90 <= px) ?? STEPS[STEPS.length - 1];

const STATE_NAME = {
  thinking: "Thinking",
  tool: "Tool call",
  waiting: "Waiting on you",
};

type Seg = Required<Pick<TimingSegment, "who" | "state" | "start">> & {
  id: string;
  end: number | null;
  label: string;
};
type Hand = Required<Pick<TimingHandoff, "from" | "to" | "at">> & {
  id: string;
  label: string;
};
type Item =
  | {
      kind: "seg";
      seg: Seg;
    }
  | {
      kind: "hand";
      hand: Hand;
    };

/** Where a step sits: its span, its level, the level it steps from and to, how round its corners are */
type Shape = {
  x0: number;
  x1: number;
  y: number;
  base: number;
  from: number;
  to: number | null;
  rIn: number;
  rOut: number;
  open: boolean;
  drop: number;
};

/* Fixed row geometry – the baseline sits low, a thinking step reaches a third up, a tool step most of the way */
const ROW = 64;
const BASE = 52;
const LEVEL = {
  thinking: 30,
  tool: 13,
  waiting: 30,
};
/** How round the line is where it steps */
const ROUND = 5;
/** Run seconds a step takes to glide to its level, or back down to the baseline */
const RISE = 0.9;
const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/** A pixel mark – the agent's own, twinkling while it works; a person's is the full mark */
function Mark({
  id,
  person,
  busy,
  className,
}: {
  id: string;
  person?: boolean;
  busy?: boolean;
  className?: string;
}) {
  return (
    <span
      data-slot="timing-mark"
      className={cn(
        "grid flex-none [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px] [place-content:center] size-4",
        className,
      )}
      data-busy={busy ? "" : undefined}
      aria-hidden="true"
    >
      {(person ? [1, 1, 1, 1, 1, 1, 1, 1, 1] : pixelPattern(id)).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] [background:var(--atgc-c,var(--info))]",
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

/** The step's line: from the level before it, up or down to its own, along, and on to the next level or back down */
const linePath = ({ x0, x1, y, base, from, to, rIn, rOut, open, drop }: Shape) => {
  let d =
    from === y
      ? `M ${x0} ${y}`
      : `M ${x0 - rIn} ${from} Q ${x0} ${from} ${x0} ${from + Math.sign(y - from) * rIn} L ${x0} ${y - Math.sign(y - from) * rIn} Q ${x0} ${y} ${x0 + rIn} ${y}`;
  if (open) return `${d} L ${x1} ${y}`;
  if (to !== null) return `${d} L ${x1 - (to === y ? 0 : rOut)} ${y}`;
  // Back down to the baseline – glides down as the step ends
  if (drop < 1)
    return `${d} L ${x1 - rOut} ${y} Q ${x1} ${y} ${x1} ${y + rOut} L ${x1} ${Math.max(y + rOut, y + (base - y) * drop)}`;
  d += ` L ${x1 - rOut} ${y} Q ${x1} ${y} ${x1} ${y + rOut} L ${x1} ${base - rOut} Q ${x1} ${base} ${x1 + rOut} ${base}`;
  return d;
};

/** The soft fill under it, down to the baseline */
const areaPath = ({ x0, x1, y, base, from, to, rIn, rOut, open }: Shape) => {
  const a = from === y ? 0 : rIn;
  const b = open || (to !== null && to <= y) ? 0 : rOut;
  return `M ${x0} ${base} L ${x0} ${y + a} Q ${x0} ${y} ${x0 + a} ${y} L ${x1 - b} ${y} Q ${x1} ${y} ${x1} ${y + b} L ${x1} ${base} Z`;
};

/* ---------- Component ---------- */

export function ExecutionTimingChart({
  participants: list,
  segments: segList,
  handoffs: handList,
  now: nowIn,
  duration,
  title = "Run",
  className,
}: ExecutionTimingChartProps) {
  const label = useId();
  const uid = label.replace(/[^a-zA-Z0-9]/g, "");

  // Participants: an id each, once – the first agent is blue, the others take the palette; a person is ink
  const people = (Array.isArray(list) ? list : []).filter(
    (p, i, all) =>
      p && typeof p.id === "string" && p.id && all.findIndex((x) => x?.id === p.id) === i,
  );
  const rowOf = new Map(people.map((p, i) => [p.id, i]));
  const colorOf = new Map<string, string>();
  let k = 0;
  for (const p of people)
    colorOf.set(
      p.id,
      p.kind === "person"
        ? "var(--foreground)"
        : (p.color ?? (k++ === 0 ? "var(--info)" : COLORS[(k - 2) % COLORS.length])),
    );
  const nameOf = (id: string) => (people.find((p) => p.id === id)?.name ?? "").trim() || "Agent";
  const now = num(nowIn);

  // Steps: on a known row, a start, an end after it (or still running), in order of their start
  const segs: Seg[] = [];
  for (const s of Array.isArray(segList) ? segList : []) {
    if (!s || !rowOf.has(s.who) || !(s.state in LEVEL)) continue;
    const start = num(s.start);
    if (start === null) continue;
    const endIn = num(s.end);
    const end = endIn === null ? null : Math.max(start, endIn);
    if (end === null && now !== null && start > now) continue;
    segs.push({
      id: typeof s.id === "string" && s.id ? s.id : `${s.who}@${start}`,
      who: s.who,
      state: s.state,
      start,
      end,
      label: typeof s.label === "string" ? s.label.trim() : "",
    });
  }
  segs.sort((a, b) => a.start - b.start);

  const hands: Hand[] = [];
  for (const h of Array.isArray(handList) ? handList : []) {
    const at = num(h?.at);
    if (!h || at === null || !rowOf.has(h.from) || !rowOf.has(h.to) || h.from === h.to) continue;
    if (now !== null && at > now) continue;
    hands.push({
      id: typeof h.id === "string" && h.id ? h.id : `${h.from}>${h.to}@${at}`,
      from: h.from,
      to: h.to,
      at,
      label: typeof h.label === "string" ? h.label.trim() : "",
    });
  }
  hands.sort((a, b) => a.at - b.at);

  // The axis: what was asked for, else the run's length with a little room
  const last = Math.max(
    now ?? 0,
    ...segs.map((s) => s.end ?? now ?? s.start),
    ...hands.map((h) => h.at),
    1,
  );
  const total = Math.max(num(duration) ?? 0, last * (num(duration) ? 1 : 1.08), 1);
  const endOf = (s: Seg) => Math.min(total, s.end ?? now ?? s.start);

  /* ----- Width: the plot takes what's left after the names ----- */
  const plotRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const x = (t: number) => (Math.min(total, Math.max(0, t)) / total) * w;
  const step = tickStep(total, w || 400);
  const ticks: number[] = [];
  for (let t = 0; t <= total + 1e-6 && ticks.length < 200; t += step) ticks.push(t);

  /* ----- Each row's line: a step flows straight into the next when they touch, so it is one line, never two ----- */
  const shapes = new Map<string, Shape>();
  const eps = total * 0.002;
  for (const p of people) {
    const r = rowOf.get(p.id)!;
    const base = r * ROW + BASE;
    const row = segs.filter((s) => s.who === p.id);
    const geo = row.map((s, i) => {
      const next = row[i + 1];
      const x0 = x(s.start);
      const x1 = Math.max(x0 + 1, x(next ? Math.min(endOf(s), next.start) : endOf(s)));
      return {
        x0,
        x1,
        y: r * ROW + LEVEL[s.state],
        open: s.end === null && now !== null && !next,
      };
    });
    // In motion: a new step glides from the level before it to its own, so the line rises or sinks smoothly
    geo.forEach((g, i) => {
      const s = row[i];
      const before = i > 0 && endOf(row[i - 1]) >= s.start - eps ? geo[i - 1].y : base;
      if (now !== null) g.y = before + (g.y - before) * ease((now - s.start) / RISE);
    });
    geo.forEach((g, i) => {
      const s = row[i];
      const prev = i > 0 && endOf(row[i - 1]) >= s.start - eps ? geo[i - 1] : null;
      const next =
        !g.open && i < row.length - 1 && endOf(s) >= row[i + 1].start - eps ? geo[i + 1] : null;
      const from = prev ? prev.y : base;
      const rIn = Math.min(
        ROUND,
        (g.x1 - g.x0) / 2,
        prev ? (prev.x1 - prev.x0) / 2 : ROUND,
        Math.abs(g.y - from) / 2,
      );
      const rNext = next
        ? Math.min(ROUND, (next.x1 - next.x0) / 2, (g.x1 - g.x0) / 2, Math.abs(next.y - g.y) / 2)
        : Math.min(ROUND, (g.x1 - g.x0) / 2, (base - g.y) / 2);
      const drop = now === null || s.end === null ? 1 : ease((now - s.end) / RISE);
      shapes.set(s.id, {
        ...g,
        base,
        from,
        to: next ? next.y : null,
        rIn,
        rOut: rNext,
        drop,
      });
    });
  }

  // Right now: who is busy, who waits on you, how many tools run
  const openOf = new Map(segs.filter((s) => s.end === null && now !== null).map((s) => [s.who, s]));
  const waiting = [...openOf.values()].filter((s) => s.state === "waiting").length;
  const usingTools = [...openOf.values()].filter((s) => s.state === "tool").length;
  const busyFor = (id: string) =>
    segs
      .filter((s) => s.who === id && s.state !== "waiting")
      .reduce((n, s) => n + (endOf(s) - s.start), 0);
  const statusOf = (
    p: TimingParticipant,
  ): {
    text: string;
    tone?: "wait" | "idle" | "tool";
  } => {
    if (p.kind === "person")
      return waiting > 0
        ? {
            text: "Your turn",
            tone: "wait",
          }
        : {
            text: "",
          };
    const s = openOf.get(p.id);
    if (s)
      return s.state === "waiting"
        ? {
            text: "Waiting",
            tone: "wait",
          }
        : s.state === "tool"
          ? {
              text: s.label || "Tool call",
              tone: "tool",
            }
          : {
              text: s.label || "Thinking",
            };
    if (now !== null)
      return {
        text: "Idle",
        tone: "idle",
      };
    const busy = busyFor(p.id);
    return busy > 0
      ? {
          text: `${span(busy)} busy`,
          tone: "idle",
        }
      : {
          text: "",
        };
  };

  /* ----- Pointing at a step or a hand-off, or walking them by keyboard, shows its card ----- */
  const items: Item[] = [
    ...segs.map((seg) => ({
      kind: "seg" as const,
      seg,
    })),
    ...hands.map((hand) => ({
      kind: "hand" as const,
      hand,
    })),
  ];
  const idOf = (it: Item) => (it.kind === "seg" ? `s:${it.seg.id}` : `h:${it.hand.id}`);
  const timeOf = (it: Item) => (it.kind === "seg" ? it.seg.start : it.hand.at);
  const rowOfItem = (it: Item) =>
    it.kind === "seg"
      ? rowOf.get(it.seg.who)!
      : Math.min(rowOf.get(it.hand.from)!, rowOf.get(it.hand.to)!);
  const [hover, setHover] = useState<string | null>(null);
  const [keyed, setKeyed] = useState<string | null>(null);
  const shownId = hover ?? keyed;
  const shown = shownId ? items.find((it) => idOf(it) === shownId) : undefined;

  // Keyboard: one tab stop; ← → walk a row in time, ↑ ↓ move to the nearest step in the row above or below
  const els = useRef(new Map<string, HTMLElement>());
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const firstId = items.length ? idOf([...items].sort((a, b) => timeOf(a) - timeOf(b))[0]) : null;
  const current = focusKey && items.some((it) => idOf(it) === focusKey) ? focusKey : firstId;
  const onKey = (e: KeyboardEvent<HTMLElement>, it: Item) => {
    const go = (next?: Item) => {
      if (!next) return;
      const id = idOf(next);
      setFocusKey(id);
      els.current.get(id)?.focus();
    };
    const row = rowOfItem(it);
    const inRow = (r: number) =>
      items.filter((x) => rowOfItem(x) === r).sort((a, b) => timeOf(a) - timeOf(b));
    const mine = inRow(row);
    const i = mine.findIndex((x) => idOf(x) === idOf(it));
    const nearest = (r: number) =>
      inRow(r).sort(
        (a, b) => Math.abs(timeOf(a) - timeOf(it)) - Math.abs(timeOf(b) - timeOf(it)),
      )[0];
    const rowsWith = [...new Set(items.map(rowOfItem))].sort((a, b) => a - b);
    const ri = rowsWith.indexOf(row);
    if (e.key === "ArrowRight") go(mine[i + 1]);
    else if (e.key === "ArrowLeft") go(mine[i - 1]);
    else if (e.key === "ArrowDown")
      go(rowsWith[ri + 1] !== undefined ? nearest(rowsWith[ri + 1]) : undefined);
    else if (e.key === "ArrowUp")
      go(rowsWith[ri - 1] !== undefined ? nearest(rowsWith[ri - 1]) : undefined);
    else if (e.key === "Home") go(mine[0]);
    else if (e.key === "End") go(mine[mine.length - 1]);
    else if (e.key === "Escape" && keyed) setKeyed(null);
    else return;
    e.preventDefault();
  };
  const handlers = (it: Item) => ({
    ref: (el: HTMLElement | null) => {
      if (el) els.current.set(idOf(it), el);
      else els.current.delete(idOf(it));
    },
    tabIndex: idOf(it) === current ? 0 : -1,
    onMouseEnter: () => setHover(idOf(it)),
    onMouseLeave: () => setHover((h) => (h === idOf(it) ? null : h)),
    onFocus: (e: FocusEvent<HTMLElement>) => {
      setFocusKey(idOf(it));
      if (e.currentTarget.matches(":focus-visible")) setKeyed(idOf(it));
    },
    onBlur: () => setKeyed(null),
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => onKey(e, it),
  });

  const tipRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const tip = tipRef.current;
    const plot = plotRef.current;
    if (!tip || !plot || !shown) return;
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    let cx: number;
    let top: number;
    let bottom: number;
    if (shown.kind === "seg") {
      const g = shapes.get(shown.seg.id);
      cx = g ? (g.x0 + g.x1) / 2 : 0;
      top = (g?.y ?? 0) - 4;
      bottom = g?.base ?? 0;
    } else {
      const h = shown.hand;
      cx = x(h.at);
      top = Math.min(rowOf.get(h.from)!, rowOf.get(h.to)!) * ROW + 20;
      bottom = Math.max(rowOf.get(h.from)!, rowOf.get(h.to)!) * ROW + BASE;
    }
    const height = people.length * ROW;
    const y = bottom + 8 + th <= height + 30 ? bottom + 8 : top - th - 8;
    tip.style.left = `${Math.max(-plot.offsetLeft + 4, Math.min(cx - tw / 2, w - tw))}px`;
    tip.style.top = `${y}px`;
  });

  const describe = (it: Item) => {
    if (it.kind === "hand")
      return `${nameOf(it.hand.from)} handed ${it.hand.label ? `“${it.hand.label}” ` : "work "}to ${nameOf(it.hand.to)} at ${clockText(it.hand.at)}`;
    const s = it.seg;
    const open = s.end === null;
    return `${nameOf(s.who)}, ${STATE_NAME[s.state].toLowerCase()}${s.label ? `, ${s.label}` : ""}, from ${clockText(s.start)}${open ? ", still running" : ` for ${span(endOf(s) - s.start)}`}`;
  };

  const colorOfSeg = (s: Seg) => (s.state === "waiting" ? "var(--warning)" : colorOf.get(s.who)!);
  const fills = [...new Set([...colorOf.values(), "var(--warning)"])];
  const fillId = (c: string) => `${uid}f${fills.indexOf(c)}`;

  return (
    <section
      data-slot="agent-timing"
      className={cn(
        "@container relative box-border w-full min-w-0 pt-3.5 pr-[18px] pb-2.5 pl-4 rounded-lg bg-card shadow-card ring-[0.5px] ring-border/70 font-sans text-[13px] font-normal leading-5 text-start text-muted-foreground antialiased forced-colors:border forced-colors:border-[CanvasText]",
        className,
      )}
      aria-labelledby={label}
    >
      <header
        data-slot="timing-bar"
        className="flex flex-wrap items-center gap-2 min-w-0 min-h-5 mb-2"
      >
        <span
          data-slot="timing-title"
          className="flex-1 min-w-[min(140px,100%)] overflow-hidden font-medium text-foreground whitespace-nowrap text-ellipsis"
          id={label}
          dir="auto"
          title={title}
        >
          {title || "Run"}
        </span>
        <span
          data-slot="timing-summary"
          className="flex items-center gap-3 ms-auto text-[12px] leading-4 tabular-nums whitespace-nowrap text-muted-foreground @max-[520px]:basis-full @max-[520px]:ms-0"
        >
          {waiting > 0 && (
            <span
              data-slot="timing-wait"
              className="h-5 px-[7px] rounded-sm bg-warning-soft text-warning text-[11.5px] font-medium leading-5 motion-safe:animate-[fade-in_240ms_ease_both] forced-colors:border forced-colors:border-[CanvasText]"
            >
              {waiting === 1 ? "Waiting on you" : `${waiting} waiting on you`}
            </span>
          )}
          {usingTools > 0 && (
            <span>
              <b className="font-medium text-foreground">{usingTools}</b>{" "}
              {usingTools === 1 ? "tool call" : "tool calls"}
            </span>
          )}
          <span
            data-slot="timing-time"
            className="min-w-8 font-medium text-end text-foreground @max-[520px]:ms-auto"
          >
            {now !== null ? clockText(now) : clockText(last)}
          </span>
        </span>
      </header>

      <div
        data-slot="timing-grid"
        className="grid grid-cols-[120px_minmax(0,1fr)] @max-[520px]:grid-cols-[32px_minmax(0,1fr)] grid-rows-[auto_26px] [direction:ltr]"
      >
        <ul
          data-slot="timing-names"
          className="m-0 p-0 pr-4 @max-[520px]:pr-3 list-none grid [grid-auto-rows:64px]"
          aria-label="Participants"
        >
          {people.map((p) => {
            const st = statusOf(p);
            return (
              <li
                key={p.id}
                data-slot="timing-participant"
                className="grid grid-cols-[16px_minmax(0,1fr)] @max-[520px]:grid-cols-[16px] grid-rows-[18px_16px] gap-x-2 [align-content:start] min-w-0 pt-[15px]"
                style={
                  {
                    "--atgc-c": colorOf.get(p.id),
                  } as CSSProperties
                }
                title={p.name}
              >
                <Mark
                  id={p.id}
                  person={p.kind === "person"}
                  busy={openOf.has(p.id) && p.kind !== "person"}
                  className="self-center"
                />
                <span
                  data-slot="timing-name"
                  className="min-w-0 overflow-hidden text-[12.5px] font-medium leading-[18px] text-foreground whitespace-nowrap text-ellipsis @max-[520px]:hidden"
                  dir="auto"
                >
                  {nameOf(p.id)}
                </span>
                <span
                  data-slot="timing-status"
                  className={cn(
                    "col-start-2 min-w-0 overflow-hidden text-[11.5px] leading-4 whitespace-nowrap text-ellipsis @max-[520px]:hidden",
                    st.tone === "tool"
                      ? "[color:color-mix(in_srgb,var(--atgc-c)_75%,var(--foreground))]"
                      : st.tone === "wait"
                        ? "text-warning"
                        : st.tone === "idle"
                          ? "text-muted-foreground"
                          : "text-muted-foreground",
                  )}
                  data-tone={st.tone}
                  dir="auto"
                >
                  {st.text}
                </span>
              </li>
            );
          })}
        </ul>

        <div
          ref={plotRef}
          data-slot="timing-plot"
          className="relative isolate min-h-16"
          style={{ height: people.length * ROW }}
          onMouseLeave={() => setHover(null)}
        >
          {w > 0 &&
            ticks.map((t) =>
              t > 0 ? (
                <span
                  key={t}
                  className="absolute top-0 bottom-[-4px] w-px ml-[-0.5px] bg-foreground/[0.04] dark:bg-foreground/[0.06] pointer-events-none"
                  style={{ left: x(t) }}
                  aria-hidden="true"
                />
              ) : null,
            )}
          {people.map((p, r) => (
            <span
              key={p.id}
              className="absolute left-0 h-px mt-[-0.5px] bg-foreground/10 dark:bg-foreground/12 pointer-events-none"
              style={{
                top: r * ROW + BASE,
                width: w,
              }}
              aria-hidden="true"
            />
          ))}
          {people.length === 0 ? (
            <p className="absolute inset-0 grid place-items-center m-0 text-[12px] text-muted-foreground">
              No participants yet
            </p>
          ) : segs.length === 0 && hands.length === 0 ? (
            <p className="absolute inset-0 grid place-items-center m-0 text-[12px] text-muted-foreground">
              Nothing happened yet
            </p>
          ) : null}

          {w > 0 && (
            <svg
              data-slot="timing-svg"
              className="absolute top-0 left-0 z-1 overflow-visible pointer-events-none"
              width={w}
              height={people.length * ROW}
              aria-hidden="true"
            >
              <defs>
                {fills.map((c) => (
                  <linearGradient key={c} id={fillId(c)} x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0"
                      style={{
                        stopColor: c,
                        stopOpacity: 0.2,
                      }}
                    />
                    <stop
                      offset="1"
                      style={{
                        stopColor: c,
                        stopOpacity: 0.03,
                      }}
                    />
                  </linearGradient>
                ))}
              </defs>
              {segs.map((s) => {
                const g = shapes.get(s.id);
                if (!g) return null;
                const c = colorOfSeg(s);
                const dimmed = !!shownId && shownId !== `s:${s.id}`;
                return (
                  <g
                    key={s.id}
                    className={cn(
                      "transition-opacity duration-200 ease-in-out motion-reduce:transition-none",
                      dimmed && "opacity-30",
                    )}
                    data-state={s.state}
                    data-dim={dimmed ? "" : undefined}
                    style={
                      {
                        "--atgc-c": c,
                      } as CSSProperties
                    }
                  >
                    <path d={areaPath(g)} fill={`url(#${fillId(c)})`} />
                    <path
                      className={cn(
                        "fill-none [stroke:var(--atgc-c)] [stroke-width:1.5] [stroke-linecap:round] [stroke-linejoin:round]",
                        s.state === "waiting" && "[stroke-dasharray:3_3]",
                      )}
                      d={linePath(g)}
                    />
                    {g.open && (
                      <>
                        <circle
                          className="[fill:var(--atgc-c)] [transform-box:fill-box] [transform-origin:center] motion-safe:animate-ping motion-safe:[animation-duration:1.8s] motion-safe:[animation-timing-function:cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:hidden"
                          fillOpacity={0.45}
                          cx={g.x1}
                          cy={g.y}
                          r={3}
                        />
                        <circle
                          className="[fill:var(--atgc-c)] stroke-card [stroke-width:1.5]"
                          cx={g.x1}
                          cy={g.y}
                          r={3}
                        />
                      </>
                    )}
                  </g>
                );
              })}
            </svg>
          )}

          {w > 0 && (
            <ul
              data-slot="timing-steps"
              className="absolute inset-0 z-2 m-0 p-0 list-none"
              aria-label={`${title || "Run"} – steps and hand-offs`}
            >
              {segs.map((s) => {
                const g = shapes.get(s.id);
                if (!g) return null;
                const it: Item = {
                  kind: "seg",
                  seg: s,
                };
                const width = g.x1 - g.x0;
                const text = s.label || (s.state === "waiting" ? "Waiting on you" : "");
                const dimmed = !!shownId && shownId !== idOf(it);
                return (
                  <li
                    key={s.id}
                    data-slot="timing-step"
                    {...handlers(it)}
                    className="absolute rounded-t-[4px] outline-none cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    data-state={s.state}
                    aria-label={describe(it)}
                    style={
                      {
                        "--atgc-c": colorOfSeg(s),
                        left: g.x0,
                        width: Math.max(4, width),
                        top: g.y - 3,
                        height: g.base - g.y + 3,
                      } as CSSProperties
                    }
                  >
                    {text && width > 40 ? (
                      <span
                        data-slot="timing-step-label"
                        className={cn(
                          "absolute top-1.5 right-1.5 left-[7px] overflow-hidden text-[11px] leading-[15px] whitespace-nowrap text-ellipsis pointer-events-none transition-opacity duration-200 motion-reduce:transition-none",
                          s.state === "thinking"
                            ? "font-normal text-muted-foreground"
                            : "font-medium [color:color-mix(in_srgb,var(--atgc-c)_72%,var(--foreground))]",
                          dimmed && "opacity-30",
                        )}
                        dir="auto"
                        aria-hidden="true"
                        data-dim={dimmed ? "" : undefined}
                      >
                        {text}
                      </span>
                    ) : null}
                  </li>
                );
              })}

              {hands.map((h, hi) => {
                const it: Item = {
                  kind: "hand",
                  hand: h,
                };
                const a = rowOf.get(h.from)!;
                const b = rowOf.get(h.to)!;
                const down = b > a;
                // A dashed line straight from the sender's baseline to the receiver's, a small white dot where it lands
                const y1 = a * ROW + BASE;
                const y2 = b * ROW + BASE;
                const dy = Math.abs(y2 - y1);
                // Drawn in as it happens – how far is worked out from the time, so it is right on every frame
                const grown = now === null ? 1 : Math.min(1, Math.max(0, (now - h.at) / 0.6));
                const mask = `${uid}h${hi}`;
                const W = 10;
                const ox = W / 2;
                const top = 4;
                const from = down ? top : top + dy;
                const to = down ? top + dy : top;
                const d = `M ${ox} ${from} L ${ox} ${to}`;
                const dimmed = !!shownId && shownId !== idOf(it);
                return (
                  <li
                    key={h.id}
                    data-slot="timing-handoff"
                    {...handlers(it)}
                    className={cn(
                      "absolute z-1 rounded-[4px] outline-none cursor-default transition-opacity duration-200 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      dimmed && "opacity-30",
                    )}
                    data-dim={dimmed ? "" : undefined}
                    aria-label={describe(it)}
                    style={
                      {
                        "--atgc-c": colorOf.get(h.from),
                        left: x(h.at) - ox,
                        top: Math.min(y1, y2) - top,
                        width: W,
                        height: dy + top * 2,
                      } as CSSProperties
                    }
                  >
                    <svg
                      className="absolute inset-0 overflow-visible"
                      width={W}
                      height={dy + top * 2}
                      aria-hidden="true"
                    >
                      <mask
                        id={mask}
                        maskUnits="userSpaceOnUse"
                        x={0}
                        y={0}
                        width={W}
                        height={dy + top * 2}
                      >
                        <path
                          d={d}
                          pathLength={1}
                          fill="none"
                          stroke="#fff"
                          strokeWidth={4}
                          style={{
                            strokeDasharray: `${grown} 1`,
                          }}
                        />
                      </mask>
                      <path
                        className="fill-none [stroke:color-mix(in_srgb,var(--atgc-c)_70%,transparent)] [stroke-width:1] [stroke-dasharray:3_3] [stroke-linecap:butt]"
                        d={d}
                        mask={`url(#${mask})`}
                      />
                      {grown >= 1 && (
                        <circle
                          className="fill-card [stroke:var(--atgc-c)] [stroke-width:1.25] motion-safe:animate-[fade-in_200ms_ease_both]"
                          cx={ox}
                          cy={to}
                          r={2.5}
                        />
                      )}
                    </svg>
                  </li>
                );
              })}
            </ul>
          )}

          {now !== null && w > 0 && (
            <span
              data-slot="timing-now"
              className="absolute top-0 bottom-[-6px] z-3 w-px ml-[-0.5px] pointer-events-none [background:linear-gradient(to_bottom,transparent,color-mix(in_srgb,var(--info)_60%,transparent)_24px)]"
              style={{ left: x(now) }}
              aria-hidden="true"
            />
          )}

          {shown && (
            <div
              ref={tipRef}
              data-slot="timing-tip"
              className="absolute top-0 left-0 z-5 grid gap-[3px] min-w-[170px] w-max max-w-[min(270px,100cqw)] px-3 pt-[9px] pb-2.5 rounded-lg bg-popover shadow-float ring-[0.5px] ring-border pointer-events-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:duration-[160ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
              key={shownId}
              role="tooltip"
              style={
                {
                  "--atgc-c":
                    shown.kind === "seg" ? colorOfSeg(shown.seg) : colorOf.get(shown.hand.from),
                } as CSSProperties
              }
            >
              {shown.kind === "seg" ? (
                <>
                  <span
                    className="flex items-center gap-1.5 min-w-0 text-[12.5px] font-medium leading-[17px] text-foreground [&_bdi]:min-w-0 [&_bdi]:truncate"
                    style={
                      {
                        "--atgc-c": colorOf.get(shown.seg.who),
                      } as CSSProperties
                    }
                  >
                    <Mark
                      id={shown.seg.who}
                      person={people[rowOf.get(shown.seg.who)!]?.kind === "person"}
                    />
                    <bdi>{nameOf(shown.seg.who)}</bdi>
                    <span
                      className={cn(
                        "flex-none ms-auto h-[18px] px-1.5 rounded-[4px] text-[11px] font-medium leading-[18px]",
                        shown.seg.state === "waiting"
                          ? "bg-warning-soft text-warning"
                          : "[background:color-mix(in_srgb,var(--atgc-c)_11%,var(--card))] [color:color-mix(in_srgb,var(--atgc-c)_72%,var(--foreground))]",
                      )}
                      data-state={shown.seg.state}
                    >
                      {STATE_NAME[shown.seg.state]}
                    </span>
                  </span>
                  {shown.seg.label && (
                    <span
                      className="line-clamp-3 wrap-anywhere text-[12px] leading-4 text-muted-foreground"
                      dir="auto"
                    >
                      {shown.seg.label}
                    </span>
                  )}
                  <span className="text-[11.5px] leading-[15px] tabular-nums text-muted-foreground/80">
                    {clockText(shown.seg.start)} –{" "}
                    {shown.seg.end === null && now !== null ? "now" : clockText(endOf(shown.seg))} ·{" "}
                    {shown.seg.end === null && now !== null
                      ? `${span(endOf(shown.seg) - shown.seg.start)} so far`
                      : span(endOf(shown.seg) - shown.seg.start)}
                  </span>
                </>
              ) : (
                <>
                  <span className="flex items-center gap-1.5 min-w-0 text-[12.5px] font-medium leading-[17px] text-foreground [&_bdi]:min-w-0 [&_bdi]:truncate">
                    <bdi>{nameOf(shown.hand.from)}</bdi>
                    <span
                      className="flex-none font-normal text-muted-foreground"
                      aria-hidden="true"
                    >
                      →
                    </span>
                    <bdi>{nameOf(shown.hand.to)}</bdi>
                  </span>
                  {shown.hand.label && (
                    <span
                      className="line-clamp-3 wrap-anywhere text-[12px] leading-4 text-muted-foreground"
                      dir="auto"
                    >
                      {shown.hand.label}
                    </span>
                  )}
                  <span className="text-[11.5px] leading-[15px] tabular-nums text-muted-foreground/80">
                    Handed over at {clockText(shown.hand.at)}
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        <div aria-hidden="true" />
        <div data-slot="timing-axis" className="relative h-[26px]" aria-hidden="true">
          {w > 0 &&
            ticks.map((t) => {
              const edge = t === 0 ? "start" : x(t) > w - 24 ? "end" : undefined;
              const hide = now !== null && Math.abs(x(t) - x(now)) < 34;
              return (
                <span
                  key={t}
                  className={cn(
                    "absolute top-1.5 text-[11px] leading-4 tabular-nums whitespace-nowrap text-muted-foreground",
                    edge === "start"
                      ? "translate-x-0"
                      : edge === "end"
                        ? "-translate-x-full"
                        : "-translate-x-1/2",
                    hide && "opacity-0",
                  )}
                  style={{ left: x(t) }}
                  data-edge={edge}
                  data-hide={hide ? "" : undefined}
                >
                  {clockText(t)}
                </span>
              );
            })}
          {now !== null && w > 0 && (
            <span
              data-slot="timing-now-pill"
              className="absolute top-[5px] z-2 h-[18px] px-1.5 rounded-[5px] bg-info-soft text-info -translate-x-1/2 text-[11px] font-medium leading-[18px] tabular-nums whitespace-nowrap"
              style={{ left: x(now) }}
            >
              {clockText(now)}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
