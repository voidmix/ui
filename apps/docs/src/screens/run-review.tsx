"use client";

import "./run-review.css";
import { useEffect, useMemo, useState } from "react";
import type { IconSvgElement } from "@hugeicons/react";
import AiBrain01Icon from "@hugeicons/core-free-icons/AiBrain01Icon";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import Calendar03Icon from "@hugeicons/core-free-icons/Calendar03Icon";
import CheckListIcon from "@hugeicons/core-free-icons/CheckListIcon";
import Clock01Icon from "@hugeicons/core-free-icons/Clock01Icon";
import Dollar01Icon from "@hugeicons/core-free-icons/Dollar01Icon";
import FileEditIcon from "@hugeicons/core-free-icons/FileEditIcon";
import Folder01Icon from "@hugeicons/core-free-icons/Folder01Icon";
import Home01Icon from "@hugeicons/core-free-icons/Home01Icon";
import InboxIcon from "@hugeicons/core-free-icons/InboxIcon";
import Mail01Icon from "@hugeicons/core-free-icons/Mail01Icon";
import RepeatIcon from "@hugeicons/core-free-icons/RepeatIcon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import StopCircleIcon from "@hugeicons/core-free-icons/StopCircleIcon";
import WorkflowSquare03Icon from "@hugeicons/core-free-icons/WorkflowSquare03Icon";
import { Button } from "@voidmix/ui/components/button";
import { RunPlanEditor, type PlanStep } from "@voidmix/ui/components/run-plan-editor";
import { ToolCallCard, ToolCallGroup } from "@voidmix/ui/components/tool-call-card";
import {
  ApprovalCard,
  type ApprovalDetail,
  type ApprovalRisk,
  type ApprovalStatus,
} from "@voidmix/ui/components/approval-card";
import { InlineDiff } from "@voidmix/ui/components/inline-diff";
import { cn } from "@voidmix/ui/lib/utils";
import { focus } from "@voidmix/ui/ui/control-styles";
import {
  WorkspaceShellScreen,
  Icon,
  type WorkspaceShellScreenProps,
  type ShellNavItem,
} from "./workspace-shell";
import {
  formatDollars,
  readyRefundTotal,
  refundBatch,
  refundEvents,
  refundRequests,
} from "./internal/refund-review";

export type RunCall = {
  name: string;

  summary: string;

  icon?: IconSvgElement;
  args?: unknown;
  result?: unknown;

  duration: number;
};

export type RunApproval = {
  title: string;
  description?: string;
  risk?: ApprovalRisk;
  details?: ApprovalDetail[];
};

export type RunStep = {
  id: string;
  title: string;
  detail?: string;

  tool?: string;

  calls: RunCall[];

  approval?: RunApproval;
};

export type RunDraft = {
  original: string;
  suggested: string;
  label?: string;
};

const nav: ShellNavItem[] = [
  { label: "Home", icon: Home01Icon },
  { label: "Review queue", icon: InboxIcon },
  { label: "Runs", icon: Clock01Icon },
  { label: "Deliverables", icon: Folder01Icon },
];

const [duplicate, missingItem, exception] = refundRequests;
const reviewTitle = "Review a refund draft";
const reviewCost = refundEvents.reduce((sum, event) => sum + (event.cost ?? 0), 0);

