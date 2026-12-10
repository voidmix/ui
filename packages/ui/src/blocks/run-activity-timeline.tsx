"use client";

import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { RunRecap, type RecapEvent } from "../components/run-recap";
import { ExecutionSwimlanes, type LaneTask } from "../components/execution-swimlanes";
import { RunReviewQueue, type AgentTask } from "../components/run-review-queue";
import { cn } from "../lib/utils";

export type MissionStatus = "queued" | "running" | "waiting" | "done" | "failed";

export type MissionTask = {
  id: string;
  title: string;
  status: "running" | "waiting" | "done" | "failed";

  start: number;
  end?: number;

  detail?: string;

  tools?: ReactNode[];
};

export type MissionAgent = {
  id: string;
  name: string;
  model?: string;

  avatar?: ReactNode;
  status: MissionStatus;

  task: string;

  ask?: string;

  error?: string;
  cost?: number;

  started?: number;
  ended?: number;
  tools?: ReactNode[];

  tasks?: MissionTask[];

  children?: MissionAgent[];
};

export type MissionEvent = RecapEvent & { agent: string };

export type MissionFilter = "all" | "running" | "waiting" | "failed";

export type RunActivityTimelineProps = {
  agents: MissionAgent[];
  events?: MissionEvent[];

  since: number;
  now?: number;

  span?: number;

  filter?: MissionFilter;
  defaultFilter?: MissionFilter;
  onFilterChange?: (filter: MissionFilter) => void;
  onApprove?: (agent: MissionAgent) => void;
  onReject?: (agent: MissionAgent) => void;
  onRetry?: (agent: MissionAgent) => void;

  onDismiss?: (agent: MissionAgent) => void;
  title?: string;
  className?: string;
};

const FILTERS: { id: MissionFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "running", label: "Running" },
  { id: "waiting", label: "Needs you" },
  { id: "failed", label: "Failed" },
];

const matches = (a: MissionAgent, filter: MissionFilter) =>
  filter === "all" || a.status === filter || (filter === "waiting" && a.status === "failed");
const walk = (a: MissionAgent): MissionAgent[] => [a, ...(a.children ?? []).flatMap(walk)];

const keep = (a: MissionAgent, filter: MissionFilter): MissionAgent | null => {
  const kids = (a.children ?? []).map((k) => keep(k, filter)).filter((k): k is MissionAgent => !!k);
  return matches(a, filter) || kids.length ? { ...a, children: kids } : null;
};

type Answer = "approve" | "reject" | "retry" | "dismiss";
const AFTER: Record<Answer, MissionStatus> = {
  approve: "running",
  reject: "failed",
  retry: "running",
  dismiss: "done",
};

