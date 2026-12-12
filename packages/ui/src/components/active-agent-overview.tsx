"use client";

import { formatDuration as took } from "../internal/duration";
import { wordInitials as initials } from "../internal/identity";
import { place } from "../internal/layout";
import { cva } from "class-variance-authority";
import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { createUseNow } from "../internal/use-now";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";
import { SparkOutlineIcon as Spark } from "../internal/inline-icons";

import { type AgentDecision, type AgentStatus } from "../lib/agent-run";
import { useRequestActions } from "../internal/use-request-actions";
import { useMessages } from "../internal/locale";

export type FleetAgentStatus = AgentStatus | "stopped";

export type FleetAgent = {
  requestId?: string;
  id: string;
  name: string;
  task: string;
  model?: string;
  avatar?: ReactNode;
  tools?: ReactNode[];
  status: FleetAgentStatus;
  steps?: FleetStep[];
  ask?: string;
  error?: string;
  cost?: number;
  started?: number;
  ended?: number;
  children?: FleetAgent[];
};

export type FleetStep = {
  title: string;
  status?: FleetAgentStatus;
  tool?: ReactNode;
  took?: number;
};

export type FleetAction = AgentDecision;

export type ActiveAgentOverviewProps = {
  agents: FleetAgent[];
  open?: string | null;
  defaultOpen?: string | null;
  onOpenChange?: (id: string | null) => void;
  onSelect?: (agent: FleetAgent) => void;
  onResolve?: (agent: FleetAgent, action: FleetAction) => void;
  now?: number;
  formatCost?: (amount: number) => string;
  title?: string;
  highlight?: string | null;
  className?: string;
};

const STATUS: Record<FleetAgentStatus, string> = {
  queued: "Queued",
  running: "Running",
  waiting: "Needs you",
  done: "Done",
  failed: "Failed",
  stopped: "Stopped",
};

const dollars = (n: number): string =>
  n < 0
    ? `-${dollars(-n)}`
    : n > 0 && n < 0.005
      ? "<$0.01"
      : `$${n < 10 ? n.toFixed(2) : Math.round(n).toLocaleString("en-US")}`;
const count = new Intl.NumberFormat("en-US");

const walk = (a: FleetAgent): FleetAgent[] => [a, ...(a.children ?? []).flatMap(walk)];
const costOf = (a: FleetAgent): number =>
  (a.cost ?? 0) + (a.children ?? []).reduce((sum, c) => sum + costOf(c), 0);

const muted = (s: FleetAgentStatus) => s === "queued" || s === "stopped";

const sayOf = (a: FleetAgent): { text: string; kind?: "waiting" | "failed" | "running" } => {
  const subs = walk(a).slice(1);
  if (!subs.length) return { text: "No sub-agents" };
  const n = (s: FleetAgentStatus) => subs.filter((x) => x.status === s).length;
  if (n("waiting")) return { text: `${count.format(n("waiting"))} needs you`, kind: "waiting" };
  if (n("failed")) return { text: `${count.format(n("failed"))} failed`, kind: "failed" };
  if (n("running"))
    return {
      text: `${count.format(n("running"))}/${count.format(subs.length)} running`,
      kind: "running",
    };
  if (n("done") === subs.length)
    return {
      text: subs.length === 1 ? "Done" : `All ${count.format(subs.length)} done`,
    };
  return {
    text: subs.length === 1 ? "1 sub-agent" : `${count.format(subs.length)} sub-agents`,
  };
};

const StatusIcon = ({ status }: { status: FleetAgentStatus }) => {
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
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="block flex-none"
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
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="block flex-none"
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
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="block flex-none"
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
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="block flex-none"
      >
        <rect x="6" y="6" width="12" height="12" rx="2.5" stroke="currentColor" strokeWidth="2.2" />
      </svg>
    );
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="block flex-none"
    >
      <circle cx="12" cy="12" r="3.5" fill="currentColor" />
    </svg>
  );
};

const EXIT = 220;
const MOVE = 420;
const STAGGER = 50;
const EASE = "cubic-bezier(0.32, 0.72, 0.24, 1)";
const BEATS = 8;
const AFTER_LINK = 90;

type Link = { id: string; d: string; muted: boolean };
type Dot = { id: string; at: [number, number]; muted: boolean };
type Geo = {
  key: string | null;
  links: Link[];
  dots: Dot[];
  w: number;
  h: number;
};

const useNow = createUseNow(1000);

const Took = ({ since, until, now }: { since: number; until?: number; now?: number }) => {
  const tick = useNow(until === undefined && now === undefined);
  return <>{took((until ?? now ?? tick) - since)}</>;
};

