"use client";

/*
 * Agent / Executions – every run of a team of agents on one time axis, in a single file.
 * On top: the team, how many agents run and what waits on you, Live and Run now. Then a waterfall – every run a row in
 * the order it started, its agent's mark and name on the left, a thin bar on the time axis in the agent's color with how
 * long it took or how far it is beside it: a sheen on the ones running, red when one failed, amber while one waits on
 * you, hatched while one is blocked. A blue line marks now.
 * A run opens on the right, in the App Shell's work area: its agent, times, cost, Approve / Reject or Retry, its steps
 * and who it got work from and hands it to. Approving or retrying a run sets the runs behind it going.
 * Keyboard: ↑ / ↓ move from row to row, Enter opens a run.
 * Mock data – replace it with your own. Sits in the shared App Shell; icons from the Hugeicons free set, agents drawn
 * with their pixel mark.
 */

import "./execution-timeline.css";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import { scheduleMotionFrame, cancelMotionFrame } from "@voidmix/ui/lib/motion-frame";

import { ControlButton } from "@voidmix/ui/ui/control-button";

import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "@voidmix/ui/lib/use-isomorphic-layout-effect";
import AlertCircleIcon from "@hugeicons/core-free-icons/AlertCircleIcon";
import ArrowLeft01Icon from "@hugeicons/core-free-icons/ArrowLeft01Icon";
import ArrowReloadHorizontalIcon from "@hugeicons/core-free-icons/ArrowReloadHorizontalIcon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import Clock01Icon from "@hugeicons/core-free-icons/Clock01Icon";
import DashboardSquare01Icon from "@hugeicons/core-free-icons/DashboardSquare01Icon";
import DashedLineCircleIcon from "@hugeicons/core-free-icons/DashedLineCircleIcon";
import Message01Icon from "@hugeicons/core-free-icons/Message01Icon";
import PauseIcon from "@hugeicons/core-free-icons/PauseIcon";
import PlayCircleIcon from "@hugeicons/core-free-icons/PlayCircleIcon";
import PlayIcon from "@hugeicons/core-free-icons/PlayIcon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import ToolsIcon from "@hugeicons/core-free-icons/ToolsIcon";
import UserMultiple02Icon from "@hugeicons/core-free-icons/UserMultiple02Icon";
import WebhookIcon from "@hugeicons/core-free-icons/WebhookIcon";
import WorkflowSquare01Icon from "@hugeicons/core-free-icons/WorkflowSquare01Icon";
import type { IconSvgElement } from "@hugeicons/react";
import {
  WorkspaceShellScreen,
  EmptyState,
  Icon,
  Loading,
  Skeleton,
  useToast,
  useWorkArea,
  type WorkspaceShellScreenProps,
  type ShellNavItem,
} from "./workspace-shell";
import { Button } from "@voidmix/ui/components/button";
import { pixelPattern, WAVE } from "../../../../packages/ui/src/internal/pixel-pattern";

/* ---------- Types ---------- */

export type AexStatus =
  | "done"
  | "running"
  | "waiting"
  | "failed"
  | "queued"
  | "blocked"
  | "canceled";
export type AexTrigger = "webhook" | "schedule" | "manual" | "chat" | "handoff";
export type AexStepState = "done" | "running" | "waiting" | "failed" | "queued" | "skipped";
/** One agent – its runs carry its mark and color */
export type AexAgent = {
  id: string;
  name: string;
  /** Its mark's and bars' color, a hex like #0190fe */ color: string;
  /** e.g. "Claude Sonnet" */ model?: string;
};
/** One run of an agent – times in epoch ms */
export type AexRun = {
  id: string;
  title: string;
  /** The agent's id */
  agent: string;
  trigger: AexTrigger;
  start: number;
  /** When it ended or will end – left out while it waits with no end in sight */
  end?: number;
  status: AexStatus;
  /** 0–1 */
  progress: number;
  /** Runs that hand their work to this one */
  dependsOn?: string[];
  /** The run this one retried */
  retryOf?: string;
  /** In dollars */
  cost?: number;
  tokens?: number;
  steps?: { name: string; state: AexStepState }[];
  /** What went wrong – for a failed run */
  error?: string;
  /** What it waits on you for */
  ask?: string;
  /** Why a blocked run can't start yet */
  blockedBy?: string;
  /** What happened, oldest first */
  activity?: { text: string; at: number }[];
};

/* ---------- Sample content – replace with your own data ---------- */

const nav: ShellNavItem[] = [
  { label: "Overview", icon: DashboardSquare01Icon },
  { label: "Agents", icon: UserMultiple02Icon },
  { label: "Executions", icon: PlayCircleIcon },
  { label: "Workflows", icon: WorkflowSquare01Icon },
  { label: "Tools", icon: ToolsIcon },
];
const AGENTS: AexAgent[] = [
  { id: "triage", name: "Intake analyst", color: "#0190FE", model: "Claude Haiku" },
  { id: "research", name: "Telemetry analyst", color: "#A651F0", model: "Claude Sonnet" },
  { id: "billing", name: "Field coordinator", color: "#13B3A0", model: "GPT-4.1" },
  { id: "writer", name: "Bulletin editor", color: "#F28A2E", model: "Claude Sonnet" },
  { id: "qa", name: "Safety reviewer", color: "#EE3E9E", model: "Gemini Flash" },
];
const TRIGGERS: Record<AexTrigger, { label: string; icon: IconSvgElement }> = {
  webhook: { label: "Webhook", icon: WebhookIcon },
  schedule: { label: "Schedule", icon: Clock01Icon },
  manual: { label: "Manual", icon: PlayIcon },
  chat: { label: "Chat", icon: Message01Icon },
  handoff: { label: "Handoff", icon: ArrowRight01Icon },
};
const STATUS_LABEL: Record<AexStatus, string> = {
  done: "Done",
  running: "Running",
  waiting: "Needs you",
  failed: "Failed",
  queued: "Queued",
  blocked: "Blocked",
  canceled: "Canceled",
};
/** How far the time axis reaches and how far apart its ticks are – in seconds */
const SPAN = 60;
const TICK = 10;