export function RunActivityTimeline({
  agents: given,
  events: givenEvents = [],
  since,
  now,
  span,
  filter,
  defaultFilter = "all",
  onFilterChange,
  onApprove,
  onReject,
  onRetry,
  onDismiss,
  title = "Mission timeline",
  className,
}: RunActivityTimelineProps) {
  const [innerFilter, setInnerFilter] = useState(defaultFilter);
  const picked = filter ?? innerFilter;
  const pick = (f: MissionFilter) => {
    setInnerFilter(f);
    onFilterChange?.(f);
  };

  const main = useRef<HTMLDivElement>(null);
  const [tallest, setTallest] = useState(0);
  useLayoutEffect(() => {
    const el = main.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setTallest((h) => Math.max(h, el.offsetHeight)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [pointed, setPointed] = useState<string | null>(null);

  const [answers, setAnswers] = useState<
    Record<string, { from: MissionStatus; to: MissionStatus }>
  >({});
  const apply = (a: MissionAgent): MissionAgent => {
    const done = answers[a.id];
    const status = done && done.from === a.status ? done.to : a.status;
    const changed = status !== a.status;
    return {
      ...a,
      status,
      ask: status === "waiting" ? a.ask : undefined,
      error: status === "failed" ? (changed ? "You rejected the request" : a.error) : undefined,
      tasks: changed
        ? a.tasks?.map((t) =>
            t.status === "waiting" || t.status === "failed"
              ? {
                  ...t,
                  status: status === "done" ? "done" : status === "failed" ? "failed" : "running",
                  end: status === "running" ? undefined : t.end,
                }
              : t,
          )
        : a.tasks,
      children: a.children?.map(apply),
    };
  };
  const agents = given.map(apply);
  const rawById = new Map(given.flatMap(walk).map((a) => [a.id, a]));
  const answer = (id: string, action: Answer) => {
    const a = rawById.get(id);
    if (!a) return;
    setAnswers((all) => ({ ...all, [id]: { from: a.status, to: AFTER[action] } }));
    ({ approve: onApprove, reject: onReject, retry: onRetry, dismiss: onDismiss })[action]?.(a);
  };

  const settledIds = new Set(
    Object.keys(answers).filter((id) =>
      agents
        .flatMap(walk)
        .some((a) => a.id === id && a.status !== "waiting" && a.status !== "failed"),
    ),
  );
  const events = givenEvents.map((e) =>
    settledIds.has(e.agent) && (e.kind === "needs" || e.kind === "failed")
      ? { ...e, kind: "done" as const }
      : e,
  );

  const everyone = agents.flatMap(walk);
  const count = (f: MissionFilter) => everyone.filter((a) => matches(a, f)).length;

  const filterRef = useRef<HTMLDivElement>(null);
  const onFilterKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const open = FILTERS.filter((f) => f.id === "all" || count(f.id) > 0);
    const at = open.findIndex((f) => f.id === picked);
    const to =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? at + 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? at - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? open.length - 1
              : null;
    if (to === null) return;
    e.preventDefault();
    const next = open[(to + open.length) % open.length];
    pick(next.id);
    filterRef.current?.querySelector<HTMLButtonElement>(`[data-kind="${next.id}"]`)?.focus();
  };

  const shown = agents.map((a) => keep(a, picked)).filter((a): a is MissionAgent => !!a);
  const ids = new Set(
    shown
      .flatMap(walk)
      .filter((a) => matches(a, picked))
      .map((a) => a.id),
  );
  const byId = new Map(everyone.map((a) => [a.id, a]));

  const laneAgents = shown.flatMap(walk).filter((a) => ids.has(a.id));
  const laneTasks: LaneTask[] = laneAgents.flatMap((a) =>
    (a.tasks ?? []).map((t) => ({
      id: t.id,
      agentId: a.id,
      title: t.title,
      status: t.status,
      start: t.start,
      end: t.end,
      tools: t.tools,
      ask: t.status === "waiting" ? a.ask : undefined,
    })),
  );

  const needs: AgentTask[] = everyone
    .filter((a) => ids.has(a.id) && (a.status === "waiting" || a.status === "failed"))
    .map((a) => ({
      id: a.id,
      title: a.task,
      description: a.ask ?? a.error,
      agent: a.status === "waiting" ? `Asked by ${a.name}` : `Stopped in ${a.name}`,
      status: a.status === "waiting" ? "waiting" : "failed",
      startedAt: a.started,
    }));
  const agentOf = (t: AgentTask) => byId.get(t.id)!;

  return (
    <section
      data-slot="mission-timeline"
      className={cn(
        "@container/mtc box-border grid w-full min-w-0 gap-[var(--ui-mtc-gap,16px)] font-sans text-[13px] leading-5 text-start text-foreground antialiased",
        className,
      )}
      aria-label={title}
    >
      <header
        data-slot="mission-timeline-bar"
        className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2"
      >
        <h2
          data-slot="mission-timeline-title"
          className="m-0 min-w-[min(160px,100%)] flex-1 truncate text-[15px] leading-[22px] font-medium text-foreground"
        >
          {title}
        </h2>
        <div
          ref={filterRef}
          data-slot="mission-timeline-filter"
          className="no-scrollbar flex max-w-full gap-0.5 overflow-x-auto rounded-[9px] bg-muted p-0.5 [&::-webkit-scrollbar]:hidden"
          role="radiogroup"
          aria-label="Show agents"
          onKeyDown={onFilterKey}
        >
          {FILTERS.map((f) => {
            const n = count(f.id);
            return (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={picked === f.id}
                tabIndex={picked === f.id ? 0 : -1}
                data-slot="mission-timeline-chip"
                className="m-0 inline-flex h-7 flex-none cursor-pointer items-center gap-1.5 rounded-[7px] border-0 bg-transparent px-2.5 font-inherit text-[12.5px] font-medium whitespace-nowrap text-muted-foreground transition-[background-color,color,box-shadow] duration-[160ms] ease-in-out hover:not-disabled:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-45 aria-checked:bg-card aria-checked:text-foreground aria-checked:shadow-xs aria-checked:ring-1 aria-checked:ring-border/70 [@media(pointer:coarse)]:h-9 motion-reduce:transition-none forced-colors:aria-checked:border forced-colors:aria-checked:border-[CanvasText] [-webkit-tap-highlight-color:transparent]"
                data-kind={f.id}
                disabled={n === 0 && f.id !== "all"}
                onClick={() => pick(f.id)}
              >
                {f.label}
                <span
                  data-slot="mission-timeline-count"
                  className="tabular-nums text-muted-foreground/80"
                >
                  {n}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      <RunRecap
        className="shadow-card ring-1 ring-border/70 [&_[data-slot=agent-recap-title]]:text-[13px] [&_[data-slot=agent-recap-title]]:leading-5"
        events={events.filter((e) => ids.has(e.agent))}
        since={since}
        until={now}
        board={false}
        title="Since you looked"
        replay={0}
        onHover={(e) => setPointed(e ? (e as MissionEvent).agent : null)}
      />

      <div
        data-slot="mission-timeline-grid"
        className="grid min-w-0 grid-cols-[minmax(0,1fr)_var(--ui-mtc-side-w,340px)] items-stretch gap-[var(--ui-mtc-gap,16px)] @max-[860px]/mtc:grid-cols-[minmax(0,1fr)]"
        style={tallest ? { minHeight: tallest } : undefined}
      >
        <div ref={main} data-slot="mission-timeline-main" className="min-w-0">
          <ExecutionSwimlanes
            className={cn(
              "[&_[data-slot=agent-lanes-card]]:shadow-card [&_[data-slot=agent-lanes-card]]:ring-1 [&_[data-slot=agent-lanes-card]]:ring-border/70",
              "@min-[861px]/mtc:[&_[data-slot=agent-lanes-body]]:grid-cols-[196px_minmax(0,1fr)]",
              "@max-[600px]/mtc:[&_[data-slot=agent-lanes-track]_li[data-status=waiting]>span]:hidden",
            )}
            agents={laneAgents.map((a) => ({
              id: a.id,
              name: a.name,
              model: a.model,
              avatar: a.avatar,
            }))}
            tasks={laneTasks}
            span={span}
            now={now}
            title="Agents"
            highlight={pointed}
            onApprove={(t) => answer(t.agentId, "approve")}
            onReject={(t) => answer(t.agentId, "reject")}
          />
        </div>
        <aside
          data-slot="mission-timeline-side"
          className={cn(
            "relative min-h-[240px] min-w-0 @max-[860px]/mtc:min-h-0",
            "[&>[data-slot=agent-inbox]]:flex [&>[data-slot=agent-inbox]]:flex-col",
            "@min-[861px]/mtc:[&>[data-slot=agent-inbox]]:absolute @min-[861px]/mtc:[&>[data-slot=agent-inbox]]:inset-0",
            "[&_[data-slot=agent-inbox-bar]]:hidden",
            "[&_[data-slot=agent-inbox-lanes]]:min-h-0 [&_[data-slot=agent-inbox-lanes]]:flex-1 [&_[data-slot=agent-inbox-lanes]]:grid-rows-[minmax(0,1fr)] [&_[data-slot=agent-inbox-lanes]]:items-stretch",
            "[&_[data-slot=agent-inbox-lane]]:flex [&_[data-slot=agent-inbox-lane]]:min-h-0 [&_[data-slot=agent-inbox-lane]]:flex-col",
            "[&_[data-slot=agent-inbox-lane]>ul]:-m-px [&_[data-slot=agent-inbox-lane]>ul]:min-h-0 [&_[data-slot=agent-inbox-lane]>ul]:flex-1 [&_[data-slot=agent-inbox-lane]>ul]:content-start [&_[data-slot=agent-inbox-lane]>ul]:overflow-y-auto [&_[data-slot=agent-inbox-lane]>ul]:overscroll-contain [&_[data-slot=agent-inbox-lane]>ul]:p-px [&_[data-slot=agent-inbox-lane]>ul]:[scrollbar-width:thin]",
            "[&_[data-slot=agent-inbox-card-main]]:gap-1 [&_[data-slot=agent-inbox-card-main]]:px-3 [&_[data-slot=agent-inbox-card-main]]:py-2.5",
            "[&_[data-slot=agent-inbox-card-main]>span:first-child>span:last-child]:text-[13px] [&_[data-slot=agent-inbox-card-main]>span:first-child>span:last-child]:leading-[18px]",
            "[&_[data-slot=agent-inbox-card-main]>span:nth-child(2):not(:last-child)]:text-xs [&_[data-slot=agent-inbox-card-main]>span:nth-child(2):not(:last-child)]:leading-4",
            "[&_[data-slot=agent-inbox-card-main]>span:last-child]:mt-0.5 [&_[data-slot=agent-inbox-card-main]>span:last-child>span:first-child]:text-xs [&_[data-slot=agent-inbox-card-main]>span:last-child>span:first-child]:leading-4",
            "[&_[data-slot=agent-inbox-fold]>div>div]:mx-2.5 [&_[data-slot=agent-inbox-fold]>div>div]:mt-0 [&_[data-slot=agent-inbox-fold]>div>div]:mb-2.5 [&_[data-slot=agent-inbox-fold]>div>div]:flex [&_[data-slot=agent-inbox-fold]>div>div]:items-center [&_[data-slot=agent-inbox-fold]>div>div]:gap-2.5 [&_[data-slot=agent-inbox-fold]>div>div]:rounded-md [&_[data-slot=agent-inbox-fold]>div>div]:border-0 [&_[data-slot=agent-inbox-fold]>div>div]:bg-muted [&_[data-slot=agent-inbox-fold]>div>div]:py-1.5 [&_[data-slot=agent-inbox-fold]>div>div]:ps-2.5 [&_[data-slot=agent-inbox-fold]>div>div]:pe-1.5",
            "[&_[data-slot=agent-inbox-fold]>div>div>div:first-child]:min-w-0 [&_[data-slot=agent-inbox-fold]>div>div>div:first-child]:flex-1 [&_[data-slot=agent-inbox-fold]>div>div>div:first-child]:truncate",
            "[&_[data-slot=agent-inbox-fold]>div>div>div:last-child]:mt-0 [&_[data-slot=agent-inbox-fold]>div>div>div:last-child]:flex-none",
            "[&_[data-slot=agent-inbox-fold]_button]:h-[26px] [&_[data-slot=agent-inbox-fold]_button]:px-2.5 [&_[data-slot=agent-inbox-fold]_button]:text-xs [@media(pointer:coarse)]:[&_[data-slot=agent-inbox-fold]_button]:h-9 [@media(pointer:coarse)]:[&_[data-slot=agent-inbox-fold]_button]:px-3.5",
          )}
        >
          <RunReviewQueue
            tasks={needs}
            view="list"
            lanes={["needs"]}
            highlight={pointed && needs.some((t) => t.id === pointed) ? pointed : null}
            title="Inbox"
            onApprove={(t) => answer(agentOf(t).id, "approve")}
            onReject={(t) => answer(agentOf(t).id, "reject")}
            onRetry={(t) => answer(agentOf(t).id, "retry")}
          />
        </aside>
      </div>
    </section>
  );
}