export const defaultRunSteps: RunStep[] = [
  {
    id: "match",
    title: "Reconcile captured charges",
    detail: "Use the order and payment references on each request.",
    tool: "payments.match_requests",
    calls: [
      {
        name: "payments.match_requests",
        summary: "Matched the three requests to captured charges",
        args: { batch: refundBatch.id, requests: refundRequests.map((request) => request.id) },
        result: { captured: refundRequests.length, duplicate: duplicate.id },
        duration: 550,
      },
    ],
  },
  {
    id: "verify",
    title: "Confirm the replacement receipt",
    detail: "Find the missing-item charge in the original order.",
    tool: "evidence.read_order_receipt",
    calls: [
      {
        name: "evidence.read_order_receipt",
        summary: "Matched the item on the replacement receipt",
        args: { request: missingItem.id, reference: "original-order" },
        result: { amount: missingItem.amount, status: "verified" },
        duration: 570,
      },
    ],
  },
  {
    id: "draft",
    title: "Separate the exception from the draft",
    detail: formatDollars(exception.amount) + " exceeds the Finance review threshold.",
    tool: "policy.evaluate",
    calls: [
      {
        name: "policy.evaluate",
        summary: "Two requests ready and one held for Finance",
        args: { batch: refundBatch.id, financeThreshold: refundBatch.limit },
        result: {
          ready: [duplicate.id, missingItem.id],
          readyTotal: readyRefundTotal,
          held: exception.id,
        },
        duration: 510,
      },
    ],
  },
  {
    id: "submit",
    title: "Submit the draft for review",
    detail: "Continue after a reviewer records a decision.",
    tool: "review.submit",
    approval: {
      title: "Submit the batch to Finance?",
      description: "Record the batch decision and send the held exception with its evidence.",
      risk: "medium",
      details: [
        { label: "Batch", value: refundBatch.id },
        { label: "Ready for review", value: formatDollars(readyRefundTotal) },
        { label: "Held exception", value: exception.id + " · " + formatDollars(exception.amount) },
        { label: "Payment", value: "Draft only" },
      ],
    },
    calls: [
      {
        name: "review.submit",
        summary: "Recorded the decision and queued the exception",
        args: { batch: refundBatch.id, ready: [duplicate.id, missingItem.id], held: exception.id },
        result: { queue: "Finance", reference: "FIN-392", payoutsIssued: 0 },
        duration: 620,
      },
    ],
  },
];

export const defaultRunDraft: RunDraft = {
  label: refundBatch.id + " · Review note",
  original: [
    duplicate.id + ": Duplicate charge verified.",
    missingItem.id + ": Awaiting the original receipt.",
    exception.id + ": Awaiting eligibility check.",
    "Ready for review: " + formatDollars(duplicate.amount) + ".",
  ].join("\n"),
  suggested: [
    duplicate.id + ": Duplicate charge verified.",
    missingItem.id + ": Replacement receipt verified.",
    exception.id +
      ": Hold for Finance because the request exceeds " +
      formatDollars(refundBatch.limit) +
      ".",
    "Ready for review: " + formatDollars(readyRefundTotal) + ".",
  ].join("\n"),
};

const toolIcon = (name: string): IconSvgElement =>
  name.startsWith("stripe") || name.startsWith("payments")
    ? Dollar01Icon
    : name.startsWith("search") || name.startsWith("evidence")
      ? Search01Icon
      : name.startsWith("docs")
        ? FileEditIcon
        : name.startsWith("gmail") || name.startsWith("mail")
          ? Mail01Icon
          : name.startsWith("calendar")
            ? Calendar03Icon
            : WorkflowSquare03Icon;

type RunEvent = {
  kind: "step" | "ask" | "call" | "end" | "finish";
  s: number;
  c?: number;
  delay: number;
};

function buildScript(steps: RunStep[]): RunEvent[] {
  const out: RunEvent[] = [];
  steps.forEach((st, s) => {
    out.push({ kind: "step", s, delay: s === 0 ? 150 : 300 });
    if (st.approval) out.push({ kind: "ask", s, delay: 450 });
    st.calls.forEach((call, c) => {
      out.push({ kind: "call", s, c, delay: 200 });
      out.push({ kind: "end", s, c, delay: call.duration });
    });
    out.push({ kind: "finish", s, delay: 250 });
  });
  return out;
}

const clock = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
const whole = (ms: number) => {
  const s = Math.max(1, Math.round(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
};

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});

