"use client";
import { useSchedule } from "../internal/use-schedule";

import { formatDuration as took } from "../internal/duration";
import { wordInitials as initials } from "../internal/identity";
import { place } from "../internal/layout";
import { formatCost as dollars } from "../internal/values";
import { cva } from "class-variance-authority";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { createUseNow } from "../internal/use-now";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type TreeAgentStatus = "queued" | "running" | "waiting" | "done" | "failed" | "stopped";

export type TreeAgent = {
  id: string;
  name: string;

  task: string;
  model?: string;

  avatar?: ReactNode;

  tools?: ReactNode[];
  status: TreeAgentStatus;

  cost?: number;

  ask?: string;

  error?: string;

  started?: number;
  ended?: number;
  children?: TreeAgent[];
  extra?: ReactNode;
};

export type ExecutionTreeProps = {
  root: TreeAgent;
  beside?: TreeAgent;
  selected?: string | null;
  top?: ReactNode;

  collapsed?: string[];
  defaultCollapsed?: string[];
  onCollapsedChange?: (collapsed: string[]) => void;

  onResolve?: (agent: TreeAgent, action: "approve" | "reject" | "retry" | "dismiss") => void;

  onSelect?: (agent: TreeAgent) => void;

  now?: number;

  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

const STATUS: Record<TreeAgentStatus, string> = {
  queued: "Queued",
  running: "Running",
  waiting: "Needs you",
  done: "Done",
  failed: "Failed",
  stopped: "Stopped",
};

const count = new Intl.NumberFormat("en-US");

const walk = (a: TreeAgent): TreeAgent[] => [a, ...(a.children ?? []).flatMap(walk)];
const costOf = (a: TreeAgent): number =>
  (a.cost ?? 0) + (a.children ?? []).reduce((sum, c) => sum + costOf(c), 0);

const treeStatusVariants = cva(
  "inline-flex h-[18px] flex-none items-center gap-1 self-start rounded-[4px] ps-1 pe-1.5 text-[11px] font-medium leading-4 whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      status: {
        queued: "bg-foreground/[0.05] dark:bg-foreground/[0.08] text-muted-foreground",
        running: "bg-info-soft text-info",
        waiting: "bg-warning-soft text-warning",
        done: "bg-success-soft text-success",
        failed: "bg-destructive-soft text-destructive",
        stopped: "bg-foreground/[0.05] dark:bg-foreground/[0.08] text-muted-foreground",
      },
      iconOnly: {
        true: "w-5 justify-center px-0",
        false: "",
      },
    },
    defaultVariants: {
      iconOnly: false,
    },
  },
);

const summaryBtnVariants = cva(
  "-my-[3px] inline-flex h-6 cursor-pointer items-center gap-0.5 rounded-[5px] border-0 ps-[7px] pe-1 font-inherit text-[12px] font-medium transition-[background-color,filter] duration-150 hover:brightness-[0.97] hover:saturate-[1.3] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-[expanded=true]:[&>svg]:rotate-180 [&>svg]:transition-transform [&>svg]:duration-[220ms] [&>svg]:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none motion-reduce:[&>svg]:transition-none [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      kind: {
        waiting: "bg-warning-soft text-warning",
        failed: "bg-destructive-soft text-destructive",
      },
    },
  },
);

const actionBtnVariants = cva(
  "m-0 inline-flex h-7 cursor-pointer items-center rounded-sm border-0 px-2.5 font-inherit text-[13px] font-medium transition-[background-color,opacity] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]",
  {
    variants: {
      intent: {
        secondary:
          "bg-card text-foreground shadow-xs ring-1 ring-border hover:bg-muted forced-colors:border forced-colors:border-[CanvasText]",
        primary:
          "bg-primary text-primary-foreground shadow-none hover:opacity-[0.88] forced-colors:border forced-colors:border-[Highlight]",
      },
    },
    defaultVariants: {
      intent: "secondary",
    },
  },
);

const LIVE_AMOUNT_CLASS =
  "bg-[linear-gradient(90deg,currentColor_0%,currentColor_38%,color-mix(in_srgb,var(--foreground)_22%,transparent)_50%,currentColor_62%,currentColor_100%)] dark:bg-[linear-gradient(90deg,currentColor_0%,currentColor_38%,rgba(255,255,255,0.35)_50%,currentColor_62%,currentColor_100%)] bg-[position:0_0] bg-[length:300%_100%] bg-clip-text [-webkit-text-fill-color:transparent] motion-safe:animate-[shimmer_1100ms_linear_infinite] motion-reduce:bg-none motion-reduce:[-webkit-text-fill-color:currentColor]";

