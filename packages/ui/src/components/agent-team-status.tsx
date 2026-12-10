"use client";

import { formatDuration as took } from "../internal/duration";
import { percentage as pct, formatCost as dollars } from "../internal/values";
import { cva } from "class-variance-authority";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";
import { COLOR as GF_COLOR, LIGHT as GF_LIGHT, shapePath } from "../internal/gradient-path";

export type CrewStatus = "active" | "idle" | "paused" | "waiting" | "done" | "failed";

export type CrewAgent = {
  id: string;
  name: string;
  status: CrewStatus;
  model?: string;
  activity?: string;
  context?: number;
  contextLimit?: number;
  tools?: { logo: ReactNode; name: string }[];
  last?: { from: string; text: string };
  task?: string;
  started?: number;
  ended?: number;
  cost?: number;
  modelLogo?: ReactNode;
  logo?: ReactNode;
  children?: CrewAgent[];
};

export type CrewProject = { id: string; name: string; working?: number; needsYou?: number };

export type CrewSteer = "pause" | "resume" | "stop" | "retry" | "message" | "approve" | "decline";

export type CrewHandoff = { id: string; from: string; to: string; label?: string };

export type AgentTeamStatusProps = {
  root: CrewAgent;
  handoffs?: CrewHandoff[];
  title?: string;
  projects?: CrewProject[];
  project?: string;
  onProjectChange?: (id: string) => void;
  onSteer?: (agent: CrewAgent, action: CrewSteer, message?: string) => void;
  onSelect?: (agent: CrewAgent) => void;
  formatCost?: (amount: number) => string;
  className?: string;
};

const used = (a: { context?: number; contextLimit?: number }) =>
  Math.min(1, Math.max(0, Number.isFinite(a.context) ? (a.context as number) : 0)) *
  (a.contextLimit ?? 0);

const realCost = (n?: number) => (n !== undefined && Number.isFinite(n) ? n : undefined);
const STATUS: Record<CrewStatus, string> = {
  active: "Working",
  idle: "Idle",
  paused: "Paused",
  waiting: "Needs you",
  done: "Done",
  failed: "Failed",
};
const resting = (s: CrewStatus) => s === "idle" || s === "done" || s === "paused";
const walk = (a: CrewAgent): CrewAgent[] => [a, ...(a.children ?? []).flatMap(walk)];
const depthOf = (a: CrewAgent): number =>
  Math.max(0, ...(a.children ?? []).map((k) => depthOf(k) + 1));

const kTokens = (n: number) =>
  n >= 1_000_000
    ? `${+(n / 1_000_000).toFixed(1)}M`
    : n >= 1000
      ? `${Math.round(n / 1000)}k`
      : `${Math.round(n)}`;

const COLORS = [
  "var(--ui-violet)",
  "var(--ui-cyan)",
  "var(--chart-3)",
  "var(--ui-pink)",
  "var(--ui-indigo)",
  "var(--ui-teal)",
];

const HOP = 520;

const statusBadgeVariants = cva(
  "inline-flex flex-none items-center gap-1 h-[18px] rounded-[4px] text-[11px] font-medium leading-4 whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText] [&_svg]:block [&_svg]:flex-none",
  {
    variants: {
      status: {
        active: "bg-info-soft text-info",
        waiting: "bg-warning-soft text-warning",
        done: "bg-success-soft text-success",
        failed: "bg-destructive-soft text-destructive",
        paused: "bg-muted text-muted-foreground",
        idle: "bg-muted text-muted-foreground",
      },
      iconOnly: {
        true: "w-[18px] p-0 justify-center self-center",
        false: "self-start ps-1 pe-1.5",
      },
    },
    defaultVariants: {
      status: "idle",
      iconOnly: false,
    },
  },
);

const steerBtnVariants = cva(
  "inline-flex items-center justify-center gap-[5px] min-w-0 h-[26px] m-0 border-0 rounded-sm font-sans text-[12px] font-medium leading-4 whitespace-nowrap cursor-pointer transition-[background-color,opacity] duration-[140ms] ease-in-out [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-40 disabled:cursor-default [@media(hover:none)_and_(pointer:coarse)]:h-9 motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText] [&_svg]:block [&_svg]:flex-none",
  {
    variants: {
      primary: {
        true: "bg-primary text-primary-foreground shadow-none hover:opacity-[0.88]",
        false: "bg-card text-foreground shadow-xs hover:bg-muted",
      },
      iconOnly: {
        true: "flex-none w-[26px] p-0 [@media(hover:none)_and_(pointer:coarse)]:w-9",
        false: "flex-1 px-2",
      },
    },
    defaultVariants: {
      primary: false,
      iconOnly: false,
    },
  },
);

const StatusIcon = ({ status }: { status: CrewStatus }) => {
  if (status === "active")
    return (
      <svg
        className="motion-safe:animate-[spin_900ms_linear_infinite]"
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
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
  if (status === "paused")
    return (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M9 6.5V17.5M15 6.5V17.5"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="2.6"
        />
      </svg>
    );
  if (status === "waiting")
    return (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="3.5" fill="currentColor" />
    </svg>
  );
};

const InArrow = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M5 5V10.5C5 12.433 6.567 14 8.5 14H19M19 14L15 10M19 14L15 18"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);

const FolderIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M2.5 7.5C2.5 6.12 3.62 5 5 5H8.9C9.5 5 10.07 5.27 10.45 5.74L11.6 7.2C11.98 7.67 12.55 7.94 13.15 7.94H19C20.38 7.94 21.5 9.06 21.5 10.44V16.5C21.5 17.88 20.38 19 19 19H5C3.62 19 2.5 17.88 2.5 16.5V7.5Z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  </svg>
);
const Chevron = () => (
  <svg
    className="text-muted-foreground transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] group-aria-expanded/proj:rotate-180 motion-reduce:transition-none"
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M18 9C18 9 13.58 15 12 15C10.42 15 6 9 6 9"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);
const Check = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M5 14L8.5 17.5L19 6.5"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.2"
    />
  </svg>
);

type Side = "top" | "bottom" | "left";
type Link = { id: string; d: string; dot: [number, number]; rest: boolean; color?: string };
type Pulse = { key: string; hops: { id: string; back: boolean }[]; to: string };

