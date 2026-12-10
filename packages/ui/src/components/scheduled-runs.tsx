"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { getElementFromPoint, getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type ScheduledTask = {
  id: string;
  title: string;
  usage: number;
  agent?: string;
  detail?: string;
  stats?: ScheduledStat[];
  logo?: ReactNode;
  at?: { day: number; session: number };
};

export type ScheduledStatIcon = "files" | "pr" | "tests" | "messages" | "issues" | "links";
export type ScheduledStat = { icon: ScheduledStatIcon; value: string | number; label?: string };

export type ScheduledPart = {
  task: ScheduledTask;
  day: number;
  session: number;
  usage: number;
  part: number;
  parts: number;
};

export type ScheduledAgent = { name: string; logo?: ReactNode };

export type ScheduledRunsProps = {
  tasks: ScheduledTask[];
  days?: (string | { name: string; date?: string | number })[];
  sessions?: string[];
  now?: { day: number; session: number };
  limit?: number;
  minPiece?: number;
  agents?: ScheduledAgent[];
  defaultMode?: "auto" | "manual";
  autoRun?: boolean | number;
  loop?: boolean;
  title?: string;
  note?: string;
  onScheduled?: (parts: ScheduledPart[]) => void;
  onPlace?: (task: ScheduledTask, parts: ScheduledPart[]) => void;
  onMove?: (part: ScheduledPart, to: { day: number; session: number }) => void;
  className?: string;
};

const DAYS = ["Mon", "Tue", "Wed"];
const SESSIONS = ["07:00", "12:00", "17:00"];

const PER_CELL = 2;
const FLY = 640;

const INFO_W = 264;
const GAP = 160;

type Load = { used: number[]; count: number[] };
type Piece = { cell: number; usage: number };

const size = (t: ScheduledTask) => (Number.isFinite(t.usage) ? Math.max(1, t.usage) : 0);

function pour(
  task: ScheduledTask,
  from: number,
  load: Load,
  limit: number,
  minPiece: number,
  mode?: "drop" | "booked",
  first = from,
): Piece[] | null {
  let left = size(task);
  if (left <= 0) return null;
  const whole = left <= limit && mode !== "drop";
  const pieces: Piece[] = [];
  const n = load.used.length;
  const order = Array.from({ length: n }, (_, k) => k).filter((k) => k >= from);
  if (mode === "drop") for (let k = first; k < from; k++) order.push(k);
  for (const i of order) {
    if (left <= 0) break;
    const free = limit - load.used[i];
    let take = 0;
    if (mode === "booked" && i === from)
      take = whole ? left : Math.min(left, Math.max(free, minPiece));
    else if (load.count[i] < PER_CELL && free > 0) {
      if (whole) take = free >= left ? left : 0;
      else take = free >= Math.min(minPiece, left) ? Math.min(free, left) : 0;
    }
    if (take === 0) {
      if (mode === "drop" && i === from) return null;
      continue;
    }
    pieces.push({ cell: i, usage: take });
    left -= take;
  }
  return left > 0 && mode !== "booked" ? null : pieces;
}

const book = (load: Load, pieces: Piece[]) =>
  pieces.forEach((p) => ((load.used[p.cell] += p.usage), (load.count[p.cell] += 1)));

export function planWeek(
  tasks: ScheduledTask[],
  dayCount: number,
  sessionCount: number,
  now = { day: 0, session: 0 },
  limit = 100,
  minPiece = 15,
) {
  const cells = dayCount * sessionCount;
  const load: Load = { used: new Array(cells).fill(0), count: new Array(cells).fill(0) };
  const part = (task: ScheduledTask, pieces: Piece[]): ScheduledPart[] =>
    pieces.map((p, k) => ({
      task,
      day: Math.floor(p.cell / sessionCount),
      session: p.cell % sessionCount,
      usage: p.usage,
      part: k + 1,
      parts: pieces.length,
    }));
  const booked: ScheduledPart[] = [];
  const placed: ScheduledPart[][] = [];
  const unplaced: ScheduledTask[] = [];
  for (const t of tasks) {
    if (!t.at) continue;
    const i = t.at.day * sessionCount + t.at.session;
    if (i < 0 || i >= cells) continue;
    const pieces = pour(t, i, load, limit, minPiece, "booked") ?? [];
    book(load, pieces);
    booked.push(...part(t, pieces));
  }
  const start = Math.max(0, now.day * sessionCount + now.session);
  for (const t of tasks) {
    if (t.at) continue;
    const pieces = pour(t, start, load, limit, minPiece);
    if (!pieces) unplaced.push(t);
    else (book(load, pieces), placed.push(part(t, pieces)));
  }
  return { booked, placed, unplaced, used: load.used };
}

type Card = {
  key: string;
  task: ScheduledTask;
  cell: number;
  usage: number;
  part: number;
  parts: number;
  booked?: boolean;
  manual?: boolean;
};

type Drag =
  | { kind: "card"; key: string; from: number; usage: number }
  | { kind: "task"; id: string };

const pct = (n: number) => `${Math.round(n)}%`;
const share = (usage: number, limit: number) =>
  Number.isFinite(usage) ? pct((Math.max(1, usage) / limit) * 100) : "–";
const stat = (v: string | number) =>
  typeof v === "number" && v >= 10000
    ? new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v)
    : String(v);

const TILE_BASE_CLASS =
  "grid content-center gap-[3px] h-16 ps-1.5 pe-2 overflow-hidden rounded-[7px] border border-border/70 bg-card shadow-xs cursor-pointer transition-[opacity,box-shadow,border-color] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none forced-colors:border-[CanvasText] data-[ghost]:absolute data-[ghost]:top-0 data-[ghost]:left-0 data-[ghost]:z-[6] data-[ghost]:m-0 data-[ghost]:pointer-events-none data-[ghost]:animate-none data-[ghost]:shadow-[0_0_0_0.5px_rgba(0,0,0,0.08),0_12px_24px_-8px_color-mix(in_srgb,var(--chart-5)_28%,transparent)]";