/** A planned run of the sample – times in seconds from when the page opened */
type Plan = {
  id: string;
  agent: string;
  title: string;
  at: number;
  dur: number;
  deps?: string[];
  /** It fails at its end with this error */
  fail?: string;
  /** It stops this far in (0–1) and waits for you */
  gate?: number;
  ask?: string;
  trigger: AexTrigger;
  steps: string[];
  cost: number;
  tokens: number;
  retryOf?: string;
};
const STEPS: Record<string, string[]> = {
  triage: ["Read incident", "Classify", "Route"],
  research: ["Locate station", "Read telemetry", "Summarize"],
  billing: ["Check access plan", "Review closure", "Update schedule"],
  writer: ["Gather context", "Draft notice", "Check clarity"],
  qa: ["Verify evidence", "Check audience", "Queue notice"],
};
const PLANS: Plan[] = [
  {
    id: "w0",
    agent: "writer",
    title: "Dawn survey briefing",
    at: -27,
    dur: 9,
    trigger: "schedule",
    steps: STEPS.writer,
    cost: 0.42,
    tokens: 38_200,
  },
  {
    id: "q0",
    agent: "qa",
    title: "Verify survey briefing",
    at: -24,
    dur: 4,
    deps: ["w0"],
    trigger: "handoff",
    steps: STEPS.qa,
    cost: 0.06,
    tokens: 9_400,
  },
  {
    id: "t1",
    agent: "triage",
    title: "Incident #617 · Pier sensor drift",
    at: -22,
    dur: 2,
    trigger: "webhook",
    steps: STEPS.triage,
    cost: 0.01,
    tokens: 2_100,
  },
  {
    id: "r1",
    agent: "research",
    title: "Compare Pier 4 telemetry",
    at: -20,
    dur: 4.5,
    deps: ["t1"],
    trigger: "handoff",
    steps: STEPS.research,
    cost: 0.09,
    tokens: 11_800,
  },
  {
    id: "b1",
    agent: "billing",
    title: "Close Pier 4 sampling window",
    at: -15.5,
    dur: 5,
    deps: ["r1"],
    gate: 0.4,
    ask: "The spare gauge disagrees by 19 cm. Only the duty lead can close a staffed sampling window.",
    trigger: "handoff",
    steps: STEPS.billing,
    cost: 0.05,
    tokens: 4_300,
  },
  {
    id: "w1",
    agent: "writer",
    title: "Draft the Pier 4 closure notice",
    at: -10,
    dur: 5,
    deps: ["b1"],
    trigger: "handoff",
    steps: STEPS.writer,
    cost: 0.12,
    tokens: 9_900,
  },
  {
    id: "q1",
    agent: "qa",
    title: "Verify closure notice #617",
    at: -5,
    dur: 3,
    deps: ["w1"],
    trigger: "handoff",
    steps: STEPS.qa,
    cost: 0.04,
    tokens: 5_100,
  },
  {
    id: "t2",
    agent: "triage",
    title: "Incident #618 · Missing buoy readings",
    at: -17,
    dur: 2,
    trigger: "webhook",
    steps: STEPS.triage,
    cost: 0.01,
    tokens: 1_900,
  },
  {
    id: "r2",
    agent: "research",
    title: "Recover readings from buoy T-09",
    at: -14.5,
    dur: 5,
    deps: ["t2"],
    fail: "The relay returned no timestamp for buoy T-09 after three attempts. A recovery run can try the archive.",
    trigger: "handoff",
    steps: STEPS.research,
    cost: 0.07,
    tokens: 8_600,
  },
  {
    id: "w2",
    agent: "writer",
    title: "Draft the T-09 data gap notice",
    at: -8,
    dur: 4,
    deps: ["r2"],
    trigger: "handoff",
    steps: STEPS.writer,
    cost: 0.1,
    tokens: 8_200,
  },
  {
    id: "r4",
    agent: "research",
    title: "Compare wind stations at dusk",
    at: -8,
    dur: 15,
    trigger: "schedule",
    steps: STEPS.research,
    cost: 0.61,
    tokens: 54_000,
  },
  {
    id: "t3",
    agent: "triage",
    title: "Incident #622 · Early launch request",
    at: -1.6,
    dur: 3,
    trigger: "chat",
    steps: STEPS.triage,
    cost: 0.01,
    tokens: 2_400,
  },
  {
    id: "b2",
    agent: "billing",
    title: "Check safe launch window #622",
    at: 0,
    dur: 3.5,
    deps: ["t3"],
    trigger: "handoff",
    steps: STEPS.billing,
    cost: 0.03,
    tokens: 3_100,
  },
  {
    id: "w3",
    agent: "writer",
    title: "Draft launch instructions #622",
    at: 2,
    dur: 4,
    deps: ["b2"],
    trigger: "handoff",
    steps: STEPS.writer,
    cost: 0.11,
    tokens: 9_100,
  },
  {
    id: "q3",
    agent: "qa",
    title: "Check launch instructions #622",
    at: 4,
    dur: 2.5,
    deps: ["w3"],
    trigger: "handoff",
    steps: STEPS.qa,
    cost: 0.03,
    tokens: 4_200,
  },
];
const TICKETS = [
  "Battery alert",
  "Missing tide packet",
  "Access path blocked",
  "Uncertain wind reading",
  "Extra sampling window",
  "Station closure request",
];

/** A new survey incident passes through intake, bulletin drafting, and safety review. */
const ticketPlans = (n: number, at: number): Plan[] => {
  const no = 623 + n;
  const what = TICKETS[n % TICKETS.length];
  return [
    {
      id: `t-${no}`,
      agent: "triage",
      title: `Incident #${no} · ${what}`,
      at,
      dur: 2,
      trigger: n % 3 === 1 ? "chat" : "webhook",
      steps: STEPS.triage,
      cost: 0.01,
      tokens: 2_000,
    },
    {
      id: `w-${no}`,
      agent: "writer",
      title: `Draft notice · ${what.toLowerCase()} #${no}`,
      at: at + 2,
      dur: 4,
      deps: [`t-${no}`],
      trigger: "handoff",
      steps: STEPS.writer,
      cost: 0.11,
      tokens: 9_000,
    },
    {
      id: `q-${no}`,
      agent: "qa",
      title: `Verify notice #${no}`,
      at: at + 6,
      dur: 2.5,
      deps: [`w-${no}`],
      trigger: "handoff",
      steps: STEPS.qa,
      cost: 0.03,
      tokens: 4_000,
    },
  ];
};

type Decision = { ok: boolean; at: number };
/**
 * The sample at second `t`: each run starts when its plan says and the runs it depends on are done; it waits at its
 * gate until you decide; a failed, canceled or waiting run blocks the runs behind it until a retry takes its place.
 */