export function AgentTeamStatus({
  root,
  handoffs = [],
  title = "Agents",
  projects,
  project,
  onProjectChange,
  onSteer,
  onSelect,
  formatCost = dollars,
  className,
}: AgentTeamStatusProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const all = walk(root);
  const colorOf = new Map<string, string>([[root.id, "var(--info)"]]);
  (root.children ?? []).forEach((k, i) =>
    walk(k).forEach((a) => colorOf.set(a.id, COLORS[i % COLORS.length])),
  );
  const parentOf = new Map<string, string>();
  all.forEach((a) => (a.children ?? []).forEach((k) => parentOf.set(k.id, a.id)));

  const [room, setRoom] = useState<{ w: number; card: number; indent: number } | null>(null);
  const kids = root.children ?? [];
  const wide =
    !room ||
    room.w >=
      kids.reduce((s, k) => s + room.card + room.indent * Math.max(1, depthOf(k)), 0) +
        Math.max(0, kids.length - 1) * 8;

  const nodes = useRef(new Map<string, HTMLElement>());
  const [links, setLinks] = useState<Link[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const drawn = useRef("");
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
    const R = 8;
    const next: Link[] = [];
    const row = box.querySelector<HTMLElement>(':scope > [data-slot="agent-crew-level"]');
    const rowTop = row ? at(row).y : null;
    const visit = (a: CrewAgent, depth: number) => {
      const pe = nodes.current.get(a.id);
      for (const k of a.children ?? []) {
        const ce = nodes.current.get(k.id);
        if (pe && ce) {
          const p = at(pe);
          const q = at(ce);
          const id = `${a.id}>${k.id}`;
          const rest = resting(k.status);
          if (wide && depth === 0) {
            const x1 = p.x + p.w / 2;
            const y1 = p.y + p.h;
            const x2 = q.x + q.w / 2;
            const y2 = q.y;
            const mid = Math.round(y1 + ((rowTop ?? y2) - y1) / 2);
            const dx = x2 - x1;
            const sg = Math.sign(dx);
            const r = Math.max(0, Math.min(R, Math.abs(dx) / 2, (y2 - mid) / 2));
            const r1 = Math.max(0, Math.min(R, Math.abs(dx) / 2 - r, (mid - y1) / 2));
            const d =
              Math.abs(dx) < 12
                ? `M${x1} ${y1}V${y2}`
                : `M${x1} ${y1}V${mid - r1}Q${x1} ${mid} ${x1 + sg * r1} ${mid}H${x2 - sg * r}Q${x2} ${mid} ${x2} ${mid + r}V${y2}`;
            next.push({ id, d, dot: [x1, y1], rest, color: colorOf.get(a.id) });
          } else {
            const x1 = p.x + 21;
            const y1 = p.y + p.h;
            const x2 = q.x;
            const y2 = q.y + 21;
            const r = Math.max(0, Math.min(R, (x2 - x1) / 2, (y2 - y1) / 2));
            const d =
              x2 - x1 < 2
                ? `M${x1} ${y1}V${q.y}`
                : `M${x1} ${y1}V${y2 - r}Q${x1} ${y2} ${x1 + r} ${y2}H${x2}`;
            next.push({ id, d, dot: [x1, y1], rest, color: colorOf.get(a.id) });
          }
        }
        visit(k, depth + 1);
      }
    };
    visit(root, 0);
    const ends = [...nodes.current.values()].map(at);
    const w = Math.ceil(Math.max(box.clientWidth, ...ends.map((e) => e.x + e.w)));
    const h = Math.ceil(Math.max(box.clientHeight, ...ends.map((e) => e.y + e.h)));
    const key = JSON.stringify([next, w, h]);
    if (key === drawn.current) return;
    drawn.current = key;
    setLinks(next);
    setSize({ w, h });
  };
  const latest = useRef(measure);
  latest.current = measure;
  useLayoutEffect(() => latest.current());
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const ro = new ResizeObserver(() => {
      const cs = getComputedStyle(box);
      setRoom({
        w: box.offsetWidth,
        card: parseFloat(cs.getPropertyValue("--acrc-card-w")) || 208,
        indent: parseFloat(cs.getPropertyValue("--acrc-indent")) || 28,
      });
      latest.current();
    });
    ro.observe(box);
    document.fonts?.ready.then(() => latest.current());
    return () => ro.disconnect();
  }, []);

  const seen = useRef<Set<string> | null>(null);
  const [pulses, setPulses] = useState<Pulse[]>([]);
  const [rang, setRang] = useState<Record<string, { n: number; side: Side }>>({});
  const [said, setSaid] = useState("");
  const nameOf = (id: string) => all.find((a) => a.id === id)?.name;

  const shownProject = useRef(project);
  useEffect(() => {
    if (!seen.current || shownProject.current !== project) {
      shownProject.current = project;
      seen.current = new Set(handoffs.map((h) => h.id));
      setPulses([]);
      setRang({});
      return;
    }
    const fresh = handoffs.filter((h) => !seen.current!.has(h.id));
    if (!fresh.length) return;
    fresh.forEach((h) => seen.current!.add(h.id));
    const chain = (id: string) => {
      const list = [id];
      for (let p = parentOf.get(id); p; p = parentOf.get(p)) list.push(p);
      return list;
    };
    const add: Pulse[] = [];
    for (const h of fresh) {
      if (!nameOf(h.from) || !nameOf(h.to)) continue;
      const up = chain(h.from);
      const down = chain(h.to);
      const meet = up.find((id) => down.includes(id)) ?? root.id;
      const hops: Pulse["hops"] = [];
      for (let i = 0; up[i] !== meet; i++) hops.push({ id: `${up[i + 1]}>${up[i]}`, back: true });
      const downPath = down.slice(0, down.indexOf(meet)).reverse();
      let from = meet;
      for (const id of downPath) {
        hops.push({ id: `${from}>${id}`, back: false });
        from = id;
      }
      add.push({ key: h.id, hops, to: h.to });
    }
    const last = fresh[fresh.length - 1];
    setSaid(
      `${nameOf(last.from)} handed to ${nameOf(last.to)}${last.label ? `: ${last.label}` : ""}`,
    );
    if (reduced())
      setRang((r) =>
        Object.fromEntries([
          ...Object.entries(r),
          ...add.map((p) => [p.to, { n: (r[p.to]?.n ?? 0) + 1, side: "bottom" as Side }]),
        ]),
      );
    else setPulses((list) => [...list, ...add]);
  }, [handoffs, project]);

  const entry = (p: Pulse): Side => {
    const hop = p.hops[p.hops.length - 1];
    if (!hop || hop.back) return "bottom";
    const [from] = hop.id.split(">");
    return wide && from === root.id ? "top" : "left";
  };
  const arrived = (p: Pulse) =>
    setRang((r) => ({ ...r, [p.to]: { n: (r[p.to]?.n ?? 0) + 1, side: entry(p) } }));
  const finished = (p: Pulse) => setPulses((list) => list.filter((x) => x.key !== p.key));

  const [openId, setOpenId] = useState<string | null>(null);
  const open = openId ? all.find((a) => a.id === openId) : undefined;
  const panelRef = useRef<HTMLDivElement>(null);
  const focusDetails = useRef(false);
  const [panelAt, setPanelAt] = useState<{ x: number; y: number; w: number; up: boolean } | null>(
    null,
  );
  const pick = (a: CrewAgent, keyboard = false) => {
    focusDetails.current = keyboard && openId !== a.id;
    onSelect?.(a);
    setOpenId((o) => (o === a.id ? null : a.id));
  };
  const close = () => {
    const id = openId;
    setOpenId(null);
    if (id) nodes.current.get(id)?.focus();
  };

  const place = () => {
    const el = openId ? nodes.current.get(openId) : undefined;
    const panel = panelRef.current;
    if (!el || !panel) return;
    if (!panel.matches(":popover-open")) panel.showPopover?.();
    const r = el.getBoundingClientRect();
    const h = panel.offsetHeight;

    const box = boxRef.current?.closest('[data-slot="agent-crew"]')?.getBoundingClientRect();
    const floor = Math.min(window.innerHeight - 8, box ? box.bottom : Infinity);
    const ceil = Math.max(8, box ? box.top : -Infinity);
    const fitsBelow = r.bottom + 6 + h <= floor;
    const fitsAbove = r.top - 6 - h >= ceil;
    const up = !fitsBelow && (fitsAbove || r.bottom + 6 + h > window.innerHeight - 8);
    const next = {
      x: Math.round(r.left),
      y: Math.round(up ? r.top - 6 - h : r.bottom + 6),
      w: Math.round(r.width),
      up,
    };
    setPanelAt((p) =>
      p && p.x === next.x && p.y === next.y && p.w === next.w && p.up === next.up ? p : next,
    );
  };
  useEffect(() => setOpenId(null), [project]);
  const placeRef = useRef(place);
  placeRef.current = place;
  useLayoutEffect(() => placeRef.current());
  useLayoutEffect(() => {
    if (!openId || !panelAt || !focusDetails.current) return;
    focusDetails.current = false;
    panelRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
  }, [openId, panelAt]);
  useEffect(() => {
    if (!openId) return setPanelAt(null);
    const on = () => placeRef.current();
    window.addEventListener("scroll", on, true);
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on, true);
      window.removeEventListener("resize", on);
    };
  }, [openId]);
  useEffect(() => {
    if (!openId) return;
    const away = (e: Event) => {
      const t = getEventTarget(e) as Node;
      if (panelRef.current?.contains(t) || nodes.current.get(openId)?.contains(t)) return;
      setOpenId(null);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("focusin", away);
    };
  }, [openId]);

  const [focusId, setFocusId] = useState(root.id);
  const current = all.some((a) => a.id === focusId) ? focusId : root.id;
  const onKey = (e: KeyboardEvent<HTMLDivElement>, a: CrewAgent) => {
    if (e.target !== e.currentTarget) return;
    const i = all.findIndex((x) => x.id === a.id);
    const go = (j: number) => {
      const next = all[(j + all.length) % all.length];
      setFocusId(next.id);
      nodes.current.get(next.id)?.focus();
    };
    if (e.key === "ArrowRight" || e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(all.length - 1);
    else if (e.key === "Enter" || e.key === " ") pick(a, true);
    else if (e.key === "Escape" && openId) close();
    else return;
    e.preventDefault();
  };

  const card = (a: CrewAgent, depth: number) => {
    const c = pct(a.context);
    const tone = c >= 95 ? "red" : c >= 80 ? "orange" : undefined;
    const small = depth >= 2;
    return (
      <div
        data-slot="agent-crew-node"
        className={cn(
          "relative grid gap-1.5 cursor-pointer rounded-md bg-card px-2.5 pt-2.5 pb-[9px] shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_0_rgb(0_0_0/0.4)] outline-none transition-shadow duration-200 hover:shadow-[0_0_0_0.5px_var(--input),0_2px_6px_-2px_rgb(0_0_0/0.12)] data-[open]:shadow-[0_0_0_0.5px_var(--input),0_2px_6px_-2px_rgb(0_0_0/0.12)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[380ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText] [&>:not([data-slot=agent-crew-got])]:relative [&>:not([data-slot=agent-crew-got])]:z-1",
          wide ? "w-[var(--acrc-card-w)]" : "w-auto",
        )}
        data-status={a.status}
        data-rest={resting(a.status) ? "" : undefined}
        data-small={small ? "" : undefined}
        data-open={openId === a.id ? "" : undefined}
        role="button"
        aria-expanded={openId === a.id}
        aria-haspopup="dialog"
        style={{ "--acrc-c": colorOf.get(a.id) } as CSSProperties}
        ref={(el) => {
          if (el) nodes.current.set(a.id, el);
          else nodes.current.delete(a.id);
        }}
        tabIndex={a.id === current ? 0 : -1}
        aria-description={`${a.name}: ${STATUS[a.status]}${a.activity ? `, ${a.activity}` : ""}${a.context !== undefined ? `, context ${c}%` : ""}`}
        onFocus={(e) => e.target === e.currentTarget && setFocusId(a.id)}
        onKeyDown={(e) => onKey(e, a)}
        onClick={(event) => pick(a, event.detail === 0)}
      >
        {rang[a.id] ? <Floor key={rang[a.id].n} side={rang[a.id].side} /> : null}
        <div data-slot="agent-crew-top" className="flex items-center gap-2 min-w-0">
          <span
            data-slot="agent-crew-avatar"
            className="grid flex-none place-items-center size-[22px] rounded-sm bg-card shadow-xs [&>svg]:size-[13px]"
            aria-hidden="true"
          >
            {a.logo ?? (
              <span
                data-slot="agent-crew-mark"
                className="grid grid-cols-[repeat(3,3px)] auto-rows-[3px] place-content-center gap-[1.5px] size-4"
                data-busy={a.status === "active" ? "" : undefined}
              >
                {pixelPattern(a.id).map((on, i) => (
                  <i
                    key={i}
                    data-on={on ? "" : undefined}
                    className={cn(
                      "rounded-[0.75px] bg-[var(--acrc-c)]",
                      a.status === "active"
                        ? cn(
                            "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]",
                            on ? "opacity-100" : "opacity-[0.16]",
                          )
                        : on
                          ? "opacity-100"
                          : "opacity-0",
                    )}
                    style={{ animationDelay: `${WAVE[i]}ms` }}
                  />
                ))}
              </span>
            )}
          </span>
          <span className="grid flex-1 min-w-0">
            <span
              className="overflow-hidden font-medium leading-4 whitespace-nowrap text-ellipsis text-foreground"
              dir="auto"
              title={a.name}
            >
              {a.name}
            </span>
            {a.model && !small && (
              <span
                className="overflow-hidden text-[11px] leading-[14px] whitespace-nowrap text-ellipsis text-muted-foreground"
                title={a.model}
              >
                {a.model}
              </span>
            )}
          </span>
          <span
            data-slot="agent-crew-status"
            className={statusBadgeVariants({ status: a.status, iconOnly: small })}
            data-status={a.status}
            data-icon={small ? "" : undefined}
            title={small ? STATUS[a.status] : undefined}
          >
            <StatusIcon status={a.status} />
            {!small && STATUS[a.status]}
          </span>
        </div>
        <p
          data-slot="agent-crew-activity"
          className={cn(
            "overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis",
            a.status === "waiting"
              ? "text-warning"
              : a.status === "failed"
                ? "text-destructive"
                : a.status === "active"
                  ? "bg-[linear-gradient(90deg,var(--muted-foreground)_0_35%,var(--foreground)_50%,var(--muted-foreground)_65%_100%)] bg-[position:100%_0] bg-[length:260%_100%] bg-clip-text [-webkit-text-fill-color:transparent] motion-safe:animate-[shimmer_2s_linear_infinite] motion-reduce:bg-none motion-reduce:[-webkit-text-fill-color:currentColor]"
                  : "text-muted-foreground",
          )}
          dir="auto"
          data-live={a.status === "active" ? "" : undefined}
          title={a.activity}
        >
          {a.activity ?? "\u00A0"}
        </p>
        {a.context !== undefined && (
          <div
            data-slot="agent-crew-ctx"
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 h-3.5"
            data-tone={tone}
          >
            <span
              className="overflow-hidden h-[3px] rounded-[2px] bg-muted forced-colors:border forced-colors:border-[CanvasText]"
              aria-hidden="true"
            >
              <i
                className={cn(
                  "block h-full rounded-[inherit] [transition:width_700ms_cubic-bezier(0.32,0.72,0.24,1),background-color_400ms_ease] motion-reduce:transition-none",
                  tone === "red"
                    ? "bg-destructive"
                    : tone === "orange"
                      ? "bg-chart-1 dark:bg-warning"
                      : "bg-[var(--acrc-c)]",
                )}
                style={{ width: `${c}%` }}
              />
            </span>
            <span
              className={cn(
                "text-[11px] leading-[14px] tabular-nums",
                tone ? "text-warning" : "text-muted-foreground",
              )}
            >
              {a.contextLimit ? `${kTokens(used(a))} / ${kTokens(a.contextLimit)}` : `${c}%`}
            </span>
          </div>
        )}
        {!small && (a.tools?.length || a.last) ? (
          <div
            data-slot="agent-crew-foot"
            className="flex items-center gap-2 min-w-0 h-[18px] pt-0.5"
          >
            {a.tools && a.tools.length > 0 && (
              <span className="inline-flex flex-none" aria-hidden="true">
                {(a.tools.length > 4 ? a.tools.slice(0, 3) : a.tools).map((t, i) => (
                  <span
                    key={i}
                    className="grid flex-none place-items-center size-4 rounded-[4px] bg-card shadow-xs [&+&]:-ml-1 [&>svg]:size-2.5"
                  >
                    {t.logo}
                  </span>
                ))}
                {a.tools.length > 4 && (
                  <span className="grid flex-none place-items-center w-auto min-w-4 h-4 -ml-1 px-[3px] rounded-[4px] bg-card shadow-xs text-[9px] font-semibold leading-4 text-muted-foreground tabular-nums">
                    +{a.tools.length - 3}
                  </span>
                )}
              </span>
            )}
            {a.last && (
              <span
                className="flex flex-1 items-center gap-1 min-w-0 text-[11px] leading-[14px] text-muted-foreground [&>svg]:size-[11px] [&>svg]:text-muted-foreground"
                dir="auto"
                title={`${a.last.from}: ${a.last.text}`}
              >
                <InArrow />
                <b className="flex-none min-w-0 max-w-[60%] overflow-hidden font-medium text-foreground/80 whitespace-nowrap text-ellipsis">
                  {a.last.from}
                </b>
                <span className="overflow-hidden whitespace-nowrap text-ellipsis">
                  {a.last.text}
                </span>
              </span>
            )}
          </div>
        ) : null}
      </div>
    );
  };
  const hang = (a: CrewAgent, depth: number): ReactNode => (
    <div
      data-slot="agent-crew-hang"
      className={cn(
        "grid content-start gap-2.5",
        depth === 1 &&
          (wide
            ? "flex-none w-[calc(var(--acrc-card-w)+var(--acrc-indent)*var(--acrc-col,1))]"
            : "w-auto"),
      )}
      key={a.id}
      role="treeitem"
      aria-description={a.name}
      style={depth === 1 ? ({ "--acrc-col": Math.max(1, depthOf(a)) } as CSSProperties) : undefined}
    >
      {card(a, depth)}
      {!!a.children?.length && (
        <div
          data-slot="agent-crew-below"
          className="grid gap-2.5 pl-[var(--acrc-indent)]"
          role="group"
        >
          {a.children.map((k) => hang(k, depth + 1))}
        </div>
      )}
    </div>
  );

  const working = all.filter((a) => a.status === "active").length;
  const waiting = all.filter((a) => a.status === "waiting").length;
  const dots = new Map<string, { at: [number, number]; rest: boolean; color?: string }>();
  for (const l of links) {
    const k = l.dot.join(",");
    const d = dots.get(k);
    dots.set(k, { at: l.dot, rest: d ? d.rest && l.rest : l.rest, color: l.color });
  }
  const byLink = new Map(links.map((l) => [l.id, l]));

  return (
    <section
      data-slot="agent-crew"
      className={cn(
        "relative box-border w-full font-sans text-[13px] leading-5 text-start text-muted-foreground antialiased [--acrc-card-w:208px] [--acrc-indent:28px] [&_p]:m-0 [&_svg]:block [&_svg]:flex-none",
        className,
      )}
      data-wide={wide ? "" : undefined}
      aria-label={title || "Agents"}
    >
      <header data-slot="agent-crew-bar" className="flex flex-wrap items-center gap-2 min-w-0 mb-4">
        {projects?.length ? (
          <ProjectSwitch
            projects={projects}
            value={project ?? projects[0].id}
            onChange={(id) => onProjectChange?.(id)}
          />
        ) : (
          <span
            className="flex-1 min-w-[min(160px,100%)] overflow-hidden whitespace-nowrap text-ellipsis font-medium text-foreground"
            dir="auto"
            title={title}
          >
            {title}
          </span>
        )}
        <span
          data-slot="agent-crew-sum"
          className="flex flex-wrap justify-end gap-x-2.5 gap-y-1 ms-auto text-[12px] leading-4 text-muted-foreground tabular-nums"
        >
          {working > 0 && <span className="text-info">{working} working</span>}
          {waiting > 0 && <span className="text-warning">{waiting} needs you</span>}
          <span>{all.length === 1 ? "1 agent" : `${all.length} agents`}</span>
        </span>
      </header>

      <div
        ref={boxRef}
        data-slot="agent-crew-tree"
        className={cn(
          "relative grid",
          wide ? "justify-items-center" : "justify-items-stretch [container-type:inline-size]",
        )}
        role="tree"
        aria-label={title || "Agents"}
      >
        <svg
          data-slot="agent-crew-links"
          className="absolute top-0 left-0 overflow-visible pointer-events-none"
          width={size.w}
          height={size.h}
          aria-hidden="true"
        >
          {links.map((l) => (
            <path
              key={`${project ?? ""}:${l.id}`}
              d={l.d}
              pathLength={1}
              data-slot="agent-crew-link"
              className="fill-none [stroke:color-mix(in_srgb,var(--acrc-lc,var(--info))_50%,var(--card))] [stroke-width:1.5] [stroke-linecap:round] [stroke-dasharray:1_1] transition-opacity duration-500 data-[rest]:opacity-55 motion-safe:animate-[stroke-draw_520ms_cubic-bezier(0.32,0.72,0.24,1)_120ms_both] motion-reduce:transition-none"
              data-rest={l.rest ? "" : undefined}
              style={{ "--acrc-lc": l.color } as CSSProperties}
            />
          ))}
          {pulses.map((p) => (
            <Light
              key={p.key}
              hops={p.hops.map((h) => ({
                d: byLink.get(h.id)?.d,
                back: h.back,
                color: byLink.get(h.id)?.color,
              }))}
              onArrive={() => arrived(p)}
              onDone={() => finished(p)}
            />
          ))}
        </svg>
        <svg
          data-slot="agent-crew-dots"
          className="absolute top-0 left-0 z-2 overflow-visible pointer-events-none"
          width={size.w}
          height={size.h}
          aria-hidden="true"
        >
          {[...dots.values()].map((d) => (
            <circle
              key={d.at.join(",")}
              cx={d.at[0]}
              cy={d.at[1]}
              r="3"
              data-slot="agent-crew-dot"
              className="fill-card [stroke:color-mix(in_srgb,var(--acrc-lc,var(--info))_50%,var(--card))] [stroke-width:1.5]"
              data-rest={d.rest ? "" : undefined}
              style={{ "--acrc-lc": d.color } as CSSProperties}
            />
          ))}
        </svg>

        <div
          data-slot="agent-crew-root"
          className={cn("relative z-1", wide && kids.length > 0 && "mr-[var(--acrc-indent)]")}
          role="treeitem"
          aria-description={root.name}
          key={`root-${project ?? ""}`}
        >
          {card(root, 0)}
        </div>
        {kids.length > 0 && (
          <div
            data-slot="agent-crew-level"
            className={cn(
              "relative z-1 w-full",
              wide
                ? "flex items-start justify-center gap-2 mt-10"
                : "grid justify-stretch gap-2.5 mt-2.5 pl-[var(--acrc-indent)]",
            )}
            role="group"
            key={`level-${project ?? ""}`}
          >
            {kids.map((k) => hang(k, 1))}
          </div>
        )}
        {open && (
          <Details
            key={open.id}
            ref={panelRef}
            agent={open}
            onSteer={
              onSteer
                ? (action, text) => {
                    onSteer(open, action, text);
                    setSaid(`${STEER_SAID[action]} ${open.name}${text ? `: ${text}` : ""}`);
                  }
                : undefined
            }
            color={colorOf.get(open.id)}
            formatCost={formatCost}
            at={panelAt}
            onClose={close}
          />
        )}
      </div>

      <div className="sr-only" aria-live="polite">
        {said}
      </div>
    </section>
  );
}

