"use client";

import { initials } from "../internal/identity";
import { cva } from "class-variance-authority";
import {
  memo,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { getElementFromPoint } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";
import { SparkIcon as Spark } from "../internal/inline-icons";

export type DelegateAgent = {
  id: string;
  name: string;

  model?: string;

  avatar?: ReactNode;

  current?: number;

  rate?: number;
};

export type DelegateTask = {
  id: string;
  title: string;

  estimate: number;

  tools?: ReactNode[];

  agentId?: string | null;
};

export type DelegateMode = "auto" | "manual";

export type DelegateBoardProps = {
  agents: DelegateAgent[];
  tasks: DelegateTask[];

  onAssign?: (taskId: string, agentId: string | null) => void;

  now?: number;

  mode?: DelegateMode;
  defaultMode?: DelegateMode;
  onModeChange?: (mode: DelegateMode) => void;

  suggestion?: { taskId: string; agentId: string } | null;

  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

const MIN = 60_000;

const num = (n: number | null | undefined) =>
  typeof n === "number" && Number.isFinite(n) ? n : undefined;
const est = (t: DelegateTask) => Math.max(0, num(t.estimate) ?? 0);
const dollars = (n: number) =>
  n > 0 && n < 0.01
    ? "<$0.01"
    : `$${n < 10 ? n.toFixed(2) : n < 100 ? n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(n).toLocaleString("en-US")}`;
const count = new Intl.NumberFormat("en-US");

const long = (m: number) => {
  const r = Math.round(m);
  const h = Math.floor(r / 60);
  return h < 24 ? `${h}h ${String(r % 60).padStart(2, "0")}m` : `${Math.floor(h / 24)}d ${h % 24}h`;
};
const minutes = (m: number) => (m < 60 ? `${Math.round(m)} min` : long(m));
const plus = (m: number) => (m < 60 ? `${Math.round(m)}m` : long(m));

const EASE = "cubic-bezier(0.32, 0.72, 0.24, 1)";
const hhmm = (t: number) => {
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

const until = (t: number, now: number) => {
  const d = new Date(t);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((day(d) - day(new Date(now))) / 86_400_000);
  if (days <= 0) return hhmm(t);
  if (days < 7) return `${d.toLocaleDateString("en-US", { weekday: "short" })} ${hhmm(t)}`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

const TASK_CARD_BASE =
  "m-0 flex items-start gap-2 w-full py-2 pe-2.5 ps-1.5 border-0 rounded-md bg-card text-start shadow-xs ring-1 ring-border/70 cursor-grab touch-none transition-[opacity,box-shadow] duration-150 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]";

const tagVariants = cva(
  "inline-flex items-center h-5 px-[7px] rounded-[5px] text-[11px] font-medium leading-4 whitespace-nowrap tabular-nums motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      kind: {
        free: "bg-success-soft text-success",
        busy: "bg-muted text-foreground/80",
        preview: "bg-card text-info shadow-xs ring-1 ring-border/70",
      },
    },
  },
);

const toolsOf = (t: DelegateTask) =>
  t.tools?.length ? (
    <span className="flex gap-1" aria-hidden="true">
      {t.tools.slice(0, 3).map((tool, k) => (
        <span
          key={k}
          className="grid flex-none size-3 overflow-hidden [&_svg]:block [&_svg]:size-3 [&_img]:block [&_img]:size-3 [&_img]:object-contain"
        >
          {tool}
        </span>
      ))}
    </span>
  ) : null;

type CardProps = {
  t: DelegateTask;
  dragging: boolean;
  picked: boolean;
  describedBy: string;
  track: (el: HTMLElement | null) => void;
  on: Handlers;
};
type Handlers = {
  down: (e: ReactPointerEvent<HTMLElement>, id: string, from: "pile" | "queue") => void;
  move: (e: ReactPointerEvent<HTMLElement>) => void;
  up: (e: ReactPointerEvent<HTMLElement>) => void;
  cancel: () => void;
  key: (e: KeyboardEvent, id: string) => void;
};

const Card = memo(function Card({ t, dragging, picked, describedBy, track, on }: CardProps) {
  return (
    <li ref={track} data-slot="delegate-board-task-slot">
      <button
        type="button"
        data-slot="delegate-board-task"
        className={cn(
          TASK_CARD_BASE,
          "hover:shadow-card focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
          dragging && "opacity-35",
          picked && "bg-info-soft/45 ring-info/45",
        )}
        data-task-id={t.id}
        data-dragging={dragging ? "" : undefined}
        data-picked={picked ? "" : undefined}
        aria-describedby={describedBy}
        onPointerDown={(e) => on.down(e, t.id, "pile")}
        onPointerMove={on.move}
        onPointerUp={on.up}
        onPointerCancel={on.cancel}
        onKeyDown={(e) => on.key(e, t.id)}
      >
        <span className="grid flex-none place-items-center w-3 h-5 text-muted-foreground/50">
          <GripIcon />
        </span>
        <span className="grid gap-0.5 min-w-0">
          <span
            className="truncate text-start font-medium text-foreground"
            dir="auto"
            title={t.title}
          >
            {t.title}
          </span>
          <span className="flex items-center gap-1.5 text-[12px] leading-4 text-muted-foreground tabular-nums">
            {toolsOf(t)}~{minutes(est(t))}
          </span>
        </span>
      </button>
    </li>
  );
});

const GripIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" className="block flex-none" aria-hidden="true">
    {[3, 6, 9].map((y) =>
      [4.3, 7.7].map((x) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="0.95" fill="currentColor" />
      )),
    )}
  </svg>
);