const TOOL_TILE_CLASS =
  "grid size-4 flex-none place-items-center rounded-[4px] bg-card shadow-[0_0_0_0.5px_var(--border),0_1px_1px_rgb(0_0_0/0.04)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_1px_rgb(0_0_0/0.35)] [&:not(:first-child)]:-ml-1 [&>svg]:block [&>svg]:size-2.5 [&>svg]:flex-none";

const Spark = () => (
  <svg className="block flex-none" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
    <path
      d="M7 1.2c.4 2.9 1.9 4.4 4.8 4.8-2.9.4-4.4 1.9-4.8 4.8C6.6 7.9 5.1 6.4 2.2 6 5.1 5.6 6.6 4.1 7 1.2Z"
      fill="currentColor"
    />
    <circle cx="11.6" cy="11.4" r="1.1" fill="currentColor" opacity="0.55" />
  </svg>
);

const StatusIcon = ({ status }: { status: TreeAgentStatus }) => {
  if (status === "running")
    return (
      <svg
        className="block flex-none motion-safe:[animation:spin_900ms_linear_infinite]"
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="12"
          cy="12"
          r="8.5"
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeWidth="2.5"
        />
        <path
          d="M12 3.5A8.5 8.5 0 0 1 20.5 12"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="2.5"
        />
      </svg>
    );
  if (status === "done")
    return (
      <svg
        className="block flex-none"
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M5 14L8.5 17.5L19 6.5"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.4"
        />
      </svg>
    );
  if (status === "failed")
    return (
      <svg
        className="block flex-none"
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M13.9248 21H10.0752C5.44476 21 3.12955 21 2.27636 19.4939C1.42317 17.9879 2.60736 15.9914 4.97574 11.9985L6.90057 8.75333C9.17559 4.91778 10.3131 3 12 3C13.6869 3 14.8244 4.91777 17.0994 8.75332L19.0243 11.9985C21.3926 15.9914 22.5768 17.9879 21.7236 19.4939C20.8704 21 18.5552 21 13.9248 21Z"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
        <path
          d="M12 9V13"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.2"
        />
        <path
          d="M12 16.8V17"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.6"
        />
      </svg>
    );
  if (status === "waiting")
    return (
      <svg
        className="block flex-none"
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M12 7.5V12L14.5 14.5"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
    );
  if (status === "stopped")
    return (
      <svg
        className="block flex-none"
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <rect x="6" y="6" width="12" height="12" rx="2.5" stroke="currentColor" strokeWidth="2.2" />
      </svg>
    );
  return (
    <svg
      className="block flex-none"
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="3.5" fill="currentColor" />
    </svg>
  );
};

