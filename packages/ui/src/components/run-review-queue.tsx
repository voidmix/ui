"use client";

import { timestamp as ms } from "../internal/duration";
import { cva } from "class-variance-authority";
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { createUseNow } from "../internal/use-now";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";
import { SparkIcon as Spark } from "../internal/inline-icons";

import { requestRevision, type AgentStatus } from "../lib/agent-run";
import { useRequestActions } from "../internal/use-request-actions";
import { useMessages } from "../internal/locale";
export type AgentTaskStatus = Exclude<AgentStatus, "queued">;

export type AgentTaskStep = {
  label: string;

  time?: string;
};

export type AgentTask = {
  requestId?: string;
  id: string;
  title: string;

  description?: string;

  agent: string;
  status: AgentTaskStatus;

  startedAt?: number | Date;

  elapsed?: number;

  tools?: number;

  sources?: number;

  steps?: AgentTaskStep[];
};

export type RunReviewQueueView = "board" | "list";

export type RunReviewQueueProps = {
  tasks: AgentTask[];
  lanes?: readonly Lane[];
  highlight?: string | null;

  onApprove?: (task: AgentTask) => void;
  onReject?: (task: AgentTask) => void;
  onRetry?: (task: AgentTask) => void;

  onOpen?: (task: AgentTask) => void;

  title?: string;

  view?: RunReviewQueueView;
  defaultView?: RunReviewQueueView;
  onViewChange?: (view: RunReviewQueueView) => void;
  className?: string;
};

type Lane = "needs" | "running" | "done";
const LANES: { id: Lane; label: string }[] = [
  { id: "needs", label: "Needs you" },
  { id: "running", label: "Running" },
  { id: "done", label: "Done" },
];
const laneOf = (s: AgentTaskStatus): Lane =>
  s === "waiting" || s === "failed" ? "needs" : s === "running" ? "running" : "done";
const STATE: Record<AgentTaskStatus, string> = {
  waiting: "Waiting for you",
  running: "Running",
  done: "Done",
  failed: "Failed",
};
const live = (s: AgentTaskStatus) => s === "running" || s === "waiting";

const toStatus = (s: unknown): AgentTaskStatus =>
  s === "waiting" || s === "done" || s === "failed" ? s : "running";

const whole = (n: unknown) =>
  typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : undefined;

