"use client";

import "./run-replay.css";
import AiBrain02Icon from "@hugeicons/core-free-icons/AiBrain02Icon";
import AlertCircleIcon from "@hugeicons/core-free-icons/AlertCircleIcon";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import CheckListIcon from "@hugeicons/core-free-icons/CheckListIcon";
import Clock01Icon from "@hugeicons/core-free-icons/Clock01Icon";
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import InboxIcon from "@hugeicons/core-free-icons/InboxIcon";
import RepeatIcon from "@hugeicons/core-free-icons/RepeatIcon";
import StopIcon from "@hugeicons/core-free-icons/StopIcon";
import UserMultiple02Icon from "@hugeicons/core-free-icons/UserMultiple02Icon";
import Wrench01Icon from "@hugeicons/core-free-icons/Wrench01Icon";
import { Button } from "@voidmix/ui/components/button";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import { cn } from "@voidmix/ui/lib/utils";
import { focus } from "@voidmix/ui/ui/control-styles";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  WorkspaceShellScreen,
  EmptyState,
  Icon,
  Loading,
  Skeleton,
  useToast,
  type WorkspaceShellScreenProps,
} from "./workspace-shell";
import { useWindowKeyDown } from "./internal/accessibility";
import { isTyping } from "./internal/is-typing";
import { took } from "./internal/format";
import {
  formatDollars,
  readyRefundTotal,
  refundBatch,
  refundEvents,
  refundRequests,
} from "./internal/refund-review";

export type StepKind = "llm" | "tool" | "agent";

export type RunStep = {
  id: string;
  label: string;
  kind: StepKind;
  start: number;
  duration?: number;
  depth?: number;
  app?: string;
  agent?: { id: string; color: string };
  failed?: boolean;
  error?: string;
  tokens?: { in: number; out: number };
  cost?: number;
  input?: string;
  output?: string;
};

export type AgentRun = {
  id: string;
  title: string;
  agent: { id: string; name: string; color: string };
  model: string;
  startedAt: number;
  steps: RunStep[];
  total?: number;
};

export const sampleRun = (startedAt = Date.now()): AgentRun => ({
  id: refundBatch.id,
  title: refundBatch.title,
  agent: { id: "refund-reviewer", name: refundBatch.lead, color: "#8f6be7" },
  model: refundBatch.model,
  startedAt,
  total: refundBatch.seconds,
  steps: refundEvents.map(({ owner, ...event }) => ({
    ...event,
    depth: owner === "lead" ? undefined : 1,
  })),
});

type Filter = "all" | "failed" | "running";
type StepStatus = "complete" | "failed" | "running";

const kindLabel: Record<StepKind, string> = { llm: "Model", tool: "Tool call", agent: "Agent" };
const kindIcon = { llm: AiBrain02Icon, tool: Wrench01Icon, agent: UserMultiple02Icon };

const tokenFormat = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const formatEuros = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format;
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

function duration(seconds: number) {
  return seconds === 0 ? "0s" : took(seconds * 1000);
}

const statusStyle: Record<StepStatus, string> = {
  complete: "bg-success-soft text-success",
  failed: "bg-destructive-soft text-destructive",
  running: "bg-info-soft text-info",
};

const statusLabels: Record<StepStatus, string> = {
  complete: "Complete",
  failed: "Failed",
  running: "Running",
};

function EvidenceBlock({
  title,
  value,
  onCopy,
}: {
  title: string;
  value: string;
  onCopy: (value: string) => void;
}) {
  return (
    <section className="min-w-0">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
        <Button
          aria-label={`Copy ${title.toLowerCase()}`}
          variant="ghost"
          size="sm"
          icon={<Icon icon={Copy01Icon} size={14} />}
          onClick={() => onCopy(value)}
        />
      </div>
      <pre
        className="m-0 max-h-52 overflow-auto rounded-control border border-border bg-card p-3 font-mono text-xs leading-5 whitespace-pre-wrap wrap-anywhere"
        dir="auto"
      >
        {value}
      </pre>
    </section>
  );
}