const LIGHT = 44;
const LAYERS = 8;
function Light({
  hops,
  onArrive,
  onDone,
}: {
  hops: { d?: string; back: boolean; color?: string }[];
  onArrive: () => void;
  onDone: () => void;
}) {
  const refs = useRef<(SVGPathElement | null)[][]>([]);
  const done = useRef(onDone);
  done.current = onDone;
  const arrive = useRef(onArrive);
  arrive.current = onArrive;
  useEffect(() => {
    let delay = 0;
    const anims: Animation[] = [];
    hops.forEach((h, i) => {
      const layer = refs.current[i]?.filter(Boolean) as SVGPathElement[] | undefined;
      if (!layer?.length) return;
      const len = layer[0].getTotalLength();
      const ms = Math.max(380, Math.min(HOP * 1.4, HOP * (len / 160)));
      layer.forEach((el, k) => {
        const l = (LIGHT * (LAYERS - k)) / LAYERS;
        el.style.strokeDasharray = `${l} ${len + LIGHT * 2}`;

        const at = (c: number) => -(c - l / 2);
        const a = -LIGHT / 2;
        const b = len + LIGHT / 2;
        anims.push(
          el.animate(
            [
              { strokeDashoffset: at(h.back ? b : a), opacity: 1 },
              { strokeDashoffset: at(h.back ? a : b), opacity: 1 },
            ],
            {
              duration: ms,
              delay,
              easing: "cubic-bezier(0.45, 0, 0.3, 1)",
              fill: "both",
            },
          ),
        );
      });
      delay += ms - 80;
    });
    const last = anims[anims.length - 1];
    if (!last) {
      arrive.current();
      done.current();
      return;
    }

    const t = window.setTimeout(() => arrive.current(), Math.max(0, delay + 80 - 120));
    last.onfinish = () => done.current();
    return () => {
      window.clearTimeout(t);
      anims.forEach((a) => a.cancel());
    };
  }, []);
  return (
    <g data-slot="agent-crew-light">
      {hops.map((h, i) =>
        h.d
          ? Array.from({ length: LAYERS }, (_, k) => (
              <path
                key={`${i}-${k}`}
                ref={(el) => {
                  (refs.current[i] ??= [])[k] = el;
                }}
                d={h.d}
                className="fill-none [stroke:var(--acrc-lc,var(--info))] [filter:drop-shadow(0_0_1.5px_color-mix(in_srgb,var(--acrc-lc,var(--info))_30%,transparent))] [stroke-width:1.5] [stroke-linecap:butt] [stroke-opacity:0.2] opacity-0"
                style={{ "--acrc-lc": h.color } as CSSProperties}
              />
            ))
          : null,
      )}
    </g>
  );
}

