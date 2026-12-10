"use client";

import { Popover } from "@animate-ui/react/primitives/base-ui/popover";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { layoutStateMachine, NODE_H, NODE_W } from "../lib/agent-state-machine-layout";
import {
  machineCount,
  formatMachineCount,
  type ExecutionStateMachineProps,
  type MachineState,
} from "../lib/agent-state-machine-model";
import { cn } from "../lib/utils";
import { StateDetails, TransitionDetails } from "../ui/agent-state-machine-details";
import { usePortalContainer } from "../ui/overlay-container";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

export type {
  ExecutionStateMachineProps,
  MachineState,
  MachineTransition,
} from "../lib/agent-state-machine-model";

/* ---------- Helpers ---------- */

const took = (ms: number) => {
  const s = Math.max(0, Math.round((Number.isFinite(ms) ? ms : 0) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60
    ? `${m}m ${String(s % 60).padStart(2, "0")}s`
    : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
};
/** Counts with a thousands separator – 1,284; on a card from 10,000 on short – 12K */
const compactCount = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const short = (n: number) => (n >= 10_000 ? compactCount.format(n) : formatMachineCount(n));

const nodeShadow =
  "shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgba(0,0,0,0.1),0_1px_2px_0_rgba(0,0,0,0.05)] dark:shadow-[0_0_0_0.5px_rgba(255,255,255,0.08),0_1px_2px_rgba(0,0,0,0.4)]";
const nodeShadowHover =
  "hover:shadow-[0_0_0_0.5px_rgba(0,0,0,0.14),0_1px_1px_-1px_rgba(0,0,0,0.12),0_2px_4px_0_rgba(0,0,0,0.06)] aria-expanded:shadow-[0_0_0_0.5px_rgba(0,0,0,0.14),0_1px_1px_-1px_rgba(0,0,0,0.12),0_2px_4px_0_rgba(0,0,0,0.06)] dark:hover:shadow-[0_0_0_0.5px_rgba(255,255,255,0.2),0_1px_3px_rgba(0,0,0,0.5)] dark:aria-expanded:shadow-[0_0_0_0.5px_rgba(255,255,255,0.2),0_1px_3px_rgba(0,0,0,0.5)]";
const tileClass =
  "grid size-[18px] shrink-0 place-items-center rounded-sm bg-card shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgba(0,0,0,0.1),0_1px_2px_0_rgba(0,0,0,0.05)] dark:bg-popover dark:shadow-[0_0_0_0.5px_rgba(255,255,255,0.14),0_1px_2px_rgba(0,0,0,0.4)] [&_b]:text-[9px] [&_b]:leading-none [&_b]:font-medium [&_b]:text-muted-foreground [&_img]:size-[11px] [&_svg]:block [&_svg]:size-[11px] [&_svg]:shrink-0";

function Mark({ id, busy, compact }: { id: string; busy?: boolean; compact?: boolean }) {
  return (
    <span
      data-slot="agent-state-machine-mark"
      className={cn(
        "grid shrink-0 place-content-center",
        compact
          ? "size-3 grid-cols-[repeat(3,2.5px)] auto-rows-[2.5px] gap-px"
          : "size-4 grid-cols-[repeat(3,3px)] auto-rows-[3px] gap-[1.5px]",
      )}
      data-busy={busy ? "" : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] bg-info",
            on ? "opacity-100" : busy ? "opacity-16" : "opacity-0",
            busy && "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]",
          )}
          style={{ animationDelay: `${WAVE[i]}ms` }}
        />
      ))}
    </span>
  );
}

/* Icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com), redrawn at 12px */
const Glyph = ({
  kind,
  final,
  className,
}: {
  kind: NonNullable<MachineState["kind"]>;
  final?: boolean;
  className?: string;
}) => {
  const glyphClass = cn("block shrink-0", className);
  if (kind === "final")
    return (
      <svg
        data-slot="agent-state-machine-glyph"
        className={glyphClass}
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
        <circle cx="12" cy="12" r={final ? 5 : 4} fill="currentColor" />
      </svg>
    );
  if (kind === "waiting")
    return (
      <svg
        data-slot="agent-state-machine-glyph"
        className={glyphClass}
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2" />
        <path
          d="M12 7.5V12l3 2"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  if (kind === "error")
    return (
      <svg
        data-slot="agent-state-machine-glyph"
        className={glyphClass}
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2" />
        <path
          d="M14.5 9.5l-5 5M9.5 9.5l5 5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  return (
    <svg
      data-slot="agent-state-machine-glyph"
      className={glyphClass}
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="6" stroke="currentColor" strokeWidth="2.2" />
    </svg>
  );
};
const lightTail = 56;
const lightLayers = 8;

function TransitionLight({ d }: { d: string }) {
  const path = useRef<SVGPathElement>(null);
  const [length, setLength] = useState(0);
  useLayoutEffect(() => setLength(path.current?.getTotalLength() ?? 0), [d]);

  return (
    <g
      data-slot="agent-state-machine-light"
      className="motion-reduce:hidden [&_path]:fill-none [&_path]:stroke-info [&_path]:[stroke-dasharray:0_1000] [&_path]:[stroke-linecap:butt] [&_path]:[stroke-opacity:0.24] [&_path]:[stroke-width:1.5] [&_path]:drop-shadow-[0_0_1.5px_color-mix(in_srgb,var(--info)_35%,transparent)]"
    >
      <path ref={path} d={d} visibility="hidden" />
      {length > 0 &&
        Array.from({ length: lightLayers }, (_, index) => {
          const dash = (lightTail * (index + 1)) / lightLayers;
          return (
            <motion.path
              key={index}
              d={d}
              style={{ strokeDasharray: `${dash} ${length + lightTail * 2}` }}
              initial={{ strokeDashoffset: dash }}
              animate={{ strokeDashoffset: -(length + lightTail) + dash }}
              transition={{
                duration: Math.max(0.52, Math.min(1.3, length * 0.0045)),
                ease: [0.45, 0, 0.3, 1],
              }}
            />
          );
        })}
    </g>
  );
}

type Selection = { kind: "state" | "edge"; id: string; triggerId: string };

export function ExecutionStateMachine({
  states,
  transitions,
  current,
  agent,
  title,
  onApprove,
  onReject,
  onSelect,
  formatTime = took,
  className,
}: ExecutionStateMachineProps) {
  const id = useId();
  const reduceMotion = useReducedMotion();
  const root = useRef<HTMLElement>(null);
  const overlay = usePortalContainer(root);
  const track = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const layout = useMemo(
    () => layoutStateMachine(states, transitions, w),
    [states, transitions, w],
  );
  const fit = w > 0 && layout.width > w ? Math.max(0.9, w / layout.width) : 1;
  const canScroll = w > 0 && layout.width * fit - w > 0.5;
  const now = current === undefined ? undefined : layout.nodes.get(current);
  const activePosition = now?.x;

  useLayoutEffect(() => {
    const el = track.current;
    if (!el || !canScroll || activePosition === undefined) return;
    const left = activePosition * fit;
    const right = left + NODE_W * fit;
    if (left < el.scrollLeft || right > el.scrollLeft + el.clientWidth) {
      el.scrollLeft = left - (el.clientWidth - NODE_W * fit) / 2;
    }
  }, [activePosition, canScroll, fit]);

  const previous = useRef<{ current?: string; counts: Map<string, number> } | null>(null);
  const [moved, setMoved] = useState<{ id: string; n: number } | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = {
      current,
      counts: new Map(layout.edges.map((edge) => [edge.id, edge.t.count ?? 0])),
    };
    if (!before) return;

    const candidates = layout.edges.filter(
      (edge) => edge.t.from === before.current && edge.t.to === current,
    );
    const changed = candidates.find(
      (edge) => (edge.t.count ?? 0) > (before.counts.get(edge.id) ?? 0),
    );
    const edge = changed ?? (before.current !== current ? candidates[0] : undefined);
    if (edge) setMoved((last) => ({ id: edge.id, n: (last?.n ?? 0) + 1 }));
    else if (before.current !== current) setMoved(null);
  }, [current, layout.edges]);

  const [hover, setHover] = useState<string | null>(null);
  const [open, setOpen] = useState<Selection | null>(null);
  const focus = open?.kind === "state" ? open.id : hover;

  const state = !now
    ? "idle"
    : now.s.kind === "final"
      ? "done"
      : now.s.kind === "waiting"
        ? "waiting"
        : now.s.kind === "error"
          ? "failed"
          : "active";
  const label = {
    idle: "Not started",
    done: "Done",
    waiting: "Waiting for you",
    failed: "Failed",
    active: "Running",
  }[state];
  const moves = layout.edges.reduce((n, e) => n + machineCount(e.t.count), 0);
  const agentId = agent?.id ?? agent?.name ?? "agent";

  const openState = open?.kind === "state" ? layout.nodes.get(open.id) : undefined;
  const openEdge = open?.kind === "edge" ? layout.edges.find((e) => e.id === open.id) : undefined;
  useEffect(() => {
    if (!open || openState || openEdge) return;
    setOpen(null);
    onSelect?.(null);
  }, [open, openState, openEdge, onSelect]);

  return (
    <section
      ref={root}
      data-slot="agent-state-machine"
      className={cn(
        "relative grid w-full min-w-0 gap-4 rounded-panel bg-card p-[clamp(12px,2vw,22px)] text-left font-sans text-[13px] leading-5 text-muted-foreground shadow-card",
        className,
      )}
      aria-label={title ?? `${agent?.name ?? "Agent"} – states`}
    >
      <Popover.Root
        open={Boolean(openState || openEdge)}
        triggerId={open?.triggerId ?? null}
        onOpenChange={(next, { trigger }) => {
          if (!next) {
            if (open) onSelect?.(null);
            setOpen(null);
            return;
          }

          const stateId = trigger?.getAttribute("data-machine-state");
          const edgeId = trigger?.getAttribute("data-machine-edge");
          const state = stateId == null ? undefined : layout.nodes.get(stateId);
          const edge = edgeId == null ? undefined : layout.edges.find((item) => item.id === edgeId);
          if (trigger && state) {
            setOpen({ kind: "state", id: state.s.id, triggerId: trigger.id });
            onSelect?.({ state: state.s });
          } else if (trigger && edge) {
            setOpen({ kind: "edge", id: edge.id, triggerId: trigger.id });
            onSelect?.({ transition: edge.t });
          }
        }}
      >
        <div
          data-slot="agent-state-machine-head"
          className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1"
        >
          <span
            data-slot="agent-state-machine-who"
            className="flex min-w-[min(160px,100%)] flex-1 items-center gap-2"
          >
            <Mark id={agentId} busy={state === "active"} />
            <b className="min-w-0 truncate font-medium text-foreground" dir="auto">
              {title ?? agent?.name ?? "Agent"}
            </b>
            {agent?.model ? (
              <span
                data-slot="agent-state-machine-model"
                className="inline-flex min-w-0 max-w-[45%] items-center gap-[5px] whitespace-nowrap text-xs text-muted-foreground"
                dir="auto"
              >
                {agent.logo ? (
                  <span
                    data-slot="agent-state-machine-tile"
                    className={tileClass}
                    aria-hidden="true"
                  >
                    {agent.logo}
                  </span>
                ) : null}
                <span className="min-w-0 truncate">{agent.model}</span>
              </span>
            ) : null}
          </span>
          {layout.nodes.size ? (
            <span
              data-slot="agent-state-machine-summary"
              className="ml-auto inline-flex min-w-0 max-w-full items-center gap-2.5 text-xs leading-4"
            >
              <span
                data-slot="agent-state-machine-moves"
                className="shrink-0 whitespace-nowrap text-muted-foreground tabular-nums"
              >
                {formatMachineCount(moves)} {moves === 1 ? "transition" : "transitions"}
              </span>
              <span
                data-slot="agent-state-machine-badge"
                className="inline-flex h-5 min-w-0 items-center gap-[5px] rounded-sm bg-muted px-[7px] font-medium text-muted-foreground data-[state=active]:bg-info-soft data-[state=active]:text-info data-[state=done]:bg-success-soft data-[state=done]:text-success data-[state=failed]:bg-destructive-soft data-[state=failed]:text-destructive data-[state=waiting]:bg-warning-soft data-[state=waiting]:text-warning"
                data-state={state}
                role="status"
              >
                {state === "active" ? (
                  <span
                    data-slot="agent-state-machine-pulse"
                    className="size-1.5 shrink-0 rounded-full bg-current motion-safe:animate-[pulse-soft_1.6s_ease-in-out_infinite]"
                    aria-hidden="true"
                  />
                ) : null}
                <span className="truncate">
                  {now && state === "active" && now.s.label !== label
                    ? `${label} · ${now.s.label}`
                    : label}
                </span>
              </span>
            </span>
          ) : null}
        </div>

        <div
          ref={track}
          data-slot="agent-state-machine-track"
          className="min-w-0 overflow-x-auto [direction:ltr] focus-visible:outline-2 focus-visible:outline-ring"
          role={canScroll ? "region" : undefined}
          aria-label={canScroll ? "Scrollable state diagram" : undefined}
          tabIndex={canScroll ? 0 : undefined}
        >
          {layout.nodes.size ? (
            <div
              data-slot="agent-state-machine-canvas"
              className="relative isolate [direction:ltr]"
              style={{
                width: layout.width,
                height: layout.height,
                zoom: fit < 1 ? fit : undefined,
              }}
              data-focus={focus ? "" : undefined}
            >
              {/* The transitions */}
              <svg
                data-slot="agent-state-machine-edges"
                className="pointer-events-none absolute inset-0 z-[1] block shrink-0 overflow-visible"
                width={layout.width}
                height={layout.height}
                viewBox={`0 0 ${layout.width} ${layout.height}`}
                aria-hidden="true"
              >
                {layout.first ? (
                  <g
                    data-slot="agent-state-machine-edge"
                    className={cn(
                      "text-foreground/30 transition-[color,opacity] duration-[280ms] ease-out motion-reduce:transition-none dark:text-foreground/32",
                      focus && "opacity-30",
                    )}
                    data-state="done"
                  >
                    <circle
                      data-slot="agent-state-machine-start"
                      className="fill-foreground/50 stroke-none dark:fill-foreground/56"
                      cx={8}
                      cy={layout.first.y + NODE_H / 2}
                      r={6}
                    />
                    <path
                      d={`M14 ${layout.first.y + NODE_H / 2}H${layout.first.x - 7}`}
                      pathLength={1}
                      className="fill-none stroke-current [stroke-dasharray:1] [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.5] motion-safe:animate-[stroke-draw_560ms_cubic-bezier(0.32,0.72,0.24,1)_140ms_backwards]"
                    />
                    <path
                      data-slot="agent-state-machine-arrowhead"
                      className="fill-current stroke-none motion-safe:animate-[fade-in_240ms_ease_560ms_backwards]"
                      d={`M${layout.first.x - 8} ${layout.first.y + NODE_H / 2 - 4}L${layout.first.x - 1} ${layout.first.y + NODE_H / 2}L${layout.first.x - 8} ${layout.first.y + NODE_H / 2 + 4}Z`}
                    />
                  </g>
                ) : null}
                {layout.edges.map((e, i) => {
                  const n = e.t.count ?? 0;
                  const lit = focus ? e.t.from === focus || e.t.to === focus : false;
                  const isMovedNow = moved?.id === e.id && current === e.t.to;
                  const edgeColor =
                    focus && lit
                      ? "text-foreground/50 dark:text-foreground/56"
                      : isMovedNow
                        ? "text-info/70"
                        : n > 0
                          ? "text-foreground/30 dark:text-foreground/32"
                          : "text-foreground/16";
                  return (
                    <g
                      key={e.id}
                      data-slot="agent-state-machine-edge"
                      className={cn(
                        "transition-[color,opacity] duration-[280ms] ease-out motion-reduce:transition-none",
                        edgeColor,
                        focus && !lit && "opacity-30",
                      )}
                      data-state={n > 0 ? "done" : "never"}
                      data-lit={lit ? "" : undefined}
                      data-now={isMovedNow ? "" : undefined}
                      style={{ "--asmc-i": i } as CSSProperties}
                    >
                      <path
                        d={e.d}
                        pathLength={n > 0 ? 1 : undefined}
                        className={cn(
                          "fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.5]",
                          n > 0
                            ? "[stroke-dasharray:1] motion-safe:animate-[stroke-draw_560ms_cubic-bezier(0.32,0.72,0.24,1)_calc(140ms+var(--asmc-i,0)*50ms)_backwards]"
                            : "[stroke-dasharray:3_4]",
                        )}
                      />
                      <path
                        data-slot="agent-state-machine-arrowhead"
                        className="fill-current stroke-none motion-safe:animate-[fade-in_240ms_ease_calc(560ms+var(--asmc-i,0)*50ms)_backwards]"
                        d={e.head}
                      />
                      {!reduceMotion && moved?.id === e.id ? (
                        <TransitionLight key={`${moved.n}-${e.d}`} d={e.d} />
                      ) : null}
                    </g>
                  );
                })}
              </svg>

              {/* A hollow dot where each transition leaves its state – on top of the card's edge */}
              <svg
                data-slot="agent-state-machine-dots"
                className="pointer-events-none absolute inset-0 z-[3] block shrink-0 overflow-visible"
                width={layout.width}
                height={layout.height}
                viewBox={`0 0 ${layout.width} ${layout.height}`}
                aria-hidden="true"
              >
                {layout.edges.map((e) => {
                  const n = e.t.count ?? 0;
                  const lit = focus ? e.t.from === focus || e.t.to === focus : false;
                  return (
                    <circle
                      key={e.id}
                      data-slot="agent-state-machine-dot"
                      className={cn(
                        "fill-card [stroke-width:1.5] transition-[stroke,opacity] duration-[280ms] ease-out motion-reduce:transition-none dark:fill-popover",
                        focus && lit
                          ? "stroke-foreground/50 dark:stroke-foreground/56"
                          : n > 0
                            ? "stroke-foreground/30 dark:stroke-foreground/32"
                            : "stroke-foreground/16",
                        focus && !lit && "opacity-30",
                      )}
                      cx={e.dot[0]}
                      cy={e.dot[1]}
                      r={3.25}
                      data-state={n > 0 ? "done" : "never"}
                      data-lit={lit ? "" : undefined}
                    />
                  );
                })}
              </svg>

              {/* The states */}
              {[...layout.nodes.values()].map((p, i) => {
                const kind = p.s.kind ?? "normal";
                const isNow = current === p.s.id;
                const visits = machineCount(p.s.visits);
                const seen = visits > 0 || isNow;
                const dim = Boolean(
                  focus &&
                  focus !== p.s.id &&
                  !layout.edges.some(
                    (e) =>
                      (e.t.from === focus && e.t.to === p.s.id) ||
                      (e.t.to === focus && e.t.from === p.s.id),
                  ),
                );
                const meta = [
                  p.s.time !== undefined && Number.isFinite(p.s.time) ? formatTime(p.s.time) : null,
                  visits ? `${short(visits)}×` : null,
                ]
                  .filter(Boolean)
                  .join(" · ");
                const activeStateClass = !isNow
                  ? undefined
                  : kind === "waiting"
                    ? "bg-[linear-gradient(var(--warning-soft),var(--warning-soft))] text-foreground shadow-[0_0_0_1px_color-mix(in_srgb,var(--warning)_60%,transparent)]"
                    : kind === "error"
                      ? "bg-[linear-gradient(color-mix(in_srgb,var(--destructive)_12%,transparent),color-mix(in_srgb,var(--destructive)_12%,transparent))] text-foreground shadow-[0_0_0_1px_color-mix(in_srgb,var(--destructive)_55%,transparent)] dark:bg-[linear-gradient(color-mix(in_srgb,var(--destructive)_14%,transparent),color-mix(in_srgb,var(--destructive)_14%,transparent))]"
                      : kind === "final"
                        ? "bg-[linear-gradient(var(--success-soft),var(--success-soft))] text-foreground shadow-[0_0_0_1px_color-mix(in_srgb,var(--success)_45%,transparent)]"
                        : "bg-[radial-gradient(90%_130%_at_0%_0%,color-mix(in_srgb,var(--info)_16%,transparent),transparent_70%),radial-gradient(70%_120%_at_100%_100%,color-mix(in_srgb,var(--info)_9%,transparent),transparent_70%)] text-foreground shadow-[0_0_0_1px_color-mix(in_srgb,var(--info)_55%,transparent),0_4px_14px_-4px_color-mix(in_srgb,var(--info)_40%,transparent)] after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:bg-[linear-gradient(100deg,transparent_30%,color-mix(in_srgb,var(--info)_13%,transparent)_50%,transparent_70%)] after:bg-size-[250%_100%] after:content-[''] motion-safe:after:animate-[shimmer-sweep_1.8s_ease-in-out_infinite]";
                const glyphColor =
                  isNow && kind === "waiting"
                    ? "text-warning"
                    : isNow && kind === "error"
                      ? "text-destructive"
                      : isNow && kind === "final"
                        ? "text-success"
                        : seen
                          ? "text-(--asmc-sc,var(--muted-foreground))"
                          : "text-(--asmc-sc,color-mix(in_srgb,var(--muted-foreground)_60%,transparent))";
                const metaColor = !isNow
                  ? "text-muted-foreground"
                  : kind === "waiting"
                    ? "text-warning"
                    : kind === "error"
                      ? "text-destructive"
                      : kind === "final"
                        ? "text-success"
                        : "text-info";
                return (
                  <Popover.Trigger
                    key={p.s.id}
                    id={`${id}-state-${encodeURIComponent(p.s.id)}`}
                    type="button"
                    data-slot="agent-state-machine-state"
                    className={cn(
                      "absolute z-[2] grid h-[58px] w-[150px] cursor-pointer content-center gap-1 rounded-control bg-card pr-2.5 pl-[11px] text-left transition-[box-shadow,opacity,background-color] duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-[360ms] motion-safe:[animation-delay:calc(60ms+var(--asmc-i,0)*60ms)] motion-safe:[animation-timing-function:cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards motion-reduce:transition-none dark:bg-popover",
                      nodeShadow,
                      nodeShadowHover,
                      seen ? "text-foreground" : "text-muted-foreground",
                      activeStateClass,
                      dim && "opacity-45",
                    )}
                    data-machine-state={p.s.id}
                    data-kind={kind}
                    data-now={isNow ? "" : undefined}
                    data-seen={seen ? "" : undefined}
                    data-dim={dim ? "" : undefined}
                    style={
                      {
                        left: p.x,
                        top: p.y,
                        "--asmc-i": i,
                        "--asmc-sc": p.s.color,
                      } as CSSProperties
                    }
                    aria-description={`${p.s.label}${isNow ? " – current state" : ""}${visits ? `, entered ${formatMachineCount(visits)} ${visits === 1 ? "time" : "times"}` : isNow ? "" : ", not reached yet"}${p.s.time !== undefined && Number.isFinite(p.s.time) ? `, ${formatTime(p.s.time)}` : ""}`}
                    onPointerEnter={() => setHover(p.s.id)}
                    onPointerLeave={() => setHover(null)}
                    onFocus={() => setHover(p.s.id)}
                    onBlur={() => setHover(null)}
                  >
                    {isNow && kind === "waiting" ? (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-[inherit] ring-4 ring-warning/20 motion-safe:animate-[pulse-soft_2s_ease-in-out_infinite]"
                      />
                    ) : null}
                    <span
                      data-slot="agent-state-machine-state-top"
                      className="flex min-w-0 items-center gap-1.5"
                    >
                      {isNow && kind === "normal" ? (
                        <Mark id={agentId} busy compact />
                      ) : (
                        <Glyph kind={kind} final={isNow} className={glyphColor} />
                      )}
                      <span
                        data-slot="agent-state-machine-state-name"
                        className="min-w-0 truncate text-[13px] leading-[18px] font-medium"
                        dir="auto"
                      >
                        {p.s.label}
                      </span>
                    </span>
                    <span
                      data-slot="agent-state-machine-state-bottom"
                      className="flex h-[18px] min-w-0 items-center gap-1.5 pl-[18px]"
                    >
                      <span
                        data-slot="agent-state-machine-state-meta"
                        className={cn(
                          "max-w-full min-w-0 truncate text-[11px] leading-[14px] tabular-nums",
                          metaColor,
                        )}
                      >
                        {meta || (isNow ? "Now" : "Not reached")}
                      </span>
                      {p.s.tools?.length ? (
                        <span
                          data-slot="agent-state-machine-tiles"
                          className="ml-auto inline-flex min-w-0 items-center overflow-hidden py-0.5 pr-px pl-0.5 [&>*+*]:-ml-[5px] [&>*:nth-child(even)]:-translate-y-px [&>*:nth-child(even)]:rotate-4 [&>*:nth-child(odd):not(:first-child)]:-rotate-3"
                          aria-hidden="true"
                        >
                          {p.s.tools.slice(0, p.s.tools.length > 3 ? 2 : 3).map((t, k) => (
                            <span
                              key={k}
                              data-slot="agent-state-machine-tile"
                              className={tileClass}
                              title={t.name}
                            >
                              {t.logo ?? <b>{Array.from(t.name)[0]?.toUpperCase()}</b>}
                            </span>
                          ))}
                          {p.s.tools.length > 3 ? (
                            <span
                              data-slot="agent-state-machine-tile"
                              className={cn(
                                tileClass,
                                "w-auto min-w-[18px] px-[3px] text-[9px] font-medium text-muted-foreground",
                              )}
                            >
                              +{p.s.tools.length - 2}
                            </span>
                          ) : null}
                        </span>
                      ) : null}
                    </span>
                  </Popover.Trigger>
                );
              })}

              {/* How often each transition was taken – a small count on its line */}
              {layout.edges.map((e) => {
                const n = machineCount(e.t.count);
                const from = e.from.s.label;
                const to = e.to.s.label;
                const lit = focus ? e.t.from === focus || e.t.to === focus : false;
                return (
                  <Popover.Trigger
                    key={e.id}
                    id={`${id}-edge-${encodeURIComponent(e.id)}`}
                    type="button"
                    data-slot="agent-state-machine-count"
                    className={cn(
                      "absolute z-[3] inline-flex h-[18px] min-w-5 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-card px-[5px] text-[11px] leading-4 font-medium text-muted-foreground tabular-nums transition-[box-shadow,opacity,color] duration-200 ease-out hover:text-foreground aria-expanded:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-85 motion-safe:duration-300 motion-safe:delay-700 motion-safe:[animation-timing-function:cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards motion-reduce:transition-none dark:bg-popover",
                      nodeShadow,
                      nodeShadowHover,
                      focus && !lit && "opacity-35",
                    )}
                    data-machine-edge={e.id}
                    data-never={n ? undefined : ""}
                    data-lit={lit ? "" : undefined}
                    style={{ left: e.chip[0], top: e.chip[1] }}
                    aria-description={`${e.t.label}: ${from} to ${to}, ${n ? `${formatMachineCount(n)} ${n === 1 ? "time" : "times"}` : "never"}`}
                  >
                    <motion.span
                      key={n}
                      initial={reduceMotion ? false : { opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.42, ease: "easeOut" }}
                      className="inline-block"
                    >
                      {short(n)}×
                    </motion.span>
                  </Popover.Trigger>
                );
              })}
            </div>
          ) : (
            <p
              data-slot="agent-state-machine-empty"
              className="m-0 py-6 text-center text-[13px] text-muted-foreground"
            >
              No states yet
            </p>
          )}
        </div>

        <Popover.Portal container={overlay}>
          <Popover.Positioner
            positionMethod="fixed"
            sideOffset={8}
            collisionPadding={8}
            className="z-50"
          >
            <Popover.Popup
              data-slot="agent-state-machine-card"
              className="grid max-h-[min(24rem,var(--available-height,90vh))] w-[min(256px,calc(100vw-24px))] gap-2 overflow-y-auto rounded-panel bg-popover p-3 text-left font-sans text-xs leading-4 text-muted-foreground shadow-float motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:slide-in-from-top-1 motion-safe:duration-200 motion-safe:[animation-timing-function:cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-safe:data-[side=top]:slide-in-from-bottom-1"
              initialFocus={(method) => method === "keyboard"}
            >
              {openState && (
                <StateDetails
                  state={openState.s}
                  current={current === openState.s.id}
                  exits={layout.edges.filter((edge) => edge.t.from === openState.s.id)}
                  formatTime={formatTime}
                  onApprove={onApprove}
                  onReject={onReject}
                />
              )}
              {openEdge && (
                <TransitionDetails
                  edge={openEdge}
                  exits={layout.edges.filter((edge) => edge.t.from === openEdge.t.from)}
                />
              )}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </section>
  );
}

export default ExecutionStateMachine;
