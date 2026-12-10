"use client";

import { useTouch } from "../internal/use-touch";
import { cva } from "class-variance-authority";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { getActiveElement } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { isReducedMotion } from "../internal/reduced-motion";

export type TrailStepState = "done" | "running" | "pending" | "waiting" | "failed" | "declined";
export type TrailSubstepState = "done" | "running" | "pending";

export type TrailSubstep = {
  id?: string;
  title: string;
  state?: TrailSubstepState;
  detail?: string;
};

export type TrailStep = {
  id: string;
  title: string;
  state: TrailStepState;
  duration?: number | string;
  status?: string;
  startedAt?: number;
  gate?: boolean;
  substeps?: TrailSubstep[];
  tool?: { logo: ReactNode; name: string };
  ask?: string;
};

export type RunStepTrailLabels = {
  title: string;
  running: string;
  approval: string;
  waiting: string;
  failed: string;
  declined: string;
  done: string;
  pending: string;
  empty: string;
  untitled: string;
  earlier: string;
  more: string;
  fewer: string;
  approve: string;
  decline: string;
};

export type RunStepTrailProps = {
  steps: TrailStep[];
  title?: string;
  agent?: { name: string; logo?: ReactNode };
  expanded?: string[];
  onExpandedChange?: (ids: string[]) => void;
  onApprove?: (step: TrailStep) => void;
  onDecline?: (step: TrailStep) => void;
  labels?: Partial<RunStepTrailLabels>;
  className?: string;
};

const defaults: RunStepTrailLabels = {
  title: "Progress",
  running: "Working",
  approval: "Approval",
  waiting: "Needs you",
  failed: "Failed",
  declined: "Declined",
  done: "Done",
  pending: "Up next",
  empty: "No steps yet",
  untitled: "Untitled step",
  earlier: "earlier",
  more: "more",
  fewer: "Show fewer",
  approve: "Approve",
  decline: "Decline",
};