const FLOOR = 950;
const FLOOR_EDGE = 208;
const floorPx = (n: number) => `${((n * FLOOR_EDGE) / 2200).toFixed(2)}px`;

function Floor({ side }: { side: Side }) {
  const id = `acrc-gf-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const floorRef = useRef<HTMLSpanElement>(null);
  const colorBleedRef = useRef<HTMLSpanElement>(null);
  const lightBleedRef = useRef<HTMLSpanElement>(null);
  const color = useRef<SVGPathElement>(null);
  const light = useRef<SVGPathElement>(null);

  useEffect(() => {
    if (reduced()) return;
    const anims: Animation[] = [];
    if (floorRef.current) {
      anims.push(
        floorRef.current.animate(
          [
            { opacity: 1, offset: 0 },
            { opacity: 1, offset: 0.3 },
            { opacity: 0, offset: 1 },
          ],
          { duration: FLOOR, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "both" },
        ),
      );
    }
    if (colorBleedRef.current) {
      anims.push(
        colorBleedRef.current.animate(
          [
            { transform: "translate(0, 0) scale(1, 1)" },
            { transform: `translate(${floorPx(-120)}, ${floorPx(-860)}) scale(1.08, 2)` },
          ],
          { duration: FLOOR, easing: "ease-in-out", fill: "both" },
        ),
      );
    }
    if (lightBleedRef.current) {
      anims.push(
        lightBleedRef.current.animate(
          [
            { transform: "translate(0, 0) scale(1, 1)" },
            { transform: `translate(${floorPx(-100)}, ${floorPx(-760)}) scale(1.04, 1.8)` },
          ],
          { duration: FLOOR, easing: "ease-in-out", fill: "both" },
        ),
      );
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = ((now - start) / 1100) * Math.PI * 2;
      color.current?.setAttribute("d", shapePath(GF_COLOR, t));
      light.current?.setAttribute("d", shapePath(GF_LIGHT, t));
      if (now - start < FLOOR) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      anims.forEach((a) => a.cancel());
    };
  }, []);
  return (
    <span
      data-slot="agent-crew-got"
      className="absolute inset-0 z-0 overflow-hidden rounded-[inherit] pointer-events-none [container-type:size] isolate motion-reduce:hidden [--acrc-floor-1:color-mix(in_srgb,color-mix(in_srgb,var(--acrc-c)_55%,#fff)_55%,transparent)] [--acrc-floor-2:color-mix(in_srgb,var(--acrc-c)_50%,transparent)] [--acrc-floor-3:color-mix(in_srgb,color-mix(in_srgb,var(--acrc-c)_85%,#000)_45%,transparent)]"
      data-side={side}
      aria-hidden="true"
    >
      <span
        ref={floorRef}
        className="absolute top-0 left-0 w-[100cqw] h-[100cqh] opacity-0 [container-type:inline-size] after:content-[''] after:absolute after:inset-0 after:bg-white/40 dark:after:bg-transparent"
      >
        <span
          className={cn(
            "absolute [container-type:inline-size]",
            side === "top"
              ? "inset-0 rotate-180"
              : side === "left"
                ? "top-0 left-0 w-[100cqh] h-[100cqw] origin-top-left [transform:translateX(100cqw)_rotate(90deg)]"
                : "inset-0",
          )}
        >
          <span className="absolute top-0 bottom-0 left-1/2 w-[208px] -ml-[104px] [container-type:inline-size]">
            <span className="absolute pointer-events-none left-[calc(-290*100cqw/2200)] bottom-[calc(-484.5*100cqw/2200)] w-[calc(2864.5*100cqw/2200)] h-[calc(931.5*100cqw/2200)] [&_svg]:[filter:blur(calc(145.65*100cqw/2200))]">
              <span
                ref={colorBleedRef}
                className="absolute inset-[-31.27%_-10.17%] origin-[50%_70%] [&_svg]:absolute [&_svg]:inset-0 [&_svg]:block [&_svg]:size-full [&_svg]:overflow-visible"
              >
                <svg viewBox="0 0 3447.1 1514.1" preserveAspectRatio="none">
                  <defs>
                    <linearGradient
                      id={`${id}-fill`}
                      x1="1723.8"
                      y1="423.3"
                      x2="1723.8"
                      y2="894.3"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop style={{ stopColor: "var(--acrc-floor-1)" }} />
                      <stop offset="0.302885" style={{ stopColor: "var(--acrc-floor-2)" }} />
                      <stop offset="0.673077" style={{ stopColor: "var(--acrc-floor-3)" }} />
                    </linearGradient>
                  </defs>
                  <path ref={color} d={shapePath(GF_COLOR, 0)} fill={`url(#${id}-fill)`} />
                </svg>
              </span>
            </span>
            <span className="absolute pointer-events-none left-[calc(-65*100cqw/2200)] bottom-[calc(-507*100cqw/2200)] w-[calc(2414*100cqw/2200)] h-[calc(785*100cqw/2200)] [mix-blend-mode:plus-lighter] dark:opacity-20 [&_svg]:[filter:blur(calc(122.74*100cqw/2200))]">
              <span
                ref={lightBleedRef}
                className="absolute inset-[-31.27%_-10.17%] origin-[50%_70%] [&_svg]:absolute [&_svg]:inset-0 [&_svg]:block [&_svg]:size-full [&_svg]:overflow-visible"
              >
                <svg viewBox="0 0 2904.96 1275.97" preserveAspectRatio="none">
                  <path ref={light} d={shapePath(GF_LIGHT, 0)} fill="#fff" fillOpacity="0.8" />
                </svg>
              </span>
            </span>
          </span>
        </span>
      </span>
    </span>
  );
}