const statusBadgeVariants = cva(
  "inline-flex h-[18px] flex-none items-center gap-1 self-start rounded-[4px] ps-1 pe-1.5 text-[11px] leading-4 font-medium whitespace-nowrap",
  {
    variants: {
      status: {
        queued: "bg-foreground/[0.05] dark:bg-foreground/[0.08] text-muted-foreground",
        stopped: "bg-foreground/[0.05] dark:bg-foreground/[0.08] text-muted-foreground",
        running: "bg-info-soft text-info",
        waiting: "bg-warning-soft text-warning",
        done: "bg-success-soft text-success",
        failed: "bg-destructive-soft text-destructive",
      },
    },
  },
);

const popButtonVariants = cva(
  "m-0 inline-flex h-5 cursor-pointer items-center rounded-sm border-0 px-2 font-inherit text-[11px] leading-4 font-medium [-webkit-tap-highlight-color:transparent] transition-[background-color,opacity] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-7 [@media(pointer:coarse)]:px-2.5 motion-reduce:transition-none",
  {
    variants: {
      tone: {
        secondary:
          "bg-card text-foreground shadow-xs ring-1 ring-border hover:bg-muted forced-colors:border forced-colors:border-[ButtonText]",
        primary:
          "bg-primary text-primary-foreground hover:opacity-88 forced-colors:border forced-colors:border-[ButtonText]",
      },
    },
  },
);

const liveAmountClass =
  "bg-[linear-gradient(90deg,currentColor_0%,currentColor_38%,color-mix(in_srgb,currentColor_28%,var(--card))_50%,currentColor_62%,currentColor_100%)] bg-[length:300%_100%] bg-clip-text [-webkit-text-fill-color:transparent] motion-safe:[animation:shimmer_1100ms_linear_infinite] motion-reduce:bg-none motion-reduce:[-webkit-text-fill-color:currentColor]";

const cleanCardShadow =
  "shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_rgb(0_0_0/0.4)]";
const cleanCardHover =
  "hover:shadow-[0_0_0_0.5px_var(--border),0_2px_6px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.06)] dark:hover:shadow-[0_0_0_0.5px_rgb(255_255_255/0.14),0_2px_6px_rgb(0_0_0/0.5)]";

const toolTileClass =
  "grid size-4 flex-none place-items-center rounded-[4px] bg-card shadow-[0_0_0_0.5px_var(--border),0_1px_1px_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.1)] [&:not(:first-child)]:-ml-1 [&_svg]:block [&_svg]:size-2.5 [&_svg]:flex-none";