function simulate(
  plans: Plan[],
  t: number,
  decisions: Record<string, Decision>,
  replaced: Record<string, string>,
  logs: Record<string, { text: string; at: number }[]>,
  opened: number,
): AexRun[] {
  const byId = new Map(plans.map((p) => [p.id, p]));
  const follow = (id: string) => {
    let x = id;
    for (let i = 0; i < 20 && replaced[x]; i++) x = replaced[x];
    return x;
  };
  type R = {
    start: number;
    end: number;
    status: AexStatus;
    progress: number;
    deps: string[];
    blockedBy?: string;
  };
  const memo = new Map<string, R>();
  const name = (id: string) =>
    AGENTS.find((a) => a.id === byId.get(id)?.agent)?.name ?? "another run";
  const resolve = (id: string): R => {
    const hit = memo.get(id);
    if (hit) return hit;
    const p = byId.get(id)!;
    const deps = (p.deps ?? []).map(follow).filter((d) => byId.has(d));
    let depEnd = -Infinity;
    let blockedBy: string | undefined;
    for (const d of deps) {
      const r = resolve(d);
      if (r.status === "blocked") {
        blockedBy = `${name(d)} – itself blocked`;
        depEnd = Math.max(depEnd, r.end);
      } else if (r.status === "failed" || r.status === "canceled")
        blockedBy = `${name(d)} – ${r.status}`;
      else if (!Number.isFinite(r.end)) blockedBy = `${name(d)} – waiting on you`;
      else depEnd = Math.max(depEnd, r.end);
    }
    let out: R;
    if (blockedBy) {
      const at = Math.max(p.at, t, Number.isFinite(depEnd) ? depEnd : -Infinity);
      out = { start: at, end: at + p.dur, status: "blocked", progress: 0, deps, blockedBy };
    } else {
      const start = Math.max(p.at, depEnd);
      const dec = decisions[id];
      if (p.gate !== undefined) {
        const gateT = start + p.dur * p.gate;
        if (!dec) {
          out =
            t < start
              ? { start, end: Infinity, status: "queued", progress: 0, deps }
              : t < gateT
                ? { start, end: Infinity, status: "running", progress: (t - start) / p.dur, deps }
                : { start, end: Infinity, status: "waiting", progress: p.gate, deps };
        } else if (dec.ok) {
          const resume = Math.max(dec.at, gateT);
          const end = resume + p.dur * (1 - p.gate);
          out =
            t < end
              ? {
                  start,
                  end,
                  status: "running",
                  progress: p.gate + ((t - resume) / (end - resume)) * (1 - p.gate),
                  deps,
                }
              : { start, end, status: "done", progress: 1, deps };
        } else {
          out = { start, end: Math.max(dec.at, start), status: "canceled", progress: p.gate, deps };
        }
      } else {
        const end = start + p.dur;
        out =
          t < start
            ? { start, end, status: "queued", progress: 0, deps }
            : t < end
              ? { start, end, status: "running", progress: (t - start) / p.dur, deps }
              : { start, end, status: p.fail ? "failed" : "done", progress: 1, deps };
      }
    }
    memo.set(id, out);
    return out;
  };
  const ms = (m: number) => opened + m * 1000;
  return plans.map((p) => {
    const r = resolve(p.id);
    const n = p.steps.length;
    const steps = p.steps.map((s, i) => {
      const lo = i / n;
      const hi = (i + 1) / n;
      const state: AexStepState =
        r.status === "done" || r.progress >= hi - 1e-9
          ? r.status === "failed" && i === n - 1
            ? "failed"
            : "done"
          : r.progress >= lo
            ? r.status === "waiting"
              ? "waiting"
              : r.status === "canceled"
                ? "skipped"
                : r.status === "running"
                  ? "running"
                  : "queued"
            : r.status === "canceled" || r.status === "failed"
              ? "skipped"
              : "queued";
      return { name: s, state };
    });
    const activity = [
      ...(r.status === "queued" || r.status === "blocked"
        ? []
        : [
            {
              text:
                p.trigger === "handoff"
                  ? "Picked up a handoff"
                  : `Started by ${TRIGGERS[p.trigger].label.toLowerCase()}`,
              at: ms(r.start),
            },
          ]),
      ...(r.status === "waiting"
        ? [{ text: "Stopped to ask you", at: ms(r.start + p.dur * (p.gate ?? 0)) }]
        : []),
      ...(logs[p.id] ?? []),
      ...(r.status === "failed" ? [{ text: `Failed at “${p.steps[n - 1]}”`, at: ms(r.end) }] : []),
      ...(r.status === "done" ? [{ text: "Finished", at: ms(r.end) }] : []),
    ].sort((a, b) => a.at - b.at);
    const spent = r.status === "queued" || r.status === "blocked" ? 0 : Math.max(0.15, r.progress);
    return {
      id: p.id,
      title: p.title,
      agent: p.agent,
      trigger: p.trigger,
      start: ms(r.start),
      end: Number.isFinite(r.end) ? ms(r.end) : undefined,
      status: r.status,
      progress: r.progress,
      dependsOn: r.deps,
      retryOf: p.retryOf,
      cost: p.cost * spent,
      tokens: Math.round(p.tokens * spent),
      steps,
      error: r.status === "failed" ? p.fail : undefined,
      ask: r.status === "waiting" ? p.ask : undefined,
      blockedBy: r.blockedBy,
      activity,
    };
  });
}

/* ---------- Numbers and time ---------- */