type DetailsProps = {
  agent: CrewAgent;
  color?: string;
  formatCost: (n: number) => string;
  at: { x: number; y: number; w: number; up: boolean } | null;
  onClose: () => void;
  onSteer?: (action: CrewSteer, message?: string) => void;
  ref: Ref<HTMLDivElement>;
};

const STEER_SAID: Record<CrewSteer, string> = {
  pause: "Paused",
  resume: "Resumed",
  stop: "Stopped",
  retry: "Retrying",
  message: "Sent to",
  approve: "Approved for",
  decline: "Declined for",
};
function Details({ agent: a, color, formatCost, at, onClose, onSteer, ref }: DetailsProps) {
  const [composing, setComposing] = useState(false);
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (composing) input.current?.focus();
  }, [composing]);

  const acts: { action: CrewSteer; label: string; primary?: boolean }[] =
    a.status === "waiting"
      ? [
          { action: "decline", label: "Decline" },
          { action: "approve", label: "Approve", primary: true },
        ]
      : a.status === "active"
        ? [
            { action: "pause", label: "Pause" },
            { action: "stop", label: "Stop" },
          ]
        : a.status === "paused"
          ? [
              { action: "stop", label: "Stop" },
              { action: "resume", label: "Resume", primary: true },
            ]
          : a.status === "failed"
            ? [{ action: "retry", label: "Retry", primary: true }]
            : [];
  const running = a.started !== undefined && a.ended === undefined && !resting(a.status);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [running]);
  const cost = realCost(a.cost);
  const time =
    a.started !== undefined
      ? took((a.ended ?? (running ? now : a.started)) - a.started)
      : undefined;
  return (
    <div
      ref={ref}
      data-slot="agent-crew-panel"
      className={cn(
        "fixed inset-auto m-0 overflow-visible grid gap-2 rounded-md border-0 bg-popover px-2.5 pt-2.5 pb-[11px] font-sans text-[12px] leading-4 text-popover-foreground antialiased shadow-[0_0_0_0.5px_var(--border),0_12px_28px_-10px_rgb(0_0_0/0.18),0_1px_2px_0_rgb(0_0_0/0.05)] [&:not(:popover-open)]:hidden [&_p]:m-0 [&_svg]:block [&_svg]:flex-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:animation-duration-200 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]",
        at?.up ? "motion-safe:slide-in-from-bottom-1" : "motion-safe:slide-in-from-top-1",
      )}
      popover="manual"
      role="dialog"
      aria-label={`${a.name} – details`}
      data-up={at?.up ? "" : undefined}
      style={
        {
          left: at?.x ?? 0,
          top: at?.y ?? 0,
          width: at?.w,
          visibility: at ? undefined : "hidden",
          "--acrc-c": color,
        } as CSSProperties
      }
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span
          className="flex-1 min-w-0 overflow-hidden font-medium whitespace-nowrap text-ellipsis text-popover-foreground"
          dir="auto"
        >
          {a.name}
        </span>
        <button
          type="button"
          className="grid flex-none place-items-center size-5 -my-0.5 -me-[3px] p-0 border-0 rounded-[5px] bg-transparent text-muted-foreground cursor-pointer transition-[background-color,color] duration-[140ms] hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(hover:none)_and_(pointer:coarse)]:size-8 [@media(hover:none)_and_(pointer:coarse)]:-my-2 [@media(hover:none)_and_(pointer:coarse)]:-me-2 motion-reduce:transition-none"
          aria-label="Close"
          onClick={onClose}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M18 6L6 18M6 6L18 18"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="2"
            />
          </svg>
        </button>
      </div>
      {a.task && (
        <p
          className="line-clamp-3 overflow-hidden wrap-anywhere text-muted-foreground"
          dir="auto"
          title={a.task}
        >
          {a.task}
        </p>
      )}
      {a.model && (
        <div className="flex flex-wrap gap-1">
          <span
            className="inline-flex items-center gap-[5px] max-w-full h-[22px] ps-[5px] pe-[7px] rounded-sm bg-muted/60 text-muted-foreground [&>span:last-child]:truncate forced-colors:border forced-colors:border-[CanvasText]"
            title={a.model}
          >
            {a.modelLogo && (
              <span
                className="grid flex-none place-items-center size-3 [&>svg]:size-3"
                aria-hidden="true"
              >
                {a.modelLogo}
              </span>
            )}
            <span dir="auto">{a.model}</span>
          </span>
        </div>
      )}
      {(time || cost !== undefined || a.context !== undefined) && (
        <dl className="grid grid-cols-3 gap-2 m-0 py-2 border-y-[0.5px] border-border [&>div]:grid [&>div]:gap-px [&>div]:min-w-0 [&_dt]:text-[11px] [&_dt]:leading-[14px] [&_dt]:text-muted-foreground [&_dd]:m-0 [&_dd]:truncate [&_dd]:font-medium [&_dd]:text-foreground [&_dd]:tabular-nums">
          {time && (
            <div>
              <dt>{running ? "Running" : "Time"}</dt>
              <dd>{time}</dd>
            </div>
          )}
          {cost !== undefined && (
            <div>
              <dt>Cost</dt>
              <dd>{formatCost(cost)}</dd>
            </div>
          )}
          {a.context !== undefined && (
            <div>
              <dt>Tokens</dt>
              <dd>{a.contextLimit ? kTokens(used(a)) : `${pct(a.context)}%`}</dd>
            </div>
          )}
        </dl>
      )}
      {!!a.tools?.length && (
        <div className="flex flex-wrap gap-1">
          {a.tools.map((t) => (
            <span
              key={t.name}
              className="inline-flex items-center gap-[5px] max-w-full h-[22px] ps-[5px] pe-[7px] rounded-sm bg-muted/60 text-muted-foreground [&>span:last-child]:truncate forced-colors:border forced-colors:border-[CanvasText]"
            >
              <span
                className="grid flex-none place-items-center size-3 [&>svg]:size-3"
                aria-hidden="true"
              >
                {t.logo}
              </span>
              <span dir="auto">{t.name}</span>
            </span>
          ))}
        </div>
      )}
      {a.last && (
        <p
          className="flex gap-[5px] wrap-anywhere text-muted-foreground [&>svg]:flex-none [&>svg]:size-[11px] [&>svg]:mt-0.5 [&_b]:font-medium [&_b]:text-foreground/80"
          dir="auto"
        >
          <InArrow />
          <span>
            <b>{a.last.from}</b> {a.last.text}
          </span>
        </p>
      )}
      {onSteer &&
        (composing ? (
          <form
            className="flex gap-1.5 m-0 pt-0.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!text.trim()) return;
              onSteer("message", text.trim());
              setText("");
              setComposing(false);
            }}
          >
            <input
              ref={input}
              className="flex-1 min-w-0 h-[26px] m-0 px-2 border-0 rounded-sm bg-muted/60 font-sans text-[12px] text-foreground shadow-[inset_0_0_0_0.5px_var(--border)] outline-none placeholder:text-muted-foreground transition-shadow duration-[140ms] focus:shadow-[inset_0_0_0_1px_var(--input)] [@media(hover:none)_and_(pointer:coarse)]:h-9 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={`Tell ${a.name}…`}
              aria-label={`Message to ${a.name}`}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.stopPropagation();
                  setComposing(false);
                }
              }}
            />
            <button
              type="submit"
              className={steerBtnVariants({ primary: true, iconOnly: true })}
              data-primary=""
              data-icon=""
              aria-label="Send"
              disabled={!text.trim()}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 19V5M12 5L6 11M12 5L18 11"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.2"
                />
              </svg>
            </button>
          </form>
        ) : (
          <div className="flex gap-1.5 pt-0.5">
            <button type="button" className={steerBtnVariants()} onClick={() => setComposing(true)}>
              Message
            </button>
            {acts.map((x) => (
              <button
                key={x.action}
                type="button"
                className={steerBtnVariants({ primary: !!x.primary })}
                data-primary={x.primary ? "" : undefined}
                onClick={() => onSteer(x.action)}
              >
                {x.label}
              </button>
            ))}
          </div>
        ))}
    </div>
  );
}