export function formatDuration(d: number | string | undefined) {
  if (typeof d === "string") return d;
  if (typeof d !== "number" || !Number.isFinite(d) || d < 0) return "";
  const s = Math.round(d / 1000);
  if (s < 1) return "<1s";
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return s % 60 ? `${m}m ${s % 60}s` : `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
  const days = Math.floor(h / 24);
  return h % 24 ? `${days}d ${h % 24}h` : `${days}d`;
}

function shorten(text: string, max = 22) {
  const chars = [...text];
  if (chars.length <= max) return text;
  const tail = Math.ceil(max * 0.62);
  return `${chars.slice(0, max - tail - 1).join("")}…${chars.slice(-tail).join("")}`;
}

const STATES: TrailStepState[] = ["done", "running", "pending", "waiting", "failed", "declined"];
const cleanSteps = (steps: unknown) =>
  (Array.isArray(steps) ? steps : [])
    .filter((s): s is TrailStep => !!s && typeof s === "object" && !!(s as TrailStep).id)
    .map(
      (s) =>
        ({
          ...s,
          title: String(s.title ?? ""),
          state: STATES.includes(s.state) ? s.state : "pending",
        }) as TrailStep,
    );
const subsOf = (s: TrailStep) =>
  Array.isArray(s.substeps) ? s.substeps.filter((x) => !!x && typeof x === "object") : [];

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

const ROW = 32;
const SUB = 24;
const ROW_TOUCH = 40;
const SUB_TOUCH = 28;
const PAD = 2;
const VISIBLE = 5;
const X = 9;
const XS = 21;
const SLICES = 14;
const SLICE = 2;
const LOOP_MS = 2400;

const markerVariants = cva(
  "relative me-3.5 grid h-4 w-[18px] flex-none place-items-center before:absolute before:start-[1px] before:size-4 before:rounded-full before:content-[''] before:transition-[background-color,box-shadow] before:duration-300 motion-reduce:before:transition-none [&_svg]:relative [&_svg]:block [&_svg]:flex-none [&_path]:fill-none [&_path]:[stroke-width:1.5] [&_path]:[stroke-linecap:round] [&_path]:[stroke-linejoin:round] [&_circle]:fill-none [&_circle]:[stroke-width:1.5] [&_circle]:[stroke-linecap:round] [&_circle]:[stroke-linejoin:round]",
  {
    variants: {
      kind: {
        pending: "before:bg-card before:shadow-[inset_0_0_0_1.5px_var(--input)]",
        done: "before:bg-info-soft motion-safe:before:animate-in motion-safe:before:zoom-in-50 motion-safe:before:animation-duration-[380ms] motion-safe:before:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:before:fill-mode-both",
        running: "before:bg-card",
        gate: "before:bg-card",
        waiting:
          "before:bg-warning-soft motion-safe:before:animate-in motion-safe:before:zoom-in-50 motion-safe:before:animation-duration-[380ms] motion-safe:before:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:before:fill-mode-both",
        failed:
          "before:bg-destructive-soft motion-safe:before:animate-in motion-safe:before:zoom-in-50 motion-safe:before:animation-duration-[380ms] motion-safe:before:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:before:fill-mode-both",
        declined:
          "before:bg-muted before:ring-1 before:ring-inset before:ring-border motion-safe:before:animate-in motion-safe:before:zoom-in-50 motion-safe:before:animation-duration-[380ms] motion-safe:before:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:before:fill-mode-both",
      },
    },
  },
);

const askButtonVariants = cva(
  "m-0 h-[26px] cursor-pointer rounded-md font-inherit text-xs font-medium transition-[box-shadow,opacity,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-8 motion-reduce:transition-none",
  {
    variants: {
      tone: {
        decline:
          "border border-border bg-card px-2.5 text-foreground shadow-xs hover:bg-muted/60 forced-colors:border-[ButtonText]",
        approve:
          "border-0 bg-primary px-2.5 text-primary-foreground hover:opacity-86 forced-colors:border forced-colors:border-[ButtonText]",
      },
    },
  },
);

export function RunStepTrail({
  steps,
  title,
  agent,
  expanded: expandedProp,
  onExpandedChange,
  onApprove,
  onDecline,
  labels: labelsProp,
  className,
}: RunStepTrailProps) {
  const labels: RunStepTrailLabels = { ...defaults, ...labelsProp };
  const list = cleanSteps(steps);
  const uid = useId();
  const now = useNow(list.some((s) => s.state === "running" && typeof s.startedAt === "number"));
  const touch = useTouch();
  const geo = { row: touch ? ROW_TOUCH : ROW, sub: touch ? SUB_TOUCH : SUB };

  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const isOpen = (s: TrailStep) => {
    if (!subsOf(s).length) return false;
    if (expandedProp) return expandedProp.includes(s.id);
    return toggled[s.id] ?? s.state === "running";
  };
  const toggle = (s: TrailStep) => {
    const next = !isOpen(s);
    if (!expandedProp) setToggled((t) => ({ ...t, [s.id]: next }));
    onExpandedChange?.(list.filter((x) => (x.id === s.id ? next : isOpen(x))).map((x) => x.id));
  };

  const seen = useRef<Map<string, TrailStepState> | null>(null);
  const [announce, setAnnounce] = useState("");
  useEffect(() => {
    const before = seen.current;
    seen.current = new Map(list.map((s) => [s.id, s.state]));
    if (!before) return;
    const said: string[] = [];
    const reset: string[] = [];
    for (const s of list) {
      const was = before.get(s.id);
      if (was === undefined || was === s.state) continue;
      if (s.state === "running" || was === "running") reset.push(s.id);
      if (s.state === "done") said.push(`${s.title}: ${labels.done.toLowerCase()}`);
      if (s.state === "waiting") said.push(`${s.title}: ${labels.waiting.toLowerCase()}`);
      if (s.state === "failed") said.push(`${s.title}: ${labels.failed.toLowerCase()}`);
      if (s.state === "declined") said.push(`${s.title}: ${labels.declined.toLowerCase()}`);
    }
    if (reset.some((id) => toggled[id] !== undefined))
      setToggled((t) => Object.fromEntries(Object.entries(t).filter(([k]) => !reset.includes(k))));
    if (said.length) setAnnounce(said.join(". "));
  });

  const reached = (s?: TrailStep) => !!s && s.state !== "pending";
  const doneCount = list.filter((s) => s.state === "done").length;

  return (
    <div
      data-slot="agent-trail"
      className={cn(
        "block box-border w-full max-w-[380px] rounded-panel bg-card px-2 pt-1 pb-2.5 font-sans text-[13px] leading-5 font-normal text-foreground text-start antialiased shadow-card ring-1 ring-border/70 forced-colors:border forced-colors:border-[CanvasText] [--row:32px] [--sub:24px] [@media(hover:none)_and_(pointer:coarse)]:[--row:40px] [@media(hover:none)_and_(pointer:coarse)]:[--sub:28px]",
        className,
      )}
    >
      {title ? (
        <div data-slot="agent-trail-head" className="-mx-2 flex h-9 items-center gap-3 px-4">
          <span
            className="min-w-0 flex-1 truncate font-medium text-foreground"
            dir="auto"
            title={title}
          >
            {title}
          </span>
          {agent ? (
            <span
              className="inline-flex h-[22px] min-w-0 flex-[0_1_auto] items-center gap-1.5 rounded-sm bg-muted/80 ps-[7px] pe-2 text-xs leading-4 text-muted-foreground"
              title={agent.name}
            >
              {agent.logo ? (
                <span
                  className="grid size-3 flex-none place-items-center text-foreground [&_svg]:block [&_svg]:size-3 [&_img]:block [&_img]:size-3"
                  aria-hidden="true"
                >
                  {agent.logo}
                </span>
              ) : null}
              <span className="min-w-0 truncate" dir="auto">
                {agent.name}
              </span>
            </span>
          ) : null}
          <span
            className="flex-none text-xs leading-4 tabular-nums text-muted-foreground"
            aria-label={`${doneCount} of ${list.length} steps done`}
          >
            {doneCount}/{list.length}
          </span>
        </div>
      ) : null}
      {list.length ? null : (
        <p className="m-0 px-2 pt-2 pb-1 text-xs leading-4 text-muted-foreground">{labels.empty}</p>
      )}
      <ol
        data-slot="agent-trail-list"
        className="m-0 list-none p-0 pt-1.5 [&[hidden]]:hidden"
        aria-label={title || labels.title}
        hidden={!list.length}
      >
        {list.map((s, i) => {
          const prev = list[i - 1];
          const next = list[i + 1];
          const linkIn = !prev ? undefined : prev.state === "done" && reached(s) ? "on" : "off";
          const linkOut = !next ? undefined : s.state === "done" && reached(next) ? "on" : "off";
          return (
            <Step
              key={s.id}
              step={s}
              subs={subsOf(s)}
              open={isOpen(s)}
              linkIn={linkIn}
              linkOut={linkOut}
              afterBranch={!!prev && isOpen(prev)}
              labels={labels}
              now={now}
              geo={geo}
              panelId={`${uid}-${i}`}
              onToggle={() => toggle(s)}
              onApprove={onApprove ? () => onApprove(s) : undefined}
              onDecline={onDecline ? () => onDecline(s) : undefined}
            />
          );
        })}
      </ol>
      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}

function Step({
  step: s,
  subs,
  open,
  linkIn,
  linkOut,
  afterBranch,
  labels,
  now,
  geo,
  panelId,
  onToggle,
  onApprove,
  onDecline,
}: {
  step: TrailStep;
  subs: TrailSubstep[];
  open: boolean;
  linkIn?: "on" | "off";
  linkOut?: "on" | "off";
  afterBranch: boolean;
  labels: RunStepTrailLabels;
  now: number;
  geo: { row: number; sub: number };
  panelId: string;
  onToggle: () => void;
  onApprove?: () => void;
  onDecline?: () => void;
}) {
  const time = formatDuration(s.duration);
  const gated = !!s.gate && (s.state === "pending" || s.state === "waiting");
  const status = s.status || labels.running;
  const elapsed =
    s.state === "running" && typeof s.startedAt === "number" && Number.isFinite(s.startedAt)
      ? formatDuration(Math.max(0, now - s.startedAt))
      : "";
  const stateWord =
    s.state === "running"
      ? status
      : s.state === "waiting"
        ? labels.waiting
        : s.state === "failed"
          ? labels.failed
          : s.state === "declined"
            ? labels.declined
            : s.state === "done"
              ? labels.done
              : gated
                ? labels.approval
                : labels.pending;

  const current = s.state === "running" ? subs.findIndex((x) => x.state === "running") : -1;
  const [all, setAll] = useState(false);
  const long = subs.length > VISIBLE + 1;
  const anchor = current >= 0 ? current : subs.length - 1;
  const end = long && !all ? Math.max(Math.min(subs.length, anchor + 2), VISIBLE) : subs.length;
  const start = long && !all ? end - VISIBLE : 0;
  const shown = subs.slice(start, end);
  const later = subs.length - end;
  const target = current >= start && current < end ? current - start + (long ? 1 : 0) : -1;
  const name = s.title.trim() || labels.untitled;

  const rowRef = useRef<HTMLElement | null>(null);
  const focused = useRef(false);
  const expandable = subs.length > 0;
  useLayoutEffect(() => {
    if (focused.current && (getActiveElement() === document.body || !getActiveElement()))
      rowRef.current?.focus();
  }, [expandable]);
  const focusProps = {
    onFocus: () => (focused.current = true),
    onBlur: () => (focused.current = false),
  };

  const decides = s.state === "waiting" && !!(onApprove || onDecline) && !subs.length;
  const [asking, setAsking] = useState(false);
  const askRef = useRef<HTMLDivElement>(null);
  const needsRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!decides) setAsking(false);
  }, [decides]);
  useEffect(() => {
    if (asking)
      askRef.current
        ?.querySelector<HTMLButtonElement>("[data-approve]")
        ?.focus({ preventScroll: true });
  }, [asking]);
  const answer = (fn?: () => void) => {
    setAsking(false);
    fn?.();
  };

  const badgeClass =
    "h-5 overflow-hidden truncate rounded-sm bg-warning-soft px-[7px] text-xs leading-5 font-medium whitespace-nowrap text-warning forced-colors:border forced-colors:border-[CanvasText]";

  const meta =
    s.state === "running" ? (
      <span className="flex min-w-0 items-center gap-1.5">
        <span
          className="min-w-0 truncate bg-[linear-gradient(90deg,var(--info)_0_40%,color-mix(in_srgb,var(--info)_35%,var(--card))_50%,var(--info)_60%_100%)] bg-[length:250%_100%] bg-clip-text text-xs leading-4 font-medium text-transparent motion-safe:[animation:shimmer_1300ms_linear_infinite] motion-reduce:bg-none motion-reduce:text-info"
          dir="auto"
          title={status}
        >
          {status}
        </span>
        {elapsed ? (
          <span
            className="min-w-[3ch] flex-none text-end text-xs leading-4 tabular-nums text-muted-foreground"
            dir="auto"
          >
            {elapsed}
          </span>
        ) : null}
      </span>
    ) : s.state === "waiting" && decides ? (
      <button
        ref={needsRef}
        type="button"
        className={cn(
          badgeClass,
          "m-0 inline-flex cursor-pointer items-center gap-1 border-0 font-inherit transition-[background-color,box-shadow] duration-150 hover:ring-1 hover:ring-inset hover:ring-warning/30 aria-expanded:ring-1 aria-expanded:ring-inset aria-expanded:ring-warning/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-7 motion-reduce:transition-none",
        )}
        aria-expanded={asking}
        aria-controls={`${panelId}-ask`}
        onClick={() => setAsking((v) => !v)}
      >
        {labels.waiting}
        <svg
          viewBox="0 0 24 24"
          width="10"
          height="10"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={cn(
            "block flex-none transition-[rotate] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            asking && "rotate-180",
          )}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
    ) : s.state === "waiting" ? (
      <span className={badgeClass} dir="auto" title={labels.waiting}>
        {labels.waiting}
      </span>
    ) : gated ? (
      <span className={badgeClass} dir="auto" title={labels.approval}>
        {labels.approval}
      </span>
    ) : s.state === "failed" ? (
      <span className="text-xs leading-4 font-medium whitespace-nowrap text-destructive" dir="auto">
        {labels.failed}
      </span>
    ) : s.state === "declined" ? (
      <span
        className="text-xs leading-4 font-medium whitespace-nowrap text-muted-foreground"
        dir="auto"
      >
        {labels.declined}
      </span>
    ) : s.state === "done" && time ? (
      <span
        className="text-xs leading-4 whitespace-nowrap tabular-nums text-muted-foreground"
        dir="auto"
      >
        {time}
      </span>
    ) : null;

  const isUntitled = !s.title.trim();

  const inner = (
    <>
      <Marker state={s.state} gated={gated} />
      {s.tool ? (
        <span
          className={cn(
            "me-1.5 grid size-5 flex-none place-items-center rounded-full bg-card text-foreground shadow-xs ring-1 ring-border/70 transition-opacity duration-300 motion-reduce:transition-none [&_svg]:block [&_svg]:size-[11px] [&_img]:block [&_img]:size-[11px]",
            s.state === "pending" && "opacity-55",
          )}
          title={s.tool.name}
          aria-hidden="true"
        >
          {s.tool.logo}
        </span>
      ) : null}
      <span
        className={cn(
          "min-w-0 flex-[0_1_auto] truncate transition-colors duration-300 motion-reduce:transition-none",
          isUntitled
            ? "font-normal text-muted-foreground/55"
            : s.state === "running" || s.state === "failed" || s.state === "waiting"
              ? "text-foreground"
              : s.state === "declined"
                ? "text-muted-foreground line-through decoration-muted-foreground/50"
                : s.state === "pending"
                  ? "text-muted-foreground"
                  : "text-foreground/75",
        )}
        dir="auto"
        title={name}
        data-untitled={isUntitled ? "" : undefined}
      >
        {name}
      </span>
      {subs.length ? <Chevron open={open} /> : null}
      <span
        className="ms-auto flex max-w-[40%] min-w-0 flex-none justify-end ps-3 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[260ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
        key={`${s.state}-${gated}`}
      >
        {meta}
      </span>
    </>
  );

  const sr = `${name}${s.tool ? ` (${s.tool.name})` : ""} – ${stateWord}${s.state === "done" && time ? `, ${time}` : ""}`;

  const rowBaseClass = cn(
    "group/row relative m-0 flex h-[var(--row)] w-full items-center rounded-sm border-0 bg-transparent px-2 text-start font-inherit text-inherit",
    "before:absolute before:top-0 before:start-[16.25px] before:h-[calc((var(--row)-16px)/2)] before:w-[1.5px] before:content-[''] before:transition-[background-color,opacity] before:duration-400 before:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:before:transition-none",
    "after:absolute after:bottom-0 after:start-[16.25px] after:h-[calc((var(--row)-16px)/2)] after:w-[1.5px] after:content-[''] after:transition-[background-color,opacity] after:duration-400 after:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:after:transition-none",
    !linkIn && "before:invisible",
    !linkOut && "after:invisible",
    afterBranch && "before:opacity-0",
    open && "after:opacity-0",
    linkIn === "on" ? "before:bg-info" : "before:bg-input/60",
    linkOut === "on" ? "after:bg-info" : "after:bg-input/60",
  );

  const wireOn = linkOut === "on";

  return (
    <li
      data-slot="agent-trail-step"
      className="relative"
      data-state={s.state}
      data-gate={gated || undefined}
      data-open={open || undefined}
      data-in={linkIn}
      data-out={linkOut}
      data-after-branch={afterBranch || undefined}
      aria-current={s.state === "running" ? "step" : undefined}
    >
      {subs.length ? (
        <button
          ref={(el) => void (rowRef.current = el)}
          type="button"
          data-slot="agent-trail-row"
          className={cn(
            rowBaseClass,
            "cursor-pointer [-webkit-tap-highlight-color:transparent] transition-colors duration-150 hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none",
          )}
          aria-expanded={open}
          aria-controls={panelId}
          aria-description={sr}
          onClick={onToggle}
          {...focusProps}
        >
          {inner}
        </button>
      ) : (
        <div
          ref={(el) => void (rowRef.current = el)}
          data-slot="agent-trail-row"
          className={cn(
            rowBaseClass,
            "focus:outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
          )}
          role="group"
          aria-label={sr}
          tabIndex={-1}
          {...focusProps}
        >
          {inner}
        </div>
      )}
      {decides ? (
        <div
          ref={askRef}
          id={`${panelId}-ask`}
          data-slot="agent-trail-ask"
          className={cn(
            "relative grid transition-[grid-template-rows] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            asking ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
            linkOut &&
              "before:absolute before:inset-y-0 before:start-[16.25px] before:w-[1.5px] before:bg-input/60 before:content-['']",
          )}
          data-open={asking || undefined}
          inert={!asking || undefined}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              setAsking(false);
              needsRef.current?.focus();
            }
          }}
        >
          <div
            className={cn(
              "min-h-0 overflow-hidden ps-10 pe-2 transition-[opacity,translate] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
              asking ? "translate-y-0 opacity-100" : "-translate-y-1 opacity-0",
            )}
          >
            {s.ask ? (
              <p
                className="mt-0.5 mb-0 text-xs leading-[17px] [overflow-wrap:anywhere] text-muted-foreground"
                dir="auto"
              >
                {s.ask}
              </p>
            ) : null}
            <div className="flex justify-end gap-1.5 py-2">
              {onDecline ? (
                <button
                  type="button"
                  className={askButtonVariants({ tone: "decline" })}
                  onClick={() => answer(onDecline)}
                >
                  {labels.decline}
                </button>
              ) : null}
              {onApprove ? (
                <button
                  type="button"
                  className={askButtonVariants({ tone: "approve" })}
                  data-approve=""
                  onClick={() => answer(onApprove)}
                >
                  {labels.approve}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
      {subs.length ? (
        <>
          <span
            className={cn(
              "pointer-events-none absolute start-2 top-[calc(var(--row)/2+8px)] bottom-[calc((16px-var(--row))/2)] w-7 transition-opacity duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none [&:dir(rtl)]:-scale-x-100",
              open ? "opacity-100" : "opacity-0",
            )}
            aria-hidden="true"
          >
            <svg
              className="absolute top-0 left-0 block flex-none"
              viewBox="0 0 28 14"
              width="28"
              height="14"
            >
              <path
                d={`M${X} 0 C${X} 8 ${XS} 6 ${XS} 14`}
                className={cn(
                  "fill-none [stroke-width:1.5]",
                  wireOn ? "stroke-info" : "stroke-input/60",
                )}
              />
            </svg>
            <span
              className={cn(
                "absolute top-3.5 left-[20.25px] w-[1.5px]",
                wireOn ? "bg-info" : "bg-input/60",
                linkOut ? "bottom-3.5" : "bottom-[calc((var(--row)-16px)/2+2px+var(--sub)/2)]",
              )}
            />
            {linkOut ? (
              <svg
                className="absolute bottom-0 left-0 block flex-none"
                viewBox="0 0 28 14"
                width="28"
                height="14"
              >
                <path
                  d={`M${XS} 0 C${XS} 8 ${X} 6 ${X} 14`}
                  className={cn(
                    "fill-none [stroke-width:1.5]",
                    wireOn ? "stroke-info" : "stroke-input/60",
                  )}
                />
              </svg>
            ) : null}
          </span>
          {open && target >= 0 ? <Spark index={target} geo={geo} /> : null}
          <div
            data-slot="agent-trail-subs"
            className={cn(
              "grid transition-[grid-template-rows] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
              open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
            )}
            id={panelId}
            data-open={open || undefined}
            inert={!open || undefined}
          >
            <ul className="m-0 min-h-0 list-none overflow-hidden p-0 before:block before:h-0.5 before:content-[''] after:block after:h-0.5 after:content-['']">
              {long ? (
                <li
                  className={cn(
                    "flex h-[var(--sub)] items-center gap-3 ps-[26.5px] pe-0 transition-[opacity,translate] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                    open ? "translate-y-0 opacity-100" : "-translate-y-1 opacity-0",
                  )}
                >
                  <button
                    type="button"
                    className="m-0 -ms-1.5 flex h-full min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-sm border-0 bg-transparent ps-1.5 pe-2 text-start font-inherit text-xs leading-4 text-muted-foreground [-webkit-tap-highlight-color:transparent] transition-colors duration-150 hover:bg-muted/60 hover:text-foreground/80 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                    aria-expanded={all}
                    onClick={() => setAll((v) => !v)}
                  >
                    <span
                      className="relative me-[2.5px] size-[5px] flex-none rounded-full bg-card ring-1 ring-inset ring-muted-foreground/45"
                      aria-hidden="true"
                    />
                    {all ? labels.fewer : `+${start} ${labels.earlier}`}
                  </button>
                </li>
              ) : null}
              {shown.map((x, i) => {
                const k = start + i;
                const st = x.state ?? "done";
                const subName = String(x.title ?? "")
                  .replace(/\s+/g, " ")
                  .trim();
                return (
                  <li
                    key={x.id ?? `${k}-${x.title}`}
                    className={cn(
                      "flex h-[var(--sub)] items-center gap-3 ps-[26.5px] pe-2 transition-[opacity,translate] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                      open ? "translate-y-0 opacity-100" : "-translate-y-1 opacity-0",
                    )}
                    data-state={st}
                    aria-current={st === "running" ? "step" : undefined}
                  >
                    <span
                      className={cn(
                        "relative me-[2.5px] size-[5px] flex-none rounded-full transition-colors duration-300 motion-reduce:transition-none",
                        st === "pending"
                          ? "bg-card ring-1 ring-inset ring-muted-foreground/45"
                          : st === "running" || (s.state === "done" && st === "done")
                            ? "bg-info"
                            : "bg-muted-foreground/45",
                      )}
                      aria-hidden="true"
                    >
                      {st === "running" ? <SubDotRing /> : null}
                    </span>
                    <span
                      className={cn(
                        "min-w-0 flex-[0_1_auto] truncate text-xs leading-4",
                        !subName
                          ? "font-normal text-muted-foreground/50"
                          : st === "running"
                            ? "text-foreground/80"
                            : st === "pending"
                              ? "text-muted-foreground/55"
                              : "text-muted-foreground",
                      )}
                      dir="auto"
                      title={subName || labels.untitled}
                      data-untitled={subName ? undefined : ""}
                    >
                      {subName || labels.untitled}
                    </span>
                    {x.detail ? (
                      <span
                        className="ms-auto max-w-[45%] flex-none truncate text-[11px] leading-4 tabular-nums text-muted-foreground/60"
                        dir="auto"
                        title={x.detail}
                      >
                        {shorten(String(x.detail))}
                      </span>
                    ) : null}
                  </li>
                );
              })}
              {long && later > 0 && !all ? (
                <li
                  className={cn(
                    "flex h-[var(--sub)] items-center gap-3 ps-[26.5px] pe-0 transition-[opacity,translate] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                    open ? "translate-y-0 opacity-100" : "-translate-y-1 opacity-0",
                  )}
                >
                  <button
                    type="button"
                    className="m-0 -ms-1.5 flex h-full min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-sm border-0 bg-transparent ps-1.5 pe-2 text-start font-inherit text-xs leading-4 text-muted-foreground [-webkit-tap-highlight-color:transparent] transition-colors duration-150 hover:bg-muted/60 hover:text-foreground/80 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                    aria-expanded={false}
                    onClick={() => setAll(true)}
                  >
                    <span
                      className="relative me-[2.5px] size-[5px] flex-none rounded-full bg-card ring-1 ring-inset ring-muted-foreground/45"
                      aria-hidden="true"
                    />
                    {`+${later} ${labels.more}`}
                  </button>
                </li>
              ) : null}
            </ul>
          </div>
        </>
      ) : null}
    </li>
  );
}

function SubDotRing() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || isReducedMotion() || typeof el.animate !== "function") return;
    const anim = el.animate(
      [
        { opacity: 0, transform: "scale(0.5)" },
        { opacity: 0, transform: "scale(0.5)", offset: 0.5 },
        { opacity: 0.6, offset: 0.56 },
        { opacity: 0, transform: "scale(1.4)", offset: 0.85 },
        { opacity: 0, transform: "scale(1.4)" },
      ],
      { duration: LOOP_MS, iterations: Infinity, easing: "ease-out" },
    );
    return () => anim.cancel();
  }, []);
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute -inset-[3px] rounded-full opacity-0 ring-[1.5px] ring-info motion-reduce:hidden"
    />
  );
}

function Spark({ index, geo }: { index: number; geo: { row: number; sub: number } }) {
  const end = geo.row / 2 - 8 + PAD + geo.sub / 2 + geo.sub * index;
  const d = `M${X} 0 C${X} 8 ${XS} 6 ${XS} 14 L${XS} ${end}`;
  const svgRef = useRef<SVGSVGElement>(null);
  const probeRef = useRef<SVGPathElement>(null);
  const [len, setLen] = useState(() => Math.round(19 + (end - 14)));
  useLayoutEffect(() => {
    const l = probeRef.current?.getTotalLength?.();
    if (l && Number.isFinite(l)) setLen(Math.ceil(l));
  }, [d]);
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || isReducedMotion()) return;
    const tail = SLICES * SLICE;
    const anims: Animation[] = [];
    svg.querySelectorAll<SVGPathElement>("[data-slice]").forEach((path, i) => {
      if (typeof path.animate !== "function") return;
      const k = (SLICES - i) * SLICE;
      anims.push(
        path.animate(
          [
            { strokeDashoffset: `${k}px`, easing: "cubic-bezier(0.45, 0, 0.3, 1)" },
            { strokeDashoffset: `${k - len - tail}px`, offset: 0.62 },
            { strokeDashoffset: `${k - len - tail}px` },
          ],
          { duration: LOOP_MS, iterations: Infinity },
        ),
      );
    });
    return () => anims.forEach((a) => a.cancel());
  }, [len, d]);
  return (
    <svg
      ref={svgRef}
      className="pointer-events-none absolute start-2 top-[calc(var(--row)/2+8px)] block flex-none overflow-visible motion-reduce:hidden [&:dir(rtl)]:-scale-x-100"
      viewBox={`0 0 28 ${end + 2}`}
      width="28"
      height={end + 2}
      aria-hidden="true"
    >
      <path ref={probeRef} d={d} className="fill-none stroke-none" />
      {Array.from({ length: SLICES }, (_, i) => (
        <path
          key={i}
          data-slice=""
          d={d}
          className="fill-none stroke-info [stroke-width:1.5] [stroke-linecap:butt]"
          style={{ opacity: (i + 1) / SLICES, strokeDasharray: `${SLICE} 9999` } as CSSProperties}
        />
      ))}
    </svg>
  );
}

function Marker({ state, gated }: { state: TrailStepState; gated: boolean }) {
  if (state === "done")
    return (
      <span
        data-slot="agent-trail-marker"
        className={markerVariants({ kind: "done" })}
        data-kind="done"
        aria-hidden="true"
      >
        <svg viewBox="0 0 16 16" width="16" height="16">
          <path
            d="M5 8.3L7 10.2L11 6"
            pathLength={1}
            className="stroke-info [stroke-width:1.7] [stroke-dasharray:1] motion-safe:[animation:stroke-draw_360ms_120ms_cubic-bezier(0.22,1,0.36,1)_both]"
          />
        </svg>
      </span>
    );
  if (state === "declined")
    return (
      <span
        data-slot="agent-trail-marker"
        className={markerVariants({ kind: "declined" })}
        data-kind="declined"
        aria-hidden="true"
      >
        <svg viewBox="0 0 16 16" width="16" height="16">
          <path d="M5.5 8h5" className="stroke-muted-foreground [stroke-width:1.7]" />
        </svg>
      </span>
    );
  if (state === "failed")
    return (
      <span
        data-slot="agent-trail-marker"
        className={markerVariants({ kind: "failed" })}
        data-kind="failed"
        aria-hidden="true"
      >
        <svg viewBox="0 0 16 16" width="16" height="16">
          <path d="M6 6L10 10M10 6L6 10" className="stroke-destructive [stroke-width:1.7]" />
        </svg>
      </span>
    );
  if (state === "running")
    return (
      <span
        data-slot="agent-trail-marker"
        className={markerVariants({ kind: "running" })}
        data-kind="running"
        aria-hidden="true"
      >
        <svg viewBox="0 0 16 16" width="16" height="16">
          <circle className="stroke-info/15" cx="8" cy="8" r="6.25" />
          <circle
            className="origin-[8px_8px] stroke-info [stroke-dasharray:12_28] motion-safe:[animation:spin_900ms_linear_infinite]"
            cx="8"
            cy="8"
            r="6.25"
            pathLength={40}
          />
        </svg>
      </span>
    );
  if (gated && state === "waiting")
    return (
      <span
        data-slot="agent-trail-marker"
        className={markerVariants({ kind: "waiting" })}
        data-kind="waiting"
        aria-hidden="true"
      >
        <svg viewBox="0 0 16 16" width="16" height="16">
          <path d="M6.4 5.6v4.8M9.6 5.6v4.8" className="stroke-warning [stroke-width:1.7]" />
        </svg>
      </span>
    );
  if (gated)
    return (
      <span
        data-slot="agent-trail-marker"
        className={markerVariants({ kind: "gate" })}
        data-kind="gate"
        aria-hidden="true"
      >
        <svg viewBox="0 0 16 16" width="16" height="16">
          <circle cx="8" cy="8" r="6.25" className="stroke-warning [stroke-dasharray:2.4_2.5]" />
        </svg>
      </span>
    );
  return (
    <span
      data-slot="agent-trail-marker"
      className={markerVariants({ kind: state })}
      data-kind={state}
      aria-hidden="true"
    />
  );
}

const Chevron = ({ open }: { open: boolean }) => (
  <svg
    className={cn(
      "ms-1 block flex-none text-muted-foreground/60 opacity-0 transition-[rotate,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/row:opacity-100 group-focus-visible/row:opacity-100 [@media(hover:none)_and_(pointer:coarse)]:opacity-100 motion-reduce:transition-none",
      open ? "rotate-0" : "-rotate-90 [&:dir(rtl)]:rotate-90",
    )}
    viewBox="0 0 24 24"
    width="12"
    height="12"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M18 9C18 9 13.58 15 12 15C10.42 15 6 9 6 9" />
  </svg>
);