const clock = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});
const span = (ms: number) => {
  if (!Number.isFinite(ms)) return "–";
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
  if (s < 86_400)
    return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}m`;
  return `${Math.floor(s / 86_400)}d ${Math.floor((s % 86_400) / 3600)}h`;
};
/** Seconds, minutes, hours or days – the largest that fits */
const ago = (secs: number) =>
  secs < 60
    ? `${secs}s`
    : secs < 3600
      ? `${Math.round(secs / 60)}m`
      : secs < 86_400
        ? `${Math.round(secs / 3600)}h`
        : `${Math.round(secs / 86_400)}d`;
const rel = (at: number, now: number) => {
  const s = Math.round((at - now) / 1000);
  const v = ago(Math.abs(s));
  return s === 0 ? "now" : s > 0 ? `in ${v}` : `${v} ago`;
};
const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const usd = (n?: number) =>
  n === undefined || !Number.isFinite(n)
    ? "–"
    : n === 0
      ? "$0"
      : n < 0.01
        ? "<$0.01"
        : money.format(n);
const short = (n?: number) =>
  n === undefined || !Number.isFinite(n) ? "–" : compact.format(n).replace("K", "k");
/** How far a running run is – never 100% before it is done */
const pct = (p: number) => `${Math.min(99, Math.floor(clamp(p, 0, 1) * 100))}%`;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* ---------- Marks ---------- */

/** An agent's mark: a small pixel pattern of its own, in its color – it twinkles while the agent works */
function AgentMark({ id, color, busy }: { id: string; color?: string; busy?: boolean }) {
  return (
    <span
      className={"ui-aex-mark grid flex-none gap-[1.5px] w-4 h-4"}
      data-busy={busy || undefined}
      style={color ? ({ "--m": color } as CSSProperties) : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i key={i} data-on={on ? "" : undefined} style={{ animationDelay: `${WAVE[i]}ms` }} />
      ))}
    </span>
  );
}

/** Linear's "in progress" circle: a ring with a pie that fills */
const Progress = ({ value }: { value: number }) => {
  const v = clamp(value, 0.06, 1);
  const c = 2 * Math.PI * 2.5;
  return (
    <svg className={"ui-aex-progress w-[11px] h-[11px]"} viewBox="0 0 10 10" aria-hidden="true">
      <circle cx="5" cy="5" r="4.25" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <circle
        cx="5"
        cy="5"
        r="2.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeDasharray={`${v * c} ${c}`}
        transform="rotate(-90 5 5)"
      />
    </svg>
  );
};

/** A run's status as a small icon – color only for running, failed and waiting */
function StatusIcon({ run }: { run: AexRun }) {
  return (
    <span
      className={"ui-aex-st inline-grid flex-none place-items-center w-3.5 h-3.5"}
      data-state={run.status}
      aria-hidden="true"
    >
      {run.status === "running" ? (
        <Progress value={run.progress} />
      ) : run.status === "done" ? (
        <Icon icon={Tick02Icon} size={13} />
      ) : run.status === "failed" ? (
        <Icon icon={AlertCircleIcon} size={13} />
      ) : run.status === "waiting" ? (
        <Icon icon={Clock01Icon} size={13} />
      ) : run.status === "canceled" ? (
        <Icon icon={Cancel01Icon} size={13} />
      ) : (
        <Icon icon={DashedLineCircleIcon} size={13} />
      )}
    </span>
  );
}

/* ---------- Screen ---------- */

const ROW = 32;
/** From this many rows on, only the ones in view are rendered */
const WINDOW_FROM = 120;
/** The sample's clock starts here, seconds before the page opened – with a few runs already in */
const START = -20;
/** How much faster than a real clock the sample plays – quick, like the work behind a prompt */
const SPEED = 3;
/** A run that asks you is approved by itself after this many seconds of the sample, so it keeps playing */
const AUTO_APPROVE = 8;

export type ExecutionTimelineScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  /** The workspace in the sidebar */
  workspace?: string;
  /** The team of agents in the head */
  title?: string;
  /** The agents that run */
  agents?: AexAgent[];
  /** The runs – left out, a sample of five agents handing work to each other that plays on while Live is on */
  runs?: AexRun[];
  /** Where the now line stands, epoch ms – defaults to the clock */
  now?: number;
  /** The run open on the right when the screen starts */
  defaultOpen?: string | null;
  onRetry?: (run: AexRun) => void;
  onApprove?: (run: AexRun) => void;
  onReject?: (run: AexRun) => void;
  onRunNow?: () => void;
  /** Gray rows, bars and panel while the runs load */
  loading?: boolean;
  /** Nothing has run yet */
  empty?: boolean;
};

export function ExecutionTimelineScreen({
  workspace = "Tideglass Observatory",
  title = "Coastal Field Operations",
  agents = AGENTS,
  runs: given,
  now: givenNow,
  defaultOpen = "b1",
  onRetry,
  onApprove,
  onReject,
  onRunNow,
  loading = false,
  empty = false,
  ...props
}: ExecutionTimelineScreenProps) {
  const sample = !given;
  const [opened] = useState(() => givenNow ?? Date.now());
  const [toast, showToast] = useToast();

  /* The sample's clock, in seconds: it starts with a few runs in and plays every frame in real time, so the runs come in
     one after another like they do behind a prompt – held while paused */
  const [t, setT] = useState(START);
  const [live, setLive] = useState(true);
  useEffect(() => {
    if (!sample || !live || loading || empty) return;
    let last = performance.now();
    let id = 0;
    const tick = (p: number) => {
      setT((x) => x + ((p - last) / 1000) * SPEED);
      last = p;
      id = scheduleMotionFrame(tick);
    };
    id = scheduleMotionFrame(tick);
    return () => cancelMotionFrame(id);
  }, [sample, live, loading, empty]);

  const [plans, setPlans] = useState<Plan[]>(PLANS);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [replaced, setReplaced] = useState<Record<string, string>>({});
  const [logs, setLogs] = useState<Record<string, { text: string; at: number }[]>>({});
  const tickets = useRef(0);
  /* Your own runs: the now line follows the clock, once a second */
  const [wall, setWall] = useState(opened);
  useEffect(() => {
    if (sample || givenNow !== undefined || loading || empty) return;
    const id = window.setInterval(() => setWall(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [sample, givenNow, loading, empty]);
  const nowMs = givenNow ?? (sample ? opened + t * 1000 : wall);

  /* While Live is on, a new ticket comes in every few seconds */
  const lastTicket = useRef(START + 6);
  useEffect(() => {
    if (!sample || t - lastTicket.current < 4 || tickets.current >= 8) return;
    lastTicket.current = t;
    const n = tickets.current++;
    setPlans((ps) => [...ps, ...ticketPlans(n, t)]);
  }, [sample, t]);

  const runs = useMemo<AexRun[]>(
    () =>
      empty
        ? []
        : (given ??
          simulate(
            plans.filter((p) => p.at <= t),
            t,
            decisions,
            replaced,
            logs,
            opened,
          )),
    [empty, given, plans, t, decisions, replaced, logs, opened],
  );
  const byId = useMemo(() => new Map(runs.map((r) => [r.id, r])), [runs]);

  /* In the sample, a run that waits on you goes on by itself after a few seconds, unless you decide first */
  useEffect(() => {
    if (!sample) return;
    for (const r of runs) {
      if (r.status !== "waiting" || decisions[r.id]) continue;
      const p = plans.find((x) => x.id === r.id);
      if (!p || p.gate === undefined) continue;
      if (t - ((r.start - opened) / 1000 + p.dur * p.gate) < AUTO_APPROVE) continue;
      setDecisions((d) => ({ ...d, [r.id]: { ok: true, at: t } }));
      setLogs((l) => ({
        ...l,
        [r.id]: [...(l[r.id] ?? []), { text: "Approved by the duty lead", at: nowMs }],
      }));
    }
  }, [sample, runs, decisions, plans, t, opened, nowMs]);

  const [selected, setSelected] = useState<string | null>(defaultOpen);

  /* A run whose agent is gone still shows – with a gray mark and its agent's id */
  const agentOf = (id: string): AexAgent =>
    agents.find((a) => a.id === id) ?? { id, name: id, color: "#8e8e93" };
  /* The waterfall: every run in the order it started */
  const rows = runs
    .sort((a, b) => a.start - b.start || a.id.localeCompare(b.id))
    .map((run) => ({ run, agent: agentOf(run.agent) }));
  const count = (s: AexStatus) => runs.filter((r) => r.status === s).length;

  /* The time axis: now sits two thirds along; the track's width in px */
  const from = nowMs - SPAN * 0.66 * 1000;
  const to = from + SPAN * 1000;
  const trackRef = useRef<HTMLSpanElement>(null);
  const [W, setW] = useState(0);
  useLayoutEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, [loading]);
  const x = (ms: number) => ((ms - from) / (to - from)) * W;
  const ticks: number[] = [];
  for (let k = Math.ceil(from / (TICK * 1000)) * TICK * 1000; k <= to; k += TICK * 1000)
    ticks.push(k);
  /** Every n-th time label, so they keep 64px apart */
  const every = Math.max(1, Math.ceil(64 / Math.max(1, (TICK / SPAN) * W)));

  /* Actions */
  /* Until its run has come in, the panel follows the one that waits on you, else the newest that started */
  const live1 = [...runs]
    .filter((r) => r.status !== "queued" && r.status !== "blocked")
    .sort((a, b) => b.start - a.start);
  const sel = loading
    ? undefined
    : ((selected ? byId.get(selected) : undefined) ??
      (sample && selected === defaultOpen
        ? (live1.find((r) => r.status === "waiting") ?? live1[0])
        : undefined));
  const ws = useWorkArea({
    tabs: [
      {
        id: "run",
        title: loading ? "Loading" : sel ? sel.title : "Run",
        icon: PlayCircleIcon,
        content: loading ? (
          <PanelSkeleton />
        ) : sel ? (
          <RunPanel
            key={sel.id}
            run={sel}
            agent={agentOf(sel.agent)}
            nowMs={nowMs}
            byId={byId}
            runs={runs}
            agentOf={agentOf}
            onPick={(id) => pick(id)}
            onDecide={(ok) => decide(sel, ok)}
            onRetry={() => retry(sel)}
          />
        ) : (
          <div
            className={
              "ui-aex-panel flex flex-col gap-6 [padding:8px_8px_28px] ui-aex-panel--empty"
            }
          >
            <EmptyState
              bare
              title="Nothing open"
              text="Pick a run to see its steps, handoffs and what it cost."
            />
          </div>
        ),
      },
    ],
    defaultTabs: ["run"],
    newTab: false,
  });
  /* A click on the open run folds the work area away again – closing its tab, the shell folds it */
  const rootRef = useRef<HTMLDivElement>(null);
  function toggle(id: string) {
    const shown = rootRef.current?.closest<HTMLElement>(".ui-as-app")?.dataset.panel === "open";
    if (shown && sel?.id === id) {
      const row = getActiveElement() as HTMLElement | null;
      ws.close("run");
      setSelected(null);
      // The shell hands the focus to its open button when the work area folds – it stays on the row you were on
      if (row?.matches("[data-row]"))
        window.setTimeout(() => row.isConnected && row.focus({ preventScroll: true }), 50);
    } else pick(id);
  }
  function pick(id: string) {
    setSelected(id);
    ws.show("run");
  }
  const runNow = () => {
    onRunNow?.();
    if (sample) {
      const ps = ticketPlans(tickets.current++, t);
      ps[0] = { ...ps[0], trigger: "manual" };
      setPlans((p) => [...p, ...ps]);
      pick(ps[0].id);
    }
    showToast("Started a run with the latest sample incident");
  };
  function decide(r: AexRun, ok: boolean) {
    (ok ? onApprove : onReject)?.(r);
    if (sample) {
      setDecisions((d) => ({ ...d, [r.id]: { ok, at: t } }));
      setLogs((l) => ({
        ...l,
        [r.id]: [
          ...(l[r.id] ?? []),
          { text: ok ? "You approved it" : "You rejected it", at: nowMs },
        ],
      }));
    }
    showToast(
      ok ? "Approved – the runs after it start" : "Rejected – the runs after it won't start",
    );
  }
  function retry(r: AexRun) {
    onRetry?.(r);
    const p = sample ? plans.find((x) => x.id === r.id) : undefined;
    if (p) {
      const id = `${p.id}-r${tickets.current++}`;
      setPlans((ps) => [
        ...ps,
        {
          ...p,
          id,
          title: `Retry · ${p.title.replace(/^Retry · /, "")}`,
          at: t,
          deps: [],
          fail: undefined,
          trigger: "manual",
          retryOf: p.id,
        },
      ]);
      setReplaced((m) => ({ ...m, [p.id]: id }));
      pick(id);
    }
    showToast("Retrying – the runs after it will follow");
  }
  /* A long list renders only the rows in view (and a few around them) – every row is ROW high */
  const scrollRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const many = rows.length > WINDOW_FROM;
  const [win, setWin] = useState<[number, number]>([0, 60]);
  useEffect(() => {
    const sc = scrollRef.current;
    if (!many || !sc) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const ul = listRef.current;
      if (!ul) return;
      const top = ul.getBoundingClientRect().top - sc.getBoundingClientRect().top;
      const a = Math.max(0, Math.floor(-top / ROW) - 12);
      const b = Math.ceil((-top + sc.clientHeight) / ROW) + 12;
      setWin((w) => (w[0] === a && w[1] === b ? w : [a, b]));
    };
    const onScroll = () => {
      if (!raf) raf = scheduleMotionFrame(measure);
    };
    measure();
    sc.addEventListener("scroll", onScroll, { passive: true });
    const ro = new ResizeObserver(onScroll);
    ro.observe(sc);
    return () => {
      sc.removeEventListener("scroll", onScroll);
      ro.disconnect();
      cancelMotionFrame(raf);
    };
  }, [many, loading]);
  const [first, last] = many ? [win[0], Math.min(rows.length, win[1])] : [0, rows.length];

  /* One row in the tab order – the one you were on, else the open one, else the first; ↑ / ↓, Home / End move */
  const [cursor, setCursor] = useState<string | null>(null);
  const cursorAt = Math.max(
    0,
    rows.findIndex((r) => r.run.id === (cursor ?? sel?.id)),
  );
  const tabAt = cursorAt >= first && cursorAt < last ? cursorAt : first;
  const focusRow = (i: number) => {
    const ul = listRef.current;
    const sc = scrollRef.current;
    if (!ul || !sc) return;
    const el = ul.querySelector<HTMLElement>(`[data-index="${i}"] [data-row]`);
    if (el) return el.focus();
    // Not rendered yet: scroll it into the middle, render the rows around it, then focus it
    sc.scrollTop +=
      ul.getBoundingClientRect().top -
      sc.getBoundingClientRect().top +
      i * ROW -
      sc.clientHeight / 2;
    const n = Math.ceil(sc.clientHeight / ROW);
    pendingFocus.current = i;
    setWin([Math.max(0, i - n - 12), i + n + 12]);
  };
  const pendingFocus = useRef<number | null>(null);
  useEffect(() => {
    const i = pendingFocus.current;
    if (i === null) return;
    pendingFocus.current = null;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${i}"] [data-row]`)
      ?.focus({ preventScroll: true });
  });
  const onListKey = (e: ReactKeyboardEvent<HTMLElement>) => {
    const i = Number(
      (getActiveElement()?.closest("[data-index]") as HTMLElement | null)?.dataset.index ?? -1,
    );
    const next =
      e.key === "ArrowDown"
        ? i + 1
        : e.key === "ArrowUp"
          ? i - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? rows.length - 1
              : null;
    if (next === null || i < 0) return;
    e.preventDefault();
    focusRow(clamp(next, 0, rows.length - 1));
  };

  const waiting = count("waiting");
  const toggleRef = useRef(toggle);
  toggleRef.current = toggle;
  const [onPickRef] = useState(() => (id: string) => toggleRef.current(id));

  return (
    <WorkspaceShellScreen
      active="Executions"
      nav={nav}
      groups={[]}
      workspace={workspace}
      workspaceMeta="Pro plan"
      sideCards={false}
      workArea={ws}
      panelTitle="Run"
      panelWidth={{ default: 360, min: 300, max: 520 }}
      {...props}
    >
      <div
        className={"ui-aex relative flex flex-col h-full min-h-0"}
        ref={rootRef}
        data-paused={(sample && !live) || undefined}
      >
        {/* The team, Live and Run now – in the bar's row, level with the work area's tabs */}
        <header
          className={
            "ui-aex-head relative z-3 flex flex-none items-center justify-between gap-3 min-w-0"
          }
        >
          <span className={"ui-aex-head__titles grid min-w-0"}>
            <h1
              className={
                "ui-aex-head__title m-0 overflow-hidden text-[13px] font-medium leading-5 whitespace-nowrap text-ellipsis"
              }
              dir="auto"
              title={title}
            >
              {title}
            </h1>
          </span>
          <span className={"ui-aex-head__acts flex flex-none items-center gap-2"}>
            {sample && (
              <ControlButton
                type="button"
                className={
                  "ui-aex-live inline-flex items-center gap-[7px] h-7 px-[9px] py-0 text-[12.5px]"
                }
                aria-pressed={live}
                onClick={() => setLive((l) => !l)}
                disabled={loading || empty}
              >
                {live ? (
                  <i
                    className={"ui-aex-live__dot relative w-1.5 h-1.5 rounded-[50%]"}
                    aria-hidden="true"
                  />
                ) : (
                  <Icon icon={PauseIcon} size={12} />
                )}
                {live ? "Live" : "Paused"}
              </ControlButton>
            )}
            <Button
              size="md"
              variant="secondary"
              icon={<Icon icon={PlayIcon} size={14} />}
              onClick={runNow}
              disabled={loading}
            >
              Run now
            </Button>
          </span>
        </header>
        <div className={"ui-aex__scroll flex-1 min-h-0 overflow-auto"} ref={scrollRef}>
          <div className={"ui-aex__in grid gap-4"}>
            {/* Every run on one time axis, in the order it started */}
            <section className={"ui-aex-grid relative grid min-w-0"} aria-label="Runs">
              <div className={"ui-aex-axis h-6 px-2.5 py-0"} aria-hidden="true">
                <span />
                <span className={"ui-aex-axis__track relative"} ref={trackRef}>
                  {!loading &&
                    ticks.map((k, i) =>
                      i % every === 0 ? (
                        <span
                          key={k}
                          className={
                            "ui-aex-axis__tick absolute top-1 text-[11px] [color:var(--ui-shell-faint,_var(--ui-shell-muted))] [transform:translateX(-50%)] whitespace-nowrap ui-aex-num tabular-nums"
                          }
                          style={{ left: x(k) }}
                        >
                          {clock.format(k)}
                        </span>
                      ) : null,
                    )}
                </span>
              </div>
              {loading ? (
                <Loading label="Loading the runs" className={"ui-aex-rows relative"}>
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                    <div
                      key={i}
                      className={
                        "ui-aex-row absolute right-0 left-0 h-8 rounded-[8px] [transition:background-color_120ms_ease] [animation:ui-aex-in_220ms_var(--aex-ease)_backwards] ui-aex-row__main w-full h-8 px-2.5 py-0 [border-radius:inherit] text-left"
                      }
                      data-skel=""
                    >
                      <span className={"ui-aex-row__label flex items-center gap-2 min-w-0"}>
                        <Skeleton width={18} height={18} radius={5} />
                        <Skeleton width={[90, 140, 110, 100, 130, 80, 120, 96][i]} height={9} />
                      </span>
                      <span className={"ui-aex-row__track relative min-w-0 h-full"}>
                        <span
                          className={"ui-aex-skelbar absolute h-3.5 rounded-[4px]"}
                          style={{ left: `${4 + i * 8}%`, width: `${8 + ((i * 11) % 16)}%` }}
                        />
                      </span>
                    </div>
                  ))}
                </Loading>
              ) : !runs.length ? (
                <div className={"ui-aex-none px-0 py-6"}>
                  <EmptyState
                    bare
                    icon={PlayCircleIcon}
                    title="Nothing has run yet"
                    text="Once your agents run – by a trigger, a handoff or Run now – each run shows up here in the order it started."
                  />
                </div>
              ) : (
                <ul
                  className={"ui-aex-rows relative"}
                  ref={listRef}
                  data-many={many || undefined}
                  onKeyDown={onListKey}
                  style={{ height: rows.length * ROW }}
                >
                  {/* Behind the rows: the tick lines and now */}
                  <li
                    className={"ui-aex-lines absolute inset-0 px-2.5 py-0 pointer-events-none"}
                    aria-hidden="true"
                  >
                    <span />
                    <span className={"ui-aex-lines__track relative"}>
                      {ticks.map((k) => (
                        <i key={k} style={{ left: x(k) }} />
                      ))}
                      <b
                        className={
                          "ui-aex-now absolute top-[-2px] bottom-0 w-[1.5px] ml-[-0.75px] rounded-[1px]"
                        }
                        style={{ left: x(nowMs) }}
                      />
                    </span>
                  </li>
                  {rows.slice(first, last).map(({ run, agent }, k) => (
                    <RunRow
                      key={run.id}
                      index={first + k}
                      run={run}
                      agent={agent}
                      open={sel?.id === run.id}
                      tab={first + k === tabAt}
                      from={from}
                      to={to}
                      W={W}
                      nowMs={nowMs}
                      onPick={onPickRef}
                      onFocusRow={setCursor}
                    />
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
        <span
          className={"ui-aex-sr absolute w-px h-px overflow-hidden whitespace-nowrap"}
          role="status"
        >
          {waiting > 0 ? `${waiting} run${waiting > 1 ? "s" : ""} waiting on you` : ""}
        </span>
      </div>
      {toast}
    </WorkspaceShellScreen>
  );
}

/* ---------- A run's row: its name, its bar, how long it took or how far it is ---------- */

const RunRow = memo(function RunRow({
  index,
  run,
  agent,
  open,
  tab,
  from,
  to,
  W,
  nowMs,
  onPick,
  onFocusRow,
}: {
  index: number;
  run: AexRun;
  agent: AexAgent;
  open: boolean;
  /** The row in the tab order */
  tab: boolean;
  from: number;
  to: number;
  W: number;
  nowMs: number;
  onPick: (id: string) => void;
  onFocusRow: (id: string) => void;
}) {
  const x = (ms: number) => ((ms - from) / (to - from)) * W;
  const endOf = (r: AexRun) => r.end ?? Math.max(nowMs, r.start + 500);
  const s = x(run.start);
  const e = Math.max(x(endOf(run)), s + 4);
  const l = Math.max(0, s);
  const r = Math.min(W, e);
  const shown = r - l > 0;
  const tag =
    run.status === "running"
      ? pct(run.progress)
      : run.status === "done"
        ? span(endOf(run) - run.start)
        : run.status === "queued"
          ? rel(run.start, nowMs)
          : STATUS_LABEL[run.status].toLowerCase();
  const before = r > W * 0.84;
  return (
    <li
      className={
        "ui-aex-row absolute right-0 left-0 h-8 rounded-[8px] [transition:background-color_120ms_ease] [animation:ui-aex-in_220ms_var(--aex-ease)_backwards]"
      }
      data-open={open || undefined}
      data-index={index}
      style={{ top: index * ROW }}
    >
      <ControlButton
        type="button"
        className={"ui-aex-row__main w-full h-8 px-2.5 py-0 [border-radius:inherit] text-left"}
        data-row=""
        tabIndex={tab ? 0 : -1}
        aria-current={open || undefined}
        aria-expanded={open}
        aria-label={`${run.title} – ${agent.name}, ${STATUS_LABEL[run.status]}${run.status === "running" ? ` ${pct(run.progress)}` : ""}, ${run.status === "queued" || run.status === "blocked" ? "starts" : "started"} ${clock.format(run.start)}`}
        onClick={() => onPick(run.id)}
        onFocus={() => onFocusRow(run.id)}
      >
        <span className={"ui-aex-row__label flex items-center gap-2 min-w-0"}>
          <span
            className={
              "ui-aex-tile grid flex-none place-items-center w-[18px] h-[18px] rounded-[5px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_0.5px_var(--aex-edge),_0_1px_1.5px_rgba(0,_0,_0,_0.06)]"
            }
            title={agent.name}
          >
            <AgentMark id={agent.id} color={agent.color} busy={run.status === "running"} />
          </span>
          <span
            className={
              "ui-aex-row__name min-w-0 overflow-hidden text-[13px] leading-5 whitespace-nowrap text-ellipsis"
            }
            dir="auto"
            title={run.title}
          >
            {run.title}
          </span>
        </span>
        <span className={"ui-aex-row__track relative min-w-0 h-full"}>
          {shown && (
            <>
              <span
                className={"ui-aex-gbar absolute h-3.5 overflow-hidden rounded-[4px]"}
                data-state={run.status}
                style={{ left: l, width: r - l, "--a": agent.color } as CSSProperties}
              >
                {(run.status === "running" || run.status === "waiting") && (
                  <i style={{ width: `${run.progress * 100}%` }} />
                )}
              </span>
              <span
                className={
                  "ui-aex-tag absolute [top:calc(50%_-_9px)] h-[18px] px-1 py-0 rounded-[4px] [background:var(--ui-shell-card)] text-[12px] leading-[18px] [color:var(--ui-shell-muted)] whitespace-nowrap pointer-events-none ui-aex-num tabular-nums"
                }
                data-state={run.status}
                style={before ? { right: W - l + 4 } : { left: r + 4 }}
              >
                {tag}
              </span>
            </>
          )}
          {/* Outside the time span: its time pinned to the edge it lies beyond */}
          {!shown && W > 0 && (
            <span
              className={
                "ui-aex-tag absolute [top:calc(50%_-_9px)] h-[18px] px-1 py-0 rounded-[4px] [background:var(--ui-shell-card)] text-[12px] leading-[18px] [color:var(--ui-shell-muted)] whitespace-nowrap pointer-events-none ui-aex-num tabular-nums"
              }
              data-state={run.status}
              data-edge=""
              style={s >= W ? { right: 0 } : { left: 0 }}
            >
              {s >= W
                ? rel(run.start, nowMs)
                : run.status === "done"
                  ? `${rel(endOf(run), nowMs)} · ${span(endOf(run) - run.start)}`
                  : tag}
            </span>
          )}
        </span>
      </ControlButton>
    </li>
  );
});

/* ---------- The panel: one run ---------- */

function RunPanel({
  run,
  agent,
  nowMs,
  byId,
  runs,
  agentOf,
  onPick,
  onDecide,
  onRetry,
}: {
  run: AexRun;
  agent?: AexAgent;
  nowMs: number;
  byId: Map<string, AexRun>;
  runs: AexRun[];
  agentOf: (id: string) => AexAgent | undefined;
  onPick: (id: string) => void;
  onDecide: (ok: boolean) => void;
  onRetry: () => void;
}) {
  const from = (run.dependsOn ?? []).map((d) => byId.get(d)).filter((r): r is AexRun => !!r);
  const to = runs.filter((r) => r.dependsOn?.includes(run.id));
  const started = run.status !== "queued" && run.status !== "blocked";
  const took = (run.end ?? nowMs) - run.start;
  const doneSteps = run.steps?.filter((s) => s.state === "done").length ?? 0;
  const Hand = ({ r, dir }: { r: AexRun; dir: "from" | "to" }) => {
    const a = agentOf(r.agent);
    return (
      <ControlButton
        type="button"
        className={
          "ui-aex-hand flex min-w-0 items-center gap-2 h-[30px] px-1.5 py-0 rounded-[6px] text-[13px] text-left"
        }
        onClick={() => onPick(r.id)}
      >
        <Icon icon={dir === "from" ? ArrowLeft01Icon : ArrowRight01Icon} size={13} />
        {a && <AgentMark id={a.id} color={a.color} />}
        <span dir="auto">{r.title}</span>
        <StatusIcon run={r} />
      </ControlButton>
    );
  };
  return (
    <div
      className={"ui-aex-panel flex flex-col gap-6 [padding:8px_8px_28px]"}
      aria-label={run.title}
    >
      <div className={"ui-aex-panel__head flex items-center gap-2.5 min-w-0"}>
        <span
          className={
            "ui-aex-tile grid flex-none place-items-center w-[18px] h-[18px] rounded-[5px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_0.5px_var(--aex-edge),_0_1px_1.5px_rgba(0,_0,_0,_0.06)] ui-aex-tile--lg"
          }
        >
          {agent && <AgentMark id={agent.id} color={agent.color} busy={run.status === "running"} />}
        </span>
        <span className={"ui-aex-panel__titles grid flex-1 gap-0.5 min-w-0"}>
          <h2
            className={
              "ui-aex-panel__name m-0 overflow-hidden text-[13px] font-medium leading-5 whitespace-nowrap text-ellipsis"
            }
            dir="auto"
            title={run.title}
          >
            {run.title}
          </h2>
          <span
            className={
              "ui-aex-panel__sub overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
            }
          >
            {agent?.name ?? run.agent}
            {agent?.model ? ` · ${agent.model}` : ""}
          </span>
        </span>
        <span
          className={
            "ui-aex-status inline-flex flex-none items-center h-5 px-[7px] py-0 rounded-[6px] text-[11.5px] font-medium whitespace-nowrap"
          }
          data-state={run.status}
        >
          {STATUS_LABEL[run.status]}
        </span>
      </div>

      <dl className={"ui-aex-props grid items-center gap-y-1 m-0 text-[13px]"}>
        <dt>{started ? "Started" : "Starts"}</dt>
        <dd className={"ui-aex-num tabular-nums"}>
          {clock.format(run.start)} <small>{rel(run.start, nowMs)}</small>
        </dd>
        <dt>Took</dt>
        <dd className={"ui-aex-num tabular-nums"}>
          {!started
            ? "–"
            : run.status === "running" || run.status === "waiting"
              ? `${span(took)} so far`
              : span(took)}
        </dd>
        <dt>Trigger</dt>
        <dd>
          {TRIGGERS[run.trigger].label}
          {run.retryOf ? " · retry" : ""}
        </dd>
        <dt>Cost</dt>
        <dd className={"ui-aex-num tabular-nums"}>
          {usd(run.cost)}
          {run.tokens !== undefined && <small>{short(run.tokens)} tokens</small>}
        </dd>
      </dl>

      {run.status === "waiting" && (
        <section
          className={"ui-aex-call grid gap-2.5 rounded-[10px]"}
          data-tone="warn"
          aria-label="Needs you"
        >
          <p dir="auto">{run.ask ?? "This run waits for your decision."}</p>
          <span className={"ui-aex-acts flex justify-end gap-1.5"}>
            <ControlButton
              type="button"
              className={
                "ui-aex-btn inline-flex items-center gap-1.5 h-7 [padding:0_12px_0_10px] [border-radius:calc(var(--ui-radius,_7px)_+_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[12.5px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_opacity_140ms_ease]"
              }
              onClick={() => onDecide(false)}
            >
              Reject
            </ControlButton>
            <ControlButton
              type="button"
              className={
                "ui-aex-btn inline-flex items-center gap-1.5 h-7 [padding:0_12px_0_10px] [border-radius:calc(var(--ui-radius,_7px)_+_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[12.5px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_opacity_140ms_ease] ui-aex-btn--dark"
              }
              onClick={() => onDecide(true)}
            >
              <Icon icon={Tick02Icon} size={14} />
              Approve
            </ControlButton>
          </span>
        </section>
      )}
      {run.status === "failed" && (
        <section
          className={"ui-aex-call grid gap-2.5 rounded-[10px]"}
          data-tone="bad"
          aria-label="Error"
        >
          <p dir="auto">{run.error ?? "This run failed."}</p>
          <span className={"ui-aex-acts flex justify-end gap-1.5"}>
            <ControlButton
              type="button"
              className={
                "ui-aex-btn inline-flex items-center gap-1.5 h-7 [padding:0_12px_0_10px] [border-radius:calc(var(--ui-radius,_7px)_+_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[12.5px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_opacity_140ms_ease]"
              }
              onClick={onRetry}
            >
              <Icon icon={ArrowReloadHorizontalIcon} size={14} />
              Retry
            </ControlButton>
          </span>
        </section>
      )}
      {run.status === "blocked" && run.blockedBy && (
        <p
          className={
            "ui-aex-note m-0 px-3 py-2.5 rounded-[10px] text-[13px] leading-5 wrap-anywhere"
          }
        >
          Waits for {run.blockedBy}.
        </p>
      )}

      {run.steps && run.steps.length > 0 && (
        <section className={"ui-aex-panel__section grid gap-2.5"} aria-label="Steps">
          <h3
            className={
              "ui-aex-panel__label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"
            }
          >
            Steps{" "}
            <span className={"ui-aex-num tabular-nums"}>
              {doneSteps}/{run.steps.length}
            </span>
          </h3>
          <ol className={"ui-aex-steps grid"}>
            {run.steps.map((s, i) => (
              <li key={i} data-state={s.state}>
                <i aria-hidden="true" />
                <span dir="auto">{s.name}</span>
                {(s.state === "running" || s.state === "failed" || s.state === "waiting") && (
                  <small>
                    {s.state === "waiting"
                      ? "Needs you"
                      : s.state === "failed"
                        ? "Failed"
                        : "Running"}
                  </small>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      {from.length + to.length > 0 && (
        <section className={"ui-aex-panel__section grid gap-2.5"} aria-label="Handoffs">
          <h3
            className={
              "ui-aex-panel__label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"
            }
          >
            Handoffs
          </h3>
          <div className={"ui-aex-hands grid mx-[-6px] my-0"}>
            {from.map((r) => (
              <Hand key={r.id} r={r} dir="from" />
            ))}
            {to.map((r) => (
              <Hand key={r.id} r={r} dir="to" />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function PanelSkeleton() {
  return (
    <Loading
      label="Loading the run"
      className={"ui-aex-panel flex flex-col gap-6 [padding:8px_8px_28px]"}
    >
      <div className={"ui-aex-panel__head flex items-center gap-2.5 min-w-0"}>
        <Skeleton width={22} height={22} radius={6} />
        <span className={"ui-aex-panel__titles grid flex-1 gap-0.5 min-w-0"}>
          <Skeleton width={140} height={10} />
          <Skeleton width={90} height={8} />
        </span>
      </div>
      <div className={"ui-aex-props grid items-center gap-y-1 m-0 text-[13px]"}>
        {[56, 64, 72, 80].map((w, i) => (
          <span key={i} style={{ display: "contents" }}>
            <Skeleton width={44} height={9} />
            <Skeleton width={w} height={9} />
          </span>
        ))}
      </div>
      <div className={"ui-aex-panel__section grid gap-2.5"}>
        <Skeleton width={40} height={8} />
        <Skeleton width="80%" height={9} />
        <Skeleton width="60%" height={9} />
      </div>
    </Loading>
  );
}

/* ---------- Styles ---------- */