function ProjectSwitch({
  projects,
  value,
  onChange,
}: {
  projects: CrewProject[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const uid = useId();
  const byKey = useRef(false);
  const cur = projects.find((p) => p.id === value) ?? projects[0];
  useEffect(() => {
    if (!open) return;
    setHi(
      Math.max(
        0,
        projects.findIndex((p) => p.id === cur.id),
      ),
    );

    list.current?.focus({ focusVisible: byKey.current } as FocusOptions);
    const away = (e: Event) => {
      const t = getEventTarget(e) as Node;
      if (!list.current?.contains(t) && !btn.current?.contains(t)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("focusin", away);
    };
  }, [open]);
  const choose = (p: CrewProject, key = false) => {
    setOpen(false);
    btn.current?.focus({ focusVisible: key } as FocusOptions);
    if (p.id !== value) onChange(p.id);
  };
  return (
    <div data-slot="agent-crew-proj" className="relative flex-[0_1_auto] min-w-0 me-auto -ms-2">
      <button
        ref={btn}
        type="button"
        className="group/proj inline-flex items-center gap-1.5 max-w-full h-7 m-0 ps-2 pe-1.5 border-0 rounded-sm bg-transparent font-sans font-medium text-foreground cursor-pointer transition-colors duration-[140ms] hover:bg-muted aria-expanded:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&>svg:first-child]:text-muted-foreground [@media(hover:none)_and_(pointer:coarse)]:h-9 motion-reduce:transition-none"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={(e) => {
          byKey.current = e.detail === 0;
          setOpen((o) => !o);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            byKey.current = true;
            setOpen(true);
          }
        }}
      >
        <FolderIcon />
        <span className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis" dir="auto">
          {cur.name}
        </span>
        <Chevron />
      </button>
      {open && (
        <div
          ref={list}
          data-slot="agent-crew-proj-menu"
          className="absolute top-[calc(100%+6px)] start-0 z-8 grid gap-px w-[300px] max-w-[calc(100vw-32px)] max-[480px]:w-[min(320px,calc(100vw-24px))] p-1 rounded-lg border-0 bg-popover shadow-[0_0_0_0.5px_var(--border),0_12px_28px_-10px_rgb(0_0_0/0.18),0_1px_2px_0_rgb(0_0_0/0.05)] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
          role="listbox"
          tabIndex={-1}
          aria-label="Projects"
          aria-activedescendant={`${uid}-${hi}`}
          onKeyDown={(e) => {
            const n = projects.length;
            if (e.key === "ArrowDown") setHi((h) => (h + 1) % n);
            else if (e.key === "ArrowUp") setHi((h) => (h - 1 + n) % n);
            else if (e.key === "Home") setHi(0);
            else if (e.key === "End") setHi(n - 1);
            else if (e.key === "Enter" || e.key === " ") choose(projects[hi], true);
            else if (e.key === "Escape") {
              setOpen(false);
              btn.current?.focus();
            } else if (e.key === "Tab") setOpen(false);
            else return;
            if (e.key !== "Tab") e.preventDefault();
          }}
        >
          {projects.map((p, i) => (
            <div
              key={p.id}
              id={`${uid}-${i}`}
              role="option"
              aria-selected={p.id === cur.id}
              className="flex items-center gap-2 min-w-0 h-8 px-2 rounded-sm text-[13px] text-popover-foreground cursor-pointer data-[hi]:bg-muted [&>svg:first-child]:flex-none [&>svg:first-child]:text-muted-foreground [@media(hover:none)_and_(pointer:coarse)]:h-11"
              data-hi={i === hi ? "" : undefined}
              onPointerMove={() => setHi(i)}
              onClick={() => choose(p)}
            >
              <FolderIcon />
              <span
                className="flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                dir="auto"
                title={p.name}
              >
                {p.name}
              </span>
              {p.needsYou ? (
                <span className="flex-none text-[11px] tabular-nums text-warning" data-wait="">
                  {p.needsYou} needs you
                </span>
              ) : p.working ? (
                <span className="flex-none text-[11px] tabular-nums text-muted-foreground">
                  {p.working} working
                </span>
              ) : null}
              <span className="grid flex-none place-items-center w-3 text-popover-foreground">
                {p.id === cur.id && <Check />}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
