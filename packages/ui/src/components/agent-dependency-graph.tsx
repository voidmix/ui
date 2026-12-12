"use client";
import { useSchedule } from "../internal/use-schedule";

import { finiteNumber as num } from "../internal/values";
import { cva } from "class-variance-authority";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type GraphNodeKind = "agent" | "tool" | "user";
export type GraphNodeStatus = "idle" | "working" | "waiting" | "error" | "done";

export type GraphNode = {
  id: string;
  name: string;
  kind: GraphNodeKind;
  short?: string;
  icon?: ReactNode;
  detail?: string;
  status?: GraphNodeStatus;
  doing?: string;
  cost?: number;
  lead?: boolean;
};

export type GraphCall = {
  id: string;
  from: string;
  to: string;
  label?: string;
  status?: "pending" | "ok" | "error";
  at: number;
  ms?: number;
};

export type AgentDependencyGraphProps = {
  nodes: GraphNode[];
  calls?: GraphCall[];
  edges?: [string, string][];
  now?: number;
  heatWindow?: number;
  onSelect?: (node: GraphNode | null) => void;
  height?: number;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

const STATUS: Record<GraphNodeStatus, string> = {
  idle: "Idle",
  working: "Working",
  waiting: "Needs you",
  error: "Error",
  done: "Done",
};
const KIND: Record<GraphNodeKind, string> = { agent: "agent", tool: "tool", user: "you" };

const dollars = (n: number) => {
  const a = Math.abs(n);
  const s =
    a > 0 && a < 0.005
      ? "<$0.01"
      : `$${a < 10 ? a.toFixed(2) : Math.round(a).toLocaleString("en-US")}`;
  return n < 0 && s !== "$0.00" ? `-${s}` : s;
};
const pad = (n: number) => String(n).padStart(2, "0");
const took = (ms: number) => {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  const m = Math.floor(ms / 60000);
  if (m < 60) return `${m}m ${pad(Math.floor(ms / 1000) % 60)}s`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ${pad(m % 60)}m` : `${Math.floor(h / 24)}d ${h % 24}h`;
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w.match(/[\p{L}\p{N}]/u)?.[0] ?? "")
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const TAU = Math.PI * 2;

const circMean = (us: number[]) => {
  let s = 0;
  let c = 0;
  for (const u of us) {
    s += Math.sin(u * TAU);
    c += Math.cos(u * TAU);
  }
  return (((Math.atan2(s, c) / TAU) % 1) + 1) % 1;
};

type Pt = { x: number; y: number };
type Ring = 0 | 1 | 2;
type Spot = Pt & { ring: Ring };

const ellipse = (cx: number, cy: number, rx: number, ry: number) => {
  const N = 240;
  const cum = [0];
  let px = cx;
  let py = cy - ry;
  for (let i = 1; i <= N; i++) {
    const t = -Math.PI / 2 + (i / N) * TAU;
    const x = cx + rx * Math.cos(t);
    const y = cy + ry * Math.sin(t);
    cum.push(cum[i - 1] + Math.hypot(x - px, y - py));
    px = x;
    py = y;
  }
  const total = cum[N] || 1;
  return (u: number): Pt => {
    const goal = (((u % 1) + 1) % 1) * total;
    let i = 1;
    while (i < N && cum[i] < goal) i++;
    const f = (goal - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    const t = -Math.PI / 2 + ((i - 1 + f) / N) * TAU;
    return { x: cx + rx * Math.cos(t), y: cy + ry * Math.sin(t) };
  };
};

type Layout = {
  w: number;
  h: number;
  narrow: boolean;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  ix: number;
  iy: number;
  lead?: string;
  spots: Map<string, Spot>;
  size: Map<string, number>;
  pop: Map<string, number>;
  draw: Map<string, number>;
};

const SIZES = {
  wide: { lead: 56, agent: 46, tool: 34, user: 34 },
  narrow: { lead: 42, agent: 34, tool: 28, user: 28 },
};

const layOut = (nodes: GraphNode[], pairs: [string, string][], w: number, h: number): Layout => {
  const narrow = w < 520;
  const sz = narrow ? SIZES.narrow : SIZES.wide;
  const labelHalf = narrow ? 28 : 48;
  const toolR = sz.tool / 2;
  const padX = toolR + labelHalf;

  const padTop = toolR + (narrow ? 40 : 46);
  const padBottom = toolR + (narrow ? 40 : 46);
  const cx = w / 2;
  const rx = Math.max(40, w / 2 - padX);
  const ry = Math.max(40, (h - padTop - padBottom) / 2);
  const cy = padTop + ry;

  const ix = narrow ? 0.5 : 0.5;
  const iy = narrow ? 0.64 : 0.5;
  const outerAt = ellipse(cx, cy, rx, ry);
  const innerAt = ellipse(cx, cy, rx * ix, ry * iy);

  const agents = nodes.filter((n) => n.kind === "agent");
  const lead = (agents.find((a) => a.lead) ?? agents[0])?.id;
  const ring = agents.filter((a) => a.id !== lead);
  const outer = nodes.filter((n) => n.kind !== "agent");
  const spots = new Map<string, Spot>();
  const size = new Map<string, number>();
  const pop = new Map<string, number>();
  const draw = new Map<string, number>();

  if (lead) {
    spots.set(lead, { x: cx, y: cy, ring: 0 });
    pop.set(lead, 0);
    draw.set(lead, -1);
  }
  const uOf = new Map<string, number>();
  ring.forEach((a, i) => {
    const u = ring.length === 1 ? 0.5 : (i + 0.5) / ring.length;
    uOf.set(a.id, u);
    spots.set(a.id, { ...innerAt(u), ring: 1 });
    draw.set(a.id, 140 + i * 90);
    pop.set(a.id, 140 + i * 90 + 260);
  });

  const neighbours = new Map<string, string[]>();
  for (const [a, b] of pairs) {
    neighbours.set(a, [...(neighbours.get(a) ?? []), b]);
    neighbours.set(b, [...(neighbours.get(b) ?? []), a]);
  }
  const prefs = outer.map((n, i) => {
    const us = (neighbours.get(n.id) ?? [])
      .map((id) => uOf.get(id))
      .filter((u): u is number => u !== undefined);
    const pref = us.length
      ? circMean(us)
      : n.kind === "user"
        ? 0
        : (i + 0.5) / Math.max(1, outer.length);
    return { id: n.id, pref, i };
  });
  prefs.sort((a, b) => a.pref - b.pref || a.i - b.i);
  const m = prefs.length;
  if (m) {
    const offset = circMean(prefs.map((p, i) => p.pref - i / m));
    prefs.forEach((p, i) => {
      const u = offset + i / m;
      spots.set(p.id, { ...outerAt(u), ring: 2 });
    });

    [...prefs]
      .sort((a, b) => ((offset + prefs.indexOf(a) / m) % 1) - ((offset + prefs.indexOf(b) / m) % 1))
      .forEach((p, i) => {
        draw.set(p.id, 620 + i * 70);
        pop.set(p.id, 620 + i * 70 + 260);
      });
  }
  for (const n of nodes) size.set(n.id, n.id === lead ? sz.lead : sz[n.kind]);
  const snap = Math.min(96, w * 0.12);
  const room = narrow ? { x: 64, y: 76 } : { x: 96, y: 84 };

  const free = (id: string, p: Pt) =>
    [...spots].every(
      ([o, q]) =>
        o === id || Math.abs(q.x - p.x) > room.x * 0.8 || Math.abs(q.y - p.y) > room.y * 0.8,
    );
  for (const n of outer) {
    const at = spots.get(n.id);
    if (!at || free(n.id, at)) continue;
    const out = Math.atan2(at.y - cy, at.x - cx);
    search: for (let r = 8; r <= 120; r += 8)
      for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
        const p = { x: at.x + Math.cos(out + turn) * r, y: at.y + Math.sin(out + turn) * r };
        if (p.x < padX || p.x > w - padX || p.y < padTop || p.y > h - padBottom || !free(n.id, p))
          continue;
        at.x = p.x;
        at.y = p.y;
        break search;
      }
  }

  for (const n of outer) {
    const at = spots.get(n.id);
    const near = (neighbours.get(n.id) ?? []).map((id) => spots.get(id));
    const ag = near.find((p) => p?.ring === 1) ?? near.find((p) => p?.ring === 0);
    if (!at || !ag) continue;

    const clear = (p: Pt) =>
      [...spots].every(
        ([id, q]) => id === n.id || Math.abs(q.x - p.x) > room.x || Math.abs(q.y - p.y) > room.y,
      );

    const dx = Math.abs(at.x - ag.x);
    const dy = Math.abs(at.y - ag.y);
    if (dx < 8 || (dx < snap && clear({ x: ag.x, y: at.y }))) at.x = ag.x;
    else if (dy < 8 || (dy < snap && clear({ x: at.x, y: ag.y }))) at.y = ag.y;
  }
  return { w, h, narrow, cx, cy, rx, ry, ix, iy, lead, spots, size, pop, draw };
};

const f1 = (n: number) => Math.round(n * 10) / 10;

type Route = { d: string; at: (t: number) => Pt };

const CORNER = 8;
const squareRoute = (a: Pt, b: Pt, first: "vh" | "hv"): Route => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const r = Math.min(CORNER, Math.abs(dx), Math.abs(dy));
  if (Math.abs(dx) < 1 || Math.abs(dy) < 1 || r < 0.5) {
    const d = `M${f1(a.x)} ${f1(a.y)}L${f1(b.x)} ${f1(b.y)}`;
    return { d, at: (t) => ({ x: a.x + dx * t, y: a.y + dy * t }) };
  }
  const sx = Math.sign(dx);
  const sy = Math.sign(dy);
  const c: Pt = first === "vh" ? { x: a.x, y: b.y } : { x: b.x, y: a.y };
  const p1: Pt = first === "vh" ? { x: c.x, y: c.y - sy * r } : { x: c.x - sx * r, y: c.y };
  const p2: Pt = first === "vh" ? { x: c.x + sx * r, y: c.y } : { x: c.x, y: c.y + sy * r };
  const d = `M${f1(a.x)} ${f1(a.y)}L${f1(p1.x)} ${f1(p1.y)}Q${f1(c.x)} ${f1(c.y)} ${f1(p2.x)} ${f1(p2.y)}L${f1(b.x)} ${f1(b.y)}`;

  const pts: Pt[] = [a, p1];
  for (let i = 1; i <= 6; i++) {
    const t = i / 6;
    const u = 1 - t;
    pts.push({
      x: u * u * p1.x + 2 * u * t * c.x + t * t * p2.x,
      y: u * u * p1.y + 2 * u * t * c.y + t * t * p2.y,
    });
  }
  pts.push(b);
  const cum = [0];
  for (let i = 1; i < pts.length; i++)
    cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const total = cum[cum.length - 1] || 1;
  return {
    d,
    at: (t) => {
      const goal = clamp(t, 0, 1) * total;
      let i = 1;
      while (i < pts.length - 1 && cum[i] < goal) i++;
      const f = (goal - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
      return {
        x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f,
        y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f,
      };
    },
  };
};
type Side = "top" | "bottom" | "left" | "right";
type Turn = "vh" | "hv" | "v" | "h";

const squareLinks = (
  keys: string[],
  at: Map<string, Spot>,
  size: Map<string, number>,
  c: Pt,
  gap: number,
): Map<string, Route> => {
  type Plan = { key: string; p: Spot; q: Spot; turn: Turn; op: number; oq: number };
  type Port = { plan: Plan; end: "p" | "q"; order: number };
  const plans: Plan[] = [];
  const ports = new Map<string, Port[]>();
  const hits = (pts: Pt[], skip: string[]) => {
    let n = 0;
    for (const [id, s] of at) {
      if (skip.includes(id)) continue;
      const r = (size.get(id) ?? 34) / 2 + 6;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        if (
          Math.min(a.x, b.x) - r < s.x &&
          s.x < Math.max(a.x, b.x) + r &&
          Math.min(a.y, b.y) - r < s.y &&
          s.y < Math.max(a.y, b.y) + r
        )
          n++;
      }
    }
    return n;
  };
  const addPort = (id: string, side: Side, port: Port) => {
    const k = `${id}:${side}`;
    ports.set(k, [...(ports.get(k) ?? []), port]);
  };
  for (const key of keys) {
    const [a, b] = key.split("|");
    const sa = at.get(a);
    const sb = at.get(b);
    if (!sa || !sb) continue;
    const inner = sa.ring < sb.ring || (sa.ring === sb.ring && a < b);
    const [pid, qid] = inner ? [a, b] : [b, a];
    const p = inner ? sa : sb;
    const q = inner ? sb : sa;
    let turn: Turn;
    if (Math.abs(q.x - p.x) < 1) turn = "v";
    else if (Math.abs(q.y - p.y) < 1) turn = "h";
    else {
      const out = Math.sign(q.x - p.x) === Math.sign(p.x - c.x) || Math.abs(p.x - c.x) < 1;
      const pref: Turn = p.ring === 0 ? "vh" : p.ring === q.ring || out ? "hv" : "vh";
      const other: Turn = pref === "vh" ? "hv" : "vh";
      const via = (t: Turn) => [p, t === "vh" ? { x: p.x, y: q.y } : { x: q.x, y: p.y }, q];
      turn = hits(via(pref), [pid, qid]) > hits(via(other), [pid, qid]) ? other : pref;
    }
    const plan: Plan = { key, p, q, turn, op: 0, oq: 0 };
    plans.push(plan);

    const pUp = turn === "v" || turn === "vh";
    const qUp = turn === "v" || turn === "hv";
    const first = pUp ? Math.abs(q.y - p.y) : Math.abs(q.x - p.x);
    const second = pUp ? Math.abs(q.x - p.x) : Math.abs(q.y - p.y);
    const pDir =
      turn === "v" || turn === "h" ? 0 : pUp ? Math.sign(q.x - p.x) : Math.sign(q.y - p.y);
    const qDir =
      turn === "v" || turn === "h" ? 0 : qUp ? Math.sign(p.x - q.x) : Math.sign(p.y - q.y);
    addPort(pid, pUp ? (q.y > p.y ? "bottom" : "top") : q.x > p.x ? "right" : "left", {
      plan,
      end: "p",
      order: pDir * (1e5 - first),
    });
    addPort(qid, qUp ? (p.y > q.y ? "bottom" : "top") : p.x > q.x ? "right" : "left", {
      plan,
      end: "q",
      order: qDir * (1e5 - second),
    });
  }
  for (const [k, list] of ports) {
    if (list.length < 2) continue;
    const d = size.get(k.slice(0, k.lastIndexOf(":"))) ?? 34;
    const g = Math.min(gap, (d * 0.6) / (list.length - 1));
    list.sort((x, y) => x.order - y.order);
    list.forEach((pt, i) => {
      const o = (i - (list.length - 1) / 2) * g;
      if (pt.end === "p") pt.plan.op = o;
      else pt.plan.oq = o;
    });
  }
  const routes = new Map<string, Route>();
  for (const { key, p, q, turn, op, oq } of plans) {
    if (turn === "v") {
      const x = p.x + (op || oq);
      routes.set(key, squareRoute({ x, y: p.y }, { x, y: q.y }, "vh"));
    } else if (turn === "h") {
      const y = p.y + (op || oq);
      routes.set(key, squareRoute({ x: p.x, y }, { x: q.x, y }, "hv"));
    } else if (turn === "vh")
      routes.set(key, squareRoute({ x: p.x + op, y: p.y }, { x: q.x, y: q.y + oq }, "vh"));
    else routes.set(key, squareRoute({ x: p.x, y: p.y + op }, { x: q.x + oq, y: q.y }, "hv"));
  }
  return routes;
};
const easeInOut = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

const chipVariants = cva(
  "inline-flex items-center gap-1 h-[22px] -my-0.5 ps-[5px] pe-[7px] border-0 rounded-[5px] font-sans text-[12px] font-medium whitespace-nowrap cursor-pointer [-webkit-tap-highlight-color:transparent] transition-[filter] duration-[160ms] hover:saturate-[1.3] hover:brightness-[0.97] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:duration-[320ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText] [&>svg]:size-[13px]",
  {
    variants: {
      kind: {
        waiting: "bg-warning-soft text-warning",
        error: "bg-destructive-soft text-destructive",
      },
    },
  },
);

const pillVariants = cva(
  "flex-none h-[18px] px-1.5 rounded-[4px] text-[11px] font-medium leading-[18px] whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      status: {
        idle: "bg-muted text-muted-foreground",
        working: "bg-info-soft text-info",
        waiting: "bg-warning-soft text-warning",
        error: "bg-destructive-soft text-destructive",
        done: "bg-success-soft text-success",
      },
    },
    defaultVariants: {
      status: "idle",
    },
  },
);

const badgeVariants = cva(
  "pointer-events-none absolute top-[calc(var(--d)/-2-6px)] left-[calc(var(--d)/2-9px)] grid place-items-center size-3.5 rounded-full shadow-[0_0_0_2px_var(--card)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-50 motion-safe:duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText] [&>svg]:size-2.5",
  {
    variants: {
      status: {
        waiting: "bg-warning text-warning-foreground",
        error: "bg-destructive text-destructive-foreground",
        done: "bg-[color-mix(in_srgb,var(--success)_18%,var(--card))] text-success",
      },
    },
  },
);

const GraphMark = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M8 8.4 3.2 4M8 8.4l5-4.2M8 8.4l4.4 4"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      opacity="0.5"
    />
    <circle cx="8" cy="8.4" r="2.4" fill="currentColor" />
    <circle cx="3.2" cy="4" r="1.6" fill="currentColor" />
    <circle cx="13" cy="4.2" r="1.6" fill="currentColor" />
    <circle cx="12.4" cy="12.4" r="1.6" fill="currentColor" />
  </svg>
);

const UserIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M6.57757 15.4816C5.1628 16.324 1.45336 18.0441 3.71266 20.1966C4.81631 21.248 6.04549 22 7.59087 22H16.4091C17.9545 22 19.1837 21.248 20.2873 20.1966C22.5466 18.0441 18.8372 16.324 17.4224 15.4816C14.1048 13.5061 9.89519 13.5061 6.57757 15.4816Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M16.5 6.5C16.5 8.98528 14.4853 11 12 11C9.51472 11 7.5 8.98528 7.5 6.5C7.5 4.01472 9.51472 2 12 2C14.4853 2 16.5 4.01472 16.5 6.5Z"
      stroke="currentColor"
      strokeWidth="1.8"
    />
  </svg>
);
const CloseIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M19 5L5 19M5 5L19 19"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
const OutIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M20 12L4 12"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M15 17C15 17 20 13.3176 20 12C20 10.6824 15 7 15 7"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
const InIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M4 12L20 12"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M9 17C9 17 4 13.3176 4 12C4 10.6824 9 7 9 7"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
const CheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M5 14L8.5 17.5L19 6.5"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="3"
    />
  </svg>
);
const AlertIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M12 7V13"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="3"
    />
    <path
      d="M12 17.5V17.6"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="3.4"
    />
  </svg>
);
const ClockIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M12 6.5V12L15 14.5"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.8"
    />
  </svg>
);
const Spinner = () => (
  <svg
    className="motion-safe:animate-[spin_900ms_linear_infinite]"
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
    <path
      d="M12 3.5A8.5 8.5 0 0 1 20.5 12"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2.5"
    />
  </svg>
);

type Body = { x: number; y: number; vx: number; vy: number };
type Pulse = {
  call: string;
  from: string;
  to: string;
  kind: "req" | "res" | "err" | "ask" | "askres";
  start: number;
  dur: number;
  then?: "ok" | "error";
  el?: SVGGElement;
  live?: boolean;
};
type Ripple = {
  node: string;
  kind: Pulse["kind"];
  start: number;
  el?: SVGCircleElement | SVGRectElement;
};
type Flash = { el: Element; attr: string; until: number };

const SVGNS = "http://www.w3.org/2000/svg";
const EXIT = 420;
const RIPPLE = 720;

const pulseColor = (kind: Pulse["kind"]) =>
  kind === "res"
    ? "var(--success)"
    : kind === "ask" || kind === "askres"
      ? "var(--warning)"
      : kind === "err"
        ? "var(--destructive)"
        : "var(--info)";

export function AgentDependencyGraph({
  nodes,
  calls = [],
  edges = [],
  now: nowProp,
  heatWindow = 20000,
  onSelect,
  height,
  formatCost = dollars,
  title = "Agent graph",
  className,
}: AgentDependencyGraphProps) {
  const schedule = useSchedule();

  const stageRef = useRef<HTMLDivElement>(null);
  const pulseRef = useRef<SVGGElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const cardId = useId();
  const svgId = cardId.replace(/[^a-zA-Z0-9_-]/g, "");
  const [w, setW] = useState(0);
  const [reduced, setReduced] = useState(false);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    setW(el.offsetWidth);
    const ro = new ResizeObserver(() => setW(el.offsetWidth));
    ro.observe(el);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onMq = () => setReduced(mq.matches);
    mq.addEventListener("change", onMq);
    return () => {
      ro.disconnect();
      mq.removeEventListener("change", onMq);
    };
  }, []);

  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (nowProp !== undefined) return;
    const t = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [nowProp]);
  const now = nowProp ?? tick;

  const prevNodes = useRef(new Map<string, GraphNode>());
  const [ghosts, setGhosts] = useState<GraphNode[]>([]);
  const ids = new Set(nodes.map((n) => n.id));
  const leaving = ghosts.filter((g) => !ids.has(g.id));
  const leavingIds = new Set(leaving.map((g) => g.id));
  useLayoutEffect(() => {
    const prev = prevNodes.current;
    const gone = [...prev.values()].filter((n) => !ids.has(n.id));
    prevNodes.current = new Map(nodes.map((n) => [n.id, n]));
    if (!gone.length) return;
    const goneIds = new Set(gone.map((g) => g.id));
    setGhosts((gs) => [...gs.filter((g) => !goneIds.has(g.id)), ...gone]);
    schedule.delay(() => setGhosts((gs) => gs.filter((g) => !goneIds.has(g.id))), EXIT + 40);
  });
  const shownNodes = [...nodes, ...leaving];
  const byId = new Map(shownNodes.map((n) => [n.id, n]));

  const pairMap = new Map<string, [string, string]>();
  const addPair = (a: string, b: string) => {
    if (a === b || !byId.has(a) || !byId.has(b)) return;
    const k = pairKey(a, b);
    if (!pairMap.has(k)) pairMap.set(k, a < b ? [a, b] : [b, a]);
  };
  edges.forEach(([a, b]) => addPair(a, b));
  calls.forEach((c) => Number.isFinite(c.at) && addPair(c.from, c.to));
  const pairs = [...pairMap.entries()];

  const h =
    height ??
    (w < 520 ? Math.round(clamp(w * 1.7, 380, 640)) : Math.round(clamp(w * 0.6, 360, 520))) + 32;
  const shapeKey = JSON.stringify([
    w,
    h,
    nodes.map((n) => [n.id, n.kind, n.lead ? 1 : 0]),
    pairs.filter(([, [a, b]]) => ids.has(a) && ids.has(b)).map(([k]) => k),
  ]);
  const layout = useMemo(
    () =>
      layOut(
        nodes,
        pairs.filter(([, [a, b]]) => ids.has(a) && ids.has(b)).map(([, p]) => p),
        w,
        h,
      ),
    [shapeKey],
  );

  const heat = new Map<string, { n: number; last: number }>();
  let perMinute = 0;

  const valid = calls.filter(
    (c) => c.from !== c.to && byId.has(c.from) && byId.has(c.to) && Number.isFinite(c.at),
  );
  const recentOf = new Map<string, GraphCall[]>();
  const minuteCount = new Map<string, number>();
  const minuteOut = new Map<string, Map<string, number>>();
  for (const c of valid) {
    if (c.at > now) continue;
    for (const id of [c.from, c.to]) {
      const list = recentOf.get(id) ?? [];
      list.push(c);
      if (list.length > 4) list.shift();
      recentOf.set(id, list);
      if (c.at > now - 60000) minuteCount.set(id, (minuteCount.get(id) ?? 0) + 1);
    }
    if (c.at > now - 60000) {
      const out = minuteOut.get(c.from) ?? new Map<string, number>();
      out.set(c.to, (out.get(c.to) ?? 0) + 1);
      minuteOut.set(c.from, out);
    }
    if (c.at > now - 60000) perMinute++;
    const k = pairKey(c.from, c.to);
    const e = heat.get(k) ?? { n: 0, last: 0 };
    if (c.at > now - heatWindow) e.n++;
    e.last = Math.max(e.last, c.at);
    heat.set(k, e);
  }

  const [hover, setHover] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const openNode = open ? byId.get(open) : undefined;
  const focusId = hover ?? (openNode ? open : null);
  const near = new Set<string>();
  if (focusId) {
    near.add(focusId);
    for (const [, [a, b]] of pairs) {
      if (a === focusId) near.add(b);
      if (b === focusId) near.add(a);
    }
  }
  const select = (id: string | null) => {
    setOpen(id);
    onSelect?.(id ? (byId.get(id) ?? null) : null);
  };
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      const t = getEventTarget(e) as Element;
      if (cardRef.current?.contains(t) || t.closest?.("[data-agg-node]")) return;
      select(null);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  });
  useEffect(() => {
    if (open && !byId.has(open)) setOpen(null);
  });

  const nodeEls = useRef(new Map<string, HTMLDivElement>());
  const edgeEls = useRef(new Map<string, SVGPathElement>());
  const eng = useRef({
    bodies: new Map<string, Body>(),
    drawn: new Map<string, Spot>(),
    rings: new Map<string, Ring>(),
    pulses: [] as Pulse[],
    seq: 0,
    ripples: [] as Ripple[],
    flashes: [] as Flash[],
    arrived: new Set<string>(),
    live: new Map<string, number>(),
    readyAt: 0,
    routes: new Map<string, Route>(),
    routeSig: "",
  });
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const pairsRef = useRef(pairs);
  pairsRef.current = pairs;
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  for (const [id, s] of layout.spots) eng.current.rings.set(id, s.ring);

  const step = (t: number, dt: number) => {
    const E = eng.current;
    const L = layoutRef.current;
    if (!L.w) return;
    if (!E.readyAt) E.readyAt = t;
    const still = reducedRef.current;
    const w0 = 7;
    for (const [id, el] of nodeEls.current) {
      const target = L.spots.get(id);
      let b = E.bodies.get(id);
      if (!b) {
        let from: Pt | undefined = target;
        if (t - E.readyAt > 200 && !still) {
          for (const [, [p, q]] of pairsRef.current) {
            const other = p === id ? q : q === id ? p : null;
            const at = other ? E.drawn.get(other) : undefined;
            if (at) {
              from = at;
              break;
            }
          }
        }
        if (!from) continue;
        b = { x: from.x, y: from.y, vx: 0, vy: 0 };
        E.bodies.set(id, b);
      }
      if (target) {
        if (still) {
          b.x = target.x;
          b.y = target.y;
          b.vx = b.vy = 0;
        } else if (dt > 0) {
          b.vx += (w0 * w0 * (target.x - b.x) - 2 * w0 * b.vx) * dt;
          b.vy += (w0 * w0 * (target.y - b.y) - 2 * w0 * b.vy) * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
        }
      }
      const x = b.x;
      const y = b.y;
      E.drawn.set(id, { x, y, ring: E.rings.get(id) ?? 2 });
      el.style.transform = `translate3d(${f1(x)}px, ${f1(y)}px, 0)`;
    }
    for (const id of [...E.bodies.keys()])
      if (!nodeEls.current.has(id)) (E.bodies.delete(id), E.drawn.delete(id));

    const c = { x: L.cx, y: L.cy };

    const keys = [...edgeEls.current.keys()];
    let sig = `${L.w}:${L.h}:${keys.join(",")}`;
    for (const [id, p] of E.drawn) sig += `|${id}:${f1(p.x)},${f1(p.y)}`;
    if (sig !== E.routeSig) {
      E.routeSig = sig;
      E.routes = squareLinks(keys, E.drawn, L.size, c, L.narrow ? 6 : 8);
      for (const [key, el] of edgeEls.current) {
        const bz = E.routes.get(key);
        if (bz) el.setAttribute("d", bz.d);
      }
    }
    const routes = E.routes;
    const curve = (a: string, b: string): Route | null => routes.get(pairKey(a, b)) ?? null;

    const layer = pulseRef.current;
    const keep: Pulse[] = [];
    for (const p of E.pulses) {
      const pa = E.drawn.get(p.from);
      const pb = E.drawn.get(p.to);
      const k = pairKey(p.from, p.to);
      const edge = edgeEls.current.get(k);
      if (!pa || !pb || !layer || !edge) {
        p.el?.remove();
        if (p.live) unlive(k);
        continue;
      }
      if (!p.dur) p.dur = clamp((Math.hypot(pb.x - pa.x, pb.y - pa.y) * 1.15) / 0.3, 520, 1200);
      const prog = (t - p.start) / p.dur;
      if (prog < 0) {
        keep.push(p);
        continue;
      }
      if (!p.el) {
        const color = pulseColor(p.kind);
        const g = document.createElementNS(SVGNS, "g");
        g.setAttribute("data-slot", "agent-graph-pulse");
        g.setAttribute("data-kind", p.kind);
        const grad = document.createElementNS(SVGNS, "linearGradient");
        grad.id = `${svgId}-s${++E.seq}`;
        grad.setAttribute("gradientUnits", "userSpaceOnUse");
        for (const [offset, opacity] of [
          ["0", "0"],
          ["1", "1"],
        ]) {
          const stop = document.createElementNS(SVGNS, "stop");
          stop.setAttribute("offset", offset);
          stop.setAttribute("stop-opacity", opacity);
          stop.style.stopColor = color;
          grad.appendChild(stop);
        }
        const glow = document.createElementNS(SVGNS, "path");
        glow.setAttribute("fill", "none");
        glow.setAttribute("stroke-width", "4");
        glow.setAttribute("stroke-linecap", "round");
        glow.setAttribute("opacity", "0.2");
        glow.setAttribute("stroke", `url(#${grad.id})`);
        glow.setAttribute("filter", `url(#${svgId}-blur)`);
        const line = document.createElementNS(SVGNS, "path");
        line.setAttribute("fill", "none");
        line.setAttribute("stroke-width", "2");
        line.setAttribute("stroke-linecap", "round");
        line.setAttribute("stroke", `url(#${grad.id})`);
        g.append(grad, glow, line);
        layer.appendChild(g);
        p.el = g;
        p.live = true;
        E.live.set(k, (E.live.get(k) ?? 0) + 1);
        edge.setAttribute("data-live", "");
      }
      if (prog >= 1) {
        p.el.remove();
        unlive(k);
        arrive(p, t);
        continue;
      }
      const bz = curve(p.from, p.to)!;
      const fwd = pa.ring < pb.ring || (pa.ring === pb.ring && p.from < p.to);
      const e = easeInOut(prog);
      const span = Math.min(0.3, 36 / (Math.hypot(pb.x - pa.x, pb.y - pa.y) * 1.15 || 1));
      const head = e * (1 + span);
      const tail = Math.max(0, head - span);
      const front = Math.min(1, head);
      const pts: Pt[] = [];
      for (let i = 0; i <= 16; i++) {
        const q = tail + ((front - tail) * i) / 16;
        pts.push(bz.at(fwd ? q : 1 - q));
      }
      const [grad, glow, line] = p.el.children as unknown as [
        SVGLinearGradientElement,
        SVGPathElement,
        SVGPathElement,
      ];
      const d = "M" + pts.map((pt) => `${f1(pt.x)} ${f1(pt.y)}`).join("L");
      line.setAttribute("d", d);
      glow.setAttribute("d", d);
      grad.setAttribute("x1", String(f1(pts[0].x)));
      grad.setAttribute("y1", String(f1(pts[0].y)));
      grad.setAttribute("x2", String(f1(pts[16].x)));
      grad.setAttribute("y2", String(f1(pts[16].y)));
      p.el.style.opacity = String(Math.min(1, prog * 7, (1 - prog) * 4));
      keep.push(p);
    }
    E.pulses = keep;

    const rip: Ripple[] = [];
    for (const r of E.ripples) {
      const at = E.drawn.get(r.node);
      const prog = (t - r.start) / RIPPLE;
      if (!at || prog >= 1 || !layer) {
        r.el?.remove();
        continue;
      }
      if (!r.el) {
        r.el = document.createElementNS(SVGNS, "rect");
        r.el.setAttribute("data-slot", "agent-graph-ripple");
        r.el.setAttribute("data-kind", r.kind);
        r.el.setAttribute("fill", "none");
        r.el.setAttribute("stroke", pulseColor(r.kind));
        r.el.setAttribute("stroke-width", r.kind === "err" ? "1.5" : "1");
        layer.appendChild(r.el);
      }
      const R = (L.size.get(r.node) ?? 34) / 2;
      const e = easeOut(prog);
      r.el.setAttribute("cx", String(f1(at.x)));
      r.el.setAttribute("cy", String(f1(at.y)));
      const rr = R + 1 + e * (L.narrow ? 9 : 13);
      r.el.setAttribute("r", String(f1(rr)));
      if (r.el.tagName === "rect") {
        r.el.setAttribute("x", String(f1(at.x - rr)));
        r.el.setAttribute("y", String(f1(at.y - rr)));
        r.el.setAttribute("width", String(f1(rr * 2)));
        r.el.setAttribute("height", String(f1(rr * 2)));
        r.el.setAttribute("rx", String(f1(R * 0.5 + 1 + e * 4)));
      }
      r.el.style.opacity = String(0.55 * (1 - e));
      rip.push(r);
    }
    E.ripples = rip;

    E.flashes = E.flashes.filter((f) => {
      if (t < f.until) return true;
      f.el.removeAttribute(f.attr);
      return false;
    });
  };

  const unlive = (k: string) => {
    const E = eng.current;
    const n = (E.live.get(k) ?? 1) - 1;
    if (n > 0) E.live.set(k, n);
    else {
      E.live.delete(k);
      edgeEls.current.get(k)?.removeAttribute("data-live");
    }
  };
  const flash = (el: Element | undefined, attr: string, until: number) => {
    if (!el) return;
    el.setAttribute(attr, "");
    eng.current.flashes.push({ el, attr, until });
  };
  const arrive = (p: Pulse, t: number) => {
    const E = eng.current;
    E.ripples.push({ node: p.to, kind: p.kind, start: t });
    if (p.kind === "err") {
      flash(edgeEls.current.get(pairKey(p.from, p.to)), "data-error", t + 1500);
    }
    if (p.kind === "req" || p.kind === "ask") {
      if (p.then) answer(p.call, p.to, p.from, p.then, t + 90);
      else {
        E.arrived.add(p.call);
        if (E.arrived.size > 400) E.arrived.delete(E.arrived.values().next().value as string);
      }
    }
  };

  const answer = (
    call: string,
    from: string,
    to: string,
    status: "ok" | "error",
    start: number,
  ) => {
    const user = byIdRef.current.get(from)?.kind === "user";
    eng.current.pulses.push({
      call,
      from,
      to,
      kind: status === "error" ? "err" : user ? "askres" : "res",
      start,
      dur: 0,
    });
  };
  const byIdRef = useRef(byId);
  byIdRef.current = byId;

  const stepRef = useRef(step);
  stepRef.current = step;

  useEffect(() => {
    if (reduced) return;
    let raf = 0;
    let last = performance.now();
    let visible = true;
    const loop = (t: number) => {
      const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
      last = t;
      stepRef.current(t, dt);
      raf = visible && !document.hidden ? requestAnimationFrame(loop) : 0;
    };
    const wake = () => {
      if (raf || !visible || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      wake();
    });
    if (stageRef.current) io.observe(stageRef.current);
    document.addEventListener("visibilitychange", wake);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", wake);
    };
  }, [reduced]);

  useLayoutEffect(() => {
    stepRef.current(performance.now(), 0);
  });

  const seen = useRef<Map<string, string> | null>(null);
  useLayoutEffect(() => {
    const first = seen.current === null;
    if (first) seen.current = new Map();
    const s = seen.current!;
    const t = performance.now();
    const E = eng.current;
    for (const c of valid) {
      const st = c.status ?? "ok";
      const prev = s.get(c.id);
      if (prev === st || (!first && c.at > now + 1)) continue;
      s.set(c.id, st);

      if (first || (prev === undefined && c.at < now - 4000)) continue;
      const k = pairKey(c.from, c.to);
      if (reduced) {
        const el = edgeEls.current.get(k);
        flash(el, "data-live", t + 900);
        if (st === "error") flash(el, "data-error", t + 1500);
        schedule.delay(() => stepRef.current(performance.now(), 0), 1600);
        continue;
      }
      if (prev === undefined) {
        const toUser = byId.get(c.to)?.kind === "user";
        E.pulses.push({
          call: c.id,
          from: c.from,
          to: c.to,
          kind: toUser ? "ask" : "req",
          start: t,
          dur: 0,
          then: st === "pending" ? undefined : (st as "ok" | "error"),
        });
      } else {
        const out = E.pulses.find((p) => p.call === c.id && (p.kind === "req" || p.kind === "ask"));
        if (out) out.then = st as "ok" | "error";
        else answer(c.id, c.to, c.from, st as "ok" | "error", t);
      }
    }
    if (s.size > calls.length * 2 + 100) {
      const live = new Set(calls.map((c) => c.id));
      for (const k of [...s.keys()]) if (!live.has(k)) s.delete(k);
    }
  }, [calls]);

  useLayoutEffect(() => {
    const el = cardRef.current;
    const at = open ? layout.spots.get(open) : undefined;
    if (!el || !at || layout.narrow) return;
    const R = (layout.size.get(open!) ?? 40) / 2;
    const cw = el.offsetWidth;
    const ch = el.offsetHeight;
    const right = at.x < layout.w / 2;
    el.style.left = `${clamp(right ? at.x + R + 18 : at.x - R - 18 - cw, 8, layout.w - cw - 8)}px`;
    el.style.top = `${clamp(at.y - ch / 2, 8, layout.h - ch - 8)}px`;
  });

  const agents = nodes.filter((n) => n.kind === "agent");
  const tools = nodes.filter((n) => n.kind === "tool");
  const total = nodes.reduce((sum, n) => sum + (num(n.cost) ?? 0), 0);
  const waiting = nodes.filter((n) => n.status === "waiting");
  const failed = nodes.filter((n) => n.status === "error");

  const delays = useRef(new Map<string, number>());
  const drawn = useRef(false);
  if (w > 0) {
    for (const n of shownNodes)
      if (!delays.current.has(n.id))
        delays.current.set(n.id, drawn.current ? 0 : (layout.pop.get(n.id) ?? 0));
    for (const [k, [a, b]] of pairs)
      if (!delays.current.has(k))
        delays.current.set(
          k,
          drawn.current ? 0 : Math.max(layout.draw.get(a) ?? 0, layout.draw.get(b) ?? 0),
        );
    for (const k of [...delays.current.keys()])
      if (!byId.has(k) && !pairMap.has(k)) delays.current.delete(k);
  }
  useEffect(() => {
    if (w) drawn.current = true;
  }, [w]);

  const callsOf = (id: string) => [...(recentOf.get(id) ?? [])].reverse();
  const minuteOf = (id: string) => minuteCount.get(id) ?? 0;

  const node = (n: GraphNode) => {
    const D = layout.size.get(n.id) ?? 34;
    const gone = leavingIds.has(n.id);
    const isLead = n.id === layout.lead;
    const narrow = layout.narrow;
    const label = narrow ? (n.short ?? n.name) : n.name;
    const status = n.status ?? "idle";
    const isDim = !!(focusId && !near.has(n.id));
    const isOpen = open === n.id;

    const line =
      n.kind !== "agent" || narrow
        ? undefined
        : status === "waiting" || status === "error"
          ? STATUS[status]
          : n.detail;
    const delay = delays.current.get(n.id) ?? 0;
    const count = minuteOf(n.id);
    const spot = layout.spots.get(n.id);

    const above =
      !!spot &&
      (n.kind !== "agent"
        ? spot.y < layout.cy - layout.ry * 0.45
        : narrow && spot.ring === 1 && spot.y < layout.cy);
    const isAlert = status === "waiting" || status === "error";
    return (
      <div
        key={n.id}
        data-slot="agent-graph-node"
        className={cn(
          "absolute top-0 left-0 size-0 will-change-transform transition-opacity duration-[320ms] motion-reduce:transition-none [--aggc-r:calc(var(--d)*0.27)]",
          isDim && "opacity-30",
        )}
        data-kind={n.kind}
        data-lead={isLead ? "" : undefined}
        data-status={status}
        data-leaving={gone ? "" : undefined}
        data-dim={isDim ? "" : undefined}
        data-open={isOpen ? "" : undefined}
        style={
          {
            ["--d" as string]: `${D}px`,
            zIndex: isOpen || hover === n.id ? 3 : isLead ? 2 : 1,
          } as CSSProperties
        }
        ref={(el) => {
          if (el) nodeEls.current.set(n.id, el);
          else nodeEls.current.delete(n.id);
        }}
      >
        <div
          className={cn(
            "absolute top-0 left-0 origin-top-left",
            gone
              ? "motion-safe:animate-out motion-safe:fade-out-0 motion-safe:zoom-out-50 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-forwards"
              : "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-50 motion-safe:duration-[560ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
          )}
          style={{ animationDelay: gone ? undefined : `${delay}ms` }}
        >
          <span
            data-slot="agent-graph-ring"
            className={cn(
              "absolute top-[calc(var(--d)/-2)] left-[calc(var(--d)/-2)] size-[var(--d)] rounded-[var(--aggc-r)] transition-opacity duration-400 motion-reduce:transition-none",
              status === "working"
                ? cn(
                    "opacity-100 motion-safe:animate-[pulse-soft_2600ms_ease-in-out_infinite]",
                    narrow
                      ? "shadow-[0_0_0_4px_color-mix(in_srgb,var(--info)_16%,transparent)]"
                      : "shadow-[0_0_0_6px_color-mix(in_srgb,var(--info)_15%,transparent)]",
                  )
                : "opacity-0",
            )}
            aria-hidden="true"
          />
          <button
            type="button"
            data-slot="agent-graph-disc"
            className={cn(
              "pointer-events-auto absolute top-[calc(var(--d)/-2)] left-[calc(var(--d)/-2)] grid place-items-center size-[var(--d)] m-0 p-0 border-0 rounded-[var(--aggc-r)] cursor-pointer [-webkit-tap-highlight-color:transparent] [transition:width_300ms_cubic-bezier(0.32,0.72,0.24,1),height_300ms_cubic-bezier(0.32,0.72,0.24,1),top_300ms_cubic-bezier(0.32,0.72,0.24,1),left_300ms_cubic-bezier(0.32,0.72,0.24,1),box-shadow_240ms_ease,transform_240ms_cubic-bezier(0.32,0.72,0.24,1)] hover:scale-[1.06] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText] before:content-[''] before:absolute before:-inset-1.5 before:rounded-[calc(var(--aggc-r)+6px)] [&>svg]:relative [&>svg]:z-1",
              isOpen && "scale-[1.06]",
              n.kind === "user"
                ? "bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(0,0,0,0.16)] [&>svg]:size-[42%]"
                : n.kind === "agent"
                  ? "bg-card text-muted-foreground shadow-card [&>svg]:size-[44%]"
                  : "bg-card text-muted-foreground shadow-xs [&>svg]:size-[46%]",
              isAlert &&
                "after:content-[''] after:pointer-events-none after:absolute after:inset-0 after:rounded-[var(--aggc-r)] after:bg-[linear-gradient(110deg,transparent_30%,rgba(255,255,255,0.75)_50%,transparent_70%)] dark:after:bg-[linear-gradient(110deg,transparent_30%,rgba(255,255,255,0.16)_50%,transparent_70%)] after:bg-[length:250%_100%] after:bg-no-repeat motion-safe:after:animate-[shimmer-sweep_2400ms_ease-in-out_infinite]",
            )}
            data-agg-node=""
            data-logo={n.icon ? "" : undefined}
            title={[n.name, n.detail].filter(Boolean).join(" · ") || undefined}
            tabIndex={gone ? -1 : undefined}
            aria-label={`${n.name}, ${KIND[n.kind]}${n.status ? `, ${STATUS[status].toLowerCase()}` : ""}${n.doing ? `: ${n.doing}` : ""}. ${count} ${count === 1 ? "call" : "calls"} in the last minute`}
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            aria-controls={isOpen ? cardId : undefined}
            onPointerEnter={(e) => e.pointerType === "mouse" && setHover(n.id)}
            onPointerLeave={() => setHover((h) => (h === n.id ? null : h))}
            onFocus={() => setHover(n.id)}
            onBlur={() => setHover((h) => (h === n.id ? null : h))}
            onClick={() => select(isOpen ? null : n.id)}
          >
            {n.kind !== "user" && (
              <span
                className={cn(
                  "pointer-events-none absolute inset-0 rounded-[inherit] transition-colors duration-[480ms] motion-reduce:transition-none",
                  status === "waiting"
                    ? "bg-warning-soft/85"
                    : status === "error"
                      ? "bg-destructive-soft/85"
                      : "bg-transparent",
                )}
                aria-hidden="true"
              />
            )}
            {n.icon ??
              (n.kind === "user" ? (
                <UserIcon />
              ) : (
                <span className="relative z-1 text-[11px] font-medium text-muted-foreground">
                  {initials(n.name)}
                </span>
              ))}
          </button>
          <span
            data-slot="agent-graph-stroke"
            className={cn(
              "pointer-events-none absolute top-[calc(var(--d)/-2)] left-[calc(var(--d)/-2)] size-[var(--d)] box-border overflow-hidden rounded-[var(--aggc-r)] p-px [-webkit-mask:linear-gradient(#000_0_0)_content-box,linear-gradient(#000_0_0)] [-webkit-mask-composite:xor] [mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)] [transition:width_300ms_cubic-bezier(0.32,0.72,0.24,1),height_300ms_cubic-bezier(0.32,0.72,0.24,1),top_300ms_cubic-bezier(0.32,0.72,0.24,1),left_300ms_cubic-bezier(0.32,0.72,0.24,1),opacity_480ms_ease] motion-reduce:transition-none before:content-[''] before:absolute before:inset-[-35%] before:bg-[conic-gradient(from_0deg,transparent_0deg,transparent_40deg,var(--aggc-state)_360deg)] motion-safe:before:animate-[spin_1200ms_linear_infinite]",
              status === "waiting"
                ? "opacity-100 [--aggc-state:var(--warning)]"
                : status === "error"
                  ? "opacity-100 [--aggc-state:var(--destructive)]"
                  : "opacity-0 [--aggc-state:transparent]",
            )}
            aria-hidden="true"
          />
          {(status === "waiting" || status === "error" || status === "done") &&
            n.kind === "agent" && (
              <span
                data-slot="agent-graph-badge"
                className={badgeVariants({ status })}
                data-status={status}
                aria-hidden="true"
              >
                {status === "waiting" ? (
                  <ClockIcon />
                ) : status === "error" ? (
                  <AlertIcon />
                ) : (
                  <CheckIcon />
                )}
              </span>
            )}
          {(label || line) && (
            <span
              data-slot="agent-graph-label"
              className={cn(
                "pointer-events-none absolute left-0 grid justify-items-center -translate-x-1/2 rounded-[5px] bg-card shadow-[0_0_6px_2px_var(--card)] whitespace-nowrap",
                narrow ? "px-1" : "px-[5px]",
                above
                  ? n.kind === "agent"
                    ? "top-auto bottom-[calc(var(--d)/2+6px)]"
                    : "top-auto bottom-[calc(var(--d)/2+5px)]"
                  : n.kind === "agent"
                    ? "top-[calc(var(--d)/2+6px)]"
                    : "top-[calc(var(--d)/2+5px)]",
              )}
              data-above={above ? "" : undefined}
              aria-hidden="true"
            >
              {label && (
                <span
                  className={cn(
                    "w-max overflow-hidden text-ellipsis",
                    narrow
                      ? "max-w-[72px] text-[11px] leading-[14px]"
                      : "max-w-[150px] text-[12px] leading-4",
                    n.kind === "agent" ? "font-medium text-foreground" : "text-muted-foreground",
                  )}
                  dir="auto"
                >
                  {label}
                </span>
              )}
              {line && (
                <span
                  className={cn(
                    "w-max overflow-hidden text-ellipsis text-[11px] leading-[14px]",
                    narrow ? "max-w-[72px]" : "max-w-[150px]",
                    status === "waiting"
                      ? "font-medium text-warning"
                      : status === "error"
                        ? "font-medium text-destructive"
                        : "text-muted-foreground",
                  )}
                  dir="auto"
                  data-status={status === "waiting" || status === "error" ? status : undefined}
                >
                  {line}
                </span>
              )}
            </span>
          )}
        </div>
      </div>
    );
  };

  const card = () => {
    if (!openNode) return null;
    const n = openNode;
    const status = n.status ?? "idle";
    const recent = callsOf(n.id);
    const count = minuteOf(n.id);
    const users = pairs
      .filter(([, [a, b]]) => a === n.id || b === n.id)
      .map(([, [a, b]]) => byId.get(a === n.id ? b : a)!);
    return (
      <div
        ref={cardRef}
        id={cardId}
        data-slot="agent-graph-card"
        className={cn(
          "absolute z-5 grid grid-cols-[minmax(0,1fr)] gap-2.5 p-2.5 rounded-lg border border-border/70 bg-popover text-popover-foreground shadow-float motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:duration-[220ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border-[CanvasText]",
          layout.narrow ? "right-2 bottom-2 left-2 w-auto" : "w-[260px]",
        )}
        role="dialog"
        aria-label={n.name}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          const id = n.id;
          select(null);
          nodeEls.current.get(id)?.querySelector("button")?.focus();
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={cn(
              "grid flex-none place-items-center size-7 rounded-md text-[10px] font-medium [&>svg]:size-3.5",
              n.kind === "user"
                ? "bg-primary text-primary-foreground shadow-none"
                : "bg-card text-muted-foreground shadow-xs",
            )}
            data-kind={n.kind}
          >
            {n.icon ?? (n.kind === "user" ? <UserIcon /> : initials(n.name))}
          </span>
          <span className="grid flex-1 min-w-0">
            <span
              className="overflow-hidden font-medium leading-4 whitespace-nowrap text-ellipsis text-popover-foreground"
              dir="auto"
              title={n.name}
            >
              {n.name}
            </span>
            {n.detail && (
              <span
                className="overflow-hidden text-[11px] leading-[14px] whitespace-nowrap text-ellipsis text-muted-foreground"
                title={n.detail}
              >
                {n.detail}
              </span>
            )}
          </span>
          {n.status && (
            <span className={pillVariants({ status })} data-status={status}>
              {STATUS[status]}
            </span>
          )}
          <button
            type="button"
            className="grid flex-none place-items-center size-6 -my-[3px] -me-[3px] -ms-0.5 p-0 border-0 rounded-sm bg-transparent text-muted-foreground cursor-pointer [-webkit-tap-highlight-color:transparent] transition-[background-color,color] duration-[160ms] hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(pointer:coarse)]:size-8 motion-reduce:transition-none"
            aria-label="Close"
            autoFocus
            onClick={() => select(null)}
          >
            <CloseIcon />
          </button>
        </div>
        {n.doing ? (
          <p
            className="m-0 text-[12px] leading-4 text-start text-muted-foreground wrap-anywhere whitespace-pre-line"
            dir="auto"
          >
            {n.doing}
          </p>
        ) : (
          users.length > 0 && (
            <p className="m-0 text-[12px] leading-4 text-start text-muted-foreground wrap-anywhere whitespace-pre-line">
              {n.kind === "agent" ? "Works with " : "Used by "}
              {users.map((u) => u.name).join(", ")}
            </p>
          )
        )}
        {recent.length > 0 && (
          <ul
            className="m-0 p-0 grid list-none border-y-[0.5px] border-border"
            aria-label="Latest calls"
          >
            {recent.map((c) => {
              const out = c.from === n.id;
              const other = byId.get(out ? c.to : c.from);
              const st = c.status ?? "ok";
              return (
                <li
                  key={c.id}
                  className="flex items-center gap-1.5 min-w-0 h-7 text-[12px] leading-4 [&+&]:border-t-[0.5px] [&+&]:border-border motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
                  data-status={st}
                >
                  <span className="grid flex-none place-items-center text-muted-foreground/60">
                    {out ? <OutIcon /> : <InIcon />}
                    <span className="sr-only">{out ? "To" : "From"}</span>
                  </span>
                  <span
                    className="grid flex-none place-items-center size-4 text-[7.5px] font-medium text-muted-foreground [&>svg]:size-[13px]"
                    aria-hidden="true"
                  >
                    {other?.icon ??
                      (other?.kind === "user" ? <UserIcon /> : initials(other?.name ?? ""))}
                  </span>
                  <span
                    className="flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis text-muted-foreground"
                    dir="auto"
                    title={`${other?.name ?? ""}${c.label ? ` · ${c.label}` : ""}`}
                  >
                    <span className="font-medium text-popover-foreground">
                      {other?.name ?? (out ? c.to : c.from)}
                    </span>
                    {c.label && <span> · {c.label}</span>}
                  </span>
                  <span
                    className={cn(
                      "flex-none text-[11px] tabular-nums",
                      st === "pending"
                        ? "text-info"
                        : st === "error"
                          ? "font-medium text-destructive"
                          : "text-muted-foreground",
                    )}
                  >
                    {st === "pending" ? (
                      <Spinner />
                    ) : st === "error" ? (
                      "Failed"
                    ) : num(c.ms) !== undefined ? (
                      took(Math.max(0, c.ms!))
                    ) : (
                      "OK"
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex items-center gap-2 text-[12px] leading-4 text-muted-foreground tabular-nums">
          {num(n.cost) !== undefined && (
            <span className="font-medium text-popover-foreground">{formatCost(n.cost!)}</span>
          )}
          <span>
            {count} {count === 1 ? "call" : "calls"} in the last minute
          </span>
        </div>
      </div>
    );
  };

  const ready = w > 0;
  const outerRx = layout.rx;
  const outerRy = layout.ry;

  return (
    <div
      data-slot="agent-graph"
      className={cn(
        "relative box-border w-full min-w-0 font-sans text-[13px] font-normal leading-5 text-start text-muted-foreground antialiased [&_svg]:block [&_svg]:flex-none [&_svg]:overflow-visible",
        className,
      )}
      data-narrow={layout.narrow ? "" : undefined}
      data-focus={focusId ? "" : undefined}
    >
      <header
        data-slot="agent-graph-bar"
        className={cn(
          "flex flex-wrap items-center gap-x-2 min-w-0 mb-4",
          layout.narrow ? "gap-y-1.5" : "gap-y-1",
        )}
      >
        <span className="grid flex-none place-items-center w-4 text-info">
          <GraphMark />
        </span>
        <span
          className={cn(
            "flex-[0_1_auto] min-w-0 overflow-hidden font-medium whitespace-nowrap text-ellipsis text-foreground",
            layout.narrow && "leading-[22px]",
          )}
          title={title}
        >
          {title}
        </span>
        {(waiting.length > 0 || failed.length > 0) && (
          <div className="flex flex-wrap gap-1.5 min-w-0" aria-live="polite">
            {(layout.narrow ? waiting.slice(0, 1) : waiting).map((n) => (
              <button
                key={n.id}
                type="button"
                className={chipVariants({ kind: "waiting" })}
                data-kind="waiting"
                onClick={() => select(n.id)}
              >
                <ClockIcon />
                {layout.narrow
                  ? waiting.length > 1
                    ? `${waiting.length} need you`
                    : "Needs you"
                  : `${n.short ?? n.name} needs you`}
              </button>
            ))}
            {(layout.narrow ? failed.slice(0, 1) : failed).map((n) => (
              <button
                key={n.id}
                type="button"
                className={chipVariants({ kind: "error" })}
                data-kind="error"
                onClick={() => select(n.id)}
              >
                <AlertIcon />
                {layout.narrow ? "Failed" : `${n.short ?? n.name} failed`}
              </button>
            ))}
          </div>
        )}
        <span
          className={cn(
            "flex flex-wrap items-center text-[12px] leading-4 text-muted-foreground tabular-nums whitespace-nowrap [&_b]:font-medium [&_b]:text-foreground",
            layout.narrow
              ? "basis-full justify-between gap-x-2 gap-y-0.5 ms-0"
              : "justify-end gap-x-3 gap-y-0.5 ms-auto",
          )}
        >
          <span>
            <b>{agents.length}</b> {agents.length === 1 ? "agent" : "agents"}
          </span>
          <span>
            <b>{tools.length}</b> {tools.length === 1 ? "tool" : "tools"}
          </span>
          <span>
            <b>{perMinute.toLocaleString("en-US")}</b> calls/min
          </span>
          <span className="min-w-10 font-medium text-end text-foreground">{formatCost(total)}</span>
        </span>
      </header>

      <div
        data-slot="agent-graph-panel"
        className="relative overflow-hidden rounded-lg border border-border/70 bg-card shadow-xs forced-colors:border-[CanvasText]"
      >
        <div
          ref={stageRef}
          data-slot="agent-graph-stage"
          className="relative w-full min-h-[200px] [container-type:inline-size]"
          style={{ height: ready ? h : undefined }}
          role="group"
          aria-label={`${title}: ${agents.length} agents and ${tools.length} tools`}
        >
          {ready && (
            <svg
              className="absolute inset-0 pointer-events-none"
              width={layout.w}
              height={layout.h}
              aria-hidden="true"
            >
              <defs>
                <radialGradient id={`${svgId}-glow`}>
                  <stop
                    offset="0"
                    style={{ stopColor: "color-mix(in srgb, var(--info) 16%, transparent)" }}
                  />
                  <stop
                    offset="1"
                    style={{
                      stopColor: "color-mix(in srgb, var(--info) 16%, transparent)",
                      stopOpacity: 0,
                    }}
                  />
                </radialGradient>
                <filter id={`${svgId}-blur`} x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="1.5" />
                </filter>
              </defs>
              <ellipse
                className="motion-safe:animate-[fade-in_1200ms_ease_both]"
                cx={layout.cx}
                cy={layout.cy}
                rx={outerRx * layout.ix * 0.9}
                ry={outerRy * layout.iy * 0.9}
                fill={`url(#${svgId}-glow)`}
              />
              <g>
                {pairs.map(([k, [a, b]]) => {
                  const na = byId.get(a);
                  const nb = byId.get(b);
                  const ask =
                    (na?.status === "waiting" && nb?.kind === "user") ||
                    (nb?.status === "waiting" && na?.kind === "user");
                  const gone = leavingIds.has(a) || leavingIds.has(b);
                  const isNear = !!(
                    focusId &&
                    near.has(a) &&
                    near.has(b) &&
                    (a === focusId || b === focusId)
                  );
                  const delay = delays.current.get(k) ?? 0;
                  return (
                    <path
                      key={k}
                      ref={(el) => {
                        if (el) {
                          if (!edgeEls.current.has(k)) eng.current.routeSig = "";
                          edgeEls.current.set(k, el);
                        } else edgeEls.current.delete(k);
                      }}
                      data-slot="agent-graph-edge"
                      className={cn(
                        "fill-none opacity-100 stroke-foreground/[0.08] [stroke-width:1.5] [stroke-linecap:round] [stroke-dasharray:1_1] [stroke-dashoffset:0] [transition:opacity_320ms_ease,stroke_300ms_ease] motion-safe:animate-[stroke-from-one_560ms_cubic-bezier(0.32,0.72,0.24,1)_backwards] motion-reduce:[stroke-dasharray:none] motion-reduce:transition-none data-[ask]:stroke-warning data-[ask]:opacity-90 data-[live]:stroke-info/50 data-[error]:stroke-destructive data-[error]:opacity-100 data-[error]:duration-[120ms]",
                        gone &&
                          "opacity-0 motion-safe:animate-[stroke-draw_420ms_cubic-bezier(0.32,0.72,0.24,1)_reverse_forwards]",
                        focusId && (isNear ? "opacity-100" : "opacity-10"),
                      )}
                      pathLength={1}
                      data-ask={ask ? "" : undefined}
                      data-leaving={gone ? "" : undefined}
                      data-near={isNear ? "" : undefined}
                      style={{ animationDelay: gone ? undefined : `${delay}ms` }}
                    />
                  );
                })}
              </g>
              <g
                ref={pulseRef}
                className={cn(
                  "transition-opacity duration-300 motion-reduce:transition-none",
                  focusId && "opacity-25",
                )}
              />
            </svg>
          )}
          {ready && (
            <div className="absolute inset-0 pointer-events-none">{shownNodes.map(node)}</div>
          )}
          {card()}
        </div>
        <div
          data-slot="agent-graph-legend"
          className="flex flex-wrap justify-center gap-x-3.5 gap-y-1 px-2.5 pb-2.5 text-[11px] leading-4 text-muted-foreground"
          aria-hidden="true"
        >
          {(
            [
              ["call", "Call", "var(--info)"],
              ["answer", "Answer", "var(--success)"],
              ["ask", "Needs you", "var(--warning)"],
              ["error", "Failed", "var(--destructive)"],
            ] as const
          ).map(([kind, label, color]) => (
            <span key={kind} className="inline-flex items-center gap-1.5">
              <svg width="20" height="8" viewBox="0 0 20 8">
                <defs>
                  <linearGradient
                    id={`${svgId}-lg-${kind}`}
                    gradientUnits="userSpaceOnUse"
                    x1="2"
                    y1="4"
                    x2="18"
                    y2="4"
                  >
                    <stop offset="0" stopOpacity="0" style={{ stopColor: color }} />
                    <stop offset="1" style={{ stopColor: color }} />
                  </linearGradient>
                </defs>
                <path
                  d="M2 4H18"
                  className="fill-none [stroke-width:2] [stroke-linecap:round]"
                  stroke={`url(#${svgId}-lg-${kind})`}
                />
              </svg>
              {label}
            </span>
          ))}
        </div>
      </div>

      <ul className="sr-only">
        {nodes.map((n) => {
          const out = new Map<string, number>();
          for (const [to, k] of minuteOut.get(n.id) ?? []) out.set(to, k);
          return (
            <li key={n.id}>
              {n.name} ({KIND[n.kind]}
              {n.status ? `, ${STATUS[n.status].toLowerCase()}` : ""})
              {n.doing ? `: ${n.doing}` : ""}.
              {out.size > 0 &&
                ` Calls in the last minute: ${[...out].map(([id, k]) => `${byId.get(id)?.name ?? id} ${k}`).join(", ")}.`}
              {num(n.cost) !== undefined && ` Cost ${formatCost(n.cost!)}.`}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