function Metric({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-[1.125rem] font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

export type RunReplayScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  workspace?: string;
  run?: AgentRun;
  elapsed?: number;
  defaultOpen?: string | null;
  onRerun?: () => void;
  onStop?: () => void;
  loading?: boolean;
  empty?: boolean;
};

export function RunReplayScreen({
  workspace = refundBatch.workspace,
  run: runProp,
  elapsed,
  defaultOpen = "write",
  onRerun,
  onStop,
  loading,
  empty: emptyProp,
  onNavigate,
  ...props
}: RunReplayScreenProps) {
  const [sample] = useState(() => sampleRun(refundBatch.startedAt));
  const run = runProp ?? sample;
  const total =
    run.total ?? Math.max(0, ...run.steps.map((step) => step.start + (step.duration ?? 0)));
  const empty = !!emptyProp && !loading;
  const showRun = !loading && !empty;
  const demo = !runProp && elapsed === undefined && !onRerun && !onStop;
  const [opened, setOpened] = useState<string | null>(defaultOpen);
  const [filter, setFilter] = useState<Filter>("all");
  const [demoTime, setDemoTime] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const [toast, showToast] = useToast();
  const formatCost = runProp ? formatEuros : formatDollars;

  const localTime = demo ? demoTime : null;
  const now = elapsed ?? localTime ?? total;
  const live =
    (elapsed !== undefined || localTime !== null) && (run.total === undefined || now < total);
  const playingDemo = demo && playing && live && showRun;
  const isRunning = (step: RunStep) =>
    live && (step.duration === undefined || step.start + step.duration > now);
  const stepStatus = (step: RunStep): StepStatus =>
    isRunning(step) ? "running" : step.failed ? "failed" : "complete";
  const events = showRun
    ? [...run.steps].filter((step) => step.start <= now).sort((a, b) => a.start - b.start)
    : [];
  const completed = events.filter((step) => !isRunning(step));
  const failed = completed.filter((step) => step.failed);
  const runningCount = events.length - completed.length;
  const visible = events.filter((step) => filter === "all" || stepStatus(step) === filter);
  const firstFailure = failed[0];
  const tokens = completed.reduce(
    (sum, step) => sum + (step.tokens ? step.tokens.in + step.tokens.out : 0),
    0,
  );
  const cost = completed.reduce((sum, step) => sum + (step.cost ?? 0), 0);
  const runStatus: StepStatus = live ? "running" : events.at(-1)?.failed ? "failed" : "complete";
  const batchReady = !runProp && completed.some((event) => event.id === "save");

  useEffect(() => {
    if (!playingDemo) return;
    const timer = window.setInterval(() => {
      setDemoTime((time) => Math.min(total, (time ?? 0) + 0.25));
    }, 125);
    return () => window.clearInterval(timer);
  }, [playingDemo, total]);

  function changePlayback() {
    if (demo) {
      if (live) {
        setPlaying((value) => !value);
      } else {
        setFilter("all");
        setOpened(null);
        setDemoTime(0);
        setPlaying(true);
      }
    } else if (live) {
      onStop?.();
    } else {
      onRerun?.();
    }
  }

  function moveFocus(direction: number) {
    const buttons = [...(root.current?.querySelectorAll<HTMLButtonElement>("[data-step]") ?? [])];
    if (!buttons.length) return;
    const index = buttons.findIndex((button) => button === getActiveElement());
    buttons[index < 0 ? 0 : Math.min(buttons.length - 1, Math.max(0, index + direction))]?.focus();
  }

  useWindowKeyDown((event) => {
    if (
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.isComposing
    )
      return;
    const active = getActiveElement();
    if (!root.current?.contains(active) || isTyping(active)) return;
    const key = event.key.toLowerCase();
    if (key === "j" || key === "k") {
      event.preventDefault();
      moveFocus(key === "j" ? 1 : -1);
    }
  });

  function handleListKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    if (
      !(getActiveElement() instanceof HTMLButtonElement) ||
      !getActiveElement()?.hasAttribute("data-step")
    )
      return;
    event.preventDefault();
    moveFocus(event.key === "ArrowDown" ? 1 : -1);
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      showToast("Copied");
    } catch {
      showToast("Clipboard unavailable");
    }
  }

  return (
    <WorkspaceShellScreen
      {...props}
      active="Runs"
      defaultCollapsed
      header={false}
      nav={[
        { label: "Runs", icon: Clock01Icon },
        { label: "Review queue", icon: InboxIcon },
        { label: "Agents", icon: UserMultiple02Icon },
        { label: "Tasks", icon: CheckListIcon },
      ]}
      onNavigate={onNavigate}
      projects={[]}
      sideCards={false}
      workspace={workspace}
      workspaceMeta="Operations"
    >
      <div
        ref={root}
        className="@container h-full min-h-0 overflow-auto bg-background text-foreground"
      >
        <div className="mx-auto grid w-full max-w-[66rem] gap-6 px-4 pt-7 pb-12 @md:px-8 @xl:px-11 @xl:pt-9">
          {loading ? (
            <Loading label="Loading the run" className="grid gap-5">
              <Skeleton width={160} height={14} />
              <Skeleton width={218} height={30} />
              <Skeleton width="100%" height={65} />
              <Skeleton width="100%" height={44} />
            </Loading>
          ) : empty ? (
            <EmptyState
              bare
              icon={Clock01Icon}
              title="No run selected"
              text="Choose a run to review its events and evidence."
            />
          ) : (
            <>
              <header className="grid gap-4 border-b border-border pb-5">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
                  <div className="min-w-0">
                    <h1
                      className="text-[1.7rem] leading-tight font-semibold tracking-[-0.025em] wrap-anywhere @xl:text-[2.1rem]"
                      dir="auto"
                    >
                      {run.title}
                    </h1>
                    <p className="mt-2 flex flex-wrap gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      <span className="font-mono">{run.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{run.agent.name}</span>
                      <span aria-hidden="true">·</span>
                      <span>{run.model}</span>
                      <span aria-hidden="true">·</span>
                      <time dateTime={new Date(run.startedAt).toISOString()}>
                        {timeFormat.format(run.startedAt)} UTC
                      </time>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={cn(
                        "rounded-control px-2 py-1 text-xs font-medium",
                        statusStyle[runStatus],
                      )}
                    >
                      {demo && live && !playing ? "Paused" : statusLabels[runStatus]}
                    </span>
                    {(demo || (live ? onStop : onRerun)) && (
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={
                          <Icon
                            icon={live && (!demo || playing) ? StopIcon : RepeatIcon}
                            size={14}
                          />
                        }
                        onClick={changePlayback}
                      >
                        {live
                          ? demo
                            ? playing
                              ? "Pause"
                              : "Resume"
                            : "Stop"
                          : demo
                            ? "Replay"
                            : "Rerun"}
                      </Button>
                    )}
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-4 @sm:grid-cols-4">
                  <Metric label="Elapsed">{duration(now)}</Metric>
                  <Metric label="Events">{events.length}</Metric>
                  <Metric label="Tokens">{tokenFormat.format(tokens)}</Metric>
                  <Metric label="Model cost">{formatCost(cost)}</Metric>
                </dl>
                {batchReady && (
                  <p className="text-sm leading-5 text-muted-foreground">
                    <span className="font-medium text-foreground">Draft saved.</span>{" "}
                    {formatDollars(readyRefundTotal)} ready for review · {refundRequests[2].id} held
                    for Finance.
                  </p>
                )}
              </header>

              {firstFailure && (
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-panel border border-border bg-card p-3.5">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="mt-0.5 shrink-0 text-destructive" aria-hidden="true">
                      <Icon icon={AlertCircleIcon} size={16} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium">
                        {failed.length === 1
                          ? "One event failed"
                          : failed.length + " events failed"}
                      </p>
                      <p className="mt-0.5 text-xs leading-5 text-muted-foreground" dir="auto">
                        {firstFailure.error ?? firstFailure.label}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setFilter("failed");
                      setOpened(firstFailure.id);
                    }}
                  >
                    Inspect failures
                  </Button>
                </div>
              )}

              <section className="grid min-w-0 gap-3" aria-label="Run events">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold tracking-[-0.02em]">Events</h2>
                  <div
                    className="inline-flex flex-wrap gap-0.5 rounded-control bg-muted p-0.5"
                    role="group"
                    aria-label="Filter run events"
                  >
                    {(
                      [
                        ["all", "All", events.length],
                        ["failed", "Failed", failed.length],
                        ["running", "Running", runningCount],
                      ] as const
                    ).map(([value, label, count]) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={filter === value}
                        onClick={() => setFilter(value)}
                        className={cn(
                          "cursor-pointer rounded-control px-2.5 py-1.5 text-xs font-medium text-muted-foreground tabular-nums hover:text-foreground aria-pressed:bg-card aria-pressed:text-foreground",
                          focus,
                        )}
                      >
                        {label} {count}
                      </button>
                    ))}
                  </div>
                </div>
                {visible.length === 0 ? (
                  <p className="rounded-panel border border-border px-4 py-5 text-sm text-muted-foreground">
                    {filter === "failed"
                      ? "No failed events."
                      : filter === "running"
                        ? "No events are running."
                        : "No events have started."}
                  </p>
                ) : (
                  <ol
                    className="m-0 min-w-0 list-none divide-y divide-border border-y border-border p-0"
                    onKeyDown={handleListKey}
                  >
                    {visible.map((step) => {
                      const expanded = opened === step.id;
                      const current = stepStatus(step);
                      const statusId = panelId + "-" + encodeURIComponent(step.id);
                      return (
                        <li key={step.id}>
                          <button
                            id={statusId + "-button"}
                            type="button"
                            data-step=""
                            aria-expanded={expanded}
                            aria-controls={statusId}
                            onClick={() => setOpened(expanded ? null : step.id)}
                            className={cn(
                              "run-replay-row grid w-full cursor-pointer gap-x-3 gap-y-1 rounded-control px-2 py-3 text-start text-sm hover:bg-muted/70 aria-expanded:bg-muted",
                              focus,
                            )}
                          >
                            <span className="run-replay-time font-mono text-xs text-muted-foreground">
                              +{duration(step.start)}
                            </span>
                            <span
                              className="run-replay-label min-w-0 font-medium wrap-anywhere"
                              dir="auto"
                            >
                              {step.label}
                            </span>
                            <span
                              className="run-replay-kind flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"
                              dir="auto"
                            >
                              <Icon icon={kindIcon[step.kind]} size={14} />
                              <span className="min-w-0 wrap-anywhere">
                                {step.app ?? kindLabel[step.kind]}
                              </span>
                            </span>
                            <span
                              className={cn(
                                "run-replay-status justify-self-start rounded-control px-1.5 py-0.5 text-xs font-medium",
                                statusStyle[current],
                              )}
                            >
                              {statusLabels[current]}
                            </span>
                            <span
                              className={cn(
                                "run-replay-toggle text-muted-foreground",
                                expanded && "rotate-180",
                              )}
                              aria-hidden="true"
                            >
                              <Icon icon={ArrowDown01Icon} size={15} />
                            </span>
                          </button>
                          <div
                            id={statusId}
                            className="grid gap-3 rounded-b-control bg-muted/50 p-3 @md:px-4"
                            role="region"
                            aria-labelledby={statusId + "-button"}
                            hidden={!expanded}
                          >
                            {expanded && (
                              <>
                                <p className="text-xs text-muted-foreground tabular-nums">
                                  {kindLabel[step.kind]} ·{" "}
                                  {duration(
                                    isRunning(step)
                                      ? now - step.start
                                      : (step.duration ?? now - step.start),
                                  )}
                                  {step.tokens
                                    ? ` · ${tokenFormat.format(step.tokens.in + step.tokens.out)} tokens`
                                    : ""}
                                  {step.cost !== undefined ? ` · ${formatCost(step.cost)}` : ""}
                                </p>
                                {current === "failed" && step.error && (
                                  <p
                                    className="rounded-control bg-destructive-soft px-3 py-2 text-xs leading-5 text-destructive"
                                    dir="auto"
                                  >
                                    {step.error}
                                  </p>
                                )}
                                <div className="grid min-w-0 gap-3 @xl:[grid-template-columns:repeat(auto-fit,minmax(15rem,1fr))]">
                                  {step.input && (
                                    <EvidenceBlock title="Input" value={step.input} onCopy={copy} />
                                  )}
                                  {current === "running" ? (
                                    <p className="self-end px-1 py-3 text-xs text-muted-foreground">
                                      Output will appear when this event completes.
                                    </p>
                                  ) : (
                                    step.output && (
                                      <EvidenceBlock
                                        title="Output"
                                        value={step.output}
                                        onCopy={copy}
                                      />
                                    )
                                  )}
                                </div>
                              </>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>
            </>
          )}
          {toast}
        </div>
      </div>
    </WorkspaceShellScreen>
  );
}
