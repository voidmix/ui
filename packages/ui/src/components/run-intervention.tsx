"use client";

import { Button } from "@base-ui/react/button";
import { cva } from "class-variance-authority";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { createUseNow } from "../internal/use-now";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";
import { SparkIcon as Spark } from "../internal/inline-icons";

export type SteerNote = {
  id: string;
  text: string;

  picked?: "next" | "now";
};

export type SteerStepStatus = "done" | "active" | "pending";

export type SteerStep = {
  id: string;
  title: string;
  status?: SteerStepStatus;

  duration?: number;

  startedAt?: number | Date;

  notes?: SteerNote[];
};

export type SteerRunStatus = "running" | "paused" | "done";

export type RunInterventionProps = {
  title: string;

  agent?: string;
  steps: SteerStep[];

  queue: SteerNote[];
  /** Set to false when another surface, such as a chat, collects steering notes. */
  compose?: boolean;
  /** IDs to keep at full opacity. Null and undefined show all steps at full opacity. */
  highlight?: readonly string[] | null;
  status?: SteerRunStatus;

  startedAt?: number | Date;

  onQueue?: (text: string) => void;

  onInterrupt?: (text: string, queuedId?: string) => void;

  draft?: string;
  onDraftChange?: (text: string) => void;

  onRemove?: (id: string) => void;

  onPause?: () => void;
  onResume?: () => void;
  placeholder?: string;
  className?: string;
};