type Item = AgentTask & { key: string; src: AgentTask };
const pad = (n: number) => String(n).padStart(2, "0");
const clock = (time: number) => {
  if (!Number.isFinite(time)) return "—";
  const s = Math.max(0, Math.floor(time / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${pad(s % 60)}s`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${pad(m % 60)}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
};

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const exact = new Intl.NumberFormat("en");

const useNow = createUseNow(1000);

const Clock = ({ since, fixed }: { since?: number; fixed: number }) => {
  const now = useNow(since !== undefined);
  return <>{clock(since !== undefined ? now - since : fixed)}</>;
};

const EASE = "cubic-bezier(0.32, 0.72, 0.24, 1)";

const statusToneVariants = cva("", {
  variants: {
    status: {
      running: "text-info",
      waiting: "text-warning",
      done: "text-success",
      failed: "text-destructive",
    },
  },
});

const actionBtnVariants = cva(
  "inline-flex items-center h-7 px-3 rounded-md border-0 text-[12.5px] font-medium cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-9 [@media(pointer:coarse)]:px-4 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]",
  {
    variants: {
      intent: {
        secondary:
          "bg-card text-foreground shadow-[inset_0_0_0_1px_var(--border)] hover:bg-muted forced-colors:border forced-colors:border-[CanvasText]",
        primary:
          "bg-primary text-primary-foreground shadow-none hover:bg-primary/85 forced-colors:border forced-colors:border-[Highlight]",
      },
    },
    defaultVariants: {
      intent: "secondary",
    },
  },
);

const line = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.4,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

const StateIcon = ({ status }: { status: AgentTaskStatus }) => (
  <span
    data-slot="agent-inbox-state-icon"
    className={cn(
      "grid flex-none place-items-center size-3 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
      statusToneVariants({ status }),
    )}
    data-status={status}
    aria-hidden="true"
  >
    {status === "running" && (
      <svg
        width="12"
        height="12"
        viewBox="0 0 12 12"
        className="block flex-none motion-safe:animate-spin motion-safe:[animation-duration:900ms]"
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
    )}
    {status === "waiting" && (
      <svg width="12" height="12" viewBox="0 0 12 12" className="block flex-none">
        <path d="M6 1.6 11 10.2H1L6 1.6Z" fill="currentColor" />
      </svg>
    )}
    {status === "done" && (
      <svg width="12" height="12" viewBox="0 0 12 12" className="block flex-none">
        <circle cx="6" cy="6" r="3.4" fill="currentColor" />
      </svg>
    )}
    {status === "failed" && (
      <svg width="12" height="12" viewBox="0 0 12 12" className="block flex-none">
        <circle cx="6" cy="6" r="4.8" fill="currentColor" />
        <path
          d="M6 3.6v2.8M6 8.3v.1"
          className="stroke-card"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    )}
  </span>
);

const WrenchIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" className="block flex-none" aria-hidden="true">
    <path
      d="M7.6 1.6a2.6 2.6 0 0 0-2.4 3.5L1.7 8.6a1.1 1.1 0 0 0 1.6 1.6l3.5-3.5a2.6 2.6 0 0 0 3.5-2.4l-1.5 1.1-1.5-.4-.4-1.5 1.1-1.5c-.1 0-.3-.4-.4-.4Z"
      {...line}
      strokeWidth={1.2}
    />
  </svg>
);

const SearchIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" className="block flex-none" aria-hidden="true">
    <circle cx="5.2" cy="5.2" r="3.3" {...line} strokeWidth={1.2} />
    <path d="m7.7 7.7 2.6 2.6" {...line} strokeWidth={1.2} />
  </svg>
);

const BoardIcon = () => (
  <svg width="13" height="13" viewBox="0 0 14 14" className="block flex-none" aria-hidden="true">
    <rect x="1.8" y="2.2" width="3.2" height="9.6" rx="1" {...line} strokeWidth={1.2} />
    <rect x="8.9" y="2.2" width="3.2" height="6.4" rx="1" {...line} strokeWidth={1.2} />
  </svg>
);

const ListIcon = () => (
  <svg width="13" height="13" viewBox="0 0 14 14" className="block flex-none" aria-hidden="true">
    <path d="M2.2 3.6h9.6M2.2 7h9.6M2.2 10.4h9.6" {...line} strokeWidth={1.2} />
  </svg>
);

export function RunReviewQueue({
  tasks,
  lanes,
  highlight,
  onApprove,
  onReject,
  onRetry,
  onOpen,
  title = "Agent inbox",
  view,
  defaultView = "board",
  onViewChange,
  className,
}: RunReviewQueueProps) {
  const uid = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [innerView, setInnerView] = useState(defaultView);
  const layout = view ?? innerView;
  const [opened, setOpened] = useState<string | null>(null);

  const messages = useMessages();
  const ids = new Map<string, number>();
  const requests = (Array.isArray(tasks) ? tasks : [])
    .filter((t): t is AgentTask => !!t && typeof t === "object")
    .map((src) => {
      const id = String(src.id ?? "");
      const n = ids.get(id) ?? 0;
      ids.set(id, n + 1);
      return { src, key: JSON.stringify([id, n]) };
    });
  const actions = useRequestActions<Partial<AgentTask>>(
    new Map(
      requests.map(({ key, src }) => [
        key,
        requestRevision(src, src.startedAt, src.title, src.description),
      ]),
    ),
  );
  const list: Item[] = requests.map(({ key, src }) => {
    const t = { ...src, ...actions.get(key)?.value };
    const steps = (Array.isArray(t.steps) ? t.steps : [])
      .filter(
        (x): x is AgentTaskStep =>
          !!x && typeof x === "object" && String(x.label ?? "").trim() !== "",
      )
      .map((x) => ({ label: String(x.label), time: x.time ? String(x.time) : undefined }));
    return {
      ...t,
      key,
      src,
      status: toStatus(t.status),
      title: String(t.title ?? "").trim() || "Untitled task",
      steps,
    };
  });

  const seen = useRef<Record<string, number>>({});
  const keys = new Set(list.map((t) => t.key));
  for (const key of Object.keys(seen.current)) if (!keys.has(key)) delete seen.current[key];
  for (const t of list) seen.current[t.key] ??= Date.now();
  const sinceOf = (t: Item) => {
    if (!live(t.status)) return undefined;
    const start = ms(t.startedAt);
    return Number.isFinite(start) ? start : seen.current[t.key] - (whole(t.elapsed) ?? 0);
  };

  const [placed, setPlaced] = useState<Record<string, Lane>>(() =>
    Object.fromEntries(list.map((t) => [t.key, laneOf(t.status)])),
  );
  const laneKey = list.map((t) => `${t.key}:${laneOf(t.status)}`).join("|");
  useEffect(() => {
    const pending = list.some((t) => placed[t.key] !== laneOf(t.status));
    if (!pending) return;
    const timer = window.setTimeout(
      () => setPlaced(Object.fromEntries(list.map((t) => [t.key, laneOf(t.status)]))),
      reduced() ? 0 : 900,
    );
    return () => window.clearTimeout(timer);
  }, [laneKey]);
  const laneFor = (t: Item) => placed[t.key] ?? laneOf(t.status);

  const cards = useRef(new Map<string, HTMLElement>());
  const before = useRef(new Map<string, DOMRect>());
  const placedKey = JSON.stringify(placed) + layout;
  const lastKey = useRef(placedKey);

  if (rootRef.current && lastKey.current !== placedKey) {
    before.current = new Map(
      [...cards.current].map(([id, el]) => [id, el.getBoundingClientRect()]),
    );
  }
  useLayoutEffect(() => {
    if (lastKey.current === placedKey) return;
    lastKey.current = placedKey;
    if (reduced()) return;
    for (const [id, el] of cards.current) {
      const from = before.current.get(id);
      if (!from) {
        el.animate(
          [
            { opacity: 0, transform: "translateY(6px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 380, easing: EASE },
        );
        continue;
      }
      const to = el.getBoundingClientRect();
      const dx = from.left - to.left;
      const dy = from.top - to.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      el.animate(
        [
          { transform: `translate(${dx}px, ${dy}px)`, zIndex: 2 },
          { transform: "none", zIndex: 2 },
        ],
        { duration: 560, easing: EASE },
      );
    }
  }, [placedKey]);

  const decide = (
    task: Item,
    next: AgentTaskStatus,
    note: string,
    handler?: (t: AgentTask) => void,
  ) => {
    void actions.run(
      task.key,
      () => handler?.(task.src),
      handler
        ? undefined
        : {
            status: next,
            startedAt: Date.now(),
            steps: [...(task.steps ?? []), { label: note, time: "now" }],
          },
    );
  };
  const toggle = (id: string) => setOpened((o) => (o === id ? null : id));
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && opened) {
      e.stopPropagation();
      cards.current
        .get(opened)
        ?.querySelector<HTMLElement>('[data-slot="agent-inbox-card-main"]')
        ?.focus({ preventScroll: true });
      setOpened(null);
    }
  };
  const setView = (v: RunReviewQueueView) => {
    setInnerView(v);
    onViewChange?.(v);
  };

  const card = (t: Item) => {
    const isOpen = opened === t.key;
    const steps = (t.steps ?? []).slice(-4);
    const elapsed = whole(t.elapsed);

    const timed = t.status !== "failed" && (t.status !== "done" || elapsed !== undefined);
    const sources = whole(t.sources);
    const tools = whole(t.tools);
    const desc = typeof t.description === "string" ? t.description.trim() : "";
    const agent = String(t.agent ?? "").trim();
    const panel = `${uid}-${encodeURIComponent(t.key)}`;

    const word =
      t.status === "done"
        ? timed
          ? "Done in"
          : STATE.done
        : t.status === "failed"
          ? STATE.failed
          : `${STATE[t.status]} ·`;
    return (
      <li
        key={t.key}
        data-slot="agent-inbox-card"
        data-id={t.id}
        data-highlighted={highlight === t.id ? "" : undefined}
        className="relative rounded-lg bg-card shadow-[0_0_0_1px_var(--border),0_1px_2px_rgb(16_16_24/0.04)] transition-shadow duration-200 hover:shadow-card data-open:shadow-card data-highlighted:outline-2 data-highlighted:outline-ring forced-colors:border forced-colors:border-[CanvasText] motion-reduce:transition-none"
        data-status={t.status}
        data-open={isOpen ? "" : undefined}
        ref={(el) => {
          if (el) cards.current.set(t.key, el);
          else cards.current.delete(t.key);
        }}
      >
        <button
          type="button"
          data-slot="agent-inbox-card-main"
          className="@container/card grid gap-1.5 w-full ps-3 pe-3.5 py-3 rounded-lg border-0 bg-transparent text-start cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [-webkit-tap-highlight-color:transparent]"
          aria-expanded={isOpen}
          aria-controls={panel}
          onClick={() => toggle(t.key)}
        >
          <span className="flex items-start gap-2.5 min-w-0">
            <span
              className={cn(
                "grid flex-none place-items-center w-4 h-5 transition-colors duration-300 motion-reduce:transition-none",
                statusToneVariants({ status: t.status }),
              )}
            >
              <Spark />
            </span>
            <span
              className="min-w-0 wrap-anywhere text-start text-[14px] leading-5 font-medium text-foreground"
              dir="auto"
              title={t.title}
            >
              {t.title}
            </span>
          </span>
          {desc && (
            <span
              className={cn(
                "ps-[26px] text-[13px] leading-[19px] text-start text-foreground/80 overflow-hidden [overflow-wrap:anywhere] @max-[300px]/card:ps-0 @max-[360px]/inbox:ps-0",
                !isOpen && "line-clamp-2",
              )}
              dir="auto"
            >
              {desc}
            </span>
          )}
          <span className="flex items-center justify-between gap-2.5 min-w-0 mt-1 ps-[26px] @max-[300px]/card:ps-0 @max-[300px]/card:flex-wrap @max-[300px]/card:gap-y-0.5 @max-[360px]/inbox:ps-0">
            <span
              className={cn(
                "inline-flex items-center gap-2 min-w-0 text-[12.5px] whitespace-nowrap tabular-nums text-foreground/80",
                t.status === "waiting" && "@max-[300px]/card:flex-[1_1_110px]",
              )}
              data-status={t.status}
              data-bare={timed ? undefined : ""}
            >
              <StateIcon status={t.status} />
              <span
                className={cn(
                  "min-w-[2.6em] me-[calc(0.28em-8px)] overflow-hidden text-ellipsis whitespace-pre",
                  (t.status === "running" || t.status === "done") &&
                    timed &&
                    "@max-[300px]/card:hidden",
                )}
              >
                {word}
              </span>
              {timed && (
                <span className="flex-none">
                  <Clock since={sinceOf(t)} fixed={elapsed ?? 0} />
                </span>
              )}
            </span>
            <span className="inline-flex flex-none items-center text-[12px] tabular-nums text-muted-foreground">
              {sources !== undefined && (
                <span
                  className="inline-flex items-center gap-[5px] px-[9px] last:pe-0 [&+&]:border-s [&+&]:border-border"
                  title={`Sources read: ${exact.format(sources)}`}
                >
                  <SearchIcon />
                  {compact.format(sources)}
                </span>
              )}
              {tools !== undefined && (
                <span
                  className="inline-flex items-center gap-[5px] px-[9px] last:pe-0 [&+&]:border-s [&+&]:border-border"
                  title={`Tool calls: ${exact.format(tools)}`}
                >
                  <WrenchIcon />
                  {compact.format(tools)}
                </span>
              )}
            </span>
          </span>
        </button>

        <div
          id={panel}
          data-slot="agent-inbox-fold"
          className={cn(
            "grid motion-reduce:transition-none",
            isOpen
              ? "[grid-template-rows:1fr] opacity-100 [transition:grid-template-rows_460ms_cubic-bezier(0.32,0.72,0.24,1),opacity_320ms_ease_100ms]"
              : "[grid-template-rows:0fr] opacity-0 [transition:grid-template-rows_460ms_cubic-bezier(0.32,0.72,0.24,1),opacity_240ms_ease]",
          )}
          data-open={isOpen ? "" : undefined}
          inert={!isOpen}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="ms-3 me-3.5 pt-2.5 pb-3 border-t border-border">
              {agent && (
                <div className="text-[12px] text-muted-foreground" dir="auto">
                  {agent}
                </div>
              )}
              {steps.length > 0 && (
                <ol className="relative grid gap-[5px] m-0 mt-1.5 ps-3 pe-0 py-0 list-none">
                  {steps.map((s, i) => (
                    <li
                      key={i}
                      data-last={i === steps.length - 1 ? "" : undefined}
                      className="relative flex justify-between gap-2.5 text-[12.5px] leading-[18px] text-foreground/80 before:content-[''] before:absolute before:top-[7px] before:-start-3 before:size-1 before:rounded-full before:bg-muted-foreground/45 data-last:before:bg-foreground not-last:after:content-[''] not-last:after:absolute not-last:after:top-[15px] not-last:after:-bottom-2 not-last:after:-start-[10.5px] not-last:after:w-px not-last:after:bg-border"
                    >
                      <span
                        className="min-w-0 text-start [overflow-wrap:anywhere] whitespace-pre-line"
                        dir="auto"
                      >
                        {s.label}
                      </span>
                      {s.time && (
                        <time
                          className="flex-none max-w-[45%] text-muted-foreground text-end"
                          dir="auto"
                        >
                          {s.time}
                        </time>
                      )}
                    </li>
                  ))}
                </ol>
              )}
              <div className="flex justify-end gap-1.5 mt-2.5 empty:hidden">
                {t.status === "waiting" && (
                  <>
                    <button
                      type="button"
                      className={actionBtnVariants({ intent: "secondary" })}
                      disabled={actions.get(t.key)?.pending}
                      onClick={() => decide(t, "failed", "You rejected the request", onReject)}
                    >
                      {messages.reject ?? "Reject"}
                    </button>
                    <button
                      type="button"
                      className={actionBtnVariants({ intent: "primary" })}
                      disabled={actions.get(t.key)?.pending}
                      onClick={() => decide(t, "running", "You approved – continuing", onApprove)}
                    >
                      {messages.approve ?? "Approve"}
                    </button>
                  </>
                )}
                {t.status === "failed" && (
                  <button
                    type="button"
                    className={actionBtnVariants({ intent: "primary" })}
                    disabled={actions.get(t.key)?.pending}
                    onClick={() => decide(t, "running", "Retrying", onRetry)}
                  >
                    {messages.retry ?? "Retry"}
                  </button>
                )}
                {(t.status === "running" || t.status === "done") && onOpen && (
                  <button
                    type="button"
                    className={actionBtnVariants({ intent: "secondary" })}
                    onClick={() => onOpen(t)}
                  >
                    Open
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </li>
    );
  };

  const many = (n: number) => (n > 999 ? "999+" : String(n));
  const counts = Object.fromEntries(
    LANES.map((l) => [l.id, list.filter((t) => laneFor(t) === l.id).length]),
  ) as Record<Lane, number>;
  const needs = list.filter((t) => t.status === "waiting" || t.status === "failed").length;
  const summary = `${needs} ${needs === 1 ? "needs" : "need"} you, ${list.filter((t) => t.status === "running").length} running`;

  return (
    <div
      ref={rootRef}
      data-slot="agent-inbox"
      className={cn(
        "@container/inbox box-border w-full min-w-0 font-sans text-[13px] leading-5 text-start text-muted-foreground antialiased",
        className,
      )}
      data-view={layout}
      onKeyDown={onKeyDown}
    >
      {actions.failed && <p role="alert">{messages.failure ?? "Action failed. Try again."}</p>}
      <div
        data-slot="agent-inbox-bar"
        className="flex items-center justify-between gap-3 mb-3 px-0.5"
      >
        <span className="flex items-center gap-2.5 min-w-0 text-[14px] font-medium whitespace-nowrap text-foreground">
          <span className="flex-none font-normal text-muted-foreground">Agents</span>
          <span className="flex-none text-muted-foreground/55" aria-hidden="true">
            /
          </span>
          <span className="min-w-0 overflow-hidden text-ellipsis" title={title}>
            {title}
          </span>
        </span>
        <div
          className="flex flex-none gap-0.5 p-[3px] rounded-lg bg-muted @max-[620px]/inbox:hidden"
          role="radiogroup"
          aria-label="Layout"
        >
          {(["board", "list"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={layout === v}
              className="inline-flex items-center gap-1.5 h-[26px] px-2.5 rounded-[7px] border-0 bg-transparent text-[12.5px] font-medium text-muted-foreground cursor-pointer transition-[background-color,color,box-shadow] duration-180 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-checked:bg-card aria-checked:text-foreground aria-checked:shadow-xs forced-colors:aria-checked:border forced-colors:aria-checked:border-[CanvasText] [@media(pointer:coarse)]:h-8 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
              onClick={() => setView(v)}
            >
              {v === "board" ? <BoardIcon /> : <ListIcon />}
              {v === "board" ? "Board" : "List"}
            </button>
          ))}
        </div>
      </div>

      <div
        data-slot="agent-inbox-lanes"
        className={cn(
          "grid gap-2 items-start motion-safe:animate-[fade-half_320ms_ease_both]",
          layout === "list"
            ? "grid-cols-1"
            : lanes
              ? "grid-cols-1 @min-[621px]/inbox:[grid-template-columns:repeat(var(--ui-inbox-columns),minmax(0,1fr))]"
              : "grid-cols-3 @max-[620px]/inbox:grid-cols-1",
        )}
        style={
          lanes ? ({ "--ui-inbox-columns": Math.max(1, lanes.length) } as CSSProperties) : undefined
        }
      >
        {LANES.filter((lane) => !lanes || lanes.includes(lane.id)).map((lane) => (
          <section
            key={lane.id}
            data-slot="agent-inbox-lane"
            className="min-w-0 rounded-panel p-1 bg-muted forced-colors:border forced-colors:border-[CanvasText]"
            aria-label={lane.label}
          >
            <header
              data-slot="agent-inbox-lane-head"
              className={cn(
                "grid items-center h-[34px] ps-2.5 pe-2",
                layout === "list"
                  ? "grid-cols-[20px_auto_1fr] gap-1"
                  : "grid-cols-[20px_1fr_minmax(20px,auto)] @max-[620px]/inbox:grid-cols-[20px_auto_1fr] @max-[620px]/inbox:gap-1",
              )}
            >
              <span className="text-info opacity-70" aria-hidden="true">
                <Spark />
              </span>
              <span
                className={cn(
                  "overflow-hidden text-[11px] font-medium tracking-[0.08em] uppercase whitespace-nowrap text-ellipsis text-muted-foreground",
                  layout === "list" ? "text-start" : "text-center @max-[620px]/inbox:text-start",
                )}
              >
                {lane.label}
              </span>
              <span
                className={cn(
                  "grid place-items-center min-w-5 h-[18px] px-[5px] rounded-sm bg-foreground/[0.06] dark:bg-foreground/[0.08] text-[11px] font-medium tabular-nums text-foreground/80",
                  layout === "list"
                    ? "justify-self-start"
                    : "@max-[620px]/inbox:justify-self-start",
                )}
                title={counts[lane.id] > 999 ? exact.format(counts[lane.id]) : undefined}
              >
                {many(counts[lane.id])}
              </span>
            </header>
            <ul className="m-0 p-0 list-none grid gap-1.5">
              {list.filter((t) => laneFor(t) === lane.id).map(card)}
              {counts[lane.id] === 0 && (
                <li className="pt-[18px] pb-5 text-[12.5px] text-center text-muted-foreground/60">
                  Nothing here
                </li>
              )}
            </ul>
          </section>
        ))}
      </div>

      <span className="sr-only" aria-live="polite">
        {summary}
      </span>
    </div>
  );
}