export function ScheduledRuns({
  tasks,
  days = DAYS,
  sessions = SESSIONS,
  now = { day: 0, session: 0 },
  limit = 100,
  minPiece = 15,
  agents,
  defaultMode = "auto",
  autoRun = false,
  loop = false,
  title = "This week",
  note,
  onScheduled,
  onPlace,
  onMove,
  className,
}: ScheduledRunsProps) {
  const S = sessions.length;
  const cellCount = days.length * S;
  const nowIndex = now.day * S + now.session;
  const toPart = (c: Card): ScheduledPart => ({
    task: c.task,
    day: Math.floor(c.cell / S),
    session: c.cell % S,
    usage: c.usage,
    part: c.part,
    parts: c.parts,
  });

  const start = useMemo(() => {
    const plan = planWeek(
      tasks.filter((t) => t.at),
      days.length,
      S,
      now,
      limit,
      minPiece,
    );
    return plan.booked.map((p, k): Card => ({
      key: `booked-${k}`,
      task: p.task,
      cell: p.day * S + p.session,
      usage: p.usage,
      part: p.part,
      parts: p.parts,
      booked: true,
    }));
  }, [tasks, days.length, S, limit, minPiece]);
  const stack = useMemo(() => tasks.filter((t) => !t.at), [tasks]);

  const [cards, setCards] = useState<Card[]>(start);
  const [nope, setNope] = useState<string[]>([]);
  const [flying, setFlying] = useState<{ id: string; key: string; rest: Card[] } | null>(null);
  const [running, setRunning] = useState(false);
  const [fresh, setFresh] = useState<string[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [touched, setTouched] = useState(false);
  const [mode, setMode] = useState(defaultMode);
  const [hover, setHover] = useState(false);
  const [agent, setAgent] = useState<string | null>(null);
  const [info, setInfo] = useState<{ of: Drag; left: number; top: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);

  const halt = useRef(false);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const inDays = new Set(cards.map((c) => c.task.id));
  const waiting = stack.filter((t) => !inDays.has(t.id) && !nope.includes(t.id));
  const left = stack.filter((t) => !inDays.has(t.id)).length;

  const loadOf = (list: Card[], skip?: string): Load => {
    const load: Load = { used: new Array(cellCount).fill(0), count: new Array(cellCount).fill(0) };
    for (const c of list)
      if (c.key !== skip) ((load.used[c.cell] += c.usage), (load.count[c.cell] += 1));
    return load;
  };
  const cardsOf = (task: ScheduledTask, pieces: Piece[]): Card[] =>
    pieces.map((p, k) => ({
      key: `${task.id}#${k + 1}`,
      task,
      cell: p.cell,
      usage: p.usage,
      part: k + 1,
      parts: pieces.length,
    }));

  const reset = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setRunning(false);
    setFlying(null);
    setCards(start);
    setNope([]);
    setFresh([]);
    setTouched(false);
    halt.current = false;
  }, [start]);

  useEffect(() => reset(), [reset]);

  const step = useRef<() => void>(() => {});
  step.current = () => {
    if (halt.current) return setRunning(false);
    const list = cards;
    const missed: string[] = [];
    for (const t of stack) {
      if (inDays.has(t.id) || nope.includes(t.id)) continue;
      const pieces = pour(t, Math.max(0, nowIndex), loadOf(list), limit, minPiece);
      if (!pieces) {
        missed.push(t.id);
        continue;
      }
      const made = cardsOf(t, pieces);
      if (missed.length) setNope((n) => [...n, ...missed]);
      setCards((c) => [...c, made[0]]);
      setFlying({ id: t.id, key: made[0].key, rest: made.slice(1) });
      return;
    }
    if (missed.length) setNope((n) => [...n, ...missed]);
    setRunning(false);
    onScheduled?.(list.map(toPart));
    setSaid("Auto-schedule is done");
  };

  const placedAny = stack.some((t) => inDays.has(t.id));
  useEffect(() => {
    if (mode !== "auto" || autoRun === false || running || placedAny || touched) return;
    const id = window.setTimeout(
      () => step.current && (setRunning(true), step.current()),
      autoRun === true ? 800 : autoRun,
    );
    return () => window.clearTimeout(id);
  }, [mode, autoRun, running, placedAny, touched]);
  useEffect(() => {
    if (!loop || mode !== "auto" || running || touched || hover || waiting.length > 0 || !placedAny)
      return;
    const id = window.setTimeout(reset, 3200);
    return () => window.clearTimeout(id);
  }, [loop, mode, running, touched, hover, waiting.length, placedAny, reset]);

  const switchTo = (next: "auto" | "manual") => {
    if (next === mode) return;
    setMode(next);
    setTouched(true);
    if (next === "auto") {
      halt.current = false;
      if (!running && waiting.length > 0) (setRunning(true), step.current());
      return;
    }
    halt.current = true;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setRunning(false);
    setFlying(null);
    setNope([]);
    setFresh([]);
    setCards((list) => {
      const kept = new Set(list.filter((c) => c.manual).map((c) => c.task.id));
      return list.filter((c) => c.booked || kept.has(c.task.id));
    });
  };

  const crew = useMemo<ScheduledAgent[]>(
    () =>
      agents ??
      [...new Set(tasks.map((t) => t.agent).filter((a): a is string => !!a))].map((name) => ({
        name,
      })),
    [agents, tasks],
  );
  const pick = (name: string) => {
    setTouched(true);
    setAgent((a) => (a === name ? null : name));
  };
  const dim = (t: ScheduledTask) => agent !== null && t.agent !== agent;
  const count = agent ? tasks.filter((t) => t.agent === agent).length : tasks.length;

  useLayoutEffect(() => {
    if (!flying) return;
    const el = root.current;
    const card = el?.querySelector<HTMLElement>(`[data-card="${CSS.escape(flying.id)}"]`);
    const chip = el?.querySelector<HTMLElement>(`[data-chip="${CSS.escape(flying.key)}"]`);
    const land = () => {
      setCards((c) => [...c, ...flying.rest]);
      setFresh(flying.rest.map((r) => r.key));
      setFlying(null);
      later(() => step.current(), GAP);
    };
    if (!el || !card || !chip || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      later(land, 120);
      return;
    }
    const box = el.getBoundingClientRect();
    const a = card.getBoundingClientRect();
    const b = chip.getBoundingClientRect();
    const flier = document.createElement("div");
    flier.className = `${TILE_BASE_CLASS} absolute z-[5] pointer-events-none`;
    flier.innerHTML = card.innerHTML;
    el.append(flier);
    const frame = (r: DOMRect) => ({
      left: `${r.left - box.left}px`,
      top: `${r.top - box.top}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
    });
    const anim = flier.animate(
      [
        {
          ...frame(a),
          borderRadius: "7px",
          boxShadow:
            "0 12px 28px -10px rgba(166, 81, 240, 0.28), 0 0 0 1px rgba(166, 81, 240, 0.06)",
        },
        {
          offset: 0.55,
          borderRadius: "7px",
          boxShadow:
            "0 16px 32px -12px rgba(166, 81, 240, 0.3), 0 0 0 1px rgba(166, 81, 240, 0.06)",
        },
        {
          ...frame(b),
          borderRadius: "7px",
          boxShadow: "0 0 0 0.5px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.05)",
        },
      ],
      { duration: FLY, easing: "cubic-bezier(0.32, 0.72, 0.24, 1)", fill: "forwards" },
    );
    let done = false;

    const end = () => {
      if (done) return;
      done = true;
      land();
    };
    anim.onfinish = end;
    timers.current.push(window.setTimeout(end, FLY + 400));
    return () => {
      anim.cancel();
      flier.remove();
    };
  }, [flying]);

  const cells = useMemo(() => {
    const list: Card[][] = Array.from({ length: cellCount }, () => []);
    for (const c of cards) list[c.cell]?.push(c);
    return list;
  }, [cards, cellCount]);
  const fill = (i: number) =>
    Math.min(
      100,
      (cells[i].reduce((a, c) => a + (c.key === flying?.key ? 0 : c.usage), 0) / limit) * 100,
    );

  const landing = (j: number, d: Drag | null) => {
    if (!d || j < nowIndex) return null;
    if (d.kind === "card") {
      const c = cards.find((x) => x.key === d.key);
      if (!c || j === d.from) return null;
      return pour(
        { ...c.task, usage: c.usage },
        j,
        loadOf(cards, d.key),
        limit,
        minPiece,
        "drop",
        nowIndex,
      );
    }
    const task = stack.find((t) => t.id === d.id);
    return task ? pour(task, j, loadOf(cards), limit, minPiece, "drop", nowIndex) : null;
  };
  const fits = (j: number, d: Drag | null) => landing(j, d) !== null;

  const regroup = (list: Card[], task: ScheduledTask) => {
    const mine = list.filter((c) => c.task.id === task.id);
    const byCell = new Map<number, Card>();
    for (const c of mine) {
      const had = byCell.get(c.cell);
      byCell.set(
        c.cell,
        had ? { ...had, usage: had.usage + c.usage, booked: had.booked || c.booked } : c,
      );
    }
    const merged = [...byCell.values()].sort((a, b) => a.cell - b.cell);
    const next = merged.map((c, k) => ({
      ...c,
      key: `${task.id}@${c.cell}`,
      part: k + 1,
      parts: merged.length,
      manual: true,
    }));
    return { list: [...list.filter((c) => c.task.id !== task.id), ...next], made: next };
  };
  const live = useRef({ fits, over, drop: (_j: number, _d: Drag) => {} });
  live.current = {
    fits,
    over,
    drop: (j, d) => {
      const pieces = landing(j, d);
      if (!pieces) return;
      if (d.kind === "card") {
        const c = cards.find((x) => x.key === d.key)!;
        const moved = pieces.map((p, k) => ({
          ...c,
          key: `${c.key}~${k}`,
          cell: p.cell,
          usage: p.usage,
        }));
        const { list, made } = regroup([...cards.filter((x) => x.key !== d.key), ...moved], c.task);
        setCards(list);
        setFresh(made.filter((m) => pieces.some((p) => p.cell === m.cell)).map((m) => m.key));
        onMove?.(toPart(c), { day: Math.floor(j / S), session: j % S });
      } else {
        const task = stack.find((t) => t.id === d.id);
        if (!task || cards.some((c) => c.task.id === task.id)) return;
        const { list, made } = regroup([...cards, ...cardsOf(task, pieces)], task);
        setCards(list);
        setFresh(made.map((m) => m.key));
        onPlace?.(task, made.map(toPart));
      }
    },
  };

  const same = (a: Drag, b: Drag) =>
    a.kind === "card" && b.kind === "card"
      ? a.key === b.key
      : a.kind === "task" && b.kind === "task" && a.id === b.id;
  const toggleInfo = (target: HTMLElement, d: Drag) => {
    const el = root.current;
    if (!el) return;
    if (info && same(info.of, d)) return setInfo(null);
    setTouched(true);
    const box = el.getBoundingClientRect();
    const r = target.getBoundingClientRect();
    setInfo({
      of: d,
      left: Math.max(0, Math.min(r.left - box.left, box.width - INFO_W)),
      top: r.bottom - box.top + 6,
    });
  };

  useEffect(() => {
    if (!info) return;
    const away = (e: PointerEvent) => {
      const t = getEventTarget(e) as HTMLElement | null;
      if (!t?.closest('[data-slot="scheduled-runs-tile"]')) setInfo(null);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setInfo(null);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [info]);

  const active = useRef<((drop: boolean) => void) | null>(null);
  const runningNow = useRef(running);
  runningNow.current = running;
  const resume = useRef(() => {});
  resume.current = () => {
    if (!halt.current || mode !== "auto") return;
    halt.current = false;
    if (!running && waiting.length > 0) (setRunning(true), step.current());
  };
  const grab = (e: React.PointerEvent<HTMLElement>, d: Drag, movable: boolean) => {
    if (e.button !== 0) return;
    active.current?.(false);
    const el = root.current;
    const from = e.currentTarget;
    if (!el) return;

    e.preventDefault();

    const paused = d.kind === "task" && runningNow.current && !halt.current;
    if (paused) halt.current = true;
    const r = from.getBoundingClientRect();
    const startPos = { x: e.clientX, y: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top };
    let ghost: HTMLElement | null = null;
    const move = (ev: PointerEvent) => {
      if (!ghost) {
        if (!movable || Math.hypot(ev.clientX - startPos.x, ev.clientY - startPos.y) < 4) return;
        setInfo(null);
        if (runningNow.current || paused) {
          halt.current = true;
          setMode("manual");
        }
        ghost = from.cloneNode(true) as HTMLElement;
        ghost.removeAttribute("data-chip");
        ghost.removeAttribute("data-card");
        ghost.setAttribute("data-ghost", "");
        ghost.style.width = `${r.width}px`;
        el.append(ghost);
        setDrag(d);
        setTouched(true);
      }
      ev.preventDefault();
      const box = el.getBoundingClientRect();
      ghost.style.transform = `translate(${ev.clientX - box.left - startPos.ox}px, ${ev.clientY - box.top - startPos.oy}px) rotate(-1.5deg)`;
      const cell = (
        getElementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null
      )?.closest<HTMLElement>("[data-cell]");
      setOver(cell && el.contains(cell) ? Number(cell.dataset.cell) : null);
    };
    const stop = (drop: boolean) => {
      active.current = null;
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", cancel);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("blur", cancel);

      if (!ghost) {
        if (paused) resume.current();
        if (drop) toggleInfo(from, d);
        return;
      }
      const j = live.current.over;
      const ok = drop && j !== null && live.current.fits(j, d);
      if (ok) {
        ghost.remove();
        live.current.drop(j, d);
      } else {
        const box = el.getBoundingClientRect();
        const back = from.getBoundingClientRect();
        const g = ghost;
        g.animate(
          [
            { transform: g.style.transform },
            { transform: `translate(${back.left - box.left}px, ${back.top - box.top}px)` },
          ],
          {
            duration: 260,
            easing: "cubic-bezier(0.32, 0.72, 0.24, 1)",
            fill: "forwards",
          },
        ).onfinish = () => g.remove();
        window.setTimeout(() => g.remove(), 400);
      }
      setDrag(null);
      setOver(null);
    };
    const up = () => stop(true);
    const cancel = () => stop(false);
    const esc = (ev: KeyboardEvent) => ev.key === "Escape" && stop(false);
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", cancel);
    document.addEventListener("keydown", esc);
    window.addEventListener("blur", cancel);
    active.current = stop;
  };

  const uid = useId();
  const [said, setSaid] = useState("");
  const kbd = useRef<{ d: Drag; at: number; from: HTMLElement } | null>(null);
  const focusKey = useRef<string | null>(null);
  useEffect(() => {
    const key = focusKey.current;
    const el = key && root.current?.querySelector<HTMLElement>(`[data-chip="${CSS.escape(key)}"]`);
    if (el) {
      focusKey.current = null;
      el.focus();
    }
  });
  const dayName = (d: number) => {
    const x = days[d];
    return typeof x === "string" ? x : [x?.name, x?.date].filter((v) => v !== undefined).join(" ");
  };
  const placeName = (j: number) => `${dayName(Math.floor(j / S))}, ${sessions[j % S]}`;
  const whyNot = (j: number, d: Drag) =>
    d.kind === "card" && j === d.from
      ? "it's already here"
      : j < nowIndex
        ? "that session is over"
        : cells[j].filter((c) => !(d.kind === "card" && c.key === d.key)).length >= PER_CELL
          ? "it's full"
          : "not enough of its limit left";
  const taskOf = (d: Drag) =>
    d.kind === "card" ? cards.find((c) => c.key === d.key)?.task : stack.find((t) => t.id === d.id);
  const endKbd = () => {
    kbd.current = null;
    setDrag(null);
    setOver(null);
  };
  const pickUp = (d: Drag, el: HTMLElement) => {
    if (runningNow.current) {
      halt.current = true;
      setMode("manual");
    }
    setInfo(null);
    const firstOpen = Array.from({ length: cellCount }, (_, j) => j).find((j) =>
      live.current.fits(j, d),
    );
    const at = d.kind === "card" ? d.from : (firstOpen ?? Math.max(0, nowIndex));
    kbd.current = { d, at, from: el };
    setDrag(d);
    setOver(at);
    setTouched(true);
    setSaid(
      `Picked up ${taskOf(d)?.title ?? "the task"}. Arrow keys choose a session, Space drops it, Escape cancels. ${placeName(at)}.`,
    );
  };
  useEffect(() => {
    if (!drag || !kbd.current) return;
    const onKey = (e: KeyboardEvent) => {
      const k = kbd.current;
      if (!k) return;
      const delta =
        e.key === "ArrowRight"
          ? S
          : e.key === "ArrowLeft"
            ? -S
            : e.key === "ArrowDown"
              ? 1
              : e.key === "ArrowUp"
                ? -1
                : 0;
      if (delta) {
        const j = k.at + delta;
        if (j >= 0 && j < cellCount) {
          k.at = j;
          setOver(j);
          setSaid(
            `${placeName(j)} – ${live.current.fits(j, k.d) ? "room to drop" : `can't drop, ${whyNot(j, k.d)}`}`,
          );
        }
      } else if (e.key === " " || e.key === "Enter") {
        if (live.current.fits(k.at, k.d)) {
          const task = taskOf(k.d);
          live.current.drop(k.at, k.d);
          if (task) focusKey.current = `${task.id}@${k.at}`;
          setSaid(`Moved to ${placeName(k.at)}`);
          endKbd();
        } else setSaid(`Can't drop here – ${whyNot(k.at, k.d)}`);
      } else if (e.key === "Escape" || e.key === "Tab") {
        if (e.key === "Escape") k.from.focus();
        setSaid("Cancelled – it's back where it was");
        endKbd();
        if (e.key === "Tab") return;
      } else return;
      e.preventDefault();
      e.stopPropagation();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [drag]);
  const keys = (e: React.KeyboardEvent<HTMLElement>, d: Drag, movable: boolean) => {
    if (e.target !== e.currentTarget || kbd.current) return;
    if (e.key === "Enter") {
      e.preventDefault();
      toggleInfo(e.currentTarget, d);
    } else if (e.key === " " && movable) {
      e.preventDefault();
      pickUp(d, e.currentTarget);
    }
  };

  const details = () => {
    if (!info) return null;
    const of = info.of;
    const c = of.kind === "card" ? cards.find((x) => x.key === of.key) : undefined;
    const task = c?.task ?? (of.kind === "task" ? stack.find((t) => t.id === of.id) : undefined);
    if (!task) return null;
    const dayOf = (d: number) => {
      const x = days[d];
      return typeof x === "string" ? x : [x.name, x.date].filter((v) => v !== undefined).join(" ");
    };
    const past = c ? c.cell < nowIndex : false;
    const when = c
      ? `${dayOf(Math.floor(c.cell / S))} · ${sessions[c.cell % S]}`
      : "Not scheduled yet";
    const part =
      c && c.parts > 1
        ? `Part ${c.part} of ${c.parts} · ${pct((c.usage / limit) * 100)} of the session`
        : c
          ? `${pct((c.usage / limit) * 100)} of the session`
          : null;
    const whole = size(task) / limit;
    const hint = past
      ? "This session is over"
      : c
        ? "Drag it to another session to move it"
        : nope.includes(task.id)
          ? "No session has room for it this week"
          : "Drag it into a session to book it";
    return (
      <div
        data-slot="scheduled-runs-info"
        className="pointer-events-none absolute z-[7] grid gap-2 rounded-lg border border-border/80 bg-popover p-3 shadow-float origin-top-left motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none forced-colors:border-[CanvasText]"
        role="dialog"
        aria-label={task.title}
        style={{ left: info.left, top: info.top, width: INFO_W }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Mark logo={task.logo} title={task.title} />
          <span className="min-w-0 text-[13px] font-medium leading-[18px] text-foreground [overflow-wrap:anywhere]">
            {task.title}
          </span>
        </div>
        {task.detail && (
          <p className="m-0 text-[12px] leading-[17px] text-foreground/80">{task.detail}</p>
        )}
        <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 border-t border-border/70 pt-2 text-[12px] leading-4">
          {task.agent && (
            <>
              <dt className="text-muted-foreground">Agent</dt>
              <dd className="m-0 text-foreground tabular-nums">{task.agent}</dd>
            </>
          )}
          <dt className="text-muted-foreground">Session</dt>
          <dd className="m-0 text-foreground tabular-nums">{when}</dd>
          {(task.stats ?? []).slice(0, 2).map((st, k) => (
            <Fragment key={k}>
              <dt className="text-muted-foreground">
                {st.label
                  ? st.label[0].toUpperCase() + st.label.slice(1)
                  : st.icon[0].toUpperCase() + st.icon.slice(1)}
              </dt>
              <dd className="m-0 text-foreground tabular-nums">{st.value}</dd>
            </Fragment>
          ))}
          <dt className="text-muted-foreground">Needs</dt>
          <dd className="m-0 text-foreground tabular-nums">
            {part ??
              (whole > 1
                ? `${pct(whole * 100)} · split over ${Math.ceil(whole)} sessions`
                : `${pct(whole * 100)} of a session`)}
          </dd>
        </dl>
        <p className="m-0 text-[11px] leading-[15px] text-muted-foreground/70">{hint}</p>
      </div>
    );
  };

  return (
    <div
      ref={root}
      data-slot="scheduled-runs"
      className={cn(
        "@container relative box-border w-full min-w-0 font-sans text-[13px] leading-5 text-start text-muted-foreground antialiased data-[dragging]:cursor-grabbing data-[dragging]:[&_*]:!cursor-grabbing",
        className,
      )}
      data-dragging={drag ? "" : undefined}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      style={{ "--ui-srn-days": days.length } as CSSProperties}
    >
      <p className="sr-only" aria-live="polite">
        {said}
      </p>
      <p id={`${uid}-help`} hidden>
        Enter shows the details. Space picks it up to move it.
      </p>
      <p id={`${uid}-help-past`} hidden>
        Enter shows the details. This session is over, so it can&apos;t be moved.
      </p>

      <div
        data-slot="scheduled-runs-bar"
        className="mb-3 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="text-[15px] font-medium leading-6 text-foreground whitespace-nowrap">
            {title}
          </span>
          {note && <span className="truncate text-[12px] text-muted-foreground">{note}</span>}
        </div>
        <div className="flex items-center gap-3 ms-auto">
          {crew.length > 0 && (
            <div
              data-slot="scheduled-runs-crew"
              className="flex items-center ps-[9px]"
              data-open={agent !== null || undefined}
              role="group"
              aria-label="Show one agent's tasks"
            >
              {crew.map((a) => {
                const picked = agent === a.name;
                return (
                  <button
                    key={a.name}
                    type="button"
                    data-slot="scheduled-runs-agent"
                    className={cn(
                      "relative inline-flex items-center h-[26px] px-[5px] rounded-[7px] border border-border/70 bg-card shadow-xs cursor-pointer transition-[margin-inline-start,transform,opacity] duration-[380ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-8 [-webkit-tap-highlight-color:transparent] forced-colors:border-[ButtonText]",
                      "me-1",
                      agent !== null && !picked && "opacity-60",
                    )}
                    data-on={picked || undefined}
                    aria-pressed={picked}
                    aria-label={a.name}
                    title={picked ? undefined : a.name}
                    onClick={() => pick(a.name)}
                  >
                    <span
                      className="grid flex-none place-items-center size-4 text-[10px] font-medium text-foreground [&>svg]:block [&>svg]:size-3.5 [&>svg]:flex-none"
                      aria-hidden="true"
                    >
                      {a.logo ?? Array.from(a.name.trim())[0]?.toUpperCase()}
                    </span>
                    <span
                      className={cn(
                        "overflow-hidden text-[12px] font-medium leading-4 text-foreground whitespace-nowrap transition-[max-width,margin,opacity] duration-[380ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                        picked ? "max-w-[120px] ms-1.5 me-[3px] opacity-100" : "max-w-0 opacity-0",
                      )}
                      aria-hidden="true"
                    >
                      {a.name}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          <span className="text-[12px] text-muted-foreground whitespace-nowrap tabular-nums">
            {count} {count === 1 ? "task" : "tasks"}
          </span>
          <div
            data-slot="scheduled-runs-modes"
            className="flex rounded-md bg-muted p-0.5"
            role="radiogroup"
            aria-label="Scheduling"
            onKeyDown={(e) => {
              if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
              e.preventDefault();
              const next = mode === "auto" ? "manual" : "auto";
              switchTo(next);
              e.currentTarget.querySelector<HTMLElement>(`[data-mode="${next}"]`)?.focus();
            }}
          >
            {(["auto", "manual"] as const).map((m) => {
              const checked = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  data-mode={m}
                  aria-checked={checked}
                  tabIndex={checked ? 0 : -1}
                  className={cn(
                    "inline-flex items-center gap-[5px] h-6 px-2.5 rounded-sm border-0 text-[12.5px] font-medium cursor-pointer transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-7 [-webkit-tap-highlight-color:transparent] [&>svg]:block [&>svg]:size-3 [&>svg]:flex-none",
                    checked
                      ? "bg-card text-foreground shadow-xs forced-colors:border forced-colors:border-[ButtonText]"
                      : "bg-transparent text-muted-foreground hover:text-foreground",
                  )}
                  onClick={() => switchTo(m)}
                >
                  {m === "auto" && <SparkIcon />}
                  {m === "auto" ? "Auto" : "Manual"}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div
        data-slot="scheduled-runs-body"
        className="grid grid-cols-[220px_minmax(0,1fr)] items-stretch gap-3 @max-[640px]:grid-cols-[minmax(0,1fr)]"
      >
        <section
          data-slot="scheduled-runs-stack"
          className="relative flex flex-col h-0 min-h-[max(100%,240px)] overflow-hidden rounded-panel bg-muted/75 p-1 @max-[640px]:h-auto @max-[640px]:min-h-0 forced-colors:border forced-colors:border-[CanvasText]"
          aria-label="To schedule"
        >
          <header className="flex items-center justify-between h-[30px] ps-2 pe-1.5 text-[11.5px] font-medium text-muted-foreground">
            <span>To schedule</span>
            <span className="grid place-items-center min-w-5 h-[18px] px-[5px] rounded-sm bg-chart-5/10 dark:bg-foreground/8 text-[11px] text-foreground/80 tabular-nums">
              {left}
            </span>
          </header>
          <ul className="m-0 -mx-1 -mb-1 grid flex-1 min-h-0 list-none overflow-y-auto overscroll-contain p-1 [scrollbar-width:thin] @max-[640px]:max-h-[320px] @max-[640px]:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] @max-[640px]:gap-x-1">
            {stack.map((t, ti) => {
              const gone = inDays.has(t.id) || flying?.id === t.id;
              const none = nope.includes(t.id);
              const isFlying = flying?.id === t.id;
              const isHeld = drag?.kind === "task" && drag.id === t.id;
              const isOpen = info?.of.kind === "task" && info.of.id === t.id;
              const isDim = dim(t);
              return (
                <li
                  key={`${t.id}:${ti}`}
                  className={cn(
                    "transition-[height] duration-[420ms] delay-[140ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                    gone ? "h-0 pointer-events-none" : "h-[68px]",
                  )}
                  data-gone={gone || undefined}
                >
                  <div
                    data-slot="scheduled-runs-tile"
                    className={cn(
                      TILE_BASE_CLASS,
                      !gone && "cursor-grab touch-none select-none",
                      gone &&
                        "opacity-0 invisible pointer-events-none [transition:opacity_160ms_ease,visibility_0s_linear_160ms]",
                      isFlying && "invisible",
                      (isHeld || isDim) && "opacity-35",
                      isOpen &&
                        "border-info/55 shadow-[0_0_0_1.5px_color-mix(in_srgb,var(--info)_45%,transparent)]",
                    )}
                    data-card={t.id}
                    data-dim={isDim || undefined}
                    data-flying={isFlying || undefined}
                    data-held={isHeld || undefined}
                    data-movable={!gone || undefined}
                    data-open={isOpen || undefined}
                    onPointerDown={(e) => !gone && grab(e, { kind: "task", id: t.id }, true)}
                    tabIndex={gone ? -1 : 0}
                    role="button"
                    aria-describedby={`${uid}-help`}
                    aria-expanded={isOpen}
                    onKeyDown={(e) => !gone && keys(e, { kind: "task", id: t.id }, true)}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <Mark logo={t.logo} title={t.title} />
                      <span
                        className="flex-1 min-w-0 truncate text-[11.5px] font-medium leading-[15px] text-foreground"
                        title={t.title}
                      >
                        {t.title}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "truncate ps-6 text-[10.5px] leading-[14px] tabular-nums",
                        none ? "text-warning" : "text-muted-foreground",
                      )}
                      data-nope={none || undefined}
                    >
                      {none
                        ? Number.isFinite(t.usage)
                          ? "No room this week"
                          : "No usage set – can't schedule"
                        : [t.agent, t.detail].filter(Boolean).join(" · ")}
                    </span>
                    <Stats task={t} share={share(t.usage, limit)} />
                  </div>
                </li>
              );
            })}
          </ul>
          <p
            className={cn(
              "pointer-events-none absolute inset-x-1 top-[34px] bottom-1 m-0 grid place-items-center text-[12px] text-muted-foreground transition-opacity duration-300 delay-300 motion-reduce:transition-none",
              left === 0 ? "opacity-100" : "opacity-0",
            )}
            data-show={left === 0 || undefined}
            aria-hidden={left > 0}
          >
            Everything&apos;s scheduled
          </p>
        </section>

        <div className="min-w-0 overflow-x-auto select-none">
          <div
            data-slot="scheduled-runs-week"
            className="grid gap-1 min-w-[calc(38px+var(--ui-srn-days)*128px)]"
            role="grid"
            aria-label={title}
          >
            <div
              role="row"
              className="grid h-[30px] items-center grid-cols-[34px_repeat(var(--ui-srn-days),minmax(0,1fr))] gap-1"
            >
              <span aria-hidden="true" />
              {days.map((d, i) => {
                const name = typeof d === "string" ? d : d.name;
                const date = typeof d === "string" ? undefined : d.date;
                return (
                  <span
                    key={i}
                    role="columnheader"
                    className="flex items-baseline gap-1 h-[26px] rounded-md border border-border/70 bg-muted/40 px-2 pt-[5px] text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-muted-foreground"
                    data-today={i === now.day || undefined}
                  >
                    {name}
                    {date !== undefined && (
                      <b className="text-[12px] font-medium tracking-normal text-foreground/80 tabular-nums">
                        {date}
                      </b>
                    )}
                  </span>
                );
              })}
            </div>
            {sessions.map((s, si) => (
              <div
                role="row"
                key={si}
                className="grid grid-cols-[34px_repeat(var(--ui-srn-days),minmax(0,1fr))] gap-1"
              >
                <span
                  role="rowheader"
                  className="pt-1.5 text-[11px] leading-4 text-muted-foreground tabular-nums"
                >
                  {s}
                </span>
                {days.map((_, di) => {
                  const i = di * S + si;
                  const list = cells[i];
                  const used = fill(i);
                  const extra = list.length - PER_CELL;
                  const target = drag !== null && !(drag.kind === "card" && drag.from === i);
                  const open = target && fits(i, drag);
                  const free = Math.max(0, 100 - fill(i));
                  const why =
                    !target || open
                      ? null
                      : i < nowIndex
                        ? "Over"
                        : list.length >= PER_CELL
                          ? "Full"
                          : free < 1
                            ? "Full"
                            : `Only ${pct(free)} left`;
                  const past = i < nowIndex;
                  const blocked = target && !open;
                  const isOver = open && over === i;
                  return (
                    <div
                      key={di}
                      role="gridcell"
                      data-slot="scheduled-runs-cell"
                      className={cn(
                        "relative flex flex-col min-w-0 h-[156px] rounded-lg border p-1 pb-5 transition-[background-color,box-shadow,border-color,opacity] duration-150 motion-reduce:transition-none forced-colors:border-[CanvasText]",
                        isOver
                          ? "border-info/55 bg-info/8 dark:bg-info/12 shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--info)_45%,transparent)]"
                          : blocked
                            ? "border-border/70 [background:repeating-linear-gradient(135deg,var(--muted)_0_6px,color-mix(in_srgb,var(--foreground)_6%,transparent)_6px_7px)]"
                            : past
                              ? "border-border/50 bg-transparent"
                              : "border-border/70 bg-muted/40",
                      )}
                      data-cell={i}
                      data-past={past || undefined}
                      data-blocked={blocked || undefined}
                      data-over={isOver || undefined}
                      title={`${pct(used)} of the session limit booked`}
                    >
                      <ul
                        className={cn(
                          "relative z-1 m-0 grid grid-cols-[minmax(0,1fr)] gap-[3px] list-none p-0",
                          (past || blocked) && "[&_[data-chip]]:border-dashed",
                        )}
                      >
                        {list.slice(0, extra > 0 ? PER_CELL - 1 : PER_CELL).map((c, ci) => {
                          const isLanding = c.key === flying?.key;
                          const isFresh = fresh.includes(c.key);
                          const isHeld = drag?.kind === "card" && drag.key === c.key;
                          const isMovable = i >= nowIndex;
                          const isOpen = info?.of.kind === "card" && info.of.key === c.key;
                          const isDim = dim(c.task);
                          return (
                            <li key={`${c.key}:${ci}`} className="contents">
                              <div
                                data-slot="scheduled-runs-tile"
                                className={cn(
                                  TILE_BASE_CLASS,
                                  isMovable && "cursor-grab touch-none select-none",
                                  isLanding && "invisible",
                                  (isHeld || isDim) && "opacity-35",
                                  isOpen &&
                                    "border-info/55 shadow-[0_0_0_1.5px_color-mix(in_srgb,var(--info)_45%,transparent)]",
                                  isFresh &&
                                    "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:duration-[460ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none",
                                )}
                                data-chip={c.key}
                                data-dim={isDim || undefined}
                                data-landing={isLanding || undefined}
                                data-fresh={isFresh || undefined}
                                data-held={isHeld || undefined}
                                data-movable={isMovable || undefined}
                                data-open={isOpen || undefined}
                                onPointerDown={(e) =>
                                  grab(
                                    e,
                                    { kind: "card", key: c.key, from: i, usage: c.usage },
                                    isMovable,
                                  )
                                }
                                tabIndex={isLanding ? -1 : 0}
                                role="button"
                                aria-describedby={isMovable ? `${uid}-help` : `${uid}-help-past`}
                                aria-expanded={isOpen}
                                onKeyDown={(e) =>
                                  keys(
                                    e,
                                    { kind: "card", key: c.key, from: i, usage: c.usage },
                                    isMovable,
                                  )
                                }
                                title={`${c.task.title}${c.parts > 1 ? ` – part ${c.part} of ${c.parts}` : ""} · ${pct((c.usage / limit) * 100)}`}
                              >
                                <span className="flex items-center gap-1.5 min-w-0">
                                  <Mark logo={c.task.logo} title={c.task.title} />
                                  <span className="flex-1 min-w-0 truncate text-[11.5px] font-medium leading-[15px] text-foreground">
                                    {c.task.title}
                                  </span>
                                  {c.parts > 1 && (
                                    <span className="flex-none text-[10px] leading-[15px] text-muted-foreground tabular-nums">
                                      {c.part}/{c.parts}
                                    </span>
                                  )}
                                </span>
                                <span
                                  className="truncate ps-6 text-[10.5px] leading-[14px] text-muted-foreground tabular-nums"
                                  title={c.task.detail}
                                >
                                  {[c.task.agent, c.task.detail].filter(Boolean).join(" · ")}
                                </span>
                                <Stats task={c.task} share={pct((c.usage / limit) * 100)} />
                              </div>
                            </li>
                          );
                        })}
                        {extra > 0 && (
                          <li className="h-16 ps-1.5 text-[11px] leading-[64px] text-muted-foreground">
                            +{extra + 1} more
                          </li>
                        )}
                      </ul>
                      {why && (
                        <span
                          className="pointer-events-none absolute top-1/2 left-1/2 z-3 -translate-x-1/2 -translate-y-1/2 rounded-sm border border-border/70 bg-card px-2 py-0.5 text-[11px] font-medium leading-4 text-foreground/80 shadow-xs whitespace-nowrap motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:duration-150 motion-safe:ease-in-out motion-safe:fill-mode-both motion-reduce:animate-none"
                          aria-hidden="true"
                        >
                          {why}
                        </span>
                      )}
                      {i === nowIndex && (
                        <span
                          className={cn(
                            "pointer-events-none absolute -top-0.5 inset-x-0 z-2 h-[1.5px] -mt-[0.75px] bg-destructive before:content-[''] before:absolute before:top-1/2 before:-start-1 before:size-2 before:-translate-y-1/2 before:rounded-full before:bg-destructive",
                            blocked && "opacity-45",
                          )}
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={cn(
                          "pointer-events-none absolute inset-x-2 bottom-[9px] h-1 overflow-hidden rounded-[2px] bg-foreground/5 dark:bg-foreground/8",
                          blocked && "opacity-45",
                        )}
                        aria-hidden="true"
                      >
                        <i
                          className={cn(
                            "block h-full rounded-[inherit] bg-muted-foreground/45 transition-[width] duration-[520ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                            past && "opacity-50",
                          )}
                          style={{ width: `${used}%` }}
                        />
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      {info && details()}
    </div>
  );
}

function Stats({ task, share }: { task: ScheduledTask; share: string }) {
  return (
    <span className="flex items-center gap-2.5 min-w-0 h-4 ps-6 text-[10.5px] leading-4 text-muted-foreground tabular-nums whitespace-nowrap">
      {(task.stats ?? []).slice(0, 2).map((st, k) => (
        <span
          key={k}
          className="inline-flex items-center gap-[3px]"
          aria-label={`${st.value} ${st.label ?? st.icon}`}
        >
          <StatIcon icon={st.icon} />
          {stat(st.value)}
        </span>
      ))}
      <span className="ms-auto rounded-[4px] bg-muted px-[5px] text-[10px] leading-[15px] text-foreground/80">
        {share}
      </span>
    </span>
  );
}

function StatIcon({ icon }: { icon: ScheduledStatIcon }) {
  const d: Record<ScheduledStatIcon, ReactNode> = {
    files: (
      <>
        <path d="M4 2.5h5l3 3v8H4z" />
        <path d="M9 2.5v3h3" />
      </>
    ),
    pr: (
      <>
        <circle cx="4.5" cy="3.75" r="1.5" />
        <circle cx="4.5" cy="12.25" r="1.5" />
        <circle cx="11.5" cy="12.25" r="1.5" />
        <path d="M4.5 5.25v5.5M11.5 10.75V8a2 2 0 0 0-2-2H7.5" />
      </>
    ),
    tests: (
      <>
        <circle cx="8" cy="8" r="5.5" />
        <path d="m5.75 8.25 1.5 1.5 3-3.25" />
      </>
    ),
    messages: <path d="M3 3.5h10v7.5H7.5L4.5 13.5V11H3z" />,
    issues: (
      <>
        <circle cx="8" cy="8" r="5.5" />
        <circle cx="8" cy="8" r="1" fill="currentColor" />
      </>
    ),
    links: (
      <path d="m6.5 9.5 3-3M5.75 7.25l-1 1a2.12 2.12 0 0 0 3 3l1-1M10.25 8.75l1-1a2.12 2.12 0 0 0-3-3l-1 1" />
    ),
  };
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="block size-3 flex-none"
    >
      {d[icon]}
    </svg>
  );
}

function Mark({ logo, title }: { logo?: ReactNode; title: string }) {
  return (
    <span
      className="grid flex-none place-items-center size-[18px] overflow-hidden rounded-[5px] border border-border/60 bg-card shadow-xs text-[9px] font-medium text-foreground [&>svg]:block [&>svg]:size-3 [&>svg]:flex-none"
      aria-hidden="true"
    >
      {logo ?? Array.from(title.trim())[0]?.toUpperCase()}
    </span>
  );
}

function SparkIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="block size-3 flex-none">
      <path
        d="M8 1.75c.3 2.9 1.35 3.95 4.25 4.25C9.35 6.3 8.3 7.35 8 10.25 7.7 7.35 6.65 6.3 3.75 6 6.65 5.7 7.7 4.65 8 1.75Z"
        fill="currentColor"
      />
      <path
        d="M12.25 9.5c.15 1.3.6 1.75 1.9 1.9-1.3.15-1.75.6-1.9 1.9-.15-1.3-.6-1.75-1.9-1.9 1.3-.15 1.75-.6 1.9-1.9Z"
        fill="currentColor"
      />
    </svg>
  );
}
