"use client";

import { pad2, formatClock as clock } from "../internal/duration";
import { wordInitials as initials } from "../internal/identity";
import { finiteNumber as num } from "../internal/values";
import { SmallSpinner as Spinner } from "../internal/inline-icons";
import { cva } from "class-variance-authority";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type ToolCallStatus = "running" | "done" | "failed";

export type ToolCall = {
  id: string;
  status: ToolCallStatus;
  input: unknown;
  output?: unknown;
  error?: string;
  at?: number;
  duration?: number;
  replay?: boolean;
};

export type AccessTool = {
  id: string;
  name: string;
  icon?: ReactNode;
  description?: string;
  calls?: ToolCall[];
};

export type AgentTool = { id: string; calls?: ToolCall[] } & Partial<
  Omit<AccessTool, "id" | "calls">
>;

export type MapAgentStatus = "queued" | "running" | "waiting" | "done" | "failed";

export type MapAgent = {
  id: string;
  name: string;
  model?: string;
  avatar?: ReactNode;
  status: MapAgentStatus;
  task?: string;
  tools: AgentTool[];
};

export type ToolAccessMapProps = {
  agents: MapAgent[];
  tools?: AccessTool[];
  agent?: string;
  defaultAgent?: string;
  onAgentChange?: (id: string) => void;
  onReplay?: (call: ToolCall, input: unknown, tool: AccessTool, agent: MapAgent) => void;
  formatTime?: (ms: number) => string;
  title?: string;
  className?: string;
};

const NODE_W = 130;
const NODE_H = 46;
const GAP = 12;
const AGENT_W = 200;
const PAD_X = 0;
const PAD_Y = 14;

const GLINT = [
  [0.28, 0.25],
  [0.16, 0.5],
  [0.07, 1],
] as const;

const RADIUS = 8;
const NARROW = 540;

const STATUS: Record<MapAgentStatus, string> = {
  queued: "Queued",
  running: "Running",
  waiting: "Needs you",
  done: "Done",
  failed: "Failed",
};