export function ActiveAgentOverview({
  agents,
  open,
  defaultOpen,
  onOpenChange,
  onSelect,
  onResolve,
  now: nowProp,
  formatCost = dollars,
  title = "Agents",
  highlight,
  className,
}: ActiveAgentOverviewProps) {
  const everyone = agents.flatMap(walk);
  const messages = useMessages();
  const actions = useRequestActions<void>(
    new Map(
      everyone.map((a) => [
        a.id,
        JSON.stringify([a.requestId, a.status, a.started, a.task, a.ask, a.error]),
      ]),
    ),
  );
  const uid = useId();
  const [innerOpen, setInnerOpen] = useState<string | null>(() =>
    defaultOpen === undefined ? (agents[0]?.id ?? null) : defaultOpen,
  );
  const lead = highlight ? agents.find((a) => walk(a).some((x) => x.id === highlight)) : undefined;
  const pathTo = (a: FleetAgent): string[] | null =>
    a.id === highlight
      ? [a.id]
      : (a.children ?? []).reduce<string[] | null>(
          (found, k) => found ?? (pathTo(k) ? [a.id, ...pathTo(k)!] : null),
          null,
        );
  const kept = new Set(lead ? (pathTo(lead) ?? []) : []);
  const faded = (id: string) => (lead && !kept.has(id) ? "" : undefined);
  const openId = lead ? lead.id : open !== undefined ? open : innerOpen;

  const choose = (id: string) => {
    const next = openId === id ? null : id;
    setInnerOpen(next);
    onOpenChange?.(next);
  };

  const [shown, setShown] = useState<string | null>(openId);
  const [leaving, setLeaving] = useState(false);
  const shownAgent = agents.find((a) => a.id === shown) ?? null;
  const subs = shownAgent ? walk(shownAgent).slice(1) : [];
  const exitTotal = EXIT + Math.min(Math.max(0, subs.length - 1), BEATS) * STAGGER;
  const timer = useRef(0);
  useEffect(() => {
    window.clearTimeout(timer.current);
    if (openId === shown) {
      setLeaving(false);
      return;
    }
    if (!subs.length || reduced()) {
      setShown(openId);
      setLeaving(false);
      return;
    }
    setLeaving(true);
    timer.current = window.setTimeout(() => {
      setShown(openId);
      setLeaving(false);
    }, exitTotal + 40);
  }, [openId, shown]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const ent = useRef<{
    key: string | null;
    delays: Map<string, number>;
    settled: boolean;
  }>({ key: null, delays: new Map(), settled: false });
  if (ent.current.key !== shown) ent.current = { key: shown, delays: new Map(), settled: false };
  let fresh = 0;
  for (const s of subs)
    if (!ent.current.delays.has(s.id))
      ent.current.delays.set(s.id, ent.current.settled ? 0 : Math.min(fresh++, BEATS) * STAGGER);
  const enterOf = (id: string) => ent.current.delays.get(id) ?? 0;
  const leaveOf = new Map(
    subs.map((s, i) => [s.id, Math.min(subs.length - 1 - i, BEATS) * STAGGER]),
  );

  const [pop, setPop] = useState<string | null>(null);
  const byKey = useRef(false);
  const [stop, setStop] = useState<string | null>(null);
  useEffect(() => setPop(null), [openId, shown]);
  useEffect(() => {
    if (!pop) return;
    const away = (e: PointerEvent) => {
      if (!nodes.current.get(pop)?.contains(getEventTarget(e) as Node)) setPop(null);
    };
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      nodes.current.get(pop)?.focus();
      setPop(null);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [pop]);

  const rootRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const branchRef = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<string, HTMLElement>());
  const keep = (id: string) => (el: HTMLElement | null) => {
    if (el) nodes.current.set(id, el);
    else nodes.current.delete(id);
  };
  const [wide, setWide] = useState(true);
  const deepest = Math.max(
    1,
    ...agents.map((a) => Math.max(0, ...walk(a).map((x) => depthIn(a, x.id)))),
  );

  const [narrowOpen, setNarrowOpen] = useState(false);
  const [branchSettled, setBranchSettled] = useState(false);
  useEffect(() => {
    if (wide || !shown) {
      setNarrowOpen(false);
      setBranchSettled(false);
      return;
    }
    if (leaving) {
      setNarrowOpen(false);
      setBranchSettled(false);
      return;
    }
    if (reduced()) {
      setNarrowOpen(true);
      setBranchSettled(true);
      return;
    }
    setNarrowOpen(false);
    setBranchSettled(false);
    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setNarrowOpen(true));
    });
    const fallback = window.setTimeout(() => setBranchSettled(true), 420);
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.clearTimeout(fallback);
    };
  }, [shown, wide, leaving]);

  const [geo, setGeo] = useState<Geo>({
    key: null,
    links: [],
    dots: [],
    w: 0,
    h: 0,
  });
  const drawn = useRef("");
  const measure = () => {
    const body = bodyRef.current;
    const list = listRef.current;
    if (!body || !list) return;

    const branch = branchRef.current;
    const from = shown ? nodes.current.get(shown) : undefined;
    if (wide && branch && from) {
      const want = from.offsetTop + from.offsetHeight / 2 - branch.offsetHeight / 2;
      const top = `${Math.round(Math.max(0, Math.min(want, list.offsetHeight - branch.offsetHeight)))}px`;
      if (branch.style.marginTop !== top) {
        const glide = branch.style.marginTop !== "" && !reduced();
        branch.style.transition = glide ? `margin-top ${MOVE}ms ${EASE}` : "none";
        branch.style.marginTop = top;
        if (glide) follow(MOVE + 40);
      }
    }

    const links: Link[] = [];
    const dots: Dot[] = [];
    const R = 8;
    const visit = (a: FleetAgent, pe: HTMLElement, side: boolean) => {
      const kids = a.children ?? [];
      if (!kids.length) return;
      const p = place(pe, body);
      let live = false;
      for (const k of kids) {
        const ce = nodes.current.get(k.id);
        if (!ce) continue;
        const q = place(ce, body);
        if (!muted(k.status)) live = true;
        let d: string;
        if (side) {
          const x1 = p.x + p.w;
          const y1 = p.y + p.h / 2;
          const x2 = q.x;
          const y2 = q.y + 21;
          const xm = Math.round(x1 + (x2 - x1) / 2);
          const dy = y2 - y1;
          const r = Math.max(0, Math.min(R, Math.abs(dy) / 2, (x2 - x1) / 4));
          const s = Math.sign(dy);
          d =
            Math.abs(dy) < 1
              ? `M${x1} ${y1}H${x2}`
              : `M${x1} ${y1}H${xm - r}Q${xm} ${y1} ${xm} ${y1 + s * r}V${y2 - s * r}Q${xm} ${y2} ${xm + r} ${y2}H${x2}`;
        } else {
          const x1 = p.x + 21;
          const y1 = p.y + p.h;
          const x2 = q.x;
          const y2 = q.y + 21;
          const r = Math.max(0, Math.min(R, (x2 - x1) / 2, (y2 - y1) / 2));
          d =
            x2 - x1 < 2
              ? `M${x1} ${y1}V${q.y}`
              : `M${x1} ${y1}V${y2 - r}Q${x1} ${y2} ${x1 + r} ${y2}H${x2}`;
        }
        links.push({ id: k.id, d, muted: muted(k.status) });
        visit(k, ce, false);
      }
      dots.push({
        id: a.id,
        at: side ? [p.x + p.w, p.y + p.h / 2] : [p.x + 21, p.y + p.h],
        muted: !live,
      });
    };
    if (shownAgent && from) visit(shownAgent, from, wide);
    const next: Geo = {
      key: shown,
      links,
      dots,
      w: body.offsetWidth,
      h: body.offsetHeight,
    };
    const key = JSON.stringify(next);
    if (key !== drawn.current) {
      drawn.current = key;
      setGeo(next);
    }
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

  useLayoutEffect(() => {
    measure();
    ent.current.settled = true;
  });

  useLayoutEffect(() => {
    if (!wide) follow(480);
  }, [shown, wide]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const body = bodyRef.current;
    if (!root || !body) return;
    const fit = () => {
      const cs = getComputedStyle(root);
      const v = (name: string, fallback: number) =>
        parseFloat(cs.getPropertyValue(name)) || fallback;
      setWide(
        root.offsetWidth >=
          v("--ui-agfc-main-w", 288) +
            v("--ui-agfc-gap", 56) +
            v("--ui-agfc-card-w", 240) +
            v("--ui-agfc-indent", 32) * (deepest - 1),
      );
      latest.current();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(root);
    ro.observe(body);
    return () => ro.disconnect();
  }, [deepest]);

  const task = (a: FleetAgent) => (
    <span
      className="flex min-w-0 items-center gap-1.5 text-xs leading-4 text-muted-foreground"
      title={a.task}
    >
      {a.tools && a.tools.length > 0 && (
        <span className="inline-flex flex-none" aria-hidden="true">
          {(a.tools.length > 4 ? a.tools.slice(0, 3) : a.tools).map((tool, i) => (
            <span key={i} className={toolTileClass}>
              {tool}
            </span>
          ))}
          {a.tools.length > 4 && (
            <span
              className={cn(
                toolTileClass,
                "w-auto min-w-4 px-[3px] text-[9px] leading-4 font-semibold tabular-nums text-muted-foreground",
              )}
            >
              +{a.tools.length - 3}
            </span>
          )}
        </span>
      )}
      <span className="min-w-0 flex-1 truncate" dir="auto">
        {a.task}
      </span>
    </span>
  );

  const top = (a: FleetAgent) => (
    <span className="flex min-w-0 items-center gap-2">
      <span
        className="grid size-[22px] flex-none place-items-center rounded-sm bg-card text-[10px] font-medium text-muted-foreground shadow-[0_0_0_0.5px_var(--border),0_1px_1px_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.1)] data-[logo]:[&_svg]:size-[13px]"
        data-logo={a.avatar ? "" : undefined}
      >
        {a.avatar ?? initials(a.name)}
      </span>
      <span className="grid min-w-0 flex-1">
        <span className="truncate leading-4 font-medium text-foreground" dir="auto" title={a.name}>
          {a.name}
        </span>
        {a.model && (
          <span
            className="truncate text-[11px] leading-[14px] text-muted-foreground"
            title={a.model}
          >
            {a.model}
          </span>
        )}
      </span>
      <span className={statusBadgeVariants({ status: a.status })} data-status={a.status}>
        <StatusIcon status={a.status} />
        {STATUS[a.status]}
      </span>
    </span>
  );

  const spent = (a: FleetAgent, inFoot = false) => {
    const end =
      a.ended ?? (a.status === "running" || a.status === "waiting" ? undefined : a.started);
    const isLive = walk(a).some((x) => x.status === "running");
    return (
      <span
        className={cn(
          "min-w-0 truncate text-[11px] leading-4 font-medium tabular-nums text-foreground",
          inFoot && "ml-auto flex-none",
        )}
        title={a.children?.length ? "With its sub-agents" : undefined}
      >
        <span className={cn(isLive && liveAmountClass)} data-live={isLive ? "" : undefined}>
          {formatCost(costOf(a))}
        </span>
        {a.started ? (
          <span className="font-normal text-muted-foreground">
            {" · "}
            <Took since={a.started} until={end} now={nowProp} />
          </span>
        ) : null}
      </span>
    );
  };

  const step = (e: KeyboardEvent, i: number) => {
    const to =
      e.key === "ArrowDown"
        ? i + 1
        : e.key === "ArrowUp"
          ? i - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? agents.length - 1
              : -1;
    if (to < 0 || to >= agents.length || to === i) return;
    e.preventDefault();
    nodes.current.get(agents[to].id)?.focus();
  };

  const main = (a: FleetAgent, i: number) => {
    const say = sayOf(a);
    const all = walk(a).slice(1);
    const isOpen = a.id === openId;
    const isFaded = faded(a.id) !== undefined;
    const isUnpicked = !!openId && !isOpen;
    return (
      <button
        type="button"
        data-slot="agent-fleet-main"
        className={cn(
          "relative m-0 grid w-full min-w-0 cursor-pointer gap-1.5 rounded-[10px] border-0 bg-card px-2.5 pt-2.5 pb-2 text-left font-inherit text-inherit [-webkit-tap-highlight-color:transparent] transition-[box-shadow,opacity] duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
          cleanCardShadow,
          cleanCardHover,
          isUnpicked && "opacity-50 hover:opacity-85 focus-visible:opacity-85 dark:opacity-45",
          isFaded && "!opacity-50 dark:!opacity-45",
        )}
        data-status={a.status}
        data-faded={faded(a.id)}
        data-open={isOpen ? "" : undefined}
        aria-expanded={isOpen}
        aria-controls={a.id === shown ? `${uid}-tree` : undefined}
        ref={keep(a.id)}
        onClick={() => choose(a.id)}
        onKeyDown={(e) => step(e, i)}
        onFocus={() => setStop(a.id)}
        tabIndex={
          a.id ===
          (agents.some((x) => x.id === stop)
            ? stop
            : openId && agents.some((x) => x.id === openId)
              ? openId
              : agents[0]?.id)
            ? 0
            : -1
        }
      >
        {top(a)}
        {task(a)}
        <span className="flex min-h-5 min-w-0 items-center gap-2">
          <span
            className="inline-flex min-w-0 flex-[0_1_auto] items-center gap-[5px] text-[11px] leading-4 font-medium tabular-nums text-muted-foreground"
            data-kind={say.kind}
          >
            {all.length > 0 && (
              <svg
                className="block flex-none -rotate-90"
                width="10"
                height="10"
                viewBox="0 0 12 12"
                aria-hidden="true"
              >
                <circle
                  cx="6"
                  cy="6"
                  r="5.25"
                  className="fill-none stroke-current [stroke-width:1.5]"
                />
                <circle
                  cx="6"
                  cy="6"
                  r="1.75"
                  pathLength={1}
                  className="fill-none stroke-current [stroke-dasharray:1_1] [stroke-width:3.5] transition-[stroke-dashoffset] duration-[600ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none"
                  style={{
                    strokeDashoffset:
                      1 -
                      all.filter(
                        (s) =>
                          s.status === "done" || s.status === "failed" || s.status === "stopped",
                      ).length /
                        all.length,
                  }}
                />
              </svg>
            )}
            <span className="min-w-0 truncate">{say.text}</span>
          </span>
          {spent(a, true)}
        </span>
      </button>
    );
  };

  const sub = (a: FleetAgent) => {
    const gone = leaving;
    const steps = a.steps ?? [];
    const stuck = !!onResolve && (a.status === "waiting" || a.status === "failed");
    const asks = a.status === "waiting";
    const canPop = steps.length > 0 || stuck;
    const popped = pop === a.id && !gone;
    const live = !gone && (!!onSelect || canPop);
    const isFaded = faded(a.id) !== undefined;
    const isQuiet = muted(a.status);
    const press = (key = false) => {
      byKey.current = key;
      onSelect?.(a);
      if (canPop) setPop((p) => (p === a.id ? null : a.id));
    };
    const finished = steps.filter((s) => (s.status ?? "done") === "done").length;
    return (
      <div className="relative min-w-0">
        <div
          data-slot="agent-fleet-sub"
          className={cn(
            "relative grid min-w-0 gap-1.5 rounded-[10px] bg-card px-2.5 pt-2.5 pb-2 transition-[box-shadow,opacity] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
            cleanCardShadow,
            wide ? "w-[var(--ui-agfc-card-w,240px)]" : "w-auto",
            gone
              ? "pointer-events-none motion-safe:animate-out motion-safe:fade-out-0 motion-safe:slide-out-to-left-2 motion-safe:zoom-out-95 motion-safe:animation-duration-[220ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
              : "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-2 motion-safe:zoom-in-95 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
            live && cn("cursor-pointer", cleanCardHover),
            popped && "z-5 shadow-[0_0_0_0.5px_var(--input),0_2px_6px_-1px_rgb(0_0_0/0.1)]",
            isQuiet && "[&>*:not([data-slot='agent-fleet-popover'])]:opacity-60",
            isFaded && "!opacity-50 dark:!opacity-45",
          )}
          data-status={a.status}
          data-faded={faded(a.id)}
          data-leaving={gone ? "" : undefined}
          data-popped={popped ? "" : undefined}
          style={{
            animationDelay: `${gone ? (leaveOf.get(a.id) ?? 0) : enterOf(a.id) + AFTER_LINK}ms`,
          }}
          ref={keep(a.id)}
          onClick={live ? () => press() : undefined}
          role={live ? "button" : undefined}
          tabIndex={live ? 0 : undefined}
          aria-haspopup={canPop ? "dialog" : undefined}
          aria-expanded={canPop ? popped : undefined}
          onKeyDown={
            live
              ? (e) => {
                  if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    press(true);
                  }
                }
              : undefined
          }
          data-clickable={live ? "" : undefined}
        >
          {top(a)}
          {task(a)}
          <div className="flex min-h-5 items-center gap-2">
            {spent(a)}
            {stuck ? (
              <span
                className={cn(
                  "my-0 -mr-0.5 ml-auto inline-flex h-5 flex-none cursor-pointer items-center rounded-sm border-0 bg-card px-2 font-inherit text-[11px] leading-4 font-medium text-foreground shadow-[0_0_0_0.5px_var(--border),0_1px_1px_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.1)] [-webkit-tap-highlight-color:transparent] transition-colors duration-150 hover:bg-foreground/[0.04] dark:hover:bg-foreground/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-7 [@media(pointer:coarse)]:px-2.5 motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText]",
                  popped && "bg-foreground/[0.05]",
                )}
              >
                {asks ? "Answer" : "Resolve"}
              </span>
            ) : (
              steps.length > 0 && (
                <span className="ml-auto flex-none text-[11px] leading-4 tabular-nums text-muted-foreground">
                  {steps.length === 1 ? "1 task" : `${count.format(steps.length)} tasks`}
                </span>
              )
            )}
          </div>
        </div>
        {popped && (
          <div
            data-slot="agent-fleet-popover"
            className={cn(
              "absolute top-[calc(100%+6px)] left-0 z-5 grid max-h-[min(380px,70vh)] max-w-[calc(100vw-32px)] origin-[24px_0] cursor-default gap-0.5 overflow-y-auto overscroll-contain rounded-[10px] bg-popover p-1.5 shadow-[0_0_0_0.5px_var(--border),0_4px_16px_-2px_rgb(0_0_0/0.12),0_2px_6px_rgb(0_0_0/0.06)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_8px_24px_rgb(0_0_0/0.5)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[220ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]",
              wide ? "w-[max(100%,312px)]" : "w-full",
            )}
            role="dialog"
            aria-label={stuck ? `${a.name}: ${STATUS[a.status]}` : `Tasks of ${a.name}`}
            onClick={(e) => e.stopPropagation()}
          >
            {stuck && (
              <div className="grid gap-1 px-1.5 pt-1 pb-2">
                <span className="text-xs leading-4 font-medium text-foreground">
                  {asks ? "Needs your answer" : "Failed"}
                </span>
                <p
                  className="m-0 text-xs leading-4 [overflow-wrap:anywhere] text-muted-foreground"
                  dir="auto"
                >
                  {(asks ? a.ask : a.error) ??
                    (asks ? "It waits for your go-ahead." : "It stopped with an error.")}
                </p>
                <span className="mt-1.5 flex justify-end gap-1.5">
                  <button
                    type="button"
                    className={popButtonVariants({ tone: "secondary" })}
                    disabled={actions.get(a.id)?.pending}
                    onClick={() =>
                      void actions.run(a.id, () => onResolve?.(a, asks ? "reject" : "dismiss"))
                    }
                  >
                    {asks ? (messages.reject ?? "Reject") : (messages.dismiss ?? "Dismiss")}
                  </button>
                  <button
                    type="button"
                    className={popButtonVariants({ tone: "primary" })}
                    autoFocus={byKey.current}
                    disabled={actions.get(a.id)?.pending}
                    onClick={() =>
                      void actions.run(a.id, () => onResolve?.(a, asks ? "approve" : "retry"))
                    }
                  >
                    {asks ? (messages.approve ?? "Approve") : (messages.retry ?? "Retry")}
                  </button>
                </span>
              </div>
            )}
            {steps.length > 0 && (
              <>
                <div
                  className={cn(
                    "flex items-baseline justify-between gap-2 px-1.5 pt-0.5 pb-1.5 text-xs leading-4 font-medium tabular-nums text-foreground",
                    stuck && "mt-0.5 border-t border-border/70 pt-2",
                  )}
                >
                  <span>Tasks</span>
                  <span className="text-[11px] font-normal text-muted-foreground">
                    {count.format(finished)}/{count.format(steps.length)} done
                  </span>
                </div>
                <ol className="m-0 grid list-none rounded-[7px] bg-muted/70 p-0.5">
                  {steps.map((s, i) => {
                    const st = s.status ?? "done";
                    const isAlert = st === "running" || st === "waiting" || st === "failed";
                    const isQuietStep = st === "queued" || st === "stopped";
                    return (
                      <li
                        key={i}
                        className="flex h-7 min-w-0 items-center gap-2 rounded-sm px-1.5 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:animation-duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
                        data-status={st}
                        style={{
                          animationDelay: `${60 + Math.min(i, BEATS) * 30}ms`,
                        }}
                      >
                        {s.tool && (
                          <span
                            className={cn(
                              "grid size-4 flex-none place-items-center rounded-[4px] bg-card shadow-xs ring-1 ring-border/70 [&_svg]:block [&_svg]:size-2.5 [&_svg]:flex-none",
                              isQuietStep && "opacity-50",
                            )}
                            aria-hidden="true"
                          >
                            {s.tool}
                          </span>
                        )}
                        <span
                          className={cn(
                            "min-w-0 flex-1 truncate text-xs leading-4 transition-colors duration-240 motion-reduce:transition-none",
                            isAlert
                              ? "font-medium text-foreground"
                              : isQuietStep
                                ? "text-muted-foreground/50"
                                : "text-muted-foreground",
                          )}
                          dir="auto"
                          title={s.title}
                        >
                          {s.title}
                        </span>
                        <span
                          className={cn(
                            "flex-none text-[11px] leading-4 tabular-nums",
                            isAlert
                              ? "font-medium text-foreground"
                              : isQuietStep
                                ? "text-muted-foreground/50"
                                : "text-muted-foreground",
                          )}
                        >
                          {st === "done" ? (
                            <>
                              <span className="sr-only">Done, </span>
                              {s.took !== undefined ? took(s.took) : "Done"}
                            </>
                          ) : st === "running" ? (
                            <span className={liveAmountClass} data-live="">
                              Running
                            </span>
                          ) : st === "stopped" ? (
                            "Skipped"
                          ) : (
                            STATUS[st]
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </>
            )}
          </div>
        )}
      </div>
    );
  };

  const hang = (a: FleetAgent): ReactNode => (
    <div
      className="grid content-start gap-2.5"
      key={a.id}
      role="treeitem"
      aria-expanded={a.children?.length ? true : undefined}
      aria-description={STATUS[a.status]}
    >
      {sub(a)}
      {a.children && a.children.length > 0 && (
        <div className="grid gap-2.5 pl-[var(--ui-agfc-indent,32px)]" role="group">
          {a.children.map(hang)}
        </div>
      )}
    </div>
  );

  const tree = (a: FleetAgent) => (
    <div
      key={a.id}
      ref={branchRef}
      id={`${uid}-tree`}
      data-slot="agent-fleet-branch"
      className={cn(
        !wide &&
          "grid pl-[var(--ui-agfc-indent,32px)] transition-[grid-template-rows] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
        !wide && (narrowOpen && !leaving ? "grid-rows-[1fr]" : "grid-rows-[0fr]"),
      )}
      role="tree"
      aria-label={`Sub-agents of ${a.name}`}
      data-leaving={leaving ? "" : undefined}
      data-settled={branchSettled && !leaving ? "" : undefined}
      style={
        {
          "--ui-agfc-exit": `${exitTotal}ms`,
          transitionDuration: !wide ? `${leaving ? exitTotal : 360}ms` : undefined,
        } as CSSProperties
      }
      onTransitionEnd={(e) => {
        if (e.target === e.currentTarget && !leaving && narrowOpen) setBranchSettled(true);
      }}
    >
      <div
        className={cn(
          "grid justify-items-start gap-2.5",
          !wide && "-mx-1 -my-0.5 min-h-0 justify-items-stretch px-1 py-0.5",
          !wide && (branchSettled && !leaving ? "overflow-visible" : "overflow-hidden"),
        )}
      >
        {a.children?.length ? (
          a.children.map(hang)
        ) : (
          <p className="m-0 px-0.5 py-2.5 text-xs leading-4 text-muted-foreground motion-safe:[animation:fade-in_240ms_ease_both]">
            No sub-agents yet
          </p>
        )}
      </div>
    </div>
  );

  const running = everyone.filter((a) => a.status === "running").length;
  const waiting = everyone.filter((a) => a.status === "waiting").length;
  const total = agents.reduce((sum, a) => sum + costOf(a), 0);
  const subCount = everyone.length - agents.length;

  return (
    <div
      ref={rootRef}
      data-slot="agent-fleet"
      className={cn(
        "relative box-border w-full font-sans text-[13px] leading-5 font-normal text-muted-foreground text-left antialiased",
        wide &&
          "max-w-[calc(var(--ui-agfc-main-w,288px)+var(--ui-agfc-gap,56px)+var(--ui-agfc-card-w,240px)+var(--ui-agfc-indent,32px)*(var(--ui-agfc-depth,1)-1))]",
        className,
      )}
      data-wide={wide ? "" : undefined}
      style={{ "--ui-agfc-depth": deepest } as CSSProperties}
    >
      {actions.failed && <p role="alert">{messages.failure ?? "Action failed. Try again."}</p>}
      <header
        data-slot="agent-fleet-bar"
        className="mb-4 flex min-w-0 flex-wrap items-center gap-2"
      >
        <span className="grid w-4 flex-none place-items-center text-info">
          <Spark />
        </span>
        <span
          data-slot="agent-fleet-title"
          className="min-w-[min(120px,100%)] flex-[1_1_0] truncate font-medium text-foreground"
          dir="auto"
          title={title}
        >
          {title}
        </span>
        <span
          className="ml-auto flex flex-wrap items-center justify-end gap-x-2.5 gap-y-1 text-xs leading-4 tabular-nums text-muted-foreground"
          aria-live="polite"
        >
          <span>
            {agents.length === 1 ? "1 agent" : `${count.format(agents.length)} agents`}
            {subCount > 0 &&
              (subCount === 1 ? " / 1 sub-agent" : ` / ${count.format(subCount)} sub-agents`)}
          </span>
          {running > 0 && <span>{count.format(running)} running</span>}
          {waiting > 0 && <span>{count.format(waiting)} needs you</span>}
          <span className="min-w-11 text-right font-medium text-foreground">
            <span
              className={cn(running > 0 && liveAmountClass)}
              data-live={running > 0 ? "" : undefined}
            >
              {formatCost(total)}
            </span>
          </span>
        </span>
      </header>

      <div
        ref={bodyRef}
        data-slot="agent-fleet-body"
        className={cn(
          "relative grid items-start",
          wide
            ? "grid-cols-[var(--ui-agfc-main-w,288px)_minmax(0,1fr)] gap-x-[var(--ui-agfc-gap,56px)]"
            : "grid-cols-[minmax(0,1fr)]",
        )}
        data-pop={pop ? "" : undefined}
      >
        <svg
          className="pointer-events-none absolute top-0 left-0 z-0 block overflow-visible"
          width={geo.w}
          height={geo.h}
          aria-hidden="true"
        >
          {geo.key === shown &&
            geo.links.map((l) => (
              <path
                key={`${geo.key}:${l.id}`}
                d={l.d}
                pathLength={1}
                className={cn(
                  "fill-none [stroke-width:1.5] [stroke-linecap:round] [stroke-dasharray:1_1] transition-[stroke] duration-240 motion-reduce:transition-none motion-reduce:[stroke-dashoffset:0]",
                  l.muted ? "stroke-input/55" : "stroke-info/70",
                  leaving
                    ? "[stroke-dashoffset:0] motion-safe:[animation:stroke-draw_220ms_cubic-bezier(0.32,0.72,0.24,1)_both_reverse]"
                    : "[stroke-dashoffset:1] motion-safe:[animation:stroke-to-zero_420ms_cubic-bezier(0.32,0.72,0.24,1)_both]",
                )}
                data-muted={l.muted ? "" : undefined}
                data-leaving={leaving ? "" : undefined}
                style={{
                  animationDelay: `${leaving ? (leaveOf.get(l.id) ?? 0) : enterOf(l.id)}ms`,
                }}
              />
            ))}
        </svg>

        <div
          ref={listRef}
          data-slot="agent-fleet-list"
          className={cn(
            "relative grid min-w-0 gap-2",
            pop ? "z-4" : "z-1",
            agents.length === 0 && "col-span-full",
          )}
          data-picked={openId ? "" : undefined}
        >
          {agents.length === 0 && (
            <p className="m-0 rounded-lg px-3 py-7 text-center text-xs leading-4 text-muted-foreground ring-1 ring-inset ring-border/70">
              No agents at work
            </p>
          )}
          {agents.map((a, i) => (
            <Fragment key={a.id}>
              {main(a, i)}
              {!wide && a.id === shown && tree(a)}
            </Fragment>
          ))}
        </div>
        {wide && (
          <div data-slot="agent-fleet-side" className={cn("relative min-w-0", pop ? "z-4" : "z-1")}>
            {shownAgent && tree(shownAgent)}
          </div>
        )}

        <svg
          className="pointer-events-none absolute top-0 left-0 z-3 block overflow-visible"
          width={geo.w}
          height={geo.h}
          aria-hidden="true"
        >
          {geo.key === shown &&
            geo.dots.map((d) => (
              <circle
                key={`${geo.key}:${d.id}`}
                cx={d.at[0]}
                cy={d.at[1]}
                r={3.25}
                className={cn(
                  "fill-card [stroke-width:1.5] transition-[stroke] duration-240 motion-reduce:transition-none",
                  d.muted ? "stroke-input/55" : "stroke-info/70",
                  leaving
                    ? "motion-safe:animate-out motion-safe:fade-out-0 motion-safe:animation-duration-[220ms] motion-safe:fill-mode-both"
                    : "motion-safe:[animation:fade-in_200ms_ease_both]",
                )}
                data-muted={d.muted ? "" : undefined}
                data-leaving={leaving ? "" : undefined}
                style={leaving ? { animationDelay: `${exitTotal - EXIT}ms` } : undefined}
              />
            ))}
        </svg>
      </div>
    </div>
  );
}

const depthIn = (a: FleetAgent, id: string, d = 0): number => {
  if (a.id === id) return d;
  for (const c of a.children ?? []) {
    const found = depthIn(c, id, d + 1);
    if (found >= 0) return found;
  }
  return -1;
};