const Chevron = () => (
  <svg
    className="block flex-none"
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M18 9.00005C18 9.00005 13.5811 15 12 15C10.4188 15 6 9 6 9"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);

type Link = {
  id: string;
  d: string;
  dot: [number, number];
  muted: boolean;
  leaving?: number;
  enter: number;
};

type Shown = { agent: TreeAgent; kids: Shown[]; leaving?: number };
type Ghost = { shown: Shown; parent: string; index: number };

const EXIT = 280;
const MOVE = 420;
const STAGGER = 60;
const EASE = "cubic-bezier(0.32, 0.72, 0.24, 1)";
const flat = (s: Shown): Shown[] => [s, ...s.kids.flatMap(flat)];

const depthOf = (s: Shown): number => Math.max(0, ...s.kids.map((k) => depthOf(k) + 1));

const useNow = createUseNow(1000);

const Took = ({ since, until, now }: { since: number; until?: number; now?: number }) => {
  const tick = useNow(until === undefined && now === undefined);
  return <>{took((until ?? now ?? tick) - since)}</>;
};

export function ExecutionTree({
  root,
  beside,
  selected,
  top,
  collapsed,
  defaultCollapsed = [],
  onCollapsedChange,
  onSelect,
  onResolve,
  now: nowProp,
  formatCost = dollars,
  title = "Agents",
  className,
}: ExecutionTreeProps) {
  const schedule = useSchedule();

  const boxRef = useRef<HTMLDivElement>(null);
  const [innerCollapsed, setInnerCollapsed] = useState<string[]>(defaultCollapsed);
  const folded = collapsed ?? innerCollapsed;
  const toggle = (id: string) => {
    const next = folded.includes(id) ? folded.filter((c) => c !== id) : [...folded, id];
    setInnerCollapsed(next);
    onCollapsedChange?.(next);
  };

  const [opened, setOpened] = useState<"waiting" | "failed" | null>(null);
  const barRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!opened) return;
    const away = (e: PointerEvent) => {
      if (!barRef.current?.contains(getEventTarget(e) as Node)) setOpened(null);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [opened]);

  const all = walk(root);

  const [room, setRoom] = useState<{ w: number; card: number; indent: number } | null>(null);

  const toShown = (a: TreeAgent): Shown => ({
    agent: a,
    kids: folded.includes(a.id) ? [] : (a.children ?? []).map(toShown),
  });
  const visible = toShown(root);
  const visibleIds = new Set(flat(visible).map((s) => s.agent.id));
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const leavingNow = ghosts.filter((g) => !visibleIds.has(g.shown.agent.id));
  const merge = (s: Shown): Shown => {
    const kids = s.kids.map(merge);
    leavingNow
      .filter((g) => g.parent === s.agent.id)
      .sort((a, b) => a.index - b.index)
      .forEach((g) => kids.splice(Math.min(g.index, kids.length), 0, g.shown));
    return { ...s, kids };
  };
  const shown = merge(visible);
  const shownAll = flat(shown);

  const wide =
    !room ||
    room.w >=
      Math.max(
        560,
        shown.kids.reduce((sum, k) => sum + room.card + room.indent * Math.max(1, depthOf(k)), 0) +
          Math.max(0, shown.kids.length - 1) * 8,
      );

  const enterDelay = useRef(new Map<string, number>());
  const mounted = useRef(false);
  let newcomers = 0;
  for (const s of shownAll) {
    if (s.leaving !== undefined || enterDelay.current.has(s.agent.id)) continue;

    enterDelay.current.set(
      s.agent.id,
      s === shown ? 0 : (mounted.current ? 160 : 200) + Math.min(newcomers++, 12) * STAGGER,
    );
  }

  const nodes = useRef(new Map<string, HTMLElement>());
  const [links, setLinks] = useState<Link[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const firstSeen = useRef(new Map<string, number>());
  const shape = JSON.stringify([
    wide,
    folded,
    shownAll.map((s) => [
      s.agent.id,
      s.agent.status,
      s.leaving ?? "",
      s.kids.map((k) => k.agent.id),
    ]),
  ]);

  const measure = () => {
    const box = boxRef.current;
    if (!box) return;
    const outer = box.getBoundingClientRect();
    const scale = box.offsetWidth ? outer.width / box.offsetWidth : 1;
    const at = (el: HTMLElement) => {
      let x = 0;
      let y = 0;
      let cur: HTMLElement | null = el;
      while (cur && cur !== box) {
        x += cur.offsetLeft;
        y += cur.offsetTop;
        cur = cur.offsetParent as HTMLElement | null;
      }
      if (cur === box) {
        return { x, y, w: el.offsetWidth, h: el.offsetHeight };
      }
      const r = el.getBoundingClientRect();
      return {
        x: (r.left - outer.left) / scale,
        y: (r.top - outer.top) / scale,
        w: r.width / scale,
        h: r.height / scale,
      };
    };
    const next: Link[] = [];
    const R = 8;

    const row = box.querySelector<HTMLElement>(':scope > [data-slot="agent-tree-level"]');
    const rowTop = row ? at(row).y : null;
    const visit = (s: Shown, depth: number) => {
      const pe = nodes.current.get(s.agent.id);
      for (const k of s.kids) {
        const ce = nodes.current.get(k.agent.id);
        if (pe && ce) {
          const p = at(pe);
          const q = at(ce);
          const muted = k.agent.status === "queued" || k.agent.status === "stopped";
          const base = {
            id: `${s.agent.id}>${k.agent.id}`,
            muted,
            leaving: k.leaving,
            enter: enterDelay.current.get(k.agent.id) ?? 0,
          };
          if (wide && depth === 0) {
            const x1 = p.x + p.w / 2;
            const y1 = p.y + p.h;
            const x2 = q.x + q.w / 2;
            const y2 = q.y;
            const mid = Math.round(y1 + ((rowTop ?? y2) - y1) / 2);
            const dx = x2 - x1;
            const r = Math.max(0, Math.min(R, Math.abs(dx) / 2, (y2 - mid) / 2));
            const sg = Math.sign(dx);

            const from = muted ? `M${x1} ${mid}` : `M${x1} ${y1}V${mid}`;
            const d =
              Math.abs(dx) < 12
                ? `${from}V${y2}`
                : `${from}H${x2 - sg * r}Q${x2} ${mid} ${x2} ${mid + r}V${y2}`;
            next.push({ ...base, d, dot: [x1, y1] });

            const stem = `${s.agent.id}>stem`;
            const prev = next.find((l) => l.id === stem);
            if (!prev)
              next.push({
                id: stem,
                d: `M${x1} ${y1}V${mid}`,
                dot: [x1, y1],
                muted,
                leaving: k.leaving,
                enter: base.enter,
              });
            else {
              prev.muted = prev.muted && muted;
              prev.leaving =
                prev.leaving === undefined || k.leaving === undefined
                  ? undefined
                  : Math.max(prev.leaving, k.leaving);
              prev.enter = Math.min(prev.enter, base.enter);
            }
          } else {
            const x1 = p.x + 21;
            const y1 = p.y + p.h;
            const x2 = q.x;
            const y2 = q.y + 20;
            const r = Math.max(0, Math.min(R, (x2 - x1) / 2, (y2 - y1) / 2));
            const d =
              x2 - x1 < 2
                ? `M${x1} ${y1}V${q.y}`
                : `M${x1} ${y1}V${y2 - r}Q${x1} ${y2} ${x1 + r} ${y2}H${x2}`;
            next.push({ ...base, d, dot: [x1, y1] });
          }
        }
        visit(k, depth + 1);
      }
    };
    visit(shown, 0);

    for (const id of [...firstSeen.current.keys()])
      if (!next.some((l) => l.id === id)) firstSeen.current.delete(id);
    setLinks(next);

    const ends = [...nodes.current.values()].map(at);
    setSize({
      w: Math.ceil(Math.max(box.clientWidth, ...ends.map((e) => e.x + e.w))),
      h: Math.ceil(Math.max(box.clientHeight, ...ends.map((e) => e.y + e.h))),
    });
  };
  const latest = useRef(measure);
  latest.current = measure;

  const until = useRef(0);
  const raf = useRef(0);
  const follow = (ms: number) => {
    until.current = Math.max(until.current, performance.now() + ms);
    if (raf.current) return;
    const loop = () => {
      latest.current();
      raf.current = performance.now() < until.current ? requestAnimationFrame(loop) : 0;
    };
    raf.current = requestAnimationFrame(loop);
  };
  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    },
    [],
  );

  const lastPos = useRef(new Map<string, { x: number; y: number }>());
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let moved = false;
    for (const [id, el] of nodes.current) {
      const p = place(el, box);
      const before = lastPos.current.get(id);
      if (
        before &&
        (Math.abs(before.x - p.x) > 0.5 || Math.abs(before.y - p.y) > 0.5) &&
        !reduced()
      ) {
        el.animate(
          [{ translate: `${before.x - p.x}px ${before.y - p.y}px` }, { translate: "0px 0px" }],
          { duration: MOVE, easing: EASE },
        );
        moved = true;
      }
      lastPos.current.set(id, p);
    }
    for (const id of [...lastPos.current.keys()])
      if (!nodes.current.has(id)) lastPos.current.delete(id);
    if (moved) follow(MOVE + 40);
  });

  const prevVisible = useRef<Shown | null>(null);
  useLayoutEffect(() => {
    const prev = prevVisible.current;
    prevVisible.current = visible;
    mounted.current = true;

    for (const id of [...enterDelay.current.keys()])
      if (!shownAll.some((s) => s.agent.id === id && s.leaving === undefined))
        enterDelay.current.delete(id);
    if (!prev || reduced()) return;
    const removed: Ghost[] = [];
    const scan = (s: Shown) =>
      s.kids.forEach((k, index) => {
        if (!visibleIds.has(k.agent.id)) removed.push({ shown: k, parent: s.agent.id, index });
        else scan(k);
      });
    scan(prev);
    if (!removed.length) return;
    const order = removed.flatMap((g) => flat(g.shown)).reverse();
    const delay = new Map(order.map((s, i) => [s.agent.id, i * STAGGER]));
    const mark = (s: Shown): Shown => ({
      ...s,
      leaving: delay.get(s.agent.id) ?? 0,
      kids: s.kids.map(mark),
    });
    const batch = removed
      .filter((g) => visibleIds.has(g.parent) || g.parent === root.id)
      .map((g) => ({ ...g, shown: mark(g.shown) }));
    const ids = new Set(batch.map((g) => g.shown.agent.id));
    setGhosts((gs) => [...gs.filter((g) => !ids.has(g.shown.agent.id)), ...batch]);
    const total = EXIT + (order.length - 1) * STAGGER;
    schedule.delay(
      () => setGhosts((gs) => gs.filter((g) => !ids.has(g.shown.agent.id))),
      total + 30,
    );
    follow(total + MOVE + 60);
  });

  useLayoutEffect(() => {
    measure();
    follow(900 + Math.min(newcomers, 12) * STAGGER);
  }, [shape]);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const ro = new ResizeObserver(() => {
      const cs = getComputedStyle(box);
      setRoom({
        w: box.offsetWidth,
        card: parseFloat(cs.getPropertyValue("--ui-agtc-card-w")) || 216,
        indent: parseFloat(cs.getPropertyValue("--ui-agtc-indent")) || 32,
      });
      latest.current();
    });
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  const stamp = Date.now();
  for (const l of links) if (!firstSeen.current.has(l.id)) firstSeen.current.set(l.id, stamp);
  const fresh = new Set(
    links.filter((l) => stamp - firstSeen.current.get(l.id)! < 700 + l.enter).map((l) => l.id),
  );

  const card = (s: Shown, depth: number) => {
    const a = s.agent;
    const kids = a.children ?? [];
    const isFolded = folded.includes(a.id);
    const branch = kids.length ? costOf(a) : (a.cost ?? 0);
    const until =
      a.ended ?? (a.status === "running" || a.status === "waiting" ? undefined : a.started);
    const hidden = isFolded ? walk(a).length - 1 : 0;
    const leaving = s.leaving !== undefined;
    const branchLive = walk(a).some((x) => x.status === "running");
    const isDimmed = a.status === "queued" || a.status === "stopped";
    return (
      <div
        data-slot="agent-tree-node"
        className={cn(
          "relative grid gap-1.5 rounded-md bg-card px-2.5 pt-2.5 pb-2 shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_2px_0_rgb(0_0_0/0.4)] transition-[box-shadow,opacity] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-selected:outline-2 data-selected:outline-offset-2 data-selected:outline-ring motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
          wide
            ? "w-[var(--ui-agtc-card-w,216px)]"
            : "w-[calc(100cqw-var(--ui-agtc-depth,0)*var(--ui-agtc-step))]",
          leaving
            ? "pointer-events-none motion-safe:animate-out motion-safe:fade-out-0 motion-safe:slide-out-to-bottom-1 motion-safe:zoom-out-95 motion-safe:animation-duration-[280ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-forwards"
            : "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
          onSelect &&
            "cursor-pointer hover:shadow-[0_0_0_0.5px_var(--input),0_2px_6px_-2px_rgb(0_0_0/0.12)]",
          isDimmed && "opacity-60",
        )}
        data-status={a.status}
        data-selected={selected === a.id ? "" : undefined}
        data-depth={depth}
        data-leaving={leaving ? "" : undefined}
        aria-hidden={leaving || undefined}
        style={{ animationDelay: `${leaving ? s.leaving : (enterDelay.current.get(a.id) ?? 0)}ms` }}
        ref={(el) => {
          if (el) nodes.current.set(a.id, el);
          else nodes.current.delete(a.id);
        }}
        onClick={onSelect && !leaving ? () => onSelect(a) : undefined}
        tabIndex={onSelect && !leaving ? 0 : undefined}
        onKeyDown={
          onSelect
            ? (e) => {
                if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  onSelect(a);
                }
              }
            : undefined
        }
        data-clickable={onSelect ? "" : undefined}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="grid size-[22px] flex-none place-items-center rounded-sm bg-card text-[10px] font-medium text-muted-foreground shadow-[0_0_0_0.5px_var(--border),0_1px_1px_rgb(0_0_0/0.04)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_1px_rgb(0_0_0/0.35)] data-[logo]:[&>svg]:size-[13px]"
            data-logo={a.avatar ? "" : undefined}
          >
            {a.avatar ?? initials(a.name)}
          </span>
          <span className="grid min-w-0 flex-1">
            <span
              className="overflow-hidden font-medium leading-4 whitespace-nowrap text-ellipsis text-foreground"
              dir="auto"
              title={a.name}
            >
              {a.name}
            </span>
            {a.model && (
              <span
                className="overflow-hidden text-[11px] leading-[14px] whitespace-nowrap text-ellipsis text-muted-foreground"
                title={a.model}
              >
                {a.model}
              </span>
            )}
          </span>
          <span className={treeStatusVariants({ status: a.status })} data-status={a.status}>
            <StatusIcon status={a.status} />
            {STATUS[a.status]}
          </span>
        </div>
        {a.task || a.tools?.length ? (
          <p
            className="-mx-0.5 -mt-0.5 -mb-[3px] line-clamp-2 wrap-anywhere px-0.5 pt-0.5 pb-[3px] text-start text-[12px] leading-4 text-muted-foreground"
            dir="auto"
            title={a.task}
          >
            {a.tools && a.tools.length > 0 && (
              <span className="me-1.5 inline-flex align-top" aria-hidden="true">
                {(a.tools.length > 4 ? a.tools.slice(0, 3) : a.tools).map((tool, i) => (
                  <span key={i} className={TOOL_TILE_CLASS}>
                    {tool}
                  </span>
                ))}
                {a.tools.length > 4 && (
                  <span
                    className={cn(
                      TOOL_TILE_CLASS,
                      "w-auto min-w-4 px-[3px] text-[9px] font-semibold leading-4 tabular-nums text-muted-foreground",
                    )}
                  >
                    +{a.tools.length - 3}
                  </span>
                )}
              </span>
            )}
            {a.task}
          </p>
        ) : null}
        {a.extra}
        <div className="flex min-h-5 items-center gap-1.5">
          <span
            className="min-w-0 flex-1 overflow-hidden text-[11px] font-medium leading-4 whitespace-nowrap text-ellipsis tabular-nums text-foreground"
            title={kids.length ? "This branch, with its sub-agents" : undefined}
          >
            <span
              className={cn(branchLive && LIVE_AMOUNT_CLASS)}
              data-live={branchLive ? "" : undefined}
            >
              {formatCost(branch)}
            </span>
            {a.started ? (
              <span className="font-normal text-muted-foreground">
                {" · "}
                <Took since={a.started} until={until} now={nowProp} />
              </span>
            ) : null}
          </span>
          {kids.length > 0 && (
            <button
              type="button"
              className="m-0 inline-flex h-5 flex-none cursor-pointer items-center gap-0.5 rounded-[5px] border-0 bg-transparent ps-1.5 pe-1 font-inherit text-[11px] font-medium tabular-nums text-muted-foreground transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-[expanded=false]:[&>svg]:-rotate-90 [&>svg]:transition-transform [&>svg]:duration-[220ms] [&>svg]:ease-[cubic-bezier(0.32,0.72,0.24,1)] [@media(pointer:coarse)]:h-8 [@media(pointer:coarse)]:ps-2.5 [@media(pointer:coarse)]:pe-2 motion-reduce:transition-none motion-reduce:[&>svg]:transition-none [-webkit-tap-highlight-color:transparent]"
              aria-expanded={!isFolded}
              aria-label={
                isFolded
                  ? `Show +${hidden} sub-agents of ${a.name}`
                  : `Fold ${kids.length} sub-agents of ${a.name}`
              }
              tabIndex={leaving ? -1 : undefined}
              onClick={(e) => {
                e.stopPropagation();
                toggle(a.id);
              }}
            >
              {isFolded ? `+${hidden}` : kids.length}
              <Chevron />
            </button>
          )}
        </div>
      </div>
    );
  };

  const hang = (s: Shown, depth: number): ReactNode => (
    <div
      className={cn(
        "grid content-start gap-3",
        depth === 1 &&
          (wide
            ? "flex-none w-[calc(var(--ui-agtc-card-w,216px)+var(--ui-agtc-indent,32px)*var(--ui-agtc-col,1))]"
            : "w-auto"),
      )}
      key={s.agent.id}
      style={depth === 1 ? { ["--ui-agtc-col" as string]: Math.max(1, depthOf(s)) } : undefined}
      role="treeitem"
      aria-selected={selected === undefined ? undefined : selected === s.agent.id}
      aria-expanded={s.agent.children?.length ? !folded.includes(s.agent.id) : undefined}
      aria-description={STATUS[s.agent.status]}
    >
      {card(s, depth)}
      {s.kids.length > 0 && (
        <div
          className={cn(
            "grid gap-3",
            wide ? "pl-[var(--ui-agtc-indent,32px)]" : "pl-[var(--ui-agtc-step)]",
          )}
          role="group"
        >
          {s.kids.map((k) => hang(k, depth + 1))}
        </div>
      )}
    </div>
  );

  const deepest = (s: Shown, d: number): number =>
    Math.max(d, ...s.kids.map((k) => deepest(k, d + 1)));
  const depth = deepest(shown, 0);

  const total = costOf(root);
  const running = all.filter((a) => a.status === "running").length;
  const waiting = all.filter((a) => a.status === "waiting").length;
  const failed = all.filter((a) => a.status === "failed").length;
  const openList = opened ? all.filter((a) => a.status === opened) : [];
  const resolve = (a: TreeAgent, action: "approve" | "reject" | "retry" | "dismiss") => {
    onResolve?.(a, action);
    if (openList.length <= 1) setOpened(null);
  };

  const dots = new Map<string, { at: [number, number]; muted: boolean; leaving?: number }>();
  for (const l of links) {
    const key = l.dot.join(",");
    const d = dots.get(key);
    const leaving = l.leaving;
    if (!d) dots.set(key, { at: l.dot, muted: l.muted, leaving });
    else
      dots.set(key, {
        at: d.at,
        muted: d.muted && l.muted,
        leaving:
          d.leaving === undefined || leaving === undefined
            ? undefined
            : Math.max(d.leaving, leaving),
      });
  }

  return (
    <div
      data-slot="agent-tree"
      className={cn(
        "relative box-border w-full font-sans text-[13px] font-normal leading-5 text-left text-muted-foreground antialiased",
        className,
      )}
      data-wide={wide ? "" : undefined}
    >
      <header
        ref={barRef}
        data-slot="agent-tree-bar"
        className="relative z-3 mb-4 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
      >
        <span className="grid w-4 flex-none place-items-center text-info">
          <Spark />
        </span>
        <span
          className="max-w-[calc(100%-1.5rem)] min-w-0 wrap-anywhere font-medium text-foreground"
          dir="auto"
          title={title}
        >
          {title}
        </span>
        <span
          className="ms-auto flex flex-wrap items-center justify-end gap-x-2.5 gap-y-1 text-[12px] leading-4 tabular-nums text-muted-foreground"
          aria-live="polite"
        >
          <span>{all.length === 1 ? "1 agent" : `${count.format(all.length)} agents`}</span>
          {running > 0 && <span className="text-info">{count.format(running)} running</span>}
          {waiting > 0 && (
            <button
              type="button"
              className={summaryBtnVariants({ kind: "waiting" })}
              data-kind="waiting"
              aria-expanded={opened === "waiting"}
              aria-haspopup="dialog"
              onClick={() => setOpened((o) => (o === "waiting" ? null : "waiting"))}
            >
              {count.format(waiting)} needs you
              <Chevron />
            </button>
          )}
          {failed > 0 && (
            <button
              type="button"
              className={summaryBtnVariants({ kind: "failed" })}
              data-kind="failed"
              aria-expanded={opened === "failed"}
              aria-haspopup="dialog"
              onClick={() => setOpened((o) => (o === "failed" ? null : "failed"))}
            >
              {count.format(failed)} failed
              <Chevron />
            </button>
          )}
          <span className="min-w-11 text-right font-medium text-foreground">
            <span
              className={cn(running > 0 && LIVE_AMOUNT_CLASS)}
              data-live={running > 0 ? "" : undefined}
            >
              {formatCost(total)}
            </span>
          </span>
        </span>

        {opened && openList.length > 0 && (
          <div
            data-slot="agent-tree-pop"
            className="absolute top-[calc(100%+8px)] right-0 z-5 grid max-h-[min(440px,70vh)] w-[300px] max-w-full gap-1 overflow-y-auto overscroll-contain rounded-lg bg-popover p-1.5 shadow-[0_0_0_0.5px_var(--border),0_12px_28px_-10px_rgb(0_0_0/0.18),0_1px_2px_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:animation-duration-200 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
            role="dialog"
            aria-label={opened === "waiting" ? "Agents that need you" : "Agents that failed"}
            onKeyDown={(e) => e.key === "Escape" && setOpened(null)}
          >
            {openList.map((a, i) => (
              <div
                key={a.id}
                className="grid min-w-0 gap-1 rounded-[7px] p-2 not-first:rounded-t-none not-first:border-t-[0.5px] not-first:border-border"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className={treeStatusVariants({ status: a.status, iconOnly: true })}
                    data-status={a.status}
                  >
                    <StatusIcon status={a.status} />
                  </span>
                  <span
                    className="max-w-[calc(100%-1.5rem)] min-w-0 wrap-anywhere font-medium text-foreground"
                    dir="auto"
                  >
                    {a.name}
                  </span>
                  <span
                    className="min-w-0 flex-1 overflow-hidden text-[12px] whitespace-nowrap text-ellipsis text-muted-foreground"
                    dir="auto"
                  >
                    {a.task}
                  </span>
                </span>
                {(opened === "waiting" ? a.ask : a.error) && (
                  <span
                    className="wrap-anywhere ps-7 text-[12px] leading-4 text-muted-foreground"
                    dir="auto"
                  >
                    {opened === "waiting" ? a.ask : a.error}
                  </span>
                )}
                <span className="mt-1 flex justify-end gap-1.5">
                  <button
                    type="button"
                    className={actionBtnVariants({ intent: "secondary" })}
                    onClick={() => resolve(a, opened === "waiting" ? "reject" : "dismiss")}
                  >
                    {opened === "waiting" ? "Reject" : "Dismiss"}
                  </button>
                  <button
                    type="button"
                    className={actionBtnVariants({ intent: "primary" })}
                    autoFocus={i === 0}
                    onClick={() => resolve(a, opened === "waiting" ? "approve" : "retry")}
                  >
                    {opened === "waiting" ? "Approve" : "Retry"}
                  </button>
                </span>
              </div>
            ))}
          </div>
        )}
      </header>
      {top}

      <div
        className={
          beside
            ? "grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(14rem,0.45fr)]"
            : "min-w-0"
        }
      >
        <div
          ref={boxRef}
          data-slot="agent-tree-tree"
          className={cn(
            "relative grid",
            wide
              ? "justify-items-center"
              : "justify-items-stretch [container-type:inline-size] [--ui-agtc-step:min(var(--ui-agtc-indent,32px),max(12px,(100cqw-180px)/max(1,var(--ui-agtc-depth,1))))]",
          )}
          role="tree"
          aria-label={title}
          style={{ ["--ui-agtc-depth" as string]: depth }}
        >
          <svg
            className="pointer-events-none absolute top-0 left-0 block overflow-visible"
            width={size.w}
            height={size.h}
            aria-hidden="true"
          >
            {links.map((l) => {
              const isFresh = fresh.has(l.id) && l.leaving === undefined && !reduced();
              const isLeaving = l.leaving !== undefined;
              return (
                <g
                  key={l.id}
                  data-muted={l.muted ? "" : undefined}
                  data-fresh={isFresh ? "" : undefined}
                  data-leaving={isLeaving ? "" : undefined}
                >
                  <path
                    d={l.d}
                    pathLength={1}
                    className={cn(
                      "fill-none [stroke-width:1.5] [stroke-linecap:round] transition-[stroke] duration-[240ms] motion-reduce:transition-none",
                      l.muted
                        ? "stroke-foreground/15"
                        : "[stroke:color-mix(in_srgb,var(--info)_50%,var(--card))]",
                      isLeaving &&
                        "[stroke-dasharray:1_1] [stroke-dashoffset:0] motion-safe:[animation:stroke-draw_280ms_cubic-bezier(0.32,0.72,0.24,1)_forwards_reverse]",
                      isFresh &&
                        "[stroke-dasharray:1_1] [stroke-dashoffset:1] motion-safe:[animation:stroke-to-zero_420ms_cubic-bezier(0.32,0.72,0.24,1)_both] motion-reduce:[stroke-dashoffset:0]",
                    )}
                    style={{
                      animationDelay: `${isLeaving ? l.leaving : Math.max(0, l.enter - 160)}ms`,
                    }}
                  />
                </g>
              );
            })}
          </svg>

          <div
            data-slot="agent-tree-root"
            className={cn(
              "relative z-1",
              wide && shown.kids.length > 0 && "mr-[var(--ui-agtc-indent,32px)]",
            )}
            role="treeitem"
            aria-selected={selected === undefined ? undefined : selected === root.id}
            aria-expanded={root.children?.length ? !folded.includes(root.id) : undefined}
            aria-description={`${root.name}: ${STATUS[root.status]}`}
          >
            {card(shown, 0)}
          </div>
          {shown.kids.length > 0 && (
            <div
              data-slot="agent-tree-level"
              className={cn(
                "relative z-1 w-full",
                wide
                  ? "mt-10 flex items-start justify-center gap-2"
                  : "mt-3 grid justify-stretch gap-3 pl-[var(--ui-agtc-step)]",
              )}
              role="group"
            >
              {shown.kids.map((k) => hang(k, 1))}
            </div>
          )}

          <svg
            className="pointer-events-none absolute top-0 left-0 z-2 block overflow-visible"
            width={size.w}
            height={size.h}
            aria-hidden="true"
          >
            {[...dots].map(([key, d]) => (
              <circle
                key={key}
                cx={d.at[0]}
                cy={d.at[1]}
                r={3.25}
                className={cn(
                  "fill-card [stroke-width:1.5] transition-[stroke] duration-[240ms] motion-reduce:transition-none",
                  d.muted
                    ? "stroke-foreground/15"
                    : "[stroke:color-mix(in_srgb,var(--info)_50%,var(--card))]",
                  d.leaving !== undefined &&
                    "motion-safe:animate-out motion-safe:fade-out-0 motion-safe:animation-duration-[280ms] motion-safe:fill-mode-forwards",
                )}
                data-muted={d.muted ? "" : undefined}
                data-leaving={d.leaving !== undefined ? "" : undefined}
                style={d.leaving !== undefined ? { animationDelay: `${d.leaving}ms` } : undefined}
              />
            ))}
          </svg>
        </div>
        {beside && (
          <ExecutionTree
            root={beside}
            title={beside.name}
            selected={selected}
            onSelect={onSelect}
            onResolve={onResolve}
            now={nowProp}
            formatCost={formatCost}
          />
        )}
      </div>
    </div>
  );
}
