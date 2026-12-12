"use client";
import { useSchedule } from "../internal/use-schedule";

import { letters } from "../internal/text";
import { cva } from "class-variance-authority";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { getElementFromPoint, getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { isReducedMotion } from "../internal/reduced-motion";

export type HandoffItemKind = "file" | "source" | "fact" | "decision" | "note";

export type HandoffItem = {
  id: string;
  label: string;
  kind?: HandoffItemKind;
  lost?: boolean;
  why?: string;
};

export type HandoffAgent = {
  id: string;
  name: string;
  model?: string;
  avatar?: ReactNode;
  description?: string;
  cost?: number;
};

export type Handoff = {
  id: string;
  from: string;
  to: string;
  task: string;
  items: HandoffItem[];
};

export type HandoffTool = {
  id: string;
  name: string;
  logo?: ReactNode;
  detail?: string;
};

export type HandoffTask = {
  id: string;
  title: string;
  description?: string;
  tools?: HandoffTool[];
  logo?: ReactNode;
  status: "todo" | "working" | "done" | "warning";
  agent?: string;
  note?: string;
};

export type AgentHandoffProps = {
  agents: HandoffAgent[];
  handoffs: Handoff[];
  tasks?: HandoffTask[];
  onAssign?: (task: HandoffTask, agent: HandoffAgent) => void;
  onRestore?: (handoff: Handoff, item: HandoffItem) => void;
  className?: string;
};

const icon = (d: ReactNode) => (
  <svg
    viewBox="0 0 12 12"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {d}
  </svg>
);
const KIND: Record<HandoffItemKind, ReactNode> = {
  file: icon(<path d="M7 1.5H3.5a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h5a1 1 0 0 0 1-1V4Zm0 0V4h2.5" />),
  source: icon(
    <path d="M5 7a1.8 1.8 0 0 0 2.6 0l1.4-1.4a1.8 1.8 0 0 0-2.6-2.6l-.4.4M7 5a1.8 1.8 0 0 0-2.6 0L3 6.4A1.8 1.8 0 0 0 5.6 9l.4-.4" />,
  ),
  fact: icon(<path d="M2.5 9.5v-3M5 9.5v-6M7.5 9.5V5M10 9.5V2.5" />),
  decision: icon(<path d="m3 6.2 2 2L9.2 4" />),
  note: icon(<path d="M2.5 3h7M2.5 6h7M2.5 9h4" />),
};
const Lost = () =>
  icon(
    <>
      <circle cx="6" cy="6" r="4" />
      <path d="m3.2 8.8 5.6-5.6" />
    </>,
  );
const Spin = () => (
  <svg
    viewBox="0 0 12 12"
    fill="none"
    aria-hidden="true"
    className="size-2.5 flex-none motion-safe:[animation:spin_900ms_linear_infinite]"
  >
    <circle cx="6" cy="6" r="4.25" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.5" />
    <path
      d="M6 1.75A4.25 4.25 0 0 1 10.25 6"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

const STATUS = { idle: "Idle", working: "Working" } as const;
const Spark = () => (
  <svg viewBox="0 0 14 14" aria-hidden="true">
    <path
      d="M7 1.2c.4 2.9 1.9 4.4 4.8 4.8-2.9.4-4.4 1.9-4.8 4.8C6.6 7.9 5.1 6.4 2.2 6 5.1 5.6 6.6 4.1 7 1.2Z"
      fill="currentColor"
    />
    <circle cx="11.6" cy="11.4" r="1.1" fill="currentColor" opacity="0.55" />
  </svg>
);

const stateIconVariants = cva(
  "grid size-[11px] flex-none place-items-center [&_svg]:block [&_svg]:size-[11px]",
  {
    variants: {
      status: {
        todo: "text-info",
        working: "text-info",
        done: "text-success",
        warning: "text-warning",
      },
    },
  },
);

const StateIcon = ({ status }: { status: HandoffTask["status"] }) => (
  <span className={stateIconVariants({ status })} data-status={status} aria-hidden="true">
    {status === "todo" && (
      <svg viewBox="0 0 12 12">
        <circle cx="6" cy="6" r="4.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <path d="M6 1.6a4.4 4.4 0 0 1 0 8.8Z" fill="currentColor" />
      </svg>
    )}
    {status === "working" && (
      <svg viewBox="0 0 12 12" className="motion-safe:[animation:spin_900ms_linear_infinite]">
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
    )}
    {status === "warning" && (
      <svg viewBox="0 0 12 12">
        <path d="M6 1.6 11 10.2H1L6 1.6Z" fill="currentColor" />
      </svg>
    )}
    {status === "done" && (
      <svg viewBox="0 0 12 12">
        <circle cx="6" cy="6" r="3.4" fill="currentColor" />
      </svg>
    )}
  </span>
);
const STATE_WORD = { todo: "Ready", done: "Done", warning: "Needs attention" } as const;
const Pass = () => icon(<path d="M2 6h7M7 3.5 9.5 6 7 8.5" />);

const statusPillVariants = cva(
  "inline-flex h-[18px] flex-none items-center gap-1 rounded-[4px] px-1.5 text-[11px] font-medium transition-[background-color,color] duration-300 motion-reduce:transition-none @max-[760px]/ahc:w-5 @max-[760px]/ahc:justify-center @max-[760px]/ahc:p-0 @max-[200px]/agent:w-5 @max-[200px]/agent:justify-center @max-[200px]/agent:p-0",
  {
    variants: {
      status: {
        idle: "bg-muted/70 text-muted-foreground @max-[760px]/ahc:hidden @max-[200px]/agent:hidden",
        working: "bg-info-soft text-info",
      },
    },
  },
);

const shineTextClass =
  "bg-[linear-gradient(90deg,var(--muted-foreground)_0%,var(--muted-foreground)_38%,color-mix(in_srgb,var(--muted-foreground)_35%,var(--card))_50%,var(--muted-foreground)_62%,var(--muted-foreground)_100%)] dark:bg-[linear-gradient(90deg,var(--muted-foreground)_0%,var(--muted-foreground)_38%,var(--foreground)_50%,var(--muted-foreground)_62%,var(--muted-foreground)_100%)] bg-[length:300%_100%] bg-clip-text text-transparent motion-safe:[animation:shimmer_1500ms_linear_infinite] motion-reduce:bg-none motion-reduce:text-muted-foreground";

function Swap({
  id,
  className,
  layerClassName,
  children,
}: {
  id: string;
  className?: string;
  layerClassName?: string;
  children: ReactNode;
}) {
  const last = useRef({ id, node: children });
  const [out, setOut] = useState<{ id: string; node: ReactNode } | null>(null);
  if (last.current.id !== id && out?.id !== last.current.id) setOut(last.current);
  useLayoutEffect(() => {
    last.current = { id, node: children };
  });
  useEffect(() => {
    if (out && isReducedMotion()) setOut(null);
  }, [out]);
  return (
    <span
      className={cn(
        "inline-grid min-w-0 grid-cols-[minmax(0,1fr)] items-center overflow-hidden",
        className,
      )}
    >
      {out && (
        <span
          key={`out-${out.id}`}
          className={cn(
            "pointer-events-none col-start-1 row-start-1 min-w-0 motion-safe:animate-out motion-safe:fade-out-0 motion-safe:slide-out-to-top-1 motion-safe:blur-out-2 motion-safe:animation-duration-[380ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
            layerClassName,
          )}
          data-leaving=""
          aria-hidden="true"
          onAnimationEnd={(e) => e.target === e.currentTarget && setOut(null)}
        >
          {out.node}
        </span>
      )}
      <span
        key={id}
        className={cn(
          "col-start-1 row-start-1 min-w-0",
          out &&
            "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:animation-duration-[380ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
          layerClassName,
        )}
        data-coming={out ? "" : undefined}
      >
        {children}
      </span>
    </span>
  );
}

const dollars = new Intl.NumberFormat("en", { style: "currency", currency: "USD" });
const cents = new Intl.NumberFormat("en", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
});
const big = new Intl.NumberFormat("en", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

const usd = (n: unknown) =>
  typeof n !== "number" || !Number.isFinite(n) || n < 0
    ? null
    : n > 0 && n < 0.001
      ? "<$0.001"
      : n < 0.01
        ? cents.format(n)
        : n >= 10_000
          ? big.format(n)
          : dollars.format(n);
const num = new Intl.NumberFormat("en");
const many = (n: number) => (n > 999 ? "999+" : num.format(n));

const initial = (name: string) => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const word = words.find((w) => /^[\p{L}\p{N}]/u.test(w)) ?? words[0] ?? "";
  return (letters(word)[0] ?? "").toUpperCase();
};
const STATES = ["todo", "working", "done", "warning"] as const;
const toStatus = (s: unknown): HandoffTask["status"] =>
  STATES.includes(s as HandoffTask["status"]) ? (s as HandoffTask["status"]) : "todo";

const keyed = <T extends object>(list: unknown) => {
  const seen = new Map<string, number>();
  return (Array.isArray(list) ? list : [])
    .filter((x): x is T => !!x && typeof x === "object")
    .map((x) => {
      const id = String((x as { id?: unknown }).id ?? "");
      const n = seen.get(id) ?? 0;
      seen.set(id, n + 1);
      return { ...x, id, key: n ? `${id}#${n}` : id, src: x };
    });
};
type Agent = HandoffAgent & { key: string; src: HandoffAgent };
type Hand = Handoff & { key: string; src: Handoff };

function Face({
  avatar,
  name,
  className,
}: {
  avatar?: ReactNode;
  name: string;
  className: string;
}) {
  const [broken, setBroken] = useState(false);
  const logo = avatar != null && avatar !== false && !broken;
  return (
    <span className={className} aria-hidden="true" onErrorCapture={() => setBroken(true)}>
      {logo ? avatar : initial(name)}
    </span>
  );
}

const R = 10;
const SLICES = 16;
const LAND = 850;
const SLICE = 3;
const STREAK_D = 48;

function Streak({ d, len, later }: { d: string; len: number; later?: boolean }) {
  const groupRef = useRef<SVGGElement>(null);
  useEffect(() => {
    const g = groupRef.current;
    if (!g || isReducedMotion()) return;
    const anims: Animation[] = [];
    g.querySelectorAll<SVGPathElement>("[data-streak]").forEach((path, k) => {
      if (typeof path.animate !== "function") return;
      const shift = k * SLICE;
      const o = Math.max(0.06, 1 - Math.abs((2 * k) / (SLICES - 1) - 1));
      anims.push(
        path.animate(
          [
            { strokeDashoffset: `${STREAK_D - shift}px`, opacity: 0 },
            { opacity: o, offset: 0.12 },
            { opacity: o, offset: 0.85 },
            { strokeDashoffset: `${-len - shift}px`, opacity: 0 },
          ],
          {
            duration: 1000,
            delay: later ? LAND : 0,
            easing: "cubic-bezier(0.45, 0, 0.55, 1)",
            fill: "both",
          },
        ),
      );
    });
    return () => anims.forEach((a) => a.cancel());
  }, [d, len, later]);

  return (
    <g ref={groupRef}>
      {Array.from({ length: SLICES }, (_, k) => (
        <path
          key={k}
          data-streak=""
          data-on={later ? "" : undefined}
          d={d}
          className="fill-none stroke-info [stroke-width:2] opacity-0 motion-reduce:hidden"
          style={{
            strokeDasharray: `3.4px ${len + STREAK_D * 2}px`,
            strokeDashoffset: `${STREAK_D - k * SLICE}px`,
          }}
        />
      ))}
    </g>
  );
}

export function AgentHandoff({
  agents: agentsIn,
  handoffs: handoffsIn,
  tasks: tasksIn,
  onAssign,
  onRestore,
  className,
}: AgentHandoffProps) {
  const schedule = useSchedule();

  const agents: Agent[] = keyed<HandoffAgent>(agentsIn).map((a) => ({
    ...a,
    name: String(a.name ?? "").trim() || a.id || "Agent",
  }));
  const handoffs: Hand[] = keyed<Handoff>(handoffsIn).map((h) => ({
    ...h,
    from: String(h.from ?? ""),
    to: String(h.to ?? ""),
    task: String(h.task ?? ""),
    items: (Array.isArray(h.items) ? h.items : []).filter(
      (x): x is HandoffItem => !!x && typeof x === "object",
    ),
  }));
  const tasks: HandoffTask[] = (Array.isArray(tasksIn) ? tasksIn : [])
    .filter((t): t is HandoffTask => !!t && typeof t === "object")
    .map((t) => ({
      ...t,
      status: toStatus(t.status),
      title: String(t.title ?? ""),
      tools: (Array.isArray(t.tools) ? t.tools : []).filter(
        (x): x is HandoffTool => !!x && typeof x === "object",
      ),
    }));
  const [open, setOpen] = useState<string | null>(null);
  const [held, setHeld] = useState<{ hand: string; task: string; after: number } | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const cards = useRef(new Map<string, HTMLElement>());
  const packs = useRef(new Map<number, HTMLElement>());
  const [lines, setLines] = useState<
    {
      i: number;
      into: string;
      on: string;
      inLen: number;
      onLen: number;
      dots: [number, number][];
    }[]
  >([]);

  const n = agents.length;
  const known = useRef(new Set(handoffs.map((h) => h.key)));
  const [landing, setLanding] = useState<string[]>([]);
  const fresh = handoffs.filter((h) => !known.current.has(h.key)).map((h) => h.key);
  const away = new Set([...landing, ...fresh]);
  useLayoutEffect(() => {
    if (!fresh.length) return;
    fresh.forEach((id) => known.current.add(id));
    setLanding((l) => [...l, ...fresh]);
    schedule.delay(() => setLanding((l) => l.filter((id) => !fresh.includes(id))), LAND);
  });

  const latest = agents
    .slice(0, -1)
    .map((a, i) =>
      [...handoffs].reverse().find((h) => h.from === a.id && h.to === agents[i + 1].id),
    );
  const current = (a: Agent) => tasks.find((t) => t.status === "working" && t.agent === a.id);
  const taskOf = (title: string) => tasks.find((t) => t.title === title);
  const [opened, setOpened] = useState<string | null>(null);

  const [peek, setPeek] = useState<string | null>(null);
  useEffect(() => {
    if (!peek) return;
    const onAway = (e: PointerEvent) => {
      if (!cards.current.get(peek)?.contains(getEventTarget(e) as Node)) setPeek(null);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setPeek(null);
    document.addEventListener("pointerdown", onAway);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", onAway);
      document.removeEventListener("keydown", esc);
    };
  }, [peek]);

  const items = useRef(new Map<string, HTMLElement>());
  const spots = useRef(new Map<string, number>());
  const order = useRef("");
  useLayoutEffect(() => {
    const now = handoffs
      .filter((h) => !away.has(h.key))
      .map((h) => h.key)
      .join();
    const moved = now !== order.current;
    order.current = now;
    const next = new Map<string, number>();
    items.current.forEach((el, id) => {
      const y = el.offsetTop;
      next.set(id, y);
      const was = spots.current.get(id);
      if (moved && was != null && was !== y && !isReducedMotion())
        el.animate([{ transform: `translateY(${was - y}px)` }, { transform: "none" }], {
          duration: 480,
          easing: "cubic-bezier(0.32, 0.72, 0.24, 1)",
        });
    });
    spots.current = next;
  });

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const draw = () => {
      const base = el.getBoundingClientRect();
      if (!base.width || !el.offsetWidth) return;
      const s = base.width / el.offsetWidth;
      const at = (e: HTMLElement) => {
        const r = e.getBoundingClientRect();
        return {
          x: (r.left - base.left) / s,
          y: (r.top - base.top) / s,
          w: r.width / s,
          h: r.height / s,
        };
      };
      const next: typeof lines = [];
      for (let i = 0; i < n - 1; i++) {
        const a = cards.current.get(agents[i].key);
        const b = cards.current.get(agents[i + 1].key);
        const p = packs.current.get(i);
        if (!a || !b || !p) continue;
        const A = at(a),
          B = at(b),
          P = at(p);
        const ax = A.x + A.w / 2,
          ay = A.y + A.h;
        const bx = B.x + B.w / 2,
          by = B.y + B.h;
        const top = P.y;
        const m = Math.round(ay + (top - ay) / 2);
        const xi = P.x + P.w / 2 - 14;
        const xo = P.x + P.w / 2 + 14;
        const bend = (x1: number, y1: number, x2: number, y2: number) => {
          const dx = x2 - x1;
          if (Math.abs(dx) < 2) return `M${x1} ${y1}V${y2}`;
          const r = Math.max(
            0,
            Math.min(R, Math.abs(dx) / 2, Math.abs(m - y1) - 1, Math.abs(y2 - m) - 1),
          );
          const sx = Math.sign(dx);
          const sa = Math.sign(m - y1);
          const sb = Math.sign(y2 - m);
          return `M${x1} ${y1}V${m - sa * r}Q${x1} ${m} ${x1 + sx * r} ${m}H${x2 - sx * r}Q${x2} ${m} ${x2} ${m + sb * r}V${y2}`;
        };
        const span = (x1: number, y1: number, x2: number, y2: number) =>
          Math.abs(m - y1) + Math.abs(x2 - x1) + Math.abs(y2 - m);
        const into = bend(ax, ay, xi, top);
        const on = bend(xo, top, bx, by);
        next.push({
          i,
          into,
          on,
          inLen: span(ax, ay, xi, top),
          onLen: span(xo, top, bx, by),
          dots: [
            [ax, ay],
            [bx, by],
            [xi, top],
            [xo, top],
          ],
        });
      }
      setLines(next);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => ro.disconnect();
  }, [n, agents.map((a) => a.key).join()]);

  type Carry = {
    hand: string;
    task: string;
    after: number;
    title: string;
    logo?: ReactNode;
    x: number;
    y: number;
    dx: number;
    dy: number;
    w: number;
  };
  const [carry, setCarry] = useState<Carry | null>(null);
  const press = useRef<(Omit<Carry, "x" | "y"> & { sx: number; sy: number }) | null>(null);
  const carried = useRef<Carry | null>(null);
  const dragged = useRef(false);
  const moving = carry ?? held;
  const takes = (i: number) => !moving || i > moving.after;

  const assign = (taskId: string, agent: Agent, after: number) => {
    const t = (Array.isArray(tasksIn) ? tasksIn : []).find((x) => x && x.id === taskId);
    if (t && agents.findIndex((a) => a.key === agent.key) > after) onAssign?.(t, agent.src);
    setHeld(null);
    setOver(null);
  };
  const grab = (e: ReactPointerEvent<HTMLElement>, hand: string, t: HandoffTask, after: number) => {
    if (e.button !== 0 || e.pointerType === "touch") return;
    dragged.current = false;
    const r = e.currentTarget.getBoundingClientRect();
    press.current = {
      hand,
      task: t.id,
      after,
      title: t.title,
      logo: t.logo,
      sx: e.clientX,
      sy: e.clientY,
      dx: e.clientX - r.left,
      dy: e.clientY - r.top,
      w: r.width,
    };
  };

  const target = (x: number, y: number, after: number) => {
    const el = getElementFromPoint(x, y)?.closest<HTMLElement>('[data-slot="agent-handoff-agent"]');
    const i = el && box.current?.contains(el) ? Number(el.dataset.i) : -1;
    return i > after ? agents[i] : undefined;
  };
  useEffect(() => {
    const move = (e: globalThis.PointerEvent) => {
      const p = press.current;
      if (!p) return;
      if (!carried.current && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 5) return;
      const next = { ...p, x: e.clientX, y: e.clientY };
      carried.current = next;
      dragged.current = true;
      setCarry(next);
      setOver(target(e.clientX, e.clientY, p.after)?.key ?? null);
    };
    const drop = (e: globalThis.PointerEvent) => {
      const c = carried.current;
      press.current = null;
      carried.current = null;
      if (!c) return;
      const to = target(e.clientX, e.clientY, c.after);
      if (to) assign(c.task, to, c.after);
      setCarry(null);
      setOver(null);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      press.current = null;
      carried.current = null;
      setCarry(null);
      setOver(null);
      setHeld(null);
    };
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", drop);
    document.addEventListener("pointercancel", drop);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", drop);
      document.removeEventListener("pointercancel", drop);
      document.removeEventListener("keydown", esc);
    };
  });

  const logoTileClass =
    "grid size-4 flex-none place-items-center rounded-[4px] bg-card text-muted-foreground/60 shadow-xs ring-1 ring-border/70 [&_svg]:size-2.5 [&_img]:block [&_img]:size-full [&_img]:rounded-[inherit] [&_img]:object-cover";

  return (
    <div
      ref={box}
      data-slot="agent-handoff"
      className={cn(
        "@container/ahc relative box-border w-full min-w-0 pt-2 font-sans text-[13px] leading-5 text-muted-foreground antialiased",
        carry && "cursor-grabbing select-none [&_*]:!cursor-grabbing",
        className,
      )}
      style={{ "--n": n } as CSSProperties}
      data-holding={held ? "" : undefined}
      data-carrying={carry ? "" : undefined}
    >
      {agents.length === 0 && (
        <p className="m-0 py-6 text-center text-[12.5px] text-muted-foreground/60">No agents yet</p>
      )}
      {carry && box.current && (
        <div
          data-slot="agent-handoff-ghost"
          className="pointer-events-none absolute z-10 flex -rotate-2 items-center gap-2 rounded-lg bg-card py-2.5 ps-2.5 pe-3 shadow-float ring-1 ring-border motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:animation-duration-[160ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
          aria-hidden="true"
          style={{
            left: carry.x - carry.dx - box.current.getBoundingClientRect().left,
            top: carry.y - carry.dy - box.current.getBoundingClientRect().top,
            width: carry.w,
          }}
        >
          <span className="grid h-[18px] w-3.5 flex-none place-items-center text-info [&_svg]:size-3 [&_img]:block [&_img]:size-full [&_img]:rounded-[inherit] [&_img]:object-cover">
            {carry.logo ?? <Spark />}
          </span>
          <span className="min-w-0 truncate text-[13px] leading-[18px] font-medium text-foreground">
            {carry.title}
          </span>
        </div>
      )}

      <svg
        className="pointer-events-none absolute inset-0 z-1 size-full overflow-visible @max-[620px]/ahc:hidden"
        aria-hidden="true"
      >
        {lines.map((l) => {
          const passed = !!latest[l.i];
          return (
            <g key={l.i} data-passed={passed ? "" : undefined}>
              <path
                className={cn(
                  "fill-none [stroke-width:1.5] [stroke-linecap:round] transition-[stroke] duration-300 motion-reduce:transition-none",
                  passed ? "stroke-info/70" : "stroke-input/55",
                )}
                d={l.into}
              />
              <path
                className={cn(
                  "fill-none [stroke-width:1.5] [stroke-linecap:round] transition-[stroke] duration-300 motion-reduce:transition-none",
                  passed ? "stroke-info/70" : "stroke-input/55",
                )}
                d={l.on}
              />
              {latest[l.i] && (
                <g
                  key={latest[l.i]!.key}
                  className="[filter:drop-shadow(0_0_1.5px_color-mix(in_srgb,var(--info)_50%,transparent))]"
                >
                  <Streak d={l.into} len={l.inLen} />
                  <Streak d={l.on} len={l.onLen} later />
                </g>
              )}
            </g>
          );
        })}
      </svg>

      <div
        data-slot="agent-handoff-flow"
        className={cn(
          "relative grid grid-cols-[repeat(calc(var(--n)*2),minmax(0,1fr))] gap-y-[72px] @max-[620px]/ahc:grid-cols-[minmax(0,1fr)] @max-[620px]/ahc:gap-y-3",
          peek ? "z-4" : "z-2",
        )}
      >
        {agents.map((a, i) => {
          const now = current(a);
          const st = now ? "working" : "idle";
          const shown = now ?? (i === 0 ? tasks.find((t) => t.status === "todo") : undefined);
          const peeking = peek === a.key && !!shown;
          const cost = a.cost != null ? usd(a.cost) : null;
          const queue = i === 0 ? tasks.filter((t) => t.status === "todo") : [];
          const blocked = !!(moving && !takes(i));
          const isOver = over === a.key;
          return (
            <div
              key={a.key}
              ref={(e) => {
                if (e) cards.current.set(a.key, e);
                else cards.current.delete(a.key);
              }}
              data-slot="agent-handoff-agent"
              className={cn(
                "@container/agent relative col-[var(--c)/span_2] row-start-1 grid w-[calc(100%-16px)] max-w-[300px] cursor-pointer gap-2.5 justify-self-center rounded-panel bg-card px-3.5 pt-3.5 pb-3 shadow-card ring-1 ring-border/80 transition-[box-shadow,transform,opacity] duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText] @max-[620px]/ahc:col-span-1 @max-[620px]/ahc:col-start-1 @max-[620px]/ahc:row-auto @max-[620px]/ahc:w-full @max-[620px]/ahc:max-w-none @max-[620px]/ahc:[order:var(--c)]",
                held &&
                  !blocked &&
                  "cursor-copy hover:-translate-y-0.5 hover:shadow-card hover:ring-info/45",
                isOver && "-translate-y-0.5 shadow-card ring-info/50",
                blocked && "!cursor-not-allowed opacity-45",
                peeking && "z-1",
              )}
              style={{ "--c": i * 2 + 1 } as CSSProperties}
              data-status={st}
              data-over={isOver ? "" : undefined}
              data-i={i}
              data-blocked={blocked ? "" : undefined}
              data-peek={peeking ? "" : undefined}
              role="button"
              tabIndex={0}
              aria-description={
                held ? `Give the task to ${a.name}` : `${a.name}${shown ? ` – ${shown.title}` : ""}`
              }
              aria-expanded={held ? undefined : peeking}
              onClick={() =>
                held
                  ? takes(i) && assign(held.task, a, held.after)
                  : shown && setPeek(peeking ? null : a.key)
              }
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
                e.preventDefault();
                e.currentTarget.click();
              }}
            >
              <span className="flex min-w-0 items-center gap-2">
                <Face
                  className="grid size-[26px] flex-none place-items-center rounded-[7px] bg-card text-[11px] font-medium text-foreground shadow-xs ring-1 ring-border/70 [&_svg]:size-3.5 [&_img]:block [&_img]:size-full [&_img]:rounded-[inherit] [&_img]:object-cover"
                  avatar={a.avatar}
                  name={a.name}
                />
                <span className="grid min-w-[3em] flex-1">
                  <span
                    className="truncate leading-4 font-medium text-foreground"
                    dir="auto"
                    title={a.name}
                  >
                    {a.name}
                  </span>
                  {a.model && (
                    <span
                      className="truncate text-[11px] leading-[14px] text-muted-foreground"
                      dir="auto"
                      title={String(a.model)}
                    >
                      {a.model}
                    </span>
                  )}
                </span>
                {cost && (
                  <span
                    className={cn(
                      "flex-none text-[11px] leading-[14px] tabular-nums",
                      now
                        ? "bg-[linear-gradient(90deg,var(--foreground)_0%,var(--foreground)_38%,color-mix(in_srgb,var(--foreground)_35%,var(--card))_50%,var(--foreground)_62%,var(--foreground)_100%)] bg-[length:300%_100%] bg-clip-text text-transparent motion-safe:[animation:shimmer_1500ms_linear_infinite] motion-reduce:bg-none motion-reduce:text-foreground"
                        : "text-muted-foreground",
                    )}
                    data-live={now ? "" : undefined}
                    title={`Cost so far: ${dollars.format(a.cost as number)}`}
                  >
                    {cost}
                  </span>
                )}
                <span className={statusPillVariants({ status: st })} data-status={st}>
                  {st === "working" && <Spin />}
                  <Swap id={st} className="@max-[760px]/ahc:hidden @max-[200px]/agent:hidden">
                    {STATUS[st]}
                  </Swap>
                </span>
              </span>
              {a.description && (
                <span
                  className="line-clamp-2 h-9 overflow-hidden text-[12.5px] leading-[18px] text-muted-foreground"
                  dir="auto"
                  title={String(a.description)}
                >
                  {a.description}
                </span>
              )}
              <span className="grid h-8 min-w-0 items-center overflow-hidden rounded-md bg-muted/80 px-[9px] text-xs">
                <Swap
                  id={now ? `now-${now.id}` : queue.length ? `next-${queue[0].id}` : "idle"}
                  layerClassName="flex items-center gap-1.5"
                >
                  {now ? (
                    <>
                      {now.logo && <span className={logoTileClass}>{now.logo}</span>}
                      <span
                        className="max-w-[55%] flex-none truncate font-medium text-foreground"
                        dir="auto"
                        title={now.title}
                      >
                        {now.title}
                      </span>
                      {now.note && (
                        <span
                          className={cn("min-w-0 truncate", shineTextClass)}
                          dir="auto"
                          title={now.note}
                        >
                          {now.note}
                        </span>
                      )}
                    </>
                  ) : queue.length ? (
                    <>
                      <span className="text-muted-foreground">Up next</span>
                      {queue[0].logo && <span className={logoTileClass}>{queue[0].logo}</span>}
                      <span
                        className="max-w-[55%] flex-none truncate font-medium text-foreground"
                        dir="auto"
                        title={queue[0].title}
                      >
                        {queue[0].title}
                      </span>
                      {queue.length > 1 && (
                        <span
                          className="flex-none text-muted-foreground"
                          title={`${num.format(queue.length - 1)} more`}
                        >
                          +{many(queue.length - 1)}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-muted-foreground">Ready for a task</span>
                  )}
                </Swap>
              </span>

              {peeking && shown && (
                <div
                  data-slot="agent-handoff-peek"
                  className="absolute inset-x-0 top-[calc(100%+8px)] z-2 grid origin-top cursor-default gap-0.5 rounded-[16px] bg-popover p-3 shadow-float ring-1 ring-border motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[240ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
                  role="dialog"
                  aria-label={shown.title}
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="flex min-w-0 items-center gap-2 ps-0.5">
                    {shown.logo && <span className={logoTileClass}>{shown.logo}</span>}
                    <span
                      className="min-w-0 flex-1 truncate text-[13px] leading-[18px] font-medium text-foreground"
                      dir="auto"
                      title={shown.title}
                    >
                      {shown.title}
                    </span>
                    <button
                      type="button"
                      className="-my-0.5 -me-0.5 grid size-[22px] flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground/70 transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:size-8 motion-reduce:transition-none [&_svg]:size-3"
                      aria-label="Close"
                      onClick={() => setPeek(null)}
                    >
                      {icon(<path d="m3.5 3.5 5 5m0-5-5 5" />)}
                    </button>
                  </span>
                  <span className="ps-[26px] text-xs leading-4 text-muted-foreground">
                    {now ? (
                      <span className={shineTextClass}>{now.note ?? "Working"}</span>
                    ) : (
                      "Up next"
                    )}
                  </span>
                  <div className="mt-2 grid gap-1.5 rounded-lg bg-muted/80 p-2.5">
                    {shown.description && (
                      <p className="m-0 text-[12.5px] leading-[18px] text-muted-foreground">
                        {shown.description}
                      </p>
                    )}
                    {!!shown.tools?.length && (
                      <>
                        <span className="mt-1 text-[11px] leading-[14px] font-medium text-muted-foreground/70">
                          Tools
                        </span>
                        <ul className="m-0 grid list-none gap-0.5 p-0">
                          {shown.tools.map((x, k) => (
                            <li
                              key={k}
                              className="flex h-[26px] min-w-0 items-center gap-2 text-xs text-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
                              style={{ animationDelay: `${Math.min(k, 3) * 40}ms` }}
                            >
                              <span className={logoTileClass}>{x.logo ?? <Spark />}</span>
                              <span className="min-w-0 flex-1 truncate" dir="auto" title={x.name}>
                                {x.name}
                              </span>
                              {x.detail && (
                                <span
                                  className="max-w-[45%] flex-none truncate tabular-nums text-muted-foreground"
                                  title={String(x.detail)}
                                >
                                  {x.detail}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {agents.slice(0, -1).map((a, i) => {
          const b = agents[i + 1];
          const list = handoffs
            .filter((h) => h.from === a.id && h.to === b.id && !away.has(h.key))
            .reverse();
          return (
            <section
              key={`p-${i}`}
              ref={(e) => {
                if (e) packs.current.set(i, e);
                else packs.current.delete(i);
              }}
              data-slot="agent-handoff-lane"
              className="col-[var(--c)/span_2] row-start-2 h-[228px] w-[calc(100%-16px)] max-w-[360px] justify-self-center overflow-hidden rounded-panel bg-muted/80 p-1 [mask-image:linear-gradient(180deg,#000_calc(100%-64px),transparent)] [-webkit-mask-image:linear-gradient(180deg,#000_calc(100%-64px),transparent)] @max-[620px]/ahc:col-span-1 @max-[620px]/ahc:col-start-1 @max-[620px]/ahc:row-auto @max-[620px]/ahc:h-[220px] @max-[620px]/ahc:w-[calc(100%-32px)] @max-[620px]/ahc:max-w-none @max-[620px]/ahc:[order:var(--c)]"
              style={{ "--c": i * 2 + 2 } as CSSProperties}
              aria-label={`Handed from ${a.name} to ${b.name}`}
            >
              <span className="flex h-[30px] items-center justify-between gap-2 ps-2 pe-1.5">
                <span
                  className="flex min-w-0 items-center gap-[5px] overflow-hidden text-[11.5px] font-medium whitespace-nowrap text-muted-foreground"
                  title={`${a.name} → ${b.name}`}
                >
                  <Face
                    className="grid size-4 flex-none place-items-center rounded-[4px] bg-card text-[9px] text-foreground shadow-xs ring-1 ring-border/70 [&_svg]:size-2.5 [&_img]:block [&_img]:size-full [&_img]:rounded-[inherit] [&_img]:object-cover"
                    avatar={a.avatar}
                    name={a.name}
                  />
                  <span className="min-w-[1.6em] max-w-[45%] truncate" dir="auto">
                    {a.name}
                  </span>
                  <span className="mx-0.5 grid size-3 flex-none place-items-center text-muted-foreground/60 [&_svg]:size-3 [&:dir(rtl)]:-scale-x-100">
                    <Pass />
                  </span>
                  <Face
                    className="grid size-4 flex-none place-items-center rounded-[4px] bg-card text-[9px] text-foreground shadow-xs ring-1 ring-border/70 [&_svg]:size-2.5 [&_img]:block [&_img]:size-full [&_img]:rounded-[inherit] [&_img]:object-cover"
                    avatar={b.avatar}
                    name={b.name}
                  />
                  <span className="min-w-[1.6em] max-w-[45%] truncate" dir="auto">
                    {b.name}
                  </span>
                </span>
                <span
                  className="grid h-[18px] min-w-5 flex-none place-items-center rounded-sm bg-foreground/[0.06] px-[5px] text-[11px] font-medium tabular-nums text-muted-foreground"
                  title={list.length > 999 ? num.format(list.length) : undefined}
                >
                  {many(list.length)}
                </span>
              </span>
              <ul className="m-0 grid list-none gap-1 p-0">
                {list.map((h) => {
                  const t = taskOf(h.task);
                  const kept = h.items.filter((x) => !x.lost);
                  const gone = h.items.filter((x) => x.lost);
                  const isOpen = opened === h.key;
                  const status = t?.status ?? "done";
                  const who = agents.find((x) => x.id === t?.agent);
                  const isPressed = t ? held?.hand === h.key : undefined;
                  const isCarried = carry?.hand === h.key;
                  return (
                    <li
                      key={h.key}
                      ref={(e) => {
                        if (e) items.current.set(h.key, e);
                        else items.current.delete(h.key);
                      }}
                      data-slot="agent-handoff-card"
                      className={cn(
                        "rounded-lg bg-card shadow-xs ring-1 ring-border/80 transition-shadow duration-200 hover:shadow-card hover:ring-border motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                        isOpen && "shadow-card ring-border",
                      )}
                      data-status={status}
                      data-open={isOpen ? "" : undefined}
                      data-lost={gone.length ? "" : undefined}
                    >
                      <button
                        type="button"
                        className={cn(
                          "m-0 grid w-full cursor-pointer gap-[3px] rounded-lg border-0 bg-transparent py-[9px] ps-2.5 pe-3 text-start font-inherit text-inherit focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                          t && "cursor-grab active:cursor-grabbing",
                          isCarried && "opacity-40",
                          isPressed && "ring-[1.5px] ring-info/70",
                        )}
                        data-movable={t ? "" : undefined}
                        data-carried={isCarried ? "" : undefined}
                        aria-expanded={isOpen}
                        aria-pressed={isPressed}
                        onPointerDown={(e) => t && grab(e, h.key, t, i)}
                        onClick={() => {
                          if (dragged.current) return void (dragged.current = false);
                          setOpened(isOpen ? null : h.key);
                        }}
                        onDoubleClick={() =>
                          t &&
                          setHeld(
                            held?.hand === h.key ? null : { hand: h.key, task: t.id, after: i },
                          )
                        }
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="grid h-[18px] w-3.5 flex-none place-items-center text-info [&_svg]:size-3 [&_img]:block [&_img]:size-full [&_img]:rounded-[inherit] [&_img]:object-cover">
                            {t?.logo ?? <Spark />}
                          </span>
                          <span
                            className="min-w-0 truncate text-[13px] leading-[18px] font-medium text-foreground"
                            dir="auto"
                            title={h.task}
                          >
                            {h.task}
                          </span>
                        </span>
                        {(kept.length > 0 || gone.length > 0) && (
                          <span
                            className="truncate ps-[22px] text-xs leading-[17px] text-muted-foreground"
                            dir="auto"
                            title={kept.length ? kept.map((x) => x.label).join(", ") : undefined}
                          >
                            {kept.length ? kept.map((x) => x.label).join(", ") : "All lost"}
                          </span>
                        )}
                        <span className="mt-[3px] flex min-w-0 items-center justify-between gap-2.5 ps-[22px]">
                          <Swap
                            id={`${status}-${t?.agent}-${held?.hand === h.key}`}
                            className="text-xs text-muted-foreground"
                            layerClassName="inline-flex items-center gap-1.5"
                          >
                            <StateIcon status={status} />
                            <span className="min-w-0 truncate" dir="auto">
                              {held?.hand === h.key
                                ? "Now tap an agent"
                                : status === "working"
                                  ? who
                                    ? `With ${who.name}`
                                    : "Handing on"
                                  : status === "todo"
                                    ? STATE_WORD.todo
                                    : (t?.note ?? STATE_WORD[status])}
                            </span>
                          </Swap>
                        </span>
                      </button>

                      <div
                        className={cn(
                          "grid transition-[grid-template-rows] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                          isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                        )}
                        data-open={isOpen ? "" : undefined}
                        inert={!isOpen}
                      >
                        <div className="min-h-0 overflow-hidden">
                          <ul className="mx-2.5 mt-0 mb-2.5 grid list-none grid-cols-[minmax(0,1fr)] gap-1 border-t border-border/70 p-0 pt-2">
                            {[...kept, ...gone].map((x, k) => {
                              const key = `${h.key}-${k}`;
                              return (
                                <li
                                  key={key}
                                  className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1"
                                >
                                  <button
                                    type="button"
                                    className={cn(
                                      "m-0 flex h-6 w-full items-center gap-1.5 rounded-sm border-0 px-2 text-start font-inherit text-xs font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-8",
                                      x.lost
                                        ? "cursor-pointer bg-destructive-soft/75 text-foreground/80 ring-1 ring-inset ring-destructive/35"
                                        : "cursor-default bg-muted/60 text-foreground",
                                    )}
                                    data-lost={x.lost ? "" : undefined}
                                    aria-expanded={x.lost ? open === key : undefined}
                                    onClick={() => x.lost && setOpen(open === key ? null : key)}
                                  >
                                    <span
                                      className={cn(
                                        "grid size-3 flex-none place-items-center [&_svg]:size-3",
                                        x.lost ? "text-destructive" : "text-muted-foreground",
                                      )}
                                    >
                                      {x.lost ? (
                                        <Lost />
                                      ) : (
                                        (KIND[x.kind as HandoffItemKind] ?? KIND.note)
                                      )}
                                    </span>
                                    <span
                                      className={cn(
                                        "min-w-0 truncate",
                                        x.lost && "line-through decoration-destructive",
                                      )}
                                      dir="auto"
                                      title={String(x.label ?? "")}
                                    >
                                      {x.label}
                                    </span>
                                  </button>
                                  {x.lost && open === key && (
                                    <span className="grid gap-2 rounded-md bg-primary px-2.5 py-[9px] text-xs leading-[17px] text-primary-foreground motion-safe:[animation:fade-in_160ms_ease_both] forced-colors:border forced-colors:border-[CanvasText]">
                                      <span>{x.why ?? "It didn't make it to the next agent."}</span>
                                      {onRestore && (
                                        <button
                                          type="button"
                                          className="m-0 h-6 cursor-pointer justify-self-start rounded-sm border-0 bg-primary-foreground/15 px-[9px] font-inherit text-xs font-medium text-primary-foreground hover:bg-primary-foreground/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-8"
                                          onClick={() => {
                                            onRestore(h.src, x);
                                            setOpen(null);
                                          }}
                                        >
                                          Add back
                                        </button>
                                      )}
                                    </span>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      </div>
                    </li>
                  );
                })}
                {list.length === 0 && (
                  <li className="pt-[18px] pb-5 text-center text-xs text-muted-foreground/60">
                    Nothing handed over yet
                  </li>
                )}
              </ul>
            </section>
          );
        })}
      </div>

      <svg
        className="pointer-events-none absolute inset-0 z-3 size-full overflow-visible @max-[620px]/ahc:hidden"
        aria-hidden="true"
      >
        {lines.map((l) => {
          const passed = !!latest[l.i];
          return l.dots.map(([x, y], k) => (
            <circle
              key={`${l.i}-${k}`}
              cx={x}
              cy={y}
              r={3.25}
              className={cn(
                "fill-card [stroke-width:1.5] transition-[stroke] duration-300 motion-reduce:transition-none",
                passed ? "stroke-info/70" : "stroke-input/55",
              )}
              data-passed={passed ? "" : undefined}
            />
          ));
        })}
      </svg>
    </div>
  );
}