const took = (ms: number) => {
  if (ms < 1000) return `${Math.max(0, Math.round(ms))}ms`;
  if (ms < 10000) return `${(ms / 1000).toFixed(1)}s`;
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${pad2(s % 60)}s`;
};
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

const pretty = (v: unknown) => {
  if (v === undefined) return "";
  if (typeof v === "string") return v;
  try {
    return JSON.stringify(v, null, 2) ?? String(v);
  } catch {
    return String(v);
  }
};

const brief = (v: unknown) => {
  if (typeof v === "string") return v;
  if (v && typeof v === "object" && !Array.isArray(v)) {
    return Object.entries(v)
      .map(
        ([k, x]) =>
          `${k}: ${typeof x === "string" ? JSON.stringify(x) : (JSON.stringify(x) ?? String(x))}`,
      )
      .join(", ");
  }
  return pretty(v).replace(/\s+/g, " ");
};

type ToolState = "blocked" | "idle" | "used" | "running" | "failed";
const stateOf = (calls: ToolCall[]): ToolState => {
  if (calls.some((c) => c.status === "running")) return "running";
  if (calls.length === 0) return "idle";
  return calls[calls.length - 1].status === "failed" ? "failed" : "used";
};

const MORPH = 340;
const EASE = "cubic-bezier(0.32, 0.72, 0.24, 1)";

const over = (panel: HTMLElement, tool: HTMLElement): Keyframe => {
  const stage = panel.offsetParent as HTMLElement | null;
  let x = 0;
  let y = 0;
  for (
    let n: HTMLElement | null = tool;
    n && n !== stage;
    n = n.offsetParent as HTMLElement | null
  ) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  const w = stage?.clientWidth ?? 0;
  const h = stage?.clientHeight ?? 0;
  return {
    top: `${y}px`,
    right: `${w - x - tool.offsetWidth}px`,
    bottom: `${h - y - tool.offsetHeight}px`,
    left: `${x}px`,
    borderRadius: "9px",
  };
};

const FULL: Keyframe = {
  top: "8px",
  right: "0px",
  bottom: "0px",
  left: "0px",
  borderRadius: "14px",
};

const MapMark = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M5.6 8H2.8M10.4 8h2.8M8 5.6V3M8 10.4V13"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      opacity="0.45"
    />
    <rect x="5.2" y="5.2" width="5.6" height="5.6" rx="1.6" fill="currentColor" />
    <circle cx="2.2" cy="8" r="1.4" fill="currentColor" />
    <circle cx="13.8" cy="8" r="1.4" fill="currentColor" />
  </svg>
);

const Check = () => (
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

const Warning = () => (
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

const Back = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none [&:dir(rtl)]:-scale-x-100"
  >
    <path
      d="M15 6C15 6 9 10.4189 9 12C9 13.5812 15 18 15 18"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
    />
  </svg>
);

const ReplayIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 12 12"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M2.6 3.6A4 4 0 1 1 2 6.4"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    <path
      d="M2.2 1.6v2.4h2.4"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const statusBadgeVariants = cva(
  "inline-flex flex-none self-start items-center gap-1 h-[18px] px-1.5 rounded-[4px] text-[11px] font-medium leading-4 whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      status: {
        queued: "bg-muted text-muted-foreground",
        running: "bg-info-soft text-info ps-1",
        waiting: "bg-warning-soft text-warning",
        done: "bg-success-soft text-success",
        failed: "bg-destructive-soft text-destructive",
      },
    },
  },
);

const panelBtnVariants = cva(
  "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-sm text-[13px] font-medium cursor-pointer transition-[background-color,opacity,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-40 disabled:cursor-default active:enabled:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[ButtonText]",
  {
    variants: {
      variant: {
        default:
          "border border-border/70 bg-card text-foreground shadow-xs hover:enabled:bg-muted/60",
        primary:
          "border border-transparent bg-primary ps-[9px] text-primary-foreground shadow-none hover:enabled:opacity-88",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

const TILE_CLASS =
  "grid flex-none place-items-center size-4 rounded-[4px] border border-border/60 bg-card shadow-xs text-[9px] font-semibold text-muted-foreground transition-[filter] duration-300 motion-reduce:transition-none [&>svg]:block [&>svg]:size-2.5 [&>svg]:flex-none";

const CODE_BOX_CLASS =
  "flex-[0_1_auto] min-h-[34px] m-0 overflow-auto rounded-[7px] border border-border/70 bg-muted/45 px-2.5 py-2 font-mono text-[11.5px] leading-[17px] text-foreground whitespace-pre-wrap [overflow-wrap:anywhere] [scrollbar-width:thin]";

const CallIcon = ({ status }: { status: ToolCallStatus }) => (
  <span
    className={cn(
      "grid flex-none place-items-center w-3.5",
      status === "failed" ? "text-destructive" : "text-muted-foreground",
    )}
    data-status={status}
  >
    {status === "running" ? <Spinner /> : status === "failed" ? <Warning /> : <Check />}
  </span>
);

export function ToolAccessMap({
  agents,
  tools: given,
  agent: controlled,
  defaultAgent,
  onAgentChange,
  onReplay,
  formatTime = clock,
  title = "Tool access",
  className,
}: ToolAccessMapProps) {
  const [own, setOwn] = useState(defaultAgent ?? agents[0]?.id);
  const picked = controlled ?? own;
  const agent = agents.find((a) => a.id === picked) ?? agents[0];

  const [open, setOpen] = useState<string | null>(null);
  const [callId, setCallId] = useState<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const reopen = useRef<string | null>(null);
  const panelRef = useRef<HTMLElement>(null);
  const closing = useRef(false);

  const [shutting, setShutting] = useState(false);

  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = mapRef.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const narrow = width > 0 && width < NARROW;

  const tabsRef = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const fits = () => {
    const el = tabsRef.current;
    setMore(!!el && el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  };
  useLayoutEffect(fits, [agents.length, width]);

  const choose = (id: string) => {
    if (id === agent?.id) return;
    setOwn(id);
    onAgentChange?.(id);
    setOpen(null);
    setDraft(null);
  };

  const all: AccessTool[] = given ?? [];
  if (!given) {
    const seen = new Map<string, AccessTool>();
    for (const a of agents)
      for (const { calls: _, ...t } of a.tools) {
        const had = seen.get(t.id);
        seen.set(t.id, { ...t, ...had, name: had?.name ?? t.name ?? t.id });
      }
    all.push(...seen.values());
  }
  const tools = all.map((def) => {
    const ownTool = agent?.tools.find((t) => t.id === def.id);
    const calls = (ownTool?.calls ?? []).map((c) => ({
      ...c,
      at: num(c.at),
      duration: num(c.duration),
    }));
    const tool: AccessTool = {
      ...def,
      ...ownTool,
      name: ownTool?.name ?? def.name,
      calls: ownTool?.calls,
    };
    return { tool, calls, state: ownTool ? stateOf(calls) : ("blocked" as ToolState) };
  });
  const tool = tools.find((t) => t.tool.id === open && t.state !== "blocked");
  const reach = tools.filter((t) => t.state !== "blocked").length;
  const callCount = tools.reduce((n, t) => n + t.calls.length, 0);
  const running = tools.filter((t) => t.state === "running").length;

  const lastRunning = useRef(1);
  useEffect(() => {
    if (running > 0) lastRunning.current = running;
  }, [running]);

  useEffect(() => {
    if (open && !tool) setOpen(null);
  }, [open, tool]);

  useEffect(() => {
    if (open) backRef.current?.focus();
    else if (reopen.current) {
      mapRef.current
        ?.querySelector<HTMLElement>(`[data-tool="${CSS.escape(reopen.current)}"]`)
        ?.focus();
      reopen.current = null;
    }
  }, [open]);

  const toolEl = (id: string | null) =>
    id ? mapRef.current?.querySelector<HTMLElement>(`[data-tool="${CSS.escape(id)}"]`) : null;
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const from = toolEl(open);
    if (!open || !panel || !from || reduced()) return;
    closing.current = false;
    panel.animate([over(panel, from), FULL], { duration: MORPH, easing: EASE });
  }, [open]);

  const close = () => {
    if (closing.current) return;

    let ran = false;
    const done = () => {
      if (ran) return;
      ran = true;
      closing.current = false;
      setShutting(false);
      reopen.current = open;
      setOpen(null);
      setDraft(null);
    };
    const panel = panelRef.current;
    const to = toolEl(open);
    if (!panel || !to || reduced()) return done();
    closing.current = true;
    setShutting(true);

    for (const child of panel.children)
      child.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: "forwards" });
    const shrink = panel.animate([FULL, over(panel, to)], {
      duration: MORPH * 0.85,
      easing: EASE,
      fill: "forwards",
    });

    const timer = setTimeout(done, MORPH + 80);
    shrink.onfinish = () => {
      clearTimeout(timer);
      done();
    };
  };

  const leftN = Math.ceil(tools.length / 2);
  const rows = Math.max(leftN, tools.length - leftN);
  const mapH = Math.max(rows * NODE_H + Math.max(0, rows - 1) * GAP + PAD_Y * 2, 148);
  const W = width || 680;
  const cx = W / 2;
  const cy = mapH / 2;
  const placed = tools.map((t, i) => {
    const left = i < leftN;
    const k = left ? i : i - leftN;
    const n = left ? leftN : tools.length - leftN;
    const top = (mapH - (n * NODE_H + (n - 1) * GAP)) / 2 + k * (NODE_H + GAP);
    const x0 = left ? PAD_X + NODE_W : W - PAD_X - NODE_W;
    const x1 = left ? cx - AGENT_W / 2 : cx + AGENT_W / 2;
    const y0 = top + NODE_H / 2;

    const bus = Math.round((x0 + x1) / 2);
    const sx = Math.sign(x1 - x0);
    const dy = cy - y0;
    const sy = Math.sign(dy);
    const r = Math.min(RADIUS, Math.abs(dy) / 2, Math.abs(bus - x0));
    const d =
      Math.abs(dy) < 1
        ? `M${x0} ${y0}H${x1}`
        : `M${x0} ${y0}H${bus - sx * r}Q${bus} ${y0} ${bus} ${y0 + sy * r}V${cy - sy * r}Q${bus} ${cy} ${bus + sx * r} ${cy}H${x1}`;
    return { ...t, left, k, top, x: left ? PAD_X : W - PAD_X - NODE_W, d };
  });

  const calls = tool?.calls ?? [];
  const call = calls.find((c) => c.id === callId) ?? calls[calls.length - 1];
  const draftOk = (() => {
    if (draft === null || !call || typeof call.input === "string") return true;
    try {
      JSON.parse(draft);
      return true;
    } catch {
      return false;
    }
  })();
  const replay = () => {
    if (!onReplay || !call || !tool || !agent || !draftOk || call.status === "running") return;
    const input =
      draft === null ? call.input : typeof call.input === "string" ? draft : JSON.parse(draft);
    onReplay(call, input, tool.tool, agent);
    setDraft(null);
    setCallId(null);
  };

  const panelH = narrow ? 460 : Math.max(mapH, 320);
  const mapHidden = Boolean(open && !shutting);

  return (
    <div
      data-slot="tool-access-map"
      className={cn(
        "relative box-border w-full font-sans text-[13px] font-normal leading-5 text-start text-muted-foreground antialiased",
        className,
      )}
      data-narrow={narrow ? "" : undefined}
    >
      <header
        data-slot="tool-access-map-head"
        className="flex items-center gap-2 min-w-0 px-0.5 pb-2.5"
      >
        <span className="grid flex-none place-items-center w-4 text-muted-foreground">
          <MapMark />
        </span>
        <span className="flex-[0_1_auto] min-w-0 truncate font-medium text-foreground" dir="auto">
          {title}
        </span>
        <span
          data-slot="tool-access-map-live"
          className={cn(
            "inline-flex flex-none items-center h-[18px] ms-auto ps-1 pe-1.5 rounded-[4px] bg-info-soft text-[11px] font-medium leading-4 text-info whitespace-nowrap tabular-nums transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
            narrow ? "gap-[3px] me-2" : "gap-1",
            running > 0 ? "opacity-100 scale-100" : "opacity-0 scale-[0.96]",
          )}
          data-on={running > 0 ? "" : undefined}
          aria-hidden={running > 0 ? undefined : true}
        >
          <Spinner />
          {Math.max(running, lastRunning.current)}
          {!narrow && <span> running</span>}
        </span>
        <span
          className="flex flex-none justify-end text-[12px] leading-4 text-muted-foreground tabular-nums whitespace-nowrap"
          aria-live="polite"
        >
          {!narrow && (
            <span className="min-w-[68px] text-end">
              {reach}/{plural(tools.length, "tool")}
            </span>
          )}
          <span
            className={cn(
              "text-end whitespace-pre",
              narrow ? "min-w-[56px] ps-0" : "min-w-[66px] ps-1",
            )}
          >
            {!narrow && <span>· </span>}
            {plural(callCount, "call")}
          </span>
        </span>
      </header>

      {agents.length > 1 && (
        <div
          data-slot="tool-access-map-agents"
          className={cn(
            "no-scrollbar flex gap-1.5 min-w-0 overflow-x-auto px-px pt-px pb-1 [&::-webkit-scrollbar]:hidden",
            more &&
              "[mask-image:linear-gradient(90deg,#000_calc(100%-32px),transparent)] [&:dir(rtl)]:[mask-image:linear-gradient(270deg,#000_calc(100%-32px),transparent)]",
          )}
          role="tablist"
          aria-label="Agents"
          ref={tabsRef}
          data-more={more ? "" : undefined}
          onScroll={fits}
        >
          {agents.map((a) => {
            const on = a.id === agent?.id;
            return (
              <button
                key={a.id}
                type="button"
                data-slot="tool-access-map-agent-tab"
                role="tab"
                aria-selected={on}
                tabIndex={on ? 0 : -1}
                className={cn(
                  "inline-flex flex-none items-center gap-1.5 h-7 ps-[5px] pe-2.5 rounded-[7px] text-[12px] font-medium cursor-pointer transition-[background-color,color,box-shadow,border-color] duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-8 [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[ButtonText]",
                  on
                    ? "border border-border/70 bg-card text-foreground shadow-xs"
                    : "border border-transparent bg-muted text-muted-foreground hover:text-foreground",
                )}
                onClick={() => choose(a.id)}
                onKeyDown={(e) => {
                  const i = agents.indexOf(a);
                  const to =
                    e.key === "ArrowRight"
                      ? i + 1
                      : e.key === "ArrowLeft"
                        ? i - 1
                        : e.key === "Home"
                          ? 0
                          : e.key === "End"
                            ? agents.length - 1
                            : -1;
                  if (to < 0 || to >= agents.length) return;
                  e.preventDefault();
                  choose(agents[to].id);
                  (e.currentTarget.parentElement?.children[to] as HTMLElement | undefined)?.focus();
                }}
              >
                <span
                  className="grid flex-none place-items-center size-[18px] rounded-[5px] border border-border/60 bg-card shadow-xs text-[9px] font-semibold text-muted-foreground [&>svg]:block [&>svg]:size-[11px] [&>svg]:flex-none"
                  data-logo={a.avatar ? "" : undefined}
                >
                  {a.avatar ?? initials(a.name)}
                </span>
                <span className="max-w-[160px] truncate" dir="auto" title={a.name}>
                  {a.name}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div
        ref={mapRef}
        data-slot="tool-access-map-stage"
        className={cn(
          "relative transition-[height] duration-[260ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
          narrow ? "h-auto min-h-[var(--ui-tamc-map-h)]" : "h-[var(--ui-tamc-map-h)]",
        )}
        role="tabpanel"
        aria-label={agent ? `Tools of ${agent.name}` : undefined}
        style={{ "--ui-tamc-map-h": `${open ? panelH : mapH}px` } as CSSProperties}
      >
        {!agent ? (
          <p
            data-slot="tool-access-map-empty"
            className="m-0 px-4 py-7 text-center text-muted-foreground"
          >
            No agents yet
          </p>
        ) : (
          <div
            data-slot="tool-access-map-canvas"
            className={cn(
              "transition-opacity duration-200 motion-reduce:transition-none",
              narrow
                ? mapHidden
                  ? "absolute inset-0 grid gap-2.5 pt-2 pb-0.5 opacity-0"
                  : "relative grid gap-2.5 pt-2 pb-0.5"
                : cn("absolute inset-0", mapHidden && "opacity-0"),
            )}
            inert={open ? true : undefined}
            aria-hidden={mapHidden ? true : undefined}
          >
            {!narrow && width > 0 && (
              <svg
                data-slot="tool-access-map-lines"
                className="pointer-events-none absolute top-0 left-0 block flex-none overflow-visible"
                width={W}
                height={mapH}
                aria-hidden="true"
              >
                <g>
                  {placed.map((p) => (
                    <path
                      key={p.tool.id}
                      className="fill-none stroke-border [stroke-width:1.5] [stroke-dasharray:0.012_0.024] motion-safe:animate-[fade-in_300ms_both] motion-reduce:animate-none forced-colors:stroke-[GrayText]"
                      d={p.d}
                      pathLength={1}
                    />
                  ))}
                </g>
                <g key={`${agent.id}:fill`}>
                  {placed
                    .filter((p) => p.state !== "blocked")
                    .map((p) => (
                      <path
                        key={p.tool.id}
                        className="fill-none stroke-[color-mix(in_srgb,var(--info)_55%,var(--card))] dark:stroke-info [stroke-width:1.5] [stroke-linecap:round] [stroke-dasharray:1] motion-safe:[stroke-dashoffset:-1] motion-reduce:[stroke-dashoffset:0] transition-[stroke] duration-200 motion-safe:animate-[stroke-to-zero_460ms_cubic-bezier(0.32,0.72,0.24,1)_both] motion-reduce:animate-none motion-reduce:transition-none forced-colors:stroke-[Highlight]"
                        d={p.d}
                        pathLength={1}
                        style={{ animationDelay: `${p.k * 45}ms` }}
                      />
                    ))}
                  {placed
                    .filter((p) => p.state === "running")
                    .map((p) => (
                      <g key={p.tool.id} data-state={p.state}>
                        <path
                          className="fill-none stroke-[color-mix(in_srgb,var(--info)_55%,var(--card))] dark:stroke-info [stroke-width:1.5] [stroke-linecap:round] [stroke-dasharray:1] motion-safe:[stroke-dashoffset:-1] motion-reduce:[stroke-dashoffset:0] transition-[stroke] duration-200 motion-safe:animate-[stroke-to-zero_460ms_cubic-bezier(0.32,0.72,0.24,1)_both] motion-reduce:animate-none motion-reduce:transition-none forced-colors:stroke-[Highlight]"
                          d={p.d}
                          pathLength={1}
                          style={{ animationDelay: `${p.k * 45}ms` }}
                        />
                        {GLINT.map(([l, o]) => (
                          <path
                            key={l}
                            className="fill-none stroke-info dark:stroke-[color-mix(in_srgb,var(--info)_70%,white)] [stroke-width:1.5] [stroke-linecap:round] motion-safe:[stroke-dashoffset:-1] motion-safe:animate-[stroke-to-zero_1300ms_460ms_linear_infinite_both] motion-reduce:hidden"
                            d={p.d}
                            pathLength={1}
                            style={{ strokeDasharray: `${l} 2`, opacity: o }}
                          />
                        ))}
                      </g>
                    ))}
                </g>
                {leftN > 0 && (
                  <circle
                    className={cn(
                      "fill-card [stroke-width:1.5] transition-[stroke] duration-300 motion-safe:animate-[fade-in_200ms_both] motion-reduce:animate-none motion-reduce:transition-none forced-colors:fill-[Canvas]",
                      placed.some((p) => p.left && p.state !== "blocked")
                        ? "stroke-[color-mix(in_srgb,var(--info)_55%,var(--card))] dark:stroke-info forced-colors:stroke-[Highlight]"
                        : "stroke-border forced-colors:stroke-[GrayText]",
                    )}
                    data-on={placed.some((p) => p.left && p.state !== "blocked") ? "" : undefined}
                    cx={cx - AGENT_W / 2}
                    cy={cy}
                    r="3"
                  />
                )}
                {tools.length > leftN && (
                  <circle
                    className={cn(
                      "fill-card [stroke-width:1.5] transition-[stroke] duration-300 motion-safe:animate-[fade-in_200ms_both] motion-reduce:animate-none motion-reduce:transition-none forced-colors:fill-[Canvas]",
                      placed.some((p) => !p.left && p.state !== "blocked")
                        ? "stroke-[color-mix(in_srgb,var(--info)_55%,var(--card))] dark:stroke-info forced-colors:stroke-[Highlight]"
                        : "stroke-border forced-colors:stroke-[GrayText]",
                    )}
                    data-on={placed.some((p) => !p.left && p.state !== "blocked") ? "" : undefined}
                    cx={cx + AGENT_W / 2}
                    cy={cy}
                    r="3"
                  />
                )}
              </svg>
            )}

            <div
              data-slot="tool-access-map-agent"
              className={cn(
                "z-1 overflow-hidden rounded-lg border border-border/70 bg-card px-2.5 pt-2.5 pb-[9px] shadow-card motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none forced-colors:border-[CanvasText]",
                narrow ? "relative w-auto" : "absolute w-[200px] -translate-y-1/2",
              )}
              data-status={agent.status}
              style={narrow ? undefined : ({ left: cx - AGENT_W / 2, top: cy } as CSSProperties)}
            >
              <div
                className="grid gap-1.5 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[340ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none"
                key={agent.id}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="grid flex-none place-items-center size-[22px] rounded-sm border border-border/60 bg-card shadow-xs text-[10px] font-medium text-muted-foreground [&>svg]:block [&>svg]:size-[13px] [&>svg]:flex-none"
                    data-logo={agent.avatar ? "" : undefined}
                  >
                    {agent.avatar ?? initials(agent.name)}
                  </span>
                  <span className="grid flex-1 min-w-0">
                    <span
                      className="truncate font-medium leading-4 text-foreground"
                      dir="auto"
                      title={agent.name}
                    >
                      {agent.name}
                    </span>
                    {agent.model && (
                      <span
                        className="truncate text-[11px] leading-[14px] text-muted-foreground"
                        title={agent.model}
                      >
                        {agent.model}
                      </span>
                    )}
                  </span>
                  <span
                    className={statusBadgeVariants({ status: agent.status })}
                    data-status={agent.status}
                  >
                    {agent.status === "running" && <Spinner />}
                    {STATUS[agent.status]}
                  </span>
                </div>
                {agent.task && (
                  <p
                    className="m-0 line-clamp-2 [overflow-wrap:anywhere] text-[12px] leading-4 text-foreground/80"
                    dir="auto"
                    title={agent.task}
                  >
                    {agent.task}
                  </p>
                )}
              </div>
            </div>

            {tools.length === 0 && (
              <p
                className={cn(
                  "m-0 text-center text-[12px] text-muted-foreground",
                  narrow ? "static" : "absolute inset-x-0 bottom-3.5",
                )}
              >
                No tools
              </p>
            )}

            <div
              className={cn(narrow && "grid grid-cols-[repeat(auto-fill,minmax(118px,1fr))] gap-2")}
            >
              {placed.map((p, i) => {
                const last = p.calls[p.calls.length - 1];
                const blocked = p.state === "blocked";
                const delay = 140 + (narrow ? i : p.k) * 45;
                const style: CSSProperties = {
                  animationDelay: `${delay}ms`,
                  ...(narrow ? null : { left: p.x, top: p.top }),
                };
                return (
                  <button
                    key={p.tool.id}
                    type="button"
                    data-slot="tool-access-map-tool"
                    className={cn(
                      "z-1 grid content-center gap-0.5 h-[46px] ps-2 pe-2.5 rounded-[9px] text-start transition-[box-shadow,background-color,border-color,transform] duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-[440ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[ButtonText] [&>*]:transition-opacity [&>*]:duration-300 motion-reduce:[&>*]:transition-none",
                      narrow
                        ? "relative w-auto motion-safe:slide-in-from-bottom-2"
                        : cn(
                            "absolute w-[130px]",
                            p.left
                              ? "motion-safe:slide-in-from-left-3"
                              : "motion-safe:slide-in-from-right-3",
                          ),
                      blocked
                        ? "border border-border/70 bg-transparent shadow-none cursor-default [&>*]:opacity-45"
                        : "border border-border/70 bg-card shadow-card cursor-pointer hover:border-input/80 hover:shadow-md active:scale-[0.98] motion-reduce:active:scale-100",
                    )}
                    data-tool={p.tool.id}
                    data-state={p.state}
                    style={style}
                    aria-disabled={blocked ? true : undefined}
                    tabIndex={blocked ? -1 : undefined}
                    aria-description={
                      blocked
                        ? `${p.tool.name}, no access`
                        : `${p.tool.name}, ${p.state === "idle" ? "not used yet" : p.state === "used" ? "used" : p.state}, ${plural(p.calls.length, "call")} – open its calls`
                    }
                    onClick={() => {
                      if (blocked) return;
                      setOpen(p.tool.id);
                      setCallId(null);
                      setDraft(null);
                    }}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span className={cn(TILE_CLASS, blocked && "grayscale")}>
                        {p.tool.icon ?? initials(p.tool.name).slice(0, 1)}
                      </span>
                      <span
                        className="flex-1 min-w-0 truncate text-[12px] font-medium leading-4 text-foreground"
                        dir="auto"
                        title={p.tool.name}
                      >
                        {p.tool.name}
                      </span>
                      {p.calls.length > 0 && (
                        <span className="flex-none text-[11px] leading-4 text-muted-foreground tabular-nums">
                          {p.calls.length}×
                        </span>
                      )}
                    </span>
                    <span className="flex items-center h-4 ps-[22px] truncate text-[11px] leading-4 text-muted-foreground tabular-nums">
                      {p.state === "running" ? (
                        <span
                          className="inline-flex items-center h-4 px-[5px] rounded-[4px] bg-info-soft text-[10.5px] font-medium leading-4 text-info forced-colors:border forced-colors:border-[CanvasText]"
                          data-kind="running"
                        >
                          Running
                        </span>
                      ) : p.state === "failed" ? (
                        <span
                          className="inline-flex items-center h-4 px-[5px] rounded-[4px] bg-destructive-soft text-[10.5px] font-medium leading-4 text-destructive forced-colors:border forced-colors:border-[CanvasText]"
                          data-kind="failed"
                        >
                          Failed
                        </span>
                      ) : p.state === "used" ? (
                        `Last call ${last.duration !== undefined ? took(last.duration) : "done"}`
                      ) : blocked ? (
                        "No access"
                      ) : (
                        "Not used yet"
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tool && agent && (
          <section
            ref={panelRef}
            data-slot="tool-access-map-panel"
            className="absolute inset-x-0 top-2 bottom-0 z-2 flex flex-col overflow-hidden rounded-panel border border-border/70 bg-card px-3 pt-1 pb-3 shadow-card forced-colors:border-[CanvasText] [&>*]:motion-safe:animate-[fade-in_220ms_120ms_both] [&>*]:motion-reduce:animate-none"
            aria-label={`Calls to ${tool.tool.name}`}
            onKeyDown={(e) => e.key === "Escape" && (e.preventDefault(), close())}
          >
            <div className="flex flex-none items-center gap-2 min-w-0 h-9">
              <button
                ref={backRef}
                type="button"
                data-slot="tool-access-map-back"
                className="grid flex-none place-items-center size-6 -ms-0.5 rounded-sm border-0 bg-transparent text-muted-foreground cursor-pointer transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:size-8 [-webkit-tap-highlight-color:transparent]"
                onClick={close}
                aria-label="Back to the map"
              >
                <Back />
              </button>
              <span className={TILE_CLASS}>
                {tool.tool.icon ?? initials(tool.tool.name).slice(0, 1)}
              </span>
              <span className="flex-none font-medium text-foreground whitespace-nowrap" dir="auto">
                {tool.tool.name}
              </span>
              {tool.tool.description && !narrow && (
                <span
                  className="flex-1 min-w-0 truncate text-muted-foreground"
                  dir="auto"
                  title={tool.tool.description}
                >
                  {tool.tool.description}
                </span>
              )}
              <span className="flex-none ms-auto text-[12px] leading-4 text-muted-foreground tabular-nums">
                {plural(calls.length, "call")}
              </span>
            </div>

            {calls.length === 0 ? (
              <p className="m-0 px-4 py-7 text-center text-muted-foreground">
                {agent.name} hasn&apos;t called it yet
              </p>
            ) : (
              <div
                className={cn(
                  "grid flex-1 gap-3 min-h-0",
                  narrow
                    ? "grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)]"
                    : "grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]",
                )}
              >
                <ol
                  data-slot="tool-access-map-calls"
                  className={cn(
                    "grid grid-cols-[minmax(0,1fr)] content-start gap-0.5 min-h-0 m-0 p-0.5 overflow-y-auto overscroll-contain list-none [scrollbar-width:thin]",
                    narrow && "max-h-[98px]",
                  )}
                  aria-label="Calls"
                  onKeyDown={(e) => {
                    const list = calls.slice().reverse();
                    const at = list.findIndex((c) => c === call);
                    const to =
                      e.key === "ArrowDown"
                        ? at + 1
                        : e.key === "ArrowUp"
                          ? at - 1
                          : e.key === "Home"
                            ? 0
                            : e.key === "End"
                              ? list.length - 1
                              : -1;
                    if (to < 0 || to >= list.length) return;
                    e.preventDefault();
                    setCallId(list[to].id);
                    setDraft(null);
                    e.currentTarget
                      .querySelectorAll<HTMLElement>('[data-slot="tool-access-map-call"]')
                      [to]?.focus();
                  }}
                >
                  {calls
                    .slice()
                    .reverse()
                    .map((c) => {
                      const selected = c === call;
                      return (
                        <li key={c.id}>
                          <button
                            type="button"
                            data-slot="tool-access-map-call"
                            className={cn(
                              "flex items-center gap-2 w-full h-[30px] ps-1.5 pe-2 rounded-[7px] border-0 text-start cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-9 [-webkit-tap-highlight-color:transparent]",
                              selected ? "bg-muted" : "bg-transparent hover:bg-muted/50",
                            )}
                            aria-pressed={selected}
                            tabIndex={selected ? 0 : -1}
                            onClick={() => {
                              setCallId(c.id);
                              setDraft(null);
                            }}
                          >
                            <CallIcon status={c.status} />
                            <span
                              className="flex-1 min-w-0 truncate font-mono text-[11.5px] leading-4 text-foreground"
                              title={brief(c.input)}
                            >
                              {brief(c.input)}
                            </span>
                            {c.replay && (
                              <span className="flex-none h-4 px-[5px] rounded-[4px] bg-muted text-[10.5px] font-medium leading-4 text-foreground/80">
                                Replay
                              </span>
                            )}
                            <span className="flex-none min-w-[34px] text-[11px] text-end text-muted-foreground tabular-nums">
                              {c.status === "running"
                                ? "…"
                                : c.duration !== undefined
                                  ? took(c.duration)
                                  : c.at !== undefined
                                    ? formatTime(c.at)
                                    : ""}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                </ol>

                {call && (
                  <div
                    data-slot="tool-access-map-detail"
                    className="flex flex-col gap-1.5 min-h-0 pt-0.5 motion-safe:animate-[fade-in_180ms_both] motion-reduce:animate-none"
                    key={call.id}
                  >
                    <div className="flex flex-none items-center gap-1.5 text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-muted-foreground">
                      Input
                      {call.at !== undefined && (
                        <span className="ms-auto text-[11px] normal-case tracking-normal text-muted-foreground/65 tabular-nums">
                          {formatTime(call.at)}
                        </span>
                      )}
                    </div>
                    {draft !== null ? (
                      <textarea
                        data-slot="tool-access-map-edit"
                        className={cn(
                          CODE_BOX_CLASS,
                          "w-full min-h-[108px] resize-none bg-card outline-none focus-visible:outline-none",
                          draftOk ? "border-input" : "border-destructive",
                        )}
                        value={draft}
                        spellCheck={false}
                        aria-label="Input to replay with"
                        aria-invalid={!draftOk}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                            e.preventDefault();
                            replay();
                          }
                          if (e.key === "Escape") {
                            e.preventDefault();
                            e.stopPropagation();
                            setDraft(null);
                          }
                        }}
                        autoFocus
                      />
                    ) : (
                      <pre className={CODE_BOX_CLASS}>{pretty(call.input)}</pre>
                    )}

                    <div className="flex flex-none items-center gap-1.5 text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-muted-foreground">
                      {call.status === "failed" ? "Error" : "Output"}
                      {call.duration !== undefined && (
                        <span className="ms-auto text-[11px] normal-case tracking-normal text-muted-foreground/65 tabular-nums">
                          {took(call.duration)}
                        </span>
                      )}
                    </div>
                    {call.status === "running" ? (
                      <p className={cn(CODE_BOX_CLASS, "font-sans text-[12px]")}>
                        <span className="motion-safe:bg-[linear-gradient(90deg,var(--muted-foreground)_0_40%,color-mix(in_srgb,var(--muted-foreground)_35%,transparent)_50%,var(--muted-foreground)_60%_100%)] motion-safe:bg-[length:250%_100%] motion-safe:bg-clip-text motion-safe:text-transparent motion-safe:animate-[shimmer_1000ms_linear_infinite] motion-reduce:bg-none motion-reduce:text-muted-foreground forced-colors:bg-none forced-colors:text-[CanvasText]">
                          Waiting for the result
                        </span>
                      </p>
                    ) : (
                      <pre
                        className={cn(
                          CODE_BOX_CLASS,
                          call.status === "failed" && "text-destructive",
                        )}
                        data-error={call.status === "failed" ? "" : undefined}
                      >
                        {call.status === "failed"
                          ? (call.error ?? pretty(call.output) ?? "Failed")
                          : pretty(call.output) || "No output"}
                      </pre>
                    )}

                    {onReplay && (
                      <div className="flex flex-none items-center justify-end gap-1.5 mt-auto pt-1">
                        {draft !== null && !draftOk && (
                          <span className="me-auto text-[12px] text-destructive">
                            Not valid JSON
                          </span>
                        )}
                        {draft === null ? (
                          <button
                            type="button"
                            data-slot="tool-access-map-edit-btn"
                            className={panelBtnVariants({ variant: "default" })}
                            onClick={() => setDraft(pretty(call.input))}
                            disabled={call.status === "running"}
                          >
                            Edit input
                          </button>
                        ) : (
                          <button
                            type="button"
                            data-slot="tool-access-map-cancel-btn"
                            className={panelBtnVariants({ variant: "default" })}
                            onClick={() => setDraft(null)}
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="button"
                          data-slot="tool-access-map-replay-btn"
                          className={panelBtnVariants({ variant: "primary" })}
                          onClick={replay}
                          disabled={!draftOk || call.status === "running"}
                        >
                          <ReplayIcon />
                          {draft === null ? "Replay" : "Run"}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