const ms = (d: number | Date) => (typeof d === "number" ? d : d.getTime());
const pad = (n: number) => String(n).padStart(2, "0");
const clock = (time: number) => {
  const s = Number.isFinite(time) ? Math.max(0, Math.floor(time / 1000)) : 0;
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${pad(s % 60)}s`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${pad(m % 60)}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
};

const seconds = (time: number) =>
  !Number.isFinite(time)
    ? ""
    : time < 60_000
      ? `${(Math.max(0, time) / 1000).toFixed(1)}s`
      : clock(time);
const count = new Intl.NumberFormat("en");

const useNow = createUseNow(100);

const Elapsed = ({
  from,
  live,
  format,
}: {
  from: number;
  live: boolean;
  format: (time: number) => string;
}) => {
  const now = useNow(live);
  return <>{format(now - from)}</>;
};

const isMac = () =>
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const EASE = "cubic-bezier(0.32, 0.72, 0.24, 1)";

const sparkToneVariants = cva(
  "grid flex-none place-items-center w-4 @max-[380px]:row-1 @max-[380px]:self-center",
  {
    variants: {
      status: {
        running: "text-info",
        paused: "text-warning",
        done: "text-success",
      },
    },
  },
);

const pulseDotVariants = cva("relative size-1.5 rounded-full", {
  variants: {
    status: {
      running:
        "bg-info after:content-[''] after:absolute after:-inset-[2px] after:rounded-full after:bg-info/60 after:motion-safe:animate-ping after:motion-safe:[animation-duration:1600ms]",
      paused: "bg-warning",
      done: "bg-success",
    },
  },
});

const stepIconVariants = cva("grid flex-none place-items-center size-4", {
  variants: {
    status: {
      done: "text-info motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
      active: "text-info",
      pending: "text-muted-foreground/55",
    },
  },
});

const KBD_CLASS =
  "inline-grid place-items-center min-w-4 h-4 px-[3px] rounded-[4px] bg-card shadow-xs ring-1 ring-border/70 font-sans text-[10px] text-foreground/80 forced-colors:border forced-colors:border-[CanvasText]";

const ICON_BTN_CLASS =
  "grid flex-none place-items-center size-7 rounded-sm border-0 bg-card shadow-xs ring-1 ring-border/70 text-muted-foreground cursor-pointer transition-[color,background-color] duration-150 hover:text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring @max-[380px]:col-3 @max-[380px]:row-1 [@media(pointer:coarse)]:size-[34px] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText] [-webkit-tap-highlight-color:transparent]";

const line = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.4,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

const StepIcon = ({ status }: { status: SteerStepStatus }) => (
  <span
    data-slot="agent-steering-step-icon"
    className={stepIconVariants({ status })}
    data-status={status}
    aria-hidden="true"
  >
    {status === "done" && (
      <svg width="16" height="16" viewBox="0 0 16 16" className="block flex-none">
        <circle cx="8" cy="8" r="6.5" fill="currentColor" />
        <path
          d="m5.4 8.2 1.8 1.8 3.4-3.7"
          fill="none"
          className="stroke-card"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )}
    {status === "active" && (
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        className="block flex-none motion-safe:animate-spin motion-safe:[animation-duration:900ms]"
      >
        <circle
          cx="8"
          cy="8"
          r="5.8"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.2"
          strokeWidth="1.6"
        />
        <path
          d="M8 2.2a5.8 5.8 0 0 1 5.8 5.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    )}
    {status === "pending" && (
      <svg width="16" height="16" viewBox="0 0 16 16" className="block flex-none">
        <circle
          cx="8"
          cy="8"
          r="5.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeDasharray="2 2.2"
        />
      </svg>
    )}
  </span>
);

const PauseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" className="block flex-none" aria-hidden="true">
    <rect x="4.2" y="3.4" width="2.6" height="9.2" rx="0.9" fill="currentColor" />
    <rect x="9.2" y="3.4" width="2.6" height="9.2" rx="0.9" fill="currentColor" />
  </svg>
);

const PlayIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" className="block flex-none" aria-hidden="true">
    <path
      d="M5 3.6v8.8c0 .6.6.9 1.1.6l6.6-4.4a.7.7 0 0 0 0-1.2L6.1 3c-.5-.3-1.1 0-1.1.6Z"
      fill="currentColor"
    />
  </svg>
);

const BoltIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" className="block flex-none" aria-hidden="true">
    <path d="M6.9 1 2.6 6.6h3l-.5 4.4 4.3-5.6h-3L6.9 1Z" fill="currentColor" />
  </svg>
);

const CloseIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" className="block flex-none" aria-hidden="true">
    <path d="m3.4 3.4 5.2 5.2M8.6 3.4 3.4 8.6" {...line} />
  </svg>
);

const ArrowUpIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" className="block flex-none" aria-hidden="true">
    <path d="M8 12.6V3.6M4.2 7.2 8 3.4l3.8 3.8" {...line} strokeWidth={1.6} />
  </svg>
);

const CheckIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" className="block flex-none" aria-hidden="true">
    <path d="m2.8 6.2 2 2 4.4-4.6" {...line} strokeWidth={1.5} />
  </svg>
);

const CornerIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 12 12"
    className="block flex-none mt-0.5 text-muted-foreground [&:dir(rtl)]:-scale-x-100"
    aria-hidden="true"
  >
    <path
      d="M3 2.4v3.4c0 .9.7 1.6 1.6 1.6h4.6M7.6 5.6l1.8 1.8-1.8 1.8"
      {...line}
      strokeWidth={1.2}
    />
  </svg>
);

export function RunIntervention({
  title,
  agent,
  steps,
  queue,
  compose = true,
  highlight,
  status = "running",
  startedAt,
  onQueue,
  onInterrupt,
  onRemove,
  draft: draftProp,
  onDraftChange,
  onPause,
  onResume,
  placeholder = "Steer the agent…",
  className,
}: RunInterventionProps) {
  const uid = useId();
  const reduceMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const [innerDraft, setInnerDraft] = useState("");
  const draft = draftProp ?? innerDraft;
  const setDraft = (text: string) => {
    setInnerDraft(text);
    onDraftChange?.(text);
  };
  const [announce, setAnnounce] = useState("");
  const mod = isMac() ? "⌘" : "Ctrl";

  const live = status === "running";
  const firstSeen = useRef(Date.now());
  const runFrom = startedAt !== undefined ? ms(startedAt) : firstSeen.current;
  const activeSince = useRef(new Map<string, number>());
  const stepFrom = (s: SteerStep) => {
    if (s.startedAt !== undefined) return ms(s.startedAt);
    let since = activeSince.current.get(s.id);
    if (since === undefined) activeSince.current.set(s.id, (since = Date.now()));
    return since;
  };

  const done = steps.filter((s) => s.status === "done").length;
  const open = status !== "done";

  const tracked = useRef(new Map<string, HTMLElement>());
  const track = (key: string) => (el: HTMLElement | null) => {
    if (el) tracked.current.set(key, el);
    else tracked.current.delete(key);
  };
  const before = useRef(new Map<string, DOMRect>());
  const cardHeight = useRef(0);
  const shape = JSON.stringify([
    steps.map((s) => [s.id, s.status, s.title, (s.notes ?? []).map((n) => n.id)]),
    queue.map((n) => n.id),
    compose,
  ]);
  const lastShape = useRef(shape);

  if (rootRef.current && shape !== lastShape.current) {
    before.current = new Map(
      [...tracked.current].map(([key, el]) => [key, el.getBoundingClientRect()]),
    );
    cardHeight.current = cardRef.current?.offsetHeight ?? 0;
  }
  useLayoutEffect(() => {
    if (lastShape.current === shape) return;
    lastShape.current = shape;
    if (reduced()) return;

    const card = cardRef.current;
    if (card && cardHeight.current && Math.abs(card.offsetHeight - cardHeight.current) > 1) {
      card.animate([{ height: `${cardHeight.current}px` }, { height: `${card.offsetHeight}px` }], {
        duration: 480,
        easing: EASE,
      });
    }
    for (const [key, el] of tracked.current) {
      const id = key.slice(key.indexOf(":") + 1);

      const from =
        before.current.get(key) ??
        (key.startsWith("note:") ? before.current.get(`queued:${id}`) : undefined);
      const to = el.getBoundingClientRect();
      if (!from) {
        el.animate(
          [
            { opacity: 0, transform: "translateY(6px)" },
            { opacity: getComputedStyle(el).opacity, transform: "none" },
          ],
          { duration: 360, easing: EASE },
        );
        continue;
      }
      const dx = from.left - to.left;
      const dy = from.top - to.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      const flew = !before.current.has(key);
      el.animate(
        [
          { transform: `translate(${dx}px, ${dy}px)`, zIndex: 2 },
          { transform: "none", zIndex: 2 },
        ],
        { duration: flew ? 620 : 480, easing: EASE },
      );

      if (flew) {
        el.setAttribute("data-landed", "");
        el.animate(
          [
            {
              backgroundColor: "var(--info-soft)",
              boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--info) 40%, transparent)",
            },
            {
              backgroundColor: "var(--info-soft)",
              boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--info) 40%, transparent)",
              offset: 0.3,
            },
            {
              backgroundColor: "",
              boxShadow: "",
            },
          ],
          { duration: 1400, easing: "ease" },
        );
      }
    }
  }, [shape]);

  const pickedKey = steps
    .flatMap((s) => (s.notes ?? []).filter((n) => n.picked).map((n) => n.id))
    .join("|");
  const seenPicked = useRef(new Set(pickedKey.split("|").filter(Boolean)));
  useEffect(() => {
    for (const s of steps)
      for (const n of s.notes ?? [])
        if (n.picked && !seenPicked.current.has(n.id)) {
          seenPicked.current.add(n.id);
          setAnnounce(`${agent ?? "The agent"} picked up: ${n.text}`);
        }
  }, [pickedKey]);

  const send = (now: boolean) => {
    const text = draft.trim();
    if (!text || !open) return;
    if (now) onInterrupt?.(text);
    else onQueue?.(text);
    setAnnounce(now ? `Interrupting: ${text}` : `Queued for the next step: ${text}`);
    setDraft("");
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send(e.metaKey || e.ctrlKey);
    } else if (e.key === "Escape" && draft) {
      e.stopPropagation();
      setDraft("");
    }
  };

  useLayoutEffect(() => {
    const el = fieldRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 60)}px`;
  }, [compose, draft]);

  const runClock = <Elapsed from={runFrom} live={live} format={clock} />;
  const state =
    status === "done" ? (
      <>Done in {runClock}</>
    ) : status === "paused" ? (
      "Paused"
    ) : (
      <>Running · {runClock}</>
    );

  return (
    <div
      ref={rootRef}
      data-slot="agent-steering"
      className={cn(
        "@container relative box-border w-full max-w-[460px] font-sans text-[13px] font-normal leading-5 text-start text-muted-foreground antialiased",
        className,
      )}
      data-status={status}
    >
      <div
        ref={cardRef}
        data-slot="agent-steering-card"
        className="overflow-hidden rounded-lg border border-border/70 bg-card shadow-card forced-colors:border-[CanvasText]"
      >
        <header
          data-slot="agent-steering-head"
          className="flex items-center gap-2.5 min-w-0 py-3 ps-3.5 pe-3 @max-[380px]:grid @max-[380px]:grid-cols-[auto_minmax(0,1fr)_auto] @max-[380px]:gap-x-2.5 @max-[380px]:gap-y-2 @max-[380px]:ps-3"
        >
          <span className={sparkToneVariants({ status })}>
            <Spark />
          </span>
          <div className="grid flex-1 min-w-0 @max-[380px]:col-2 @max-[380px]:row-1">
            <span
              className="text-start overflow-hidden font-medium text-foreground whitespace-nowrap text-ellipsis"
              dir="auto"
              title={title}
            >
              {title}
            </span>
            <span className="flex min-w-0 overflow-hidden text-[12px] leading-4 text-muted-foreground whitespace-nowrap text-ellipsis">
              {agent && (
                <>
                  <span className="min-w-0 overflow-hidden text-ellipsis" title={agent}>
                    {agent}
                  </span>
                  {steps.length > 0 && (
                    <span className="flex-none mx-1.5 text-muted-foreground/55" aria-hidden="true">
                      ·
                    </span>
                  )}
                </>
              )}
              {steps.length > 0 && (
                <span className="flex-none tabular-nums">
                  {status === "done"
                    ? `${count.format(steps.length)} ${steps.length === 1 ? "step" : "steps"}`
                    : `Step ${count.format(Math.min(done + 1, steps.length))} of ${count.format(steps.length)}`}
                </span>
              )}
            </span>
          </div>
          <span
            className="inline-flex flex-none items-center gap-[7px] text-[12px] leading-4 text-foreground/80 whitespace-nowrap tabular-nums @max-[380px]:col-2 @max-[380px]:row-2 @max-[380px]:justify-self-start"
            data-status={status}
          >
            <span className={pulseDotVariants({ status })} aria-hidden="true" />
            {state}
          </span>
          {status === "running" && onPause && (
            <Button
              type="button"
              className={ICON_BTN_CLASS}
              aria-label="Pause the run"
              title="Pause"
              onClick={onPause}
            >
              <PauseIcon />
            </Button>
          )}
          {status === "paused" && onResume && (
            <Button
              type="button"
              className={ICON_BTN_CLASS}
              aria-label="Resume the run"
              title="Resume"
              onClick={onResume}
            >
              <PlayIcon />
            </Button>
          )}
        </header>

        {steps.length > 0 && (
          <ol
            data-slot="agent-steering-plan"
            className="m-0 list-none grid grid-cols-[minmax(0,1fr)] border-t border-border/70 px-3.5 pt-2.5 pb-3 @max-[380px]:px-3"
            aria-label="Plan"
          >
            {steps.map((s) => {
              const st = s.status ?? "pending";
              const faded = highlight != null && !highlight.includes(s.id);
              return (
                <motion.li
                  key={s.id}
                  ref={track(`step:${s.id}`)}
                  className="relative py-[5px] not-last:after:content-[''] not-last:after:absolute not-last:after:top-[25px] not-last:after:-bottom-[3px] not-last:after:start-[7.5px] not-last:after:w-[0.5px] not-last:after:bg-foreground/15"
                  initial={false}
                  animate={{ opacity: faded ? 0.4 : 1 }}
                  transition={{ duration: reduceMotion ? 0 : 0.24 }}
                  data-status={st}
                  aria-current={st === "active" ? "step" : undefined}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <StepIcon status={st} />
                    <span
                      className={cn(
                        "flex-1 min-w-0 text-start overflow-hidden whitespace-nowrap text-ellipsis transition-colors duration-240 motion-reduce:transition-none",
                        st === "active" && status === "running"
                          ? "font-medium bg-[linear-gradient(90deg,var(--foreground)_0%,var(--foreground)_40%,color-mix(in_srgb,var(--muted-foreground)_45%,transparent)_50%,var(--foreground)_60%,var(--foreground)_100%)] bg-[position:0_0] bg-[length:300%_100%] bg-clip-text text-transparent motion-safe:animate-[shimmer_2200ms_linear_infinite] motion-reduce:bg-none motion-reduce:text-foreground"
                          : st === "active"
                            ? "font-medium text-foreground"
                            : st === "done"
                              ? "text-foreground/75"
                              : "text-muted-foreground",
                      )}
                      dir="auto"
                      title={s.title}
                    >
                      {s.title}
                    </span>
                    <span className="flex-none text-[12px] text-muted-foreground tabular-nums">
                      {st === "done" && s.duration !== undefined ? (
                        seconds(s.duration)
                      ) : st === "active" && status === "running" ? (
                        <Elapsed from={stepFrom(s)} live format={seconds} />
                      ) : (
                        ""
                      )}
                    </span>
                  </div>
                  {(s.notes ?? []).map((n) => (
                    <div
                      key={n.id}
                      ref={track(`note:${n.id}`)}
                      className="flex items-start gap-1.5 mt-1 mb-0.5 ms-[26px] py-1 ps-1.5 pe-2 rounded-sm bg-muted/60 shadow-[inset_0_0_0_0.5px_var(--border)] text-[12px] leading-4 text-foreground forced-colors:border forced-colors:border-[CanvasText]"
                      data-picked={n.picked ?? undefined}
                    >
                      <CornerIcon />
                      <span
                        className="flex-1 min-w-0 text-start [overflow-wrap:anywhere] whitespace-pre-line"
                        dir="auto"
                      >
                        {n.text}
                      </span>
                      {n.picked && (
                        <span className="inline-flex flex-none items-center gap-[3px] font-medium text-info whitespace-nowrap">
                          <CheckIcon />
                          {n.picked === "now" ? "Interrupted" : "Picked up"}
                        </span>
                      )}
                    </div>
                  ))}
                </motion.li>
              );
            })}
          </ol>
        )}

        {queue.length > 0 && (
          <div
            data-slot="agent-steering-queue"
            className="pt-2.5 pe-3 pb-0.5 ps-3.5 border-t border-border/70 @max-[380px]:px-3"
            ref={track("queue:box")}
          >
            <div className="flex items-center gap-1.5 mb-1.5 text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-muted-foreground">
              Queued for the next step{" "}
              <span className="grid place-items-center min-w-4 h-4 px-1 rounded-[4px] bg-muted text-foreground/80 tracking-normal tabular-nums">
                {count.format(queue.length)}
              </span>
            </div>
            <ul className="m-0 p-0 list-none grid grid-cols-[minmax(0,1fr)] gap-1.5">
              {queue.map((n) => (
                <li
                  key={n.id}
                  ref={track(`queued:${n.id}`)}
                  className="relative flex items-center gap-1.5 min-h-8 py-1 pe-1 ps-2.5 rounded-md bg-card shadow-xs ring-1 ring-border/70 text-foreground before:content-[''] before:absolute before:top-2 before:bottom-2 before:start-0 before:w-0.5 before:rounded-e-[2px] before:bg-info forced-colors:border forced-colors:border-[CanvasText]"
                >
                  <span
                    className="flex-1 min-w-0 text-start [overflow-wrap:anywhere] whitespace-pre-line text-[12.5px] leading-[18px]"
                    dir="auto"
                  >
                    {n.text}
                  </span>
                  {onInterrupt && open && (
                    <Button
                      type="button"
                      className="inline-flex flex-none items-center gap-1 h-6 ps-1.5 pe-2 rounded-sm border-0 bg-transparent text-[12px] font-medium text-foreground/80 cursor-pointer transition-[background-color,color] duration-150 hover:bg-info-soft hover:text-info focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-[30px] motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
                      title={`Apply now (${mod}↵)`}
                      onClick={() => onInterrupt(n.text, n.id)}
                    >
                      <BoltIcon />
                      Now
                    </Button>
                  )}
                  {onRemove && (
                    <Button
                      type="button"
                      className="grid flex-none place-items-center size-6 rounded-sm border-0 bg-transparent text-muted-foreground cursor-pointer transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:size-[30px] motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
                      aria-label={`Remove “${n.text}”`}
                      onClick={() => onRemove(n.id)}
                    >
                      <CloseIcon />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {compose && (
          <div
            data-slot="agent-steering-compose"
            className="py-2.5 pe-3 ps-3.5 border-t border-border/70 @max-[380px]:px-3"
            ref={track("compose:box")}
            data-disabled={open ? undefined : ""}
          >
            <div
              className={cn(
                "flex items-end gap-2 min-h-9 py-1 pe-1 ps-2.5 rounded-md bg-muted/60 shadow-[inset_0_0_0_0.5px_var(--border)] transition-[box-shadow,background-color] duration-150 focus-within:bg-card focus-within:shadow-[inset_0_0_0_0.5px_var(--input)] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                open ? "cursor-text" : "opacity-60 cursor-default",
              )}
              onClick={(e) =>
                !(e.target as HTMLElement).closest("button") &&
                fieldRef.current?.focus({ preventScroll: true })
              }
            >
              <textarea
                ref={fieldRef}
                id={`${uid}-field`}
                rows={1}
                value={draft}
                disabled={!open}
                placeholder={open ? placeholder : "The run has finished"}
                aria-label="Steer the agent"
                dir="auto"
                aria-describedby={`${uid}-hint`}
                className="flex-1 min-w-0 h-5 my-1 p-0 border-0 outline-none bg-transparent font-sans text-[13px] leading-5 text-foreground placeholder:text-muted-foreground resize-none focus-visible:outline-none"
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={onKeyDown}
              />
              <Button
                type="button"
                className="grid flex-none place-items-center size-7 rounded-sm border-0 bg-primary text-primary-foreground cursor-pointer transition-[opacity,transform] duration-150 enabled:active:scale-[0.94] disabled:opacity-[0.18] disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:size-[34px] motion-reduce:transition-none motion-reduce:enabled:active:scale-100 forced-colors:border forced-colors:border-[Highlight] [-webkit-tap-highlight-color:transparent]"
                aria-label="Queue for the next step"
                disabled={!draft.trim() || !open}
                onClick={() => send(false)}
              >
                <ArrowUpIcon />
              </Button>
            </div>
            <div
              className="flex flex-wrap items-center gap-x-3.5 gap-y-1 mt-2 text-[12px] leading-4 text-muted-foreground"
              id={`${uid}-hint`}
            >
              {open ? (
                <>
                  <span className="inline-flex items-center gap-[3px] whitespace-nowrap">
                    <kbd className={KBD_CLASS}>↵</kbd> next step
                  </span>
                  {onInterrupt && (
                    <span className="inline-flex items-center gap-[3px] whitespace-nowrap">
                      <kbd className={KBD_CLASS}>{mod}</kbd>
                      <kbd className={KBD_CLASS}>↵</kbd> interrupt now
                    </span>
                  )}
                </>
              ) : (
                <span className="inline-flex items-center gap-[3px] whitespace-nowrap">
                  Notes still in the queue were not used
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      <span className="sr-only" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}
