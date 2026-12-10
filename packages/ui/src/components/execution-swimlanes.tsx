"use client";

import { cva } from "class-variance-authority";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getEventTarget } from "../lib/dom";
import { cn } from "../lib/utils";
import { SparkIcon as Spark } from "../internal/inline-icons";

export type LaneAgent = {
  id: string;
  name: string;

  model?: string;

  avatar?: ReactNode;
};

export type LaneTaskStatus = "done" | "running" | "waiting" | "failed";

export type LaneTask = {
  id: string;
  agentId: string;
  title: string;
  status: LaneTaskStatus;
  start: number | Date;

  end?: number | Date;

  handoffTo?: string;

  ask?: string;

  summary?: string[];

  tools?: ReactNode[];
};

export type ExecutionSwimlanesProps = {
  agents: LaneAgent[];
  tasks: LaneTask[];
  highlight?: string | null;

  span?: number;

  now?: number;
  onApprove?: (task: LaneTask) => void;
  onReject?: (task: LaneTask) => void;

  onOpen?: (task: LaneTask) => void;
  title?: string;
  className?: string;
};

const ms = (d: number | Date) => (typeof d === "number" ? d : d.getTime());
const MIN = 60_000;
const mins = (t: number) => {
  const m = Math.max(0, Math.round(t / MIN));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
  return h % 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${Math.floor(h / 24)}d`;
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => Array.from(w).find((c) => /[\p{L}\p{N}]/u.test(c)))
    .filter(Boolean)
    .join("")
    .slice(0, 2)
    .toUpperCase();

const STEPS = [1, 5, 10, 15, 30, 60, 120, 180, 360, 720, 1440];
const STATE: Record<LaneTaskStatus, string> = {
  done: "Done",
  running: "Running",
  waiting: "Needs you",
  failed: "Failed",
};
const ROW = 48;

const taskBlockVariants = cva(
  "flex items-center w-full h-full overflow-hidden rounded-sm px-2 border-0 text-[12px] font-medium leading-4 whitespace-nowrap text-start cursor-pointer transition-[background-color,color] duration-300 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring data-open:brightness-[0.97] motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      status: {
        done: "min-w-1.5 bg-muted/75 text-foreground/80 hover:bg-muted",
        running:
          "relative min-w-0 bg-info-soft text-info shadow-[inset_-2px_0_0_color-mix(in_srgb,var(--info)_55%,transparent)] after:content-[''] after:absolute after:inset-0 after:[background:linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.55)_50%,transparent_100%)_0_0/50%_100%_no-repeat] dark:after:[background-image:linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.12)_50%,transparent_100%)] after:motion-safe:animate-[shimmer-sweep_2200ms_ease-in-out_infinite]",
        waiting: "min-w-0 bg-warning-soft text-warning",
        failed: "min-w-1.5 bg-destructive-soft text-destructive",
      },
    },
  },
);

const askBtnVariants = cva(
  "inline-flex items-center h-7 px-2.5 rounded-sm border-0 text-[13px] font-medium cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(pointer:coarse)]:h-9 [@media(pointer:coarse)]:px-3.5 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]",
  {
    variants: {
      intent: {
        secondary:
          "bg-card text-foreground shadow-xs ring-1 ring-border hover:bg-muted forced-colors:border forced-colors:border-[CanvasText]",
        primary:
          "bg-primary text-primary-foreground shadow-none hover:bg-primary/85 forced-colors:border forced-colors:border-[Highlight]",
      },
    },
    defaultVariants: {
      intent: "secondary",
    },
  },
);

const HandIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" className="block flex-none" aria-hidden="true">
    <path d="M6 1.8 10.8 10H1.2L6 1.8Z" fill="currentColor" />
  </svg>
);

export function ExecutionSwimlanes({
  agents,
  tasks,
  highlight,
  span = 30 * MIN,
  now: nowProp,
  onApprove,
  onReject,
  onOpen,
  title = "Agents",
  className,
}: ExecutionSwimlanesProps) {
  const uid = useId();
  const [tick, setTick] = useState(() => Date.now());

  const [opened, setOpened] = useState<string | null>(null);
  const [local, setLocal] = useState<Record<string, Partial<LaneTask>>>({});
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (nowProp !== undefined) return;
    const id = window.setInterval(() => setTick(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [nowProp]);
  const now = nowProp ?? tick;
  const from = now - span;

  const list = tasks.map((t) => (local[t.id] ? { ...t, ...local[t.id] } : t));
  const decide = (t: LaneTask, ok: boolean) => {
    setOpened(null);
    const handler = ok ? onApprove : onReject;
    if (handler) return handler(t);
    setLocal((l) => ({
      ...l,
      [t.id]: ok ? { status: "running" } : { status: "failed", end: now },
    }));
  };

  const x = (t: number) => Math.min(100, ((t - from) / span) * 100);

  const origin = useRef(now).current;
  const at = (t: number) => ((t - origin) / span) * 100 + 100;
  const shift = ((now - origin) / span) * 100;
  const visible = list.filter((t) => (t.end === undefined ? now : ms(t.end)) > from);

  const ticks = useMemo(() => {
    const step =
      (STEPS.find((m) => span / (m * MIN) <= 6) ?? Math.ceil(span / (6 * 1440 * MIN)) * 1440) * MIN;
    const out: number[] = [];
    for (let t = span - step; t > 0; t -= step) out.push(t);
    return { step, ago: out };
  }, [span]);

  const row = (agentId: string) => agents.findIndex((a) => a.id === agentId);
  const curves = visible.flatMap((t) => {
    const next = t.handoffTo ? list.find((n) => n.id === t.handoffTo) : undefined;
    if (!next) return [];
    const x1 = at(t.end === undefined ? now : ms(t.end)) * 10;
    const x2 = at(ms(next.start)) * 10;
    const y1 = row(t.agentId) * ROW + ROW / 2;
    const y2 = row(next.agentId) * ROW + ROW / 2;
    if (y1 < 0 || y2 < 0) return [];
    const bend = Math.max(24, Math.abs(x2 - x1) / 2);
    return [
      {
        id: `${t.id}>${next.id}`,
        d: `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`,
        live: next.status === "running",
      },
    ];
  });

  useEffect(() => {
    if (!opened) return;
    const away = (e: PointerEvent) => {
      if (
        !(getEventTarget(e) as HTMLElement).closest?.(
          `[data-task="${opened}"], [data-slot="agent-lanes-popover"]`,
        )
      )
        setOpened(null);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [opened]);
  const openTask = visible.find((t) => t.id === opened);

  const lastState = useRef<Record<string, string>>({});
  for (const a of agents) {
    const b = list.find(
      (t) => t.agentId === a.id && (t.status === "running" || t.status === "waiting"),
    );
    if (b?.status === "waiting") lastState.current[a.id] = "Needs you";
    else if (!b) lastState.current[a.id] = "Idle";
  }

  const needs = list.filter((t) => t.status === "waiting").length;
  const running = list.filter((t) => t.status === "running").length;

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && opened) {
      e.stopPropagation();
      rootRef.current?.querySelector<HTMLElement>(`[data-task="${opened}"]`)?.focus();
      setOpened(null);
    }
  };

  return (
    <div
      ref={rootRef}
      data-slot="agent-lanes"
      className={cn(
        "@container relative box-border w-full max-w-[760px] font-sans text-[13px] font-normal leading-5 text-muted-foreground text-start antialiased",
        className,
      )}
      onKeyDown={onKeyDown}
    >
      <div
        data-slot="agent-lanes-card"
        className="rounded-lg border border-border/70 bg-card shadow-xs forced-colors:border-[CanvasText]"
      >
        <header
          data-slot="agent-lanes-bar"
          className="flex items-center gap-2.5 min-w-0 px-4 py-3.5 border-b border-border/70"
        >
          <span className="grid flex-none place-items-center w-4 text-info">
            <Spark />
          </span>
          <span className="min-w-0 truncate font-medium text-foreground" title={title}>
            {title}
          </span>
          <span className="flex flex-1 gap-3 min-w-0 overflow-hidden text-[12px] leading-4 whitespace-nowrap text-muted-foreground">
            <span
              data-kind="running"
              className="inline-flex items-center gap-1.5 before:content-[''] before:size-1.5 before:rounded-full before:bg-info @max-[520px]:hidden"
            >
              {running} running
            </span>
            {needs > 0 && (
              <span
                data-kind="needs"
                className="inline-flex items-center gap-1.5 text-warning before:content-[''] before:size-1.5 before:rounded-full before:bg-warning before:motion-safe:animate-[pulse-soft_1600ms_ease-in-out_infinite]"
              >
                {needs} {needs === 1 ? "needs" : "need"} you
              </span>
            )}
          </span>
          <span className="flex-none rounded-sm px-2 py-0.5 bg-muted text-[12px] font-medium leading-4 text-foreground/80">
            Last {mins(span)}
          </span>
        </header>

        <div
          data-slot="agent-lanes-body"
          className="grid grid-cols-[168px_minmax(0,1fr)] pt-[26px] pe-4 pb-3 ps-0 @max-[520px]:grid-cols-[48px_minmax(0,1fr)]"
        >
          <ul data-slot="agent-lanes-agents" className="m-0 p-0 list-none grid auto-rows-[48px]">
            {agents.map((a) => {
              const busy = list.find(
                (t) => t.agentId === a.id && (t.status === "running" || t.status === "waiting"),
              );
              const showState = busy?.status !== "running";
              return (
                <li
                  key={a.id}
                  className="flex items-center gap-2.5 min-w-0 ps-4 pe-3 data-highlighted:bg-accent/35"
                  data-highlighted={highlight === a.id ? "" : undefined}
                >
                  <span
                    className={cn(
                      "grid flex-none place-items-center size-6 overflow-hidden rounded-sm text-[10px] font-medium tracking-[0.3px] [&_svg]:block [&_svg]:size-3.5 [&_svg]:flex-none",
                      a.avatar
                        ? "bg-card text-foreground shadow-xs ring-1 ring-border/70"
                        : "bg-muted text-foreground/80",
                    )}
                    data-logo={a.avatar ? "" : undefined}
                  >
                    {a.avatar ?? initials(a.name)}
                  </span>
                  <span
                    className="grid min-w-0 @max-[520px]:hidden"
                    data-state={busy?.status ?? "idle"}
                  >
                    <span className="flex items-center min-w-0">
                      <span
                        className="overflow-hidden font-medium whitespace-nowrap text-ellipsis text-foreground"
                        dir="auto"
                        title={a.name}
                      >
                        {a.name}
                      </span>
                      <span
                        className={cn(
                          "inline-grid flex-none motion-reduce:transition-none",
                          showState
                            ? "[grid-template-columns:1fr] ms-1.5 opacity-100 [transition:grid-template-columns_320ms_ease,margin-inline-start_320ms_ease,opacity_260ms_ease_80ms]"
                            : "[grid-template-columns:0fr] ms-0 opacity-0 [transition:grid-template-columns_320ms_ease,margin-inline-start_320ms_ease,opacity_220ms_ease]",
                        )}
                        data-show={showState ? "" : undefined}
                        aria-hidden={!showState}
                      >
                        <span
                          className={cn(
                            "min-w-0 overflow-hidden px-[5px] rounded-[4px] text-[11px] font-medium leading-4 whitespace-nowrap",
                            busy?.status === "waiting"
                              ? "bg-warning-soft text-warning"
                              : "bg-muted text-foreground/80",
                          )}
                        >
                          {busy?.status === "waiting"
                            ? "Needs you"
                            : busy
                              ? (lastState.current[a.id] ?? "Idle")
                              : "Idle"}
                        </span>
                      </span>
                    </span>
                    <span className="flex items-center min-w-0 text-[12px] leading-4 whitespace-nowrap text-muted-foreground">
                      {a.model && (
                        <span className="min-w-0 overflow-hidden text-ellipsis" title={a.model}>
                          {a.model}
                        </span>
                      )}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>

          <div
            data-slot="agent-lanes-track"
            className="relative before:content-[''] before:absolute before:inset-0 before:pointer-events-none before:[background:repeating-linear-gradient(to_bottom,transparent_0,transparent_47.5px,var(--border)_47.5px,var(--border)_48px)]"
            style={{ height: agents.length * ROW }}
          >
            <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
              {ticks.ago.map((ago) => (
                <span
                  key={ago}
                  className="absolute top-0 bottom-0 w-0 border-l border-dashed border-border/70"
                  style={{ left: `${100 - (ago / span) * 100}%` }}
                >
                  <span className="absolute bottom-full left-0 mb-1.5 text-[11px] leading-[14px] text-muted-foreground/55 whitespace-nowrap -translate-x-1/2 tabular-nums">
                    −{mins(ago)}
                  </span>
                </span>
              ))}
            </div>

            <div className="absolute inset-0 overflow-hidden [mask-image:linear-gradient(to_right,transparent_0,#000_40px)] [-webkit-mask-image:linear-gradient(to_right,transparent_0,#000_40px)]">
              <div
                className="absolute inset-0 will-change-transform"
                style={{ transform: `translateX(${-shift}%)` }}
              >
                <svg
                  className="block flex-none absolute inset-0 w-full h-full overflow-visible pointer-events-none"
                  viewBox={`0 0 1000 ${agents.length * ROW}`}
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  {curves.map((c) => (
                    <path
                      key={c.id}
                      d={c.d}
                      data-live={c.live ? "" : undefined}
                      vectorEffect="non-scaling-stroke"
                      className={cn(
                        "fill-none stroke-[1] [stroke-dasharray:3_3]",
                        c.live
                          ? "stroke-info/60 [stroke-dashoffset:6] motion-safe:animate-[stroke-to-zero_900ms_linear_infinite]"
                          : "stroke-foreground/15",
                      )}
                    />
                  ))}
                </svg>

                {agents.map((a, i) => (
                  <ul
                    key={a.id}
                    className="m-0 p-0 list-none absolute left-0 right-0 h-12 data-highlighted:bg-accent/25"
                    style={{ top: i * ROW }}
                    data-highlighted={highlight === a.id ? "" : undefined}
                    aria-label={`${a.name}'s tasks`}
                  >
                    {visible
                      .filter((t) => t.agentId === a.id)
                      .map((t) => {
                        const end = t.end === undefined ? now : ms(t.end);
                        const width = ((end - ms(t.start)) / span) * 100;
                        const took = mins(end - ms(t.start));
                        const open = opened === t.id;

                        const cut =
                          t.end === undefined && ms(t.start) < from
                            ? (from - ms(t.start)) / (end - ms(t.start))
                            : 0;
                        return (
                          <li
                            key={t.id}
                            className={cn(
                              "absolute top-2.5 bottom-2.5 @container/task",
                              t.status === "running" || t.status === "waiting"
                                ? "min-w-0"
                                : "min-w-1.5",
                              t.status === "waiting" && "z-[2]",
                            )}
                            data-status={t.status}
                            style={{ left: `${at(ms(t.start))}%`, width: `${width}%` }}
                          >
                            <button
                              type="button"
                              data-task={t.id}
                              className={cn(
                                taskBlockVariants({ status: t.status }),
                                !cut &&
                                  t.tools?.length &&
                                  "@max-[40px]/task:justify-center @max-[40px]/task:px-0",
                              )}
                              data-status={t.status}
                              title={t.title}
                              style={
                                cut ? { paddingLeft: `calc(${cut * 100}% + 40px)` } : undefined
                              }
                              data-open={open ? "" : undefined}
                              aria-expanded={open}
                              aria-controls={`${uid}-${t.id}`}
                              aria-label={`${a.name}: ${t.title} – ${STATE[t.status]}${t.status === "done" ? `, took ${took}` : `, ${took}`}`}
                              onClick={() => setOpened(open ? null : t.id)}
                            >
                              {t.tools && t.tools.length > 0 && (
                                <span
                                  className="flex flex-none gap-1 me-1.5 @max-[40px]/task:me-0 @max-[40px]/task:[&>span:not(:first-child)]:hidden @max-[14px]/task:hidden"
                                  aria-hidden="true"
                                >
                                  {t.tools.slice(0, 3).map((tool, k) => (
                                    <span
                                      key={k}
                                      className="grid place-items-center size-3 [&_svg]:block [&_svg]:size-3 [&_svg]:flex-none"
                                    >
                                      {tool}
                                    </span>
                                  ))}
                                </span>
                              )}
                              <span
                                className={cn(
                                  "min-w-0 overflow-hidden text-clip text-start",
                                  !cut && t.tools?.length && "@max-[40px]/task:hidden",
                                )}
                                dir="auto"
                              >
                                {t.title}
                              </span>
                            </button>
                            {t.status === "waiting" && (
                              <span
                                className="absolute top-1/2 right-1 inline-flex items-center gap-1 px-1.5 rounded-[4px] bg-card shadow-xs ring-1 ring-border/70 text-[11px] font-medium leading-[18px] text-warning whitespace-nowrap -translate-y-1/2 pointer-events-none motion-safe:animate-[pulse-soft_1600ms_ease-in-out_infinite] forced-colors:border forced-colors:border-[CanvasText]"
                                aria-hidden="true"
                              >
                                <HandIcon />
                                Needs you
                              </span>
                            )}
                          </li>
                        );
                      })}
                  </ul>
                ))}
              </div>
            </div>

            {openTask &&
              (() => {
                const lane = row(openTask.agentId);
                const up = lane >= agents.length / 2;
                const end = openTask.end === undefined ? now : ms(openTask.end);
                const a = agents[lane];
                if (openTask.status === "waiting")
                  return (
                    <div
                      data-slot="agent-lanes-popover"
                      className={cn(
                        "absolute z-5 grid gap-0.5 w-[280px] max-w-[calc(100cqw-24px)] p-3 rounded-lg bg-popover text-popover-foreground shadow-float ring-1 ring-border/80 [overflow-wrap:anywhere] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200 motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]",
                        up
                          ? "-translate-y-full motion-safe:slide-in-from-bottom-1"
                          : "motion-safe:slide-in-from-top-1",
                      )}
                      id={`${uid}-${openTask.id}`}
                      role="dialog"
                      aria-label={`Decide: ${openTask.title}`}
                      data-up={up ? "" : undefined}
                      style={{
                        top: up ? lane * ROW + 6 : (lane + 1) * ROW - 6,
                        right: `${100 - x(end)}%`,
                      }}
                    >
                      <span className="font-medium text-foreground" dir="auto">
                        {openTask.title}
                      </span>
                      {openTask.ask && (
                        <span className="text-[12px] leading-4 text-muted-foreground" dir="auto">
                          {openTask.ask}
                        </span>
                      )}
                      <span className="flex justify-end gap-1.5 mt-2">
                        <button
                          type="button"
                          className={askBtnVariants({ intent: "secondary" })}
                          onClick={() => decide(openTask, false)}
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          className={askBtnVariants({ intent: "primary" })}
                          autoFocus
                          onClick={() => decide(openTask, true)}
                        >
                          Approve
                        </button>
                      </span>
                    </div>
                  );

                const mid = (Math.max(0, x(ms(openTask.start))) + x(end)) / 2;
                return (
                  <div
                    data-slot="agent-lanes-popover"
                    className={cn(
                      "absolute z-5 grid gap-1 w-max max-w-[min(calc(100cqw-24px),220px)] @max-[520px]:max-w-[200px] py-2 px-2.5 rounded-md bg-primary/95 backdrop-blur-sm shadow-float text-[12px] leading-4 text-primary-foreground/85 -translate-x-1/2 [overflow-wrap:anywhere] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200 motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]",
                      up
                        ? "-translate-y-full motion-safe:slide-in-from-bottom-1"
                        : "motion-safe:slide-in-from-top-1",
                    )}
                    id={`${uid}-${openTask.id}`}
                    role="tooltip"
                    data-up={up ? "" : undefined}
                    style={{
                      top: up ? lane * ROW + 6 : (lane + 1) * ROW - 6,
                      left: `${Math.max(14, Math.min(86, mid))}%`,
                    }}
                  >
                    <span className="flex gap-1 min-w-0 text-[11px] whitespace-nowrap text-primary-foreground/60">
                      <span className="min-w-0 overflow-hidden text-ellipsis" dir="auto">
                        {a?.name}
                      </span>
                      <span className="flex-none">
                        · {STATE[openTask.status]} · {mins(end - ms(openTask.start))}
                      </span>
                    </span>
                    {openTask.summary?.length ? (
                      <ul className="m-0 p-0 list-none grid gap-0.5">
                        {openTask.summary.map((line) => (
                          <li
                            key={line}
                            className="relative ps-2.5 before:content-[''] before:absolute before:top-[7px] before:start-[1px] before:size-[3px] before:rounded-full before:bg-primary-foreground/50"
                            dir="auto"
                          >
                            {line}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-primary-foreground" dir="auto">
                        {openTask.title}
                      </span>
                    )}
                    {onOpen && (
                      <button
                        type="button"
                        className="justify-self-start mt-0.5 border-0 bg-transparent p-0 text-[12px] font-medium text-primary-foreground underline decoration-primary-foreground/35 underline-offset-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                        onClick={() => onOpen(openTask)}
                      >
                        Open
                      </button>
                    )}
                  </div>
                );
              })()}

            <span
              className="absolute top-[-6px] right-0 w-0 pointer-events-none"
              aria-hidden="true"
            >
              <span className="absolute bottom-full right-0 px-[5px] rounded-[4px] bg-info-soft text-[10px] font-medium leading-[14px] text-info">
                now
              </span>
            </span>
          </div>
        </div>
      </div>

      <span className="sr-only" aria-live="polite">
        {needs > 0 ? `${needs} task${needs === 1 ? "" : "s"} need you` : `${running} running`}
      </span>
    </div>
  );
}