const Spinner = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 12 12"
    aria-hidden="true"
    className="block flex-none motion-safe:animate-spin [animation-duration:900ms]"
  >
    <circle
      cx="6"
      cy="6"
      r="4.6"
      fill="none"
      stroke="currentColor"
      strokeOpacity="0.25"
      strokeWidth="1.6"
    />
    <path
      d="M6 1.4a4.6 4.6 0 0 1 4.6 4.6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
);

type Drag = {
  id: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  w: number;
  from: "pile" | "queue";
};

const scaleOf = (el: HTMLElement | null) =>
  el && el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1;

export function DelegateBoard({
  agents,
  tasks,
  onAssign,
  now: nowProp,
  mode,
  defaultMode = "manual",
  onModeChange,
  suggestion,
  formatCost = dollars,
  title = "Delegate",
  className,
}: DelegateBoardProps) {
  const uid = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [local, setLocal] = useState<Record<string, string | null>>({});
  const [drag, setDrag] = useState<Drag | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [pickAt, setPickAt] = useState(0);
  const [announce, setAnnounce] = useState("");

  const [broken, setBroken] = useState<Record<string, true>>({});
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (nowProp !== undefined) return;
    const id = window.setInterval(() => setTick(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [nowProp]);
  const now = nowProp ?? tick;
  const [innerMode, setInnerMode] = useState<DelegateMode>(defaultMode);
  const currentMode = mode ?? innerMode;
  const setMode = (next: DelegateMode) => {
    setInnerMode(next);
    onModeChange?.(next);
  };

  const order = useRef<string[]>([]);
  const list = tasks.map((t) => (t.id in local ? { ...t, agentId: local[t.id] } : t));
  const rank = new Map(order.current.map((id, i) => [id, i]));
  const sorted = [...list].sort((a, b) => (rank.get(a.id) ?? -1) - (rank.get(b.id) ?? -1));
  const pile = sorted.filter((t) => !t.agentId);
  const queueOf = (agentId: string) => sorted.filter((t) => t.agentId === agentId);
  const agentById = (id: string) => agents.find((a) => a.id === id);

  const busyUntil = (a: DelegateAgent, extra?: DelegateTask) => {
    const q = queueOf(a.id).filter((t) => t.id !== extra?.id);
    if (!q.length && !extra) return null;
    const first = q.length ? (num(a.current) ?? est(q[0])) : 0;
    const rest = q.slice(1).reduce((sum, t) => sum + est(t), 0);
    return now + (first + rest + (extra ? est(extra) : 0)) * MIN;
  };

  const workLeft = (a: DelegateAgent) => {
    const q = queueOf(a.id);
    return q.length
      ? (num(a.current) ?? est(q[0])) + q.slice(1).reduce((sum, t) => sum + est(t), 0)
      : 0;
  };
  const costOf = (a: DelegateAgent, mins: number) => {
    const rate = num(a.rate);
    return rate != null ? rate * mins : null;
  };
  const queued = agents.reduce<number | null>((sum, a) => {
    const c = costOf(a, workLeft(a));
    return c == null ? sum : (sum ?? 0) + c;
  }, null);

  const assign = (taskId: string, agentId: string | null) => {
    const task = list.find((t) => t.id === taskId);
    if (!task || (task.agentId ?? null) === agentId) return;
    order.current = [...order.current.filter((id) => id !== taskId), taskId];
    const who = agentId ? agentById(agentId)?.name : null;
    setAnnounce(who ? `${task.title} → ${who}` : `${task.title} is unassigned again`);
    if (onAssign) onAssign(taskId, agentId);
    else setLocal((l) => ({ ...l, [taskId]: agentId }));
  };

  const leastBusy = () =>
    [...agents].sort((a, b) => (busyUntil(a) ?? now) - (busyUntil(b) ?? now))[0];

  const nextId = pile[0]?.id;
  useEffect(() => {
    if (currentMode !== "auto" || !nextId || drag) return;
    const id = window.setTimeout(
      () => {
        const who = leastBusy();
        if (who) assign(nextId, who.id);
      },
      reduced() ? 0 : 900,
    );
    return () => window.clearTimeout(id);
  }, [currentMode, nextId, drag]);

  const tracked = useRef(new Map<string, HTMLElement>());

  const trackers = useRef(new Map<string, (el: HTMLElement | null) => void>());
  const track = (id: string) => {
    let fn = trackers.current.get(id);
    if (!fn) {
      fn = (el: HTMLElement | null) => {
        if (el) tracked.current.set(id, el);
        else tracked.current.delete(id);
      };
      trackers.current.set(id, fn);
    }
    return fn;
  };
  const before = useRef(new Map<string, DOMRect>());
  const dropped = useRef<{ id: string; rect: DOMRect } | null>(null);
  const shape = JSON.stringify(sorted.map((t) => [t.id, t.agentId ?? null]));
  const lastShape = useRef(shape);
  if (rootRef.current && shape !== lastShape.current) {
    before.current = new Map(
      [...tracked.current].map(([id, el]) => [id, el.getBoundingClientRect()]),
    );
  }
  useLayoutEffect(() => {
    if (lastShape.current === shape) return;
    lastShape.current = shape;
    const drop = dropped.current;
    dropped.current = null;
    if (reduced()) return;
    const z = scaleOf(rootRef.current);
    for (const [id, el] of tracked.current) {
      const from = drop?.id === id ? drop.rect : before.current.get(id);
      if (!from) continue;
      const to = el.getBoundingClientRect();
      const dx = (from.left - to.left) / z;
      const dy = (from.top - to.top) / z;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;

      const resized = Math.abs(from.width - to.width) > 8 || Math.abs(from.height - to.height) > 4;
      el.animate(
        [
          { transform: `translate(${dx}px, ${dy}px)`, opacity: resized ? 0.4 : 1, zIndex: 3 },
          { transform: "none", opacity: 1, zIndex: 3 },
        ],
        { duration: 480, easing: EASE },
      );
    }
  }, [shape]);

  const start = useRef<{
    id: string;
    x: number;
    y: number;
    el: HTMLElement;
    from: Drag["from"];
  } | null>(null);
  const targetAt = (x: number, y: number) => {
    const el = getElementFromPoint(x, y) as HTMLElement | null;
    const agent = el?.closest<HTMLElement>("[data-agent]");
    if (agent && rootRef.current?.contains(agent)) return agent.dataset.agent ?? null;
    const pileEl = el?.closest<HTMLElement>("[data-pile]");
    if (pileEl && rootRef.current?.contains(pileEl)) return "pile";
    return null;
  };
  const onDown = (e: ReactPointerEvent<HTMLElement>, id: string, from: Drag["from"]) => {
    if (e.button !== 0) return;
    start.current = { id, x: e.clientX, y: e.clientY, el: e.currentTarget, from };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: ReactPointerEvent<HTMLElement>) => {
    const s = start.current;
    if (!s) return;
    if (!drag) {
      if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < 4) return;
      const r = s.el.getBoundingClientRect();
      setDrag({
        id: s.id,
        x: e.clientX,
        y: e.clientY,
        dx: s.x - r.left,
        dy: s.y - r.top,
        w: Math.max(r.width, 200),
        from: s.from,
      });
      setPicked(null);
    } else setDrag({ ...drag, x: e.clientX, y: e.clientY });
    setOver(targetAt(e.clientX, e.clientY));
  };
  const onUp = (e: ReactPointerEvent<HTMLElement>) => {
    const s = start.current;
    start.current = null;
    if (!s || !drag) return;
    const target = targetAt(e.clientX, e.clientY);
    const ghost = rootRef.current?.querySelector<HTMLElement>('[data-slot="delegate-board-ghost"]');
    if (ghost && target) dropped.current = { id: drag.id, rect: ghost.getBoundingClientRect() };
    setDrag(null);
    setOver(null);
    if (target === "pile") assign(drag.id, null);
    else if (target) assign(drag.id, target);
  };

  const onTaskKey = (e: KeyboardEvent, id: string) => {
    if (!agents.length) return;
    const n = Number(e.key);
    if (n >= 1 && n <= agents.length) {
      e.preventDefault();
      assign(id, agents[n - 1].id);
      setPicked(null);
      return;
    }
    if (picked === id) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setPickAt((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + agents.length) % agents.length);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        assign(id, agents[pickAt].id);
        setPicked(null);
      } else if (e.key === "Escape") {
        e.preventDefault();
        setPicked(null);
      }
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setPicked(id);
      setPickAt(0);
      setAnnounce(
        `Picked up ${list.find((t) => t.id === id)?.title}. Choose an agent with the arrow keys, Enter to hand it over.`,
      );
    }
  };
  const target = drag ? over : picked ? agents[pickAt]?.id : (suggestion?.agentId ?? null);
  const moving = list.find((t) => t.id === (drag?.id ?? picked ?? suggestion?.taskId));

  const live = useRef<Handlers>(null!);
  live.current = {
    down: onDown,
    move: onMove,
    up: onUp,
    cancel: () => {
      start.current = null;
      setDrag(null);
      setOver(null);
    },
    key: onTaskKey,
  };
  const on = useMemo<Handlers>(
    () => ({
      down: (e, id, from) => live.current.down(e, id, from),
      move: (e) => live.current.move(e),
      up: (e) => live.current.up(e),
      cancel: () => live.current.cancel(),
      key: (e, id) => live.current.key(e, id),
    }),
    [],
  );
  const tools = toolsOf;
  const card = (t: DelegateTask) => (
    <Card
      key={t.id}
      t={t}
      dragging={drag?.id === t.id}
      picked={picked === t.id || suggestion?.taskId === t.id}
      describedBy={`${uid}-how`}
      track={track(t.id)}
      on={on}
    />
  );

  return (
    <div
      ref={rootRef}
      data-slot="delegate-board"
      className={cn(
        "@container group/dbc relative box-border w-full max-w-[720px] font-sans text-[13px] font-normal leading-5 text-start text-muted-foreground antialiased",
        drag && "cursor-grabbing select-none",
        className,
      )}
      data-dragging={drag ? "" : undefined}
    >
      <div
        data-slot="delegate-board-card"
        className="rounded-lg border border-border/70 bg-card shadow-card forced-colors:border-[CanvasText]"
      >
        <header
          data-slot="delegate-board-bar"
          className="flex items-center gap-2.5 min-w-0 py-3 pe-3 ps-4 border-b border-border/70"
        >
          <span className="grid flex-none place-items-center w-4 text-info">
            <Spark />
          </span>
          <span className="min-w-0 truncate font-medium text-foreground" dir="auto" title={title}>
            {title}
          </span>
          <span className="flex-1 min-w-0 truncate text-[12px] leading-4 text-muted-foreground @max-[560px]:hidden">
            {currentMode === "auto"
              ? "New tasks go to whoever is free first"
              : "Drag a task onto an agent"}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={currentMode === "auto"}
            data-slot="delegate-board-auto"
            className="m-0 ms-auto inline-flex flex-none items-center gap-2 h-7 ps-1.5 pe-0.5 border-0 bg-transparent rounded-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(pointer:coarse)]:h-[34px] [-webkit-tap-highlight-color:transparent]"
            onClick={() => setMode(currentMode === "auto" ? "manual" : "auto")}
          >
            <span
              className={cn(
                "text-[12px] font-medium transition-colors duration-200 motion-reduce:transition-none",
                currentMode === "auto" ? "text-foreground" : "text-muted-foreground",
              )}
            >
              Auto
            </span>
            <span
              className={cn(
                "relative w-7 h-4 rounded-full transition-colors duration-[220ms] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                currentMode === "auto" ? "bg-info" : "bg-foreground/15",
              )}
              aria-hidden="true"
            >
              <span
                className={cn(
                  "absolute top-0.5 start-0.5 size-3 rounded-full bg-white shadow-xs transition-transform duration-[240ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                  currentMode === "auto" && "translate-x-3 [&:dir(rtl)]:-translate-x-3",
                )}
              />
            </span>
          </button>
        </header>

        <div
          data-slot="delegate-board-body"
          className="grid grid-cols-[236px_minmax(0,1fr)] @max-[560px]:grid-cols-1"
        >
          <section
            data-slot="delegate-board-pile"
            className={cn(
              "my-3 ms-3 me-0 p-1.5 pt-2.5 rounded-lg bg-muted/65 transition-[background-color,box-shadow] duration-200 motion-reduce:transition-none @max-[560px]:mx-3 @max-[560px]:mb-0",
              over === "pile" && drag?.from === "queue" && "ring-1 ring-inset ring-border",
            )}
            data-pile=""
            data-over={over === "pile" && drag?.from === "queue" ? "" : undefined}
            aria-labelledby={`${uid}-pile`}
          >
            <h4
              className="m-0 ms-1.5 me-1 mb-2 flex items-center gap-1.5 text-[12px] font-normal leading-4 text-muted-foreground"
              id={`${uid}-pile`}
            >
              Unassigned{" "}
              <span className="grid place-items-center min-w-4 h-4 px-1 rounded-[4px] bg-card shadow-xs ring-1 ring-border/70 text-[10px] font-medium text-foreground/80 tabular-nums">
                {count.format(pile.length)}
              </span>
            </h4>
            <ul
              className={cn(
                "m-0 p-0 list-none grid gap-1",
                pile.length > 12 && "max-h-[560px] -m-0.5 p-0.5 overflow-y-auto overscroll-contain",
              )}
              data-long={pile.length > 12 ? "" : undefined}
            >
              {pile.map(card)}
              {pile.length === 0 && (
                <li className="grid place-items-center min-h-[52px] px-2.5 py-2 text-[12px] leading-4 text-center text-muted-foreground">
                  Everything is handed out
                </li>
              )}
            </ul>
          </section>

          <section
            data-slot="delegate-board-agents"
            className="px-3 pt-3.5 pb-3"
            aria-labelledby={`${uid}-agents`}
          >
            <h4
              className="m-0 mx-1 mb-2 flex items-center gap-1.5 text-[12px] font-normal leading-4 text-muted-foreground"
              id={`${uid}-agents`}
            >
              Agents
              {queued != null && queued > 0 && (
                <span
                  className="ms-auto tabular-nums motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none"
                  key={Math.round(queued * 100)}
                >
                  {formatCost(queued)} in queues
                </span>
              )}
            </h4>
            <ul className="m-0 p-0 list-none grid gap-1">
              {agents.map((a, i) => {
                const q = queueOf(a.id);
                const busy = busyUntil(a);
                const isTarget = target === a.id;
                const preview =
                  isTarget && moving && moving.agentId !== a.id ? busyUntil(a, moving) : null;
                const price = preview && moving ? costOf(a, est(moving)) : null;
                const hasLogo = !!(a.avatar && !broken[a.id]);
                return (
                  <li
                    key={a.id}
                    data-slot="delegate-board-agent"
                    className={cn(
                      "grid grid-cols-[28px_minmax(0,1fr)_auto] [grid-template-areas:'avatar_who_load'_'avatar_queue_queue'] gap-x-2.5 gap-y-1.5 p-2 rounded-md transition-[background-color,box-shadow] duration-[180ms] motion-reduce:transition-none",
                      drag && "ring-1 ring-inset ring-border/70",
                      isTarget && "bg-info-soft/45",
                    )}
                    data-agent={a.id}
                    data-target={isTarget ? "" : undefined}
                  >
                    <span
                      className={cn(
                        "[grid-area:avatar] grid flex-none place-items-center size-7 overflow-hidden rounded-[7px] text-[10px] font-medium [&_svg]:size-[15px] [&_img]:size-[15px] [&_img]:object-contain",
                        hasLogo
                          ? "bg-card text-foreground shadow-xs ring-1 ring-border/70"
                          : "bg-muted text-foreground/80",
                      )}
                      data-logo={hasLogo ? "" : undefined}
                      onErrorCapture={() =>
                        setBroken((b) => (b[a.id] ? b : { ...b, [a.id]: true }))
                      }
                    >
                      {hasLogo ? a.avatar : initials(a.name)}
                    </span>
                    <span className="[grid-area:who] grid min-w-0">
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="truncate text-start font-medium text-foreground"
                          dir="auto"
                          title={a.name}
                        >
                          {a.name}
                        </span>
                        <span
                          className="hidden group-focus-within/dbc:grid place-items-center min-w-4 h-4 px-1 rounded-[4px] bg-card shadow-xs ring-1 ring-border/70 text-[10px] font-medium text-muted-foreground"
                          aria-hidden="true"
                        >
                          {i + 1}
                        </span>
                      </span>
                      <span className="flex min-w-0 text-[12px] leading-4 text-muted-foreground whitespace-nowrap">
                        <span className="min-w-0 truncate text-start" dir="auto" title={a.model}>
                          {a.model}
                        </span>
                        {num(a.rate) != null && (
                          <span className="flex-none ms-1.5 tabular-nums text-muted-foreground">
                            {formatCost(num(a.rate)!)}/min
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="[grid-area:load] self-start flex items-center gap-2">
                      {price != null && (
                        <span
                          key="price"
                          className="text-[11px] font-medium leading-4 whitespace-nowrap tabular-nums text-info motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none"
                        >
                          +{formatCost(price)}
                        </span>
                      )}
                      {preview ? (
                        <span
                          key="preview"
                          className={tagVariants({ kind: "preview" })}
                          data-kind="preview"
                        >
                          +{plus(moving ? est(moving) : 0)} until {until(preview, now)}
                        </span>
                      ) : busy ? (
                        <span key={busy} className={tagVariants({ kind: "busy" })} data-kind="busy">
                          Busy until {until(busy, now)}
                        </span>
                      ) : (
                        <span key="free" className={tagVariants({ kind: "free" })} data-kind="free">
                          Free
                        </span>
                      )}
                    </span>
                    <ul
                      data-slot="delegate-board-queue"
                      className="[grid-area:queue] m-0 p-0 list-none flex flex-wrap gap-1 min-w-0 empty:hidden @max-[560px]:relative"
                      aria-label={`${a.name}'s queue`}
                    >
                      {q.slice(0, 3).map((t, k) => (
                        <li key={t.id} ref={track(t.id)} className="min-w-0 max-w-full">
                          <button
                            type="button"
                            data-slot="delegate-board-chip"
                            className={cn(
                              "m-0 flex items-center gap-[5px] max-w-full h-6 ps-1.5 pe-2 border-0 rounded-sm text-[12px] leading-4 cursor-grab touch-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(pointer:coarse)]:h-[30px] [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]",
                              k === 0
                                ? "bg-info-soft text-info font-medium shadow-none"
                                : "bg-card text-foreground/80 shadow-xs ring-1 ring-border/70",
                              drag?.id === t.id && "opacity-35",
                            )}
                            data-chip-id={t.id}
                            data-running={k === 0 ? "" : undefined}
                            data-dragging={drag?.id === t.id ? "" : undefined}
                            title={`${t.title} · ~${minutes(est(t))}`}
                            onPointerDown={(e) => onDown(e, t.id, "queue")}
                            onPointerMove={onMove}
                            onPointerUp={onUp}
                            onKeyDown={(e) => onTaskKey(e, t.id)}
                          >
                            {k === 0 ? <Spinner /> : tools(t)}
                            <span className="text-start min-w-0 max-w-[150px] truncate" dir="auto">
                              {t.title}
                            </span>
                          </button>
                        </li>
                      ))}
                      {q.length > 3 && (
                        <li className="group/more relative @max-[560px]:static">
                          <button
                            type="button"
                            className="m-0 flex items-center gap-[5px] max-w-full h-6 px-2 border-0 rounded-sm bg-card text-foreground/80 font-medium shadow-xs ring-1 ring-border/70 text-[12px] leading-4 cursor-default focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(pointer:coarse)]:h-[30px] [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]"
                            aria-describedby={`${uid}-${a.id}-more`}
                          >
                            +{count.format(q.length - 3)}
                          </button>
                          <span
                            data-slot="delegate-board-tip"
                            className="absolute bottom-[calc(100%+6px)] start-1/2 z-10 grid w-max max-w-[min(320px,90cqw)] px-2.5 py-2 rounded-md bg-foreground/95 text-background backdrop-blur-sm shadow-float text-[12px] leading-4 text-start opacity-0 invisible -translate-x-1/2 [&:dir(rtl)]:translate-x-1/2 translate-y-[3px] pointer-events-none transition-[opacity,transform,visibility] duration-150 [transition-delay:0ms,0ms,160ms] group-hover/more:opacity-100 group-hover/more:visible group-hover/more:translate-y-0 group-hover/more:[transition-delay:0ms] group-focus-within/more:opacity-100 group-focus-within/more:visible group-focus-within/more:translate-y-0 group-focus-within/more:[transition-delay:0ms] motion-reduce:transition-none @max-[560px]:start-0 @max-[560px]:max-w-full @max-[560px]:translate-x-0 @max-[560px]:[&:dir(rtl)]:translate-x-0 forced-colors:border forced-colors:border-[CanvasText]"
                            id={`${uid}-${a.id}-more`}
                            role="tooltip"
                          >
                            <ul className="m-0 p-0 list-none grid gap-0.5">
                              {q.slice(3, 11).map((t) => (
                                <li
                                  key={t.id}
                                  className="flex items-center gap-1.5 min-w-0 whitespace-nowrap"
                                >
                                  {tools(t)}
                                  <span className="min-w-0 truncate text-start" dir="auto">
                                    {t.title}
                                  </span>
                                  <span className="flex-none text-background/60">
                                    ~{minutes(est(t))}
                                  </span>
                                </li>
                              ))}
                              {q.length > 11 && (
                                <li className="flex items-center gap-1.5 min-w-0 whitespace-nowrap text-background/60">
                                  +{count.format(q.length - 11)} more
                                </li>
                              )}
                            </ul>
                          </span>
                        </li>
                      )}
                    </ul>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>

      {drag &&
        moving &&
        (() => {
          const root = rootRef.current;
          const z = scaleOf(root);
          const r = root?.getBoundingClientRect();
          const left = ((drag.x - drag.dx - (r?.left ?? 0)) / z).toFixed(1);
          const top = ((drag.y - drag.dy - (r?.top ?? 0)) / z).toFixed(1);
          return (
            <div
              data-slot="delegate-board-ghost"
              className={cn(
                TASK_CARD_BASE,
                "absolute z-[1000] shadow-float cursor-grabbing pointer-events-none rotate-[1.5deg] scale-[1.02] motion-reduce:transform-none",
              )}
              style={{ left: `${left}px`, top: `${top}px`, width: drag.w / z }}
              aria-hidden="true"
            >
              <span className="grid flex-none place-items-center w-3 h-5 text-muted-foreground/50">
                <GripIcon />
              </span>
              <span className="grid gap-0.5 min-w-0">
                <span className="truncate text-start font-medium text-foreground" dir="auto">
                  {moving.title}
                </span>
                <span className="flex items-center gap-1.5 text-[12px] leading-4 text-muted-foreground tabular-nums">
                  {tools(moving)}~{minutes(est(moving))}
                </span>
              </span>
            </div>
          );
        })()}

      <span className="sr-only" id={`${uid}-how`}>
        Drag onto an agent, or press Enter, choose with the arrow keys and press Enter again. Number
        keys hand it over at once.
      </span>
      <span className="sr-only" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}