export type RunReviewScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "workspace" | "user" | "className"
> & {
  title?: string;
  steps?: RunStep[];

  draft?: RunDraft | null;

  agent?: string;

  cost?: number;

  autoRun?: boolean;
  onApprove?: (stepId: string) => void;
  onDeny?: (stepId: string) => void;
  onStop?: () => void;
  onDone?: () => void;
};

export function RunReviewScreen({
  title: titleProp = reviewTitle,
  steps = defaultRunSteps,
  draft = defaultRunDraft,
  agent = refundBatch.lead,
  cost = reviewCost,
  autoRun = true,
  onApprove,
  onDeny,
  onStop,
  onDone,
  ...shell
}: RunReviewScreenProps) {
  const title = titleProp.trim() || "Untitled run";
  const script = useMemo(() => buildScript(steps), [steps]);
  const [cursor, setCursor] = useState(0);
  const [runKey, setRunKey] = useState(0);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [endedAt, setEndedAt] = useState<number | null>(null);
  const [stopped, setStopped] = useState<"user" | "denied" | null>(null);
  const [decisions, setDecisions] = useState<Record<number, ApprovalStatus>>({});
  const [openGroups, setOpenGroups] = useState<Record<number, boolean>>({});
  const [requestedPlay, setRequestedPlay] = useState(false);
  const [, setTick] = useState(0);

  const applied = script.slice(0, cursor);
  const started = new Set(applied.filter((e) => e.kind === "step").map((e) => e.s));
  const finished = new Set(applied.filter((e) => e.kind === "finish").map((e) => e.s));
  const asked = new Set(applied.filter((e) => e.kind === "ask").map((e) => e.s));
  const callState = (s: number, c: number) =>
    applied.some((e) => e.kind === "end" && e.s === s && e.c === c)
      ? "success"
      : applied.some((e) => e.kind === "call" && e.s === s && e.c === c)
        ? "running"
        : null;
  const activeStep = steps.findIndex((_, s) => started.has(s) && !finished.has(s));
  const last = applied[applied.length - 1];
  const waitingOn =
    last?.kind === "ask" && decisions[last.s] !== "approved" && !stopped ? last.s : -1;
  const done = cursor >= script.length;
  const playing = autoRun || requestedPlay;
  const phase = done
    ? "done"
    : stopped
      ? "stopped"
      : waitingOn >= 0
        ? "waiting"
        : playing
          ? "running"
          : "idle";

  useEffect(() => {
    if (!playing || phase !== "running") return;
    const timer = window.setTimeout(() => setCursor((n) => n + 1), script[cursor].delay);
    return () => window.clearTimeout(timer);
  }, [playing, phase, cursor, script, runKey]);

  useEffect(() => {
    if (!done || endedAt !== null) return;
    setEndedAt(Date.now());
    onDone?.();
  }, [done]);

  useEffect(() => {
    if (phase !== "running" && phase !== "waiting") return;
    const t = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  const planSteps: PlanStep[] = steps.map((st, s) => {
    const failed = stopped && s === activeStep;
    return {
      id: st.id,
      title: st.title,
      detail: st.detail,
      tool: st.tool,
      status: finished.has(s) ? "done" : failed ? "failed" : started.has(s) ? "active" : "pending",
      error: failed
        ? stopped === "denied"
          ? "You denied this step"
          : "Stopped by you"
        : undefined,
    };
  });

  const restart = () => {
    setRequestedPlay(true);
    setCursor(0);
    setStopped(null);
    setDecisions({});
    setOpenGroups({});
    setEndedAt(null);
    setStartedAt(Date.now());
    setRunKey((k) => k + 1);
  };
  const stop = () => {
    setStopped("user");
    setEndedAt(Date.now());
    onStop?.();
  };

  const retryFrom = (id: string) => {
    const s = steps.findIndex((st) => st.id === id);
    const at = script.findIndex((e) => e.kind === "step" && e.s === s);
    if (at < 0) return;
    setDecisions((current) =>
      Object.fromEntries(Object.entries(current).filter(([index]) => Number(index) < s)),
    );
    setOpenGroups({});
    setRequestedPlay(true);
    setStopped(null);
    setEndedAt(null);
    setCursor(at);
  };
  const decide = (s: number, status: ApprovalStatus) => {
    setDecisions((d) => ({ ...d, [s]: status }));
    if (status === "approved") {
      setStopped(null);
      setEndedAt(null);
      onApprove?.(steps[s].id);
    }
    if (status === "denied") {
      setStopped("denied");
      setEndedAt(Date.now());
      onDeny?.(steps[s].id);
    }
  };

  const elapsed = phase === "idle" ? 0 : (endedAt ?? Date.now()) - startedAt;
  const phaseLabels = {
    idle: "Ready",
    running: "Preparing",
    waiting: "Decision needed",
    done: "Complete",
    stopped: "Stopped",
  };
  const phaseStyles = {
    idle: "bg-muted text-muted-foreground",
    running: "bg-info-soft text-info",
    waiting: "bg-warning-soft text-warning",
    done: "bg-success-soft text-success",
    stopped: "bg-muted text-muted-foreground",
  };
  const askedSteps = steps
    .map((_, s) => s)
    .filter((s) => asked.has(s))
    .reverse();
  const live = phase === "running" || phase === "waiting";
  const toolCount = steps.reduce((n, st) => n + st.calls.length, 0);
  const sample = steps === defaultRunSteps;
  const showDraft = draft && (!sample || started.has(2) || done);

  return (
    <WorkspaceShellScreen
      active="Runs"
      defaultCollapsed
      nav={nav}
      header={false}
      projects={[]}
      sideCards={false}
      workspace={refundBatch.workspace}
      workspaceMeta="Operations"
      {...shell}
    >
      <div className="@container h-full min-h-0 overflow-auto bg-background text-foreground">
        <div className="mx-auto grid w-full max-w-[76rem] gap-6 px-4 pt-7 pb-10 @md:px-8 @xl:px-10 @xl:pt-9">
          <header className="grid gap-4 border-b border-border pb-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h1
                  className="text-[1.7rem] leading-tight font-semibold tracking-[-0.025em] wrap-anywhere @xl:text-[2.1rem]"
                  dir="auto"
                >
                  {title}
                </h1>
                <p className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  {sample && <span className="font-mono">{refundBatch.id} ·</span>}
                  <span>{agent}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {done ? "Done in " + whole(elapsed) : clock(elapsed)}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "rounded-control px-2 py-1 text-xs font-medium",
                    phaseStyles[phase],
                  )}
                  role="status"
                >
                  {phaseLabels[phase]}
                </span>
                {live ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Icon icon={StopCircleIcon} size={14} />}
                    onClick={stop}
                  >
                    Stop run
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Icon icon={RepeatIcon} size={14} />}
                    onClick={restart}
                  >
                    {phase === "idle" ? "Start run" : "Run again"}
                  </Button>
                )}
              </div>
            </div>
            {sample && (
              <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground">Ready for review</dt>
                  <dd className="mt-1 font-semibold tabular-nums">
                    {formatDollars(readyRefundTotal)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Finance exception</dt>
                  <dd className="mt-1 font-semibold tabular-nums">
                    {exception.id} · {formatDollars(exception.amount)}
                  </dd>
                </div>
              </dl>
            )}
          </header>

          <div className="run-review-columns grid items-start gap-x-6 gap-y-8">
            <section className="grid min-w-0 gap-4" aria-label="Review packet">
              <h2 className="text-lg font-semibold tracking-[-0.02em]">Review packet</h2>
              {askedSteps.length ? (
                askedSteps.map((s) => {
                  const approval = steps[s].approval;
                  return (
                    approval && (
                      <ApprovalCard
                        key={`${runKey}-${s}`}
                        title={approval.title}
                        description={approval.description}
                        risk={approval.risk}
                        icon={<Icon icon={CheckListIcon} size={15} />}
                        details={approval.details}
                        status={decisions[s] ?? "pending"}
                        allowAlways={false}
                        label={steps[s].title}
                        actions="card"
                        onApprove={() => decide(s, "approved")}
                        onDeny={() => decide(s, "denied")}
                      />
                    )
                  );
                })
              ) : (
                <p className="rounded-panel border border-border px-4 py-3.5 text-sm leading-5 text-muted-foreground">
                  {phase === "running"
                    ? "Preparing the draft and gathering evidence."
                    : "No approval requested."}
                </p>
              )}
              {showDraft && (
                <InlineDiff
                  key={runKey}
                  label={draft.label}
                  original={draft.original}
                  suggested={draft.suggested}
                />
              )}
            </section>

            <section className="grid min-w-0 gap-3" aria-label="Preparation">
              <h2 className="text-lg font-semibold tracking-[-0.02em]">Preparation</h2>
              <RunPlanEditor
                key={runKey}
                title="Review checklist"
                steps={planSteps}
                status={done ? "done" : "running"}
                onRetry={retryFrom}
              />

              <details className="group min-w-0 rounded-panel border border-border">
                <summary
                  className={cn(
                    "flex cursor-pointer list-none items-center justify-between gap-3 rounded-panel p-3 text-sm font-medium [&::-webkit-details-marker]:hidden",
                    focus,
                  )}
                >
                  <span>
                    Tool activity{" "}
                    <span className="ml-1 text-xs text-muted-foreground tabular-nums">
                      {toolCount}
                    </span>
                  </span>
                  <span
                    className="shrink-0 text-muted-foreground group-open:rotate-180"
                    aria-hidden="true"
                  >
                    <Icon icon={ArrowDown01Icon} size={15} />
                  </span>
                </summary>

                <div className="grid min-w-0 gap-3 border-t border-border p-3">
                  {!started.size && (
                    <p className="text-sm text-muted-foreground">No tool activity yet.</p>
                  )}
                  {steps.map((st, s) => {
                    const calls = st.calls
                      .map((call, c) => ({ call, c, state: callState(s, c) }))
                      .filter((entry) => entry.state);

                    return (
                      calls.length > 0 && (
                        <div key={st.id} className="min-w-0">
                          <h3 className="mb-2 text-xs font-medium text-muted-foreground">
                            {st.title}
                          </h3>
                          <ToolCallGroup
                            open={openGroups[s] ?? activeStep === s}
                            onOpenChange={(open) =>
                              setOpenGroups((current) => ({ ...current, [s]: open }))
                            }
                            runningLabel="Using tools…"
                          >
                            {calls.map(({ call, c, state }) => (
                              <ToolCallCard
                                key={c}
                                name={call.name}
                                summary={call.summary}
                                icon={<Icon icon={call.icon ?? toolIcon(call.name)} size={14} />}
                                status={
                                  state === "success" ? "success" : stopped ? "error" : "running"
                                }
                                error={stopped ? "Stopped before it finished" : undefined}
                                openOnError={false}
                                args={call.args}
                                result={state === "success" ? call.result : undefined}
                                duration={state === "success" ? call.duration : undefined}
                              />
                            ))}
                          </ToolCallGroup>
                        </div>
                      )
                    );
                  })}
                </div>
              </details>
              <p className="text-xs text-muted-foreground">
                {shell.user?.name && `Triggered by ${shell.user.name}`}
                {shell.user?.name && Number.isFinite(cost) && " · "}
                {Number.isFinite(cost) && `Model cost ${usd.format(cost)}`}
              </p>
            </section>
          </div>
        </div>
      </div>
    </WorkspaceShellScreen>
  );
}
