"use client";

import "./handoff-explorer.css";
import { ControlButton } from "@voidmix/ui/ui/control-button";

/*
 * Agent Run / Handoffs – one agent run as a process diagram, in a single file.
 * The page head names the run with its state, with Stop (Rerun once it's over) and a menu.
 * The middle is the library's Handoff Swimlanes: a lane per person, agent and tool, every task a box in the lane of
 * whoever does it, handoffs as arrows, approvals as diamonds. Under it every handoff as a row, newest on top – from
 * whom, to whom, what changed hands and when; a click opens the row with what each side did, and a link to the diagram.
 * When an approval waits for you, its handoff is flagged "Needs you", with Approve and Reject right in its row.
 * Mock data – the run plays itself step by step and stops at the approval until you decide. Sits in the shared
 * App Shell; icons from the Hugeicons free set, the deploy tool's mark drawn inline.
 */

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import ArrowUpRight01Icon from "@hugeicons/core-free-icons/ArrowUpRight01Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon";
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import DashboardSquare01Icon from "@hugeicons/core-free-icons/DashboardSquare01Icon";
import Download04Icon from "@hugeicons/core-free-icons/Download04Icon";
import MoreHorizontalIcon from "@hugeicons/core-free-icons/MoreHorizontalIcon";
import PlayCircleIcon from "@hugeicons/core-free-icons/PlayCircleIcon";
import RepeatIcon from "@hugeicons/core-free-icons/RepeatIcon";
import StopCircleIcon from "@hugeicons/core-free-icons/StopCircleIcon";
import ToolsIcon from "@hugeicons/core-free-icons/ToolsIcon";
import UserMultiple02Icon from "@hugeicons/core-free-icons/UserMultiple02Icon";
import WorkflowSquare10Icon from "@hugeicons/core-free-icons/WorkflowSquare10Icon";
import {
  HandoffSwimlanes,
  type SwimLane,
  type SwimStatus,
  type SwimTask,
} from "@voidmix/ui/components/handoff-swimlanes";
import {
  WorkspaceShellScreen,
  Dropdown,
  EmptyState,
  Icon,
  Loading,
  Skeleton,
  useToast,
  type WorkspaceShellScreenProps,
  type ShellNavItem,
} from "./workspace-shell";
import { pixelPattern, WAVE } from "../../../../packages/ui/src/internal/pixel-pattern";

/* ---------- Types ---------- */

/** A task in the run – a Handoff Swimlanes task, plus what it hands on and when it started */
export type ArhTask = SwimTask & {
  /** What the next one gets from it – "2 tasks", "PR #482" */
  output?: string;
  /** When it started – "14:02:16" */
  at?: string;
};
export type ArhRunState = "running" | "waiting" | "done" | "stopped";
/** One step of the run: which tasks are done, which run, which wait for you */
export type ArhStep = {
  done: string[];
  active: string[];
  waiting?: string[];
  failed?: string[];
};

/* ---------- Sample content – replace with your own data ---------- */

const nav: ShellNavItem[] = [
  { label: "Overview", icon: DashboardSquare01Icon },
  { label: "Agents", icon: UserMultiple02Icon },
  { label: "Runs", icon: PlayCircleIcon },
  { label: "Workflows", icon: WorkflowSquare10Icon },
  { label: "Tools", icon: ToolsIcon },
];

/* Observatory dispatch mark */
const DispatchLogo = () => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    style={{ color: "var(--strong)" }}
  >
    <path d="M3 17h18v2H3zm4-4 3-8h4l3 8h-2l-2.5-6h-1L9 13z" />
  </svg>
);

const LANES: SwimLane[] = [
  { id: "you", name: "Duty lead", kind: "person", role: "Approver" },
  {
    id: "planner",
    name: "Coordinator",
    role: "Splits the work",
    description: "Splits an incident into a station record and a notice that can run in parallel.",
  },
  {
    id: "researcher",
    name: "Telemetry analyst",
    role: "Checks evidence",
    description: "Compares sensor packets with the original calibration sheet.",
  },
  {
    id: "coder",
    name: "Registry editor",
    role: "Stages station updates",
    description: "Stages changes to the station registry without changing the live map.",
  },
  {
    id: "tester",
    name: "Safety reviewer",
    role: "Verifies the update",
    description: "Checks the station map against the access plan before dispatch.",
  },
  {
    id: "writer",
    name: "Bulletin editor",
    role: "Drafts field notices",
    description: "Writes a notice explaining the change to visiting field teams.",
  },
  {
    id: "vercel",
    name: "Dispatch",
    kind: "tool",
    role: "Sends approved updates",
    logo: <DispatchLogo />,
  },
];

const TASKS: ArhTask[] = [
  {
    id: "start",
    lane: "you",
    title: "Close the Pier 4 sampling window",
    kind: "start",
    after: [],
    output: "The request",
    at: "14:02:11",
  },
  {
    id: "plan",
    lane: "planner",
    title: "Split into tasks",
    output: "2 tasks",
    at: "14:02:12",
    detail:
      "Find why the level gauge disagrees with the spare sensor. Stage a closure and prepare field instructions in parallel.",
  },
  {
    id: "trace",
    lane: "researcher",
    title: "Compare paired gauge readings",
    after: ["plan"],
    output: "Telemetry comparison",
    at: "14:02:26",
    detail:
      "The main gauge is 19 cm above the spare. The gap starts after yesterday’s bracket replacement.",
  },
  {
    id: "notes",
    lane: "writer",
    title: "Draft the field notice",
    after: ["plan"],
    output: "Closure notice draft",
    at: "14:02:26",
    detail:
      "Close the Pier 4 slot until the gauge mount is checked. Use the inland station for the morning samples.",
  },
  {
    id: "fix",
    lane: "coder",
    title: "Stage the closure boundary",
    after: ["trace"],
    output: "Map revision 41",
    at: "14:03:40",
    detail: "Marks the outer walkway and gauge as temporarily off limits in map revision 41.",
  },
  {
    id: "tests",
    lane: "tester",
    title: "Verify the approach route",
    after: ["fix"],
    output: "One access conflict",
    at: "14:05:02",
    detail: "The route still crosses the closed walkway for the inland station.",
  },
  {
    id: "fix2",
    lane: "coder",
    title: "Route teams to the inland gate",
    after: ["tests"],
    output: "Map revision 42",
    at: "14:05:31",
    detail:
      "Revision 42 changes the approach path to the inland gate and leaves the alternate ramp open.",
  },
  {
    id: "tests2",
    lane: "tester",
    title: "Verify the revised route",
    after: ["fix2"],
    output: "Route verified · revision 42",
    at: "14:06:14",
    detail:
      "Both walking routes pass the access check. Gauges outside the closure stay on the map.",
  },
  {
    id: "approve",
    lane: "you",
    title: "Approve temporary closure",
    kind: "gate",
    after: ["notes", "tests2"],
    output: "Go-ahead",
    at: "14:07:16",
    detail: "The verified route and the matching notice are ready for the duty lead to approve.",
  },
  {
    id: "deploy",
    lane: "vercel",
    title: "Apply the station change",
    after: ["approve"],
    output: "Station map updated",
    at: "14:07:20",
    detail: "Map revision 42 · Pier 4 closed to sampling until inspection",
  },
  {
    id: "publish",
    lane: "writer",
    title: "Publish the field notice",
    after: ["approve"],
    output: "Field notice published",
    at: "14:07:20",
    detail: "Visible to visiting crews and the harbor desk.",
  },
  {
    id: "end",
    lane: "you",
    title: "Closure active",
    kind: "end",
    after: ["deploy", "publish"],
    at: "14:08:32",
  },
];

/** The first route fails verification. The team revises it before requesting approval. */
const D1 = ["start", "plan"];
const D3 = [...D1, "notes", "trace"];
const D8 = [...D3, "fix", "fix2", "tests2"];
const STEPS: ArhStep[] = [
  { done: ["start"], active: ["plan"] },
  { done: D1, active: ["trace", "notes"] },
  { done: [...D1, "notes"], active: ["trace"] },
  { done: D3, active: ["fix"] },
  { done: [...D3, "fix"], active: ["tests"] },
  { done: [...D3, "fix"], failed: ["tests"], active: [] },
  { done: [...D3, "fix"], failed: ["tests"], active: ["fix2"] },
  { done: [...D3, "fix", "fix2"], failed: ["tests"], active: ["tests2"] },
  { done: D8, failed: ["tests"], active: [], waiting: ["approve"] },
  {
    done: [...D8, "approve"],
    failed: ["tests"],
    active: ["deploy", "publish"],
  },
  {
    done: [...D8, "approve", "publish"],
    failed: ["tests"],
    active: ["deploy"],
  },
  {
    done: [...D8, "approve", "publish", "deploy", "end"],
    failed: ["tests"],
    active: [],
  },
];
const TIMES: Record<string, string> = {
  plan: "14s",
  trace: "1m 14s",
  notes: "38s",
  fix: "1m 22s",
  tests: "29s",
  fix2: "43s",
  tests2: "1m 02s",
  approve: "4s",
  deploy: "1m 12s",
  publish: "6s",
};
const HOLD = [2000, 1600, 1800, 2400, 2200, 1800, 2200, 2400, 0, 1800, 2400];

/* ---------- Pixel mark ---------- */

/** The agents after the first take these in order – the same as in the diagram */
const COLORS = [
  "rgba(166, 81, 240, 0.85)",
  "rgba(20, 179, 240, 0.85)",
  "rgba(95, 200, 138, 0.9)",
  "rgba(238, 62, 158, 0.8)",
  "rgba(94, 106, 210, 0.85)",
  "rgba(20, 160, 150, 0.85)",
];
const laneColors = (lanes: SwimLane[]) => {
  let n = 0;
  return new Map(
    lanes.map((l) => {
      const kind = l.kind ?? "agent";
      return [
        l.id,
        l.color ??
          (kind === "person"
            ? "var(--ui-shell-ink)"
            : kind === "tool"
              ? "var(--ui-shell-muted)"
              : n++ === 0
                ? "var(--arh-blue)"
                : COLORS[(n - 2) % COLORS.length]),
      ];
    }),
  );
};

function Who({ lane, color, busy }: { lane?: SwimLane; color?: string; busy?: boolean }) {
  if (!lane) return <span className={"ui-arh-who flex items-center gap-2 min-w-0"}>–</span>;
  const cells = lane.kind === "person" ? Array(9).fill(1) : pixelPattern(lane.id);
  return (
    <span className={"ui-arh-who flex items-center gap-2 min-w-0"}>
      {lane.logo ? (
        <span className={"ui-arh-logo inline-grid flex-none place-items-center w-4 h-4"}>
          {lane.logo}
        </span>
      ) : (
        <span
          className={"ui-arh-mark grid flex-none gap-[1.5px] w-4 h-4"}
          data-busy={busy && lane.kind !== "person" ? "" : undefined}
          style={{ "--c": color } as CSSProperties}
          aria-hidden="true"
        >
          {cells.map((on, i) => (
            <i key={i} data-on={on ? "" : undefined} style={{ animationDelay: `${WAVE[i]}ms` }} />
          ))}
        </span>
      )}
      <span dir="auto">{lane.name}</span>
    </span>
  );
}

/* ---------- Screen ---------- */

const TASK_STATE: Record<SwimStatus, string> = {
  queued: "Queued",
  active: "Running",
  waiting: "Waiting",
  done: "Done",
  failed: "Failed",
  skipped: "Skipped",
};

/** One side of a handoff in its opened row, on the table's own columns: who, the task and what it did, its state and time */
function Step({ task, lane, color }: { task: SwimTask; lane?: SwimLane; color?: string }) {
  const status = task.status ?? "queued";
  const badge = status === "done" ? "done" : status === "active" ? "live" : status;
  return (
    <div
      className={
        "ui-arh-step relative grid [grid-template-columns:var(--arh-cols)] items-start gap-4 px-2 py-[5px] text-[13px] leading-5"
      }
    >
      <span className={"ui-arh-step__who flex min-w-0"}>
        <Who lane={lane} color={color} busy={status === "active"} />
      </span>
      <p className={"ui-arh-step__text text-left grid min-w-0 m-0"}>
        <b dir="auto">{task.title}</b>
        {task.detail ? (
          <span dir="auto" title={task.detail}>
            {task.detail}
          </span>
        ) : null}
      </p>
      <span className={"ui-arh-step__state flex items-center h-5"}>
        <span
          className={
            "ui-arh-badge inline-flex items-center h-5 px-[7px] py-0 rounded-[10px] text-[12px] font-medium whitespace-nowrap"
          }
          data-state={badge}
        >
          {TASK_STATE[status]}
        </span>
      </span>
      <span
        className={
          "ui-arh-step__time [grid-column:5] [color:var(--ui-shell-muted)] text-right ui-arh-num tabular-nums"
        }
      >
        {task.duration ?? ""}
      </span>
    </div>
  );
}

const STATE: Record<ArhRunState, string> = {
  running: "Running",
  waiting: "Waiting for you",
  done: "Shipped",
  stopped: "Stopped",
};

export type HandoffExplorerScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  /** The workspace in the sidebar */
  workspace?: string;
  /** The run's name and number */
  title?: string;
  runId?: string;
  lanes?: SwimLane[];
  tasks?: ArhTask[];
  /** The run step by step – left out, the sample plays */
  steps?: ArhStep[];
  /** Pin the run to one step instead of playing it */
  step?: number;
  onApprove?: (task: SwimTask) => void;
  onReject?: (task: SwimTask) => void;
  onStop?: () => void;
  /** Gray head, diagram and rows while the run loads */
  loading?: boolean;
  /** The run hasn't started yet */
  empty?: boolean;
};

export function HandoffExplorerScreen({
  workspace = "Tideglass Observatory",
  title = "Close the Pier 4 sampling window",
  runId = "1284",
  lanes = LANES,
  tasks: given = TASKS,
  steps = STEPS,
  step: pinned,
  onApprove,
  onReject,
  onStop,
  loading = false,
  empty = false,
  ...props
}: HandoffExplorerScreenProps) {
  const [at, setAt] = useState(pinned ?? 0);
  const [state, setState] = useState<"live" | "stopped" | "rejected">("live");
  const [toast, showToast] = useToast();
  const diagram = useRef<HTMLDivElement>(null);
  // The log's height: null fills what the diagram leaves; dragging the line above it (or ↑ ↓) sets it
  const [logH, setLogH] = useState<number | null>(null);
  const [resizing, setResizing] = useState(false);
  // Once the line is moved, the diagram learns its room in height – narrowed by the window, it grows back into it
  const [room, setRoom] = useState<number | undefined>();
  // When it pans sideways, keep what's running (or waiting for you) in view – clear of the lane names on the left
  useEffect(() => {
    const sc = diagram.current?.querySelector<HTMLElement>(
      '[data-slot="handoff-swimlanes-scroll"][data-pan]',
    );
    if (!sc) return;
    const nodes = [
      ...sc.querySelectorAll<HTMLElement>(
        '[data-slot="handoff-swimlanes-node"][data-status="active"], [data-slot="handoff-swimlanes-node"][data-status="waiting"]',
      ),
    ];
    if (!nodes.length) return;
    const box = sc.getBoundingClientRect();
    const r = nodes[nodes.length - 1].getBoundingClientRect();
    const left = box.left + 140;
    const delta =
      r.right > box.right - 24 ? r.right - box.right + 48 : r.left < left ? r.left - left - 24 : 0;
    if (delta)
      sc.scrollBy({
        left: delta,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
  }, [at, room, state]);
  useEffect(() => {
    const el = diagram.current;
    if (logH === null || !el) {
      setRoom(undefined);
      return;
    }
    const ro = new ResizeObserver(() => setRoom(Math.max(0, el.clientHeight - 10)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [logH]);
  const log = useRef<HTMLElement>(null);
  const drag = useRef<{ y: number; h: number; s: number } | null>(null);
  const logRange = () => {
    const panel = log.current?.parentElement;
    const max = panel ? panel.getBoundingClientRect().height / (drag.current?.s ?? 1) - 140 : 600;
    return { min: 120, max: Math.max(120, max) };
  };
  const sizeLog = (h: number) => {
    const { min, max } = logRange();
    setLogH(Math.round(Math.min(max, Math.max(min, h))));
  };
  const last = steps.length - 1;
  const s = steps[Math.min(at, last)] ?? { done: [], active: [] };

  // The run plays itself – it holds at an approval until you decide
  useEffect(() => {
    if (
      pinned !== undefined ||
      loading ||
      empty ||
      state !== "live" ||
      at >= last ||
      s.waiting?.length
    )
      return;
    const t = window.setTimeout(() => setAt((n) => n + 1), HOLD[at] || 2400);
    return () => window.clearTimeout(t);
  }, [at, last, pinned, loading, empty, state, s.waiting]);
  useEffect(() => {
    if (pinned !== undefined) setAt(pinned);
  }, [pinned]);

  const run: ArhRunState =
    state !== "live"
      ? "stopped"
      : s.waiting?.length
        ? "waiting"
        : at >= last && !s.active.length
          ? "done"
          : "running";
  const tasks: SwimTask[] = empty
    ? []
    : given.map((t) => {
        const status: SwimStatus =
          state === "rejected" && s.waiting?.includes(t.id)
            ? "failed"
            : s.failed?.includes(t.id)
              ? "failed"
              : s.done.includes(t.id)
                ? "done"
                : s.active.includes(t.id)
                  ? state === "stopped"
                    ? "skipped"
                    : "active"
                  : s.waiting?.includes(t.id)
                    ? "waiting"
                    : "queued";
        return {
          ...t,
          status,
          duration: status === "done" ? (t.duration ?? TIMES[t.id]) : t.duration,
        };
      });
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const colors = laneColors(lanes);
  const laneOf = (id: string) => lanes.find((l) => l.id === id);
  const gate = tasks.find((t) => t.status === "waiting" && t.kind === "gate");

  // Every handoff that has happened or is happening – from the task before to the one that took it
  const handoffs = tasks.flatMap((t, i) => {
    if (t.kind === "start" || t.status === "queued") return [];
    const from = t.after ?? (i > 0 ? [tasks[i - 1].id] : []);
    return from.flatMap((f) => {
      const src = byId.get(f);
      if (!src) return [];
      return [
        {
          id: `${f}-${t.id}`,
          from: src,
          to: t,
          what: (given.find((g) => g.id === f) as ArhTask | undefined)?.output,
          at: (given.find((g) => g.id === t.id) as ArhTask | undefined)?.at,
        },
      ];
    });
  });

  // Newest first – a new handoff comes in at the top
  const order = new Map(handoffs.map((h, i) => [h.id, i]));
  handoffs.sort(
    (a, b) => (b.at ?? "").localeCompare(a.at ?? "") || order.get(b.id)! - order.get(a.id)!,
  );
  const [openRow, setOpenRow] = useState<string | null>(null);
  const askId = loading
    ? undefined
    : handoffs.find((h) => h.to.kind === "gate" && h.to.status === "waiting")?.id;
  const toggleRow = (id: string) => setOpenRow((o) => (o === id ? null : id));
  const uid = useId();

  const approve = () => {
    if (!gate) return;
    onApprove?.(gate);
    setAt((n) => Math.min(last, n + 1));
    showToast(`${gate.title} – approved`);
  };
  const reject = () => {
    if (!gate) return;
    onReject?.(gate);
    setState("rejected");
    showToast(`${gate.title} – rejected, the run stopped`);
  };
  const stop = () => {
    onStop?.();
    setState("stopped");
    showToast("Run stopped");
  };
  const rerun = () => {
    setState("live");
    setAt(0);
    showToast("Run started again");
  };
  /** A row click opens that task's card in the diagram */
  const openTask = (t: SwimTask) => {
    const node = [
      ...(diagram.current?.querySelectorAll<HTMLButtonElement>(
        '[data-slot="handoff-swimlanes-node"]',
      ) ?? []),
    ].find((n) => n.getAttribute("aria-label")?.startsWith(`${t.title} – `));
    if (!node) return;
    node.scrollIntoView({
      block: "nearest",
      inline: "center",
      behavior: "smooth",
    });
    if (node.getAttribute("aria-expanded") !== "true") node.click();
  };

  return (
    <WorkspaceShellScreen
      active="Runs"
      nav={nav}
      groups={[]}
      workspace={workspace}
      workspaceMeta="Pro plan"
      {...props}
    >
      <div
        className={"ui-arh relative flex flex-col gap-2 h-full min-h-0 overflow-y-auto"}
        data-resizing={resizing ? "" : undefined}
      >
        {/* Head: the run, Stop and a menu */}
        <header className={"ui-arh-head grid gap-1 mb-1"}>
          <div className={"ui-arh-titlerow flex items-center gap-2.5 min-w-0 min-h-7"}>
            <h1 dir="auto" title={title}>
              {title}
            </h1>
            {/* The run's state, for screen readers – the eye reads it from the buttons and the flagged row */}
            {!loading && !empty && (
              <span
                className={"ui-arh-sr absolute w-px h-px overflow-hidden whitespace-nowrap"}
                role="status"
              >
                {STATE[run]}
              </span>
            )}
            <span className={"ui-arh-gap flex-1"} />
            {!loading && !empty && (
              <div className={"ui-arh-actions flex flex-none items-center gap-2"}>
                {run === "running" || run === "waiting" ? (
                  <ControlButton
                    type="button"
                    className={
                      "ui-arh-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 px-2.5 py-0 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium whitespace-nowrap [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease,_background-color_140ms_ease]"
                    }
                    onClick={stop}
                  >
                    <Icon icon={StopCircleIcon} size={15} />
                    Stop run
                  </ControlButton>
                ) : (
                  <ControlButton
                    type="button"
                    className={
                      "ui-arh-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 px-2.5 py-0 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium whitespace-nowrap [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease,_background-color_140ms_ease]"
                    }
                    onClick={rerun}
                  >
                    <Icon icon={RepeatIcon} size={15} />
                    Rerun
                  </ControlButton>
                )}
                <Dropdown
                  align="end"
                  items={[
                    {
                      label: "Copy run link",
                      icon: Copy01Icon,
                      onSelect: () => showToast("Link copied"),
                    },
                    {
                      label: "Copy run id",
                      icon: Copy01Icon,
                      onSelect: () => showToast(`run_${runId} copied`),
                    },
                    {
                      label: "Export trace",
                      icon: Download04Icon,
                      onSelect: () => showToast(`run-${runId}.json downloaded`),
                    },
                    {
                      label: "Rerun from the start",
                      icon: RepeatIcon,
                      divider: true,
                      onSelect: rerun,
                    },
                  ]}
                  trigger={({ open, toggle }) => (
                    <ControlButton
                      type="button"
                      className={
                        "ui-arh-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 px-2.5 py-0 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium whitespace-nowrap [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease,_background-color_140ms_ease] ui-arh-btn--icon"
                      }
                      aria-label="More"
                      aria-haspopup="menu"
                      aria-expanded={open}
                      onClick={toggle}
                    >
                      <Icon icon={MoreHorizontalIcon} size={16} />
                    </ControlButton>
                  )}
                />
              </div>
            )}
          </div>
        </header>

        {/* The diagram right on the page, the handoffs docked under it */}
        <div className="ui-arh-panel">
          <div className={"ui-arh-diagram min-w-0"} ref={diagram}>
            {loading ? (
              <Loading label="Loading the handoffs" className={"ui-arh-skel grid gap-0 p-4.5"}>
                {lanes.map((l, i) => (
                  <span key={l.id} className={"ui-arh-skel__lane flex items-center gap-6 h-[60px]"}>
                    <Skeleton width={84} height={12} />
                    <Skeleton
                      width={104}
                      height={30}
                      radius={7}
                      className={`ui-arh-skel__box ui-arh-skel__box--${i % 3}`}
                    />
                  </span>
                ))}
              </Loading>
            ) : empty ? (
              <div className={"ui-arh-emptycard"}>
                <EmptyState
                  bare
                  icon={WorkflowSquare10Icon}
                  title="Nothing handed over yet"
                  text="Once the run starts, every task shows up in the lane of whoever does it, with an arrow each time the work changes hands."
                />
              </div>
            ) : (
              <HandoffSwimlanes
                title="Who does what"
                lanes={lanes}
                tasks={tasks}
                onApprove={approve}
                onReject={reject}
                laneHeight={50}
                fitHeight={room}
              />
            )}
          </div>

          {/* Every handoff as a row */}
          {!empty && (
            <section
              ref={log}
              className="ui-arh-card"
              aria-label="Handoffs"
              data-sized={logH !== null ? "" : undefined}
              style={logH !== null ? ({ "--log-h": `${logH}px` } as CSSProperties) : undefined}
            >
              {/* The line on top: drag it (or ↑ ↓ Home End) to give the log more or less room, a double click resets it */}
              <div
                className={
                  "ui-arh-grip absolute top-[-4px] left-0 right-0 z-3 h-[9px] outline-none"
                }
                role="separator"
                aria-orientation="horizontal"
                aria-label="Resize the handoffs"
                aria-valuenow={Math.round(logH ?? log.current?.offsetHeight ?? 0)}
                aria-valuemin={120}
                tabIndex={0}
                onPointerDown={(e) => {
                  const el = e.currentTarget;
                  if (!log.current) return;
                  el.setPointerCapture(e.pointerId);
                  const sc = el.getBoundingClientRect().width / el.offsetWidth || 1;
                  drag.current = {
                    y: e.clientY,
                    h: log.current.getBoundingClientRect().height / sc,
                    s: sc,
                  };
                  setResizing(true);
                }}
                onPointerMove={(e) => {
                  const d = drag.current;
                  if (d) sizeLog(d.h - (e.clientY - d.y) / d.s);
                }}
                onPointerUp={() => {
                  drag.current = null;
                  setResizing(false);
                }}
                onPointerCancel={() => {
                  drag.current = null;
                  setResizing(false);
                }}
                onDoubleClick={() => setLogH(null)}
                onKeyDown={(e) => {
                  const now = logH ?? log.current?.offsetHeight ?? 200;
                  const step = e.shiftKey ? 64 : 16;
                  if (e.key === "ArrowUp") sizeLog(now + step);
                  else if (e.key === "ArrowDown") sizeLog(now - step);
                  else if (e.key === "Home") sizeLog(logRange().max);
                  else if (e.key === "End") sizeLog(logRange().min);
                  else return;
                  e.preventDefault();
                }}
              />
              <div
                className={"ui-arh-table [padding:2px_20px_8px]"}
                role="table"
                aria-label="Handoffs"
              >
                <div
                  className={
                    "ui-arh-row grid [grid-template-columns:var(--arh-cols)] items-center gap-4 min-h-11 px-2 py-0 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] text-[13px] [color:var(--ui-shell-ink)] cursor-pointer outline-none [transition:background-color_120ms_ease] ui-arh-row--head"
                  }
                  role="row"
                >
                  <span role="columnheader">From</span>
                  <span role="columnheader">To</span>
                  <span role="columnheader">What changed hands</span>
                  <span role="columnheader">State</span>
                  <span role="columnheader" data-num>
                    At
                  </span>
                </div>
                {/* Only the rows scroll – the column heads stay put above them */}
                <div
                  className={"ui-arh-body min-h-0 overflow-y-auto mx-[-6px] my-0 px-1.5 py-0"}
                  role="rowgroup"
                >
                  {loading ? (
                    <Loading label="Loading the handoffs">
                      {[0, 1, 2, 3].map((i) => (
                        <div
                          key={i}
                          className={
                            "ui-arh-row grid [grid-template-columns:var(--arh-cols)] items-center gap-4 min-h-11 px-2 py-0 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] text-[13px] [color:var(--ui-shell-ink)] cursor-pointer outline-none [transition:background-color_120ms_ease]"
                          }
                          data-skel=""
                        >
                          <Skeleton width={84} height={12} />
                          <Skeleton width={84} height={12} />
                          <Skeleton width={120} height={12} />
                          <Skeleton width={64} height={12} />
                          <Skeleton width={52} height={12} />
                        </div>
                      ))}
                    </Loading>
                  ) : (
                    handoffs.map((h) => {
                      const from = laneOf(h.from.lane);
                      const to = laneOf(h.to.lane);
                      const st =
                        h.to.status === "done" || h.to.status === "skipped"
                          ? "done"
                          : h.to.status === "waiting"
                            ? "waiting"
                            : h.to.status === "failed"
                              ? "failed"
                              : "live";
                      const label =
                        h.id === askId
                          ? "Needs you"
                          : {
                              done: "Handed over",
                              waiting: "Waiting for you",
                              failed: h.to.kind === "gate" ? "Rejected" : "Failed",
                              live: "In progress",
                            }[st];
                      // The handoff into an approval that waits for you is flagged, with Approve and Reject right in its row
                      const asks = h.id === askId;
                      const isOpen = openRow === h.id;
                      return (
                        <div
                          key={h.id}
                          className="ui-arh-item"
                          data-open={isOpen ? "" : undefined}
                          data-ask={asks ? "" : undefined}
                        >
                          <div
                            className={
                              "ui-arh-item__in min-h-0 overflow-hidden mx-[-4px] my-0 px-1 py-0"
                            }
                          >
                            <div
                              role="row"
                              tabIndex={0}
                              className={
                                "ui-arh-row grid [grid-template-columns:var(--arh-cols)] items-center gap-4 min-h-11 px-2 py-0 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] text-[13px] [color:var(--ui-shell-ink)] cursor-pointer outline-none [transition:background-color_120ms_ease]"
                              }
                              aria-expanded={isOpen}
                              aria-controls={`${uid}-${h.id}`}
                              aria-label={`${from?.name ?? "?"} to ${to?.name ?? "?"}: ${h.what ?? h.to.title}, ${label}${h.at ? `, ${h.at}` : ""}`}
                              onClick={() => toggleRow(h.id)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  toggleRow(h.id);
                                } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                                  e.preventDefault();
                                  const rows = [
                                    ...(e.currentTarget
                                      .closest(".ui-arh-table")
                                      ?.querySelectorAll<HTMLElement>(".ui-arh-row[tabindex]") ??
                                      []),
                                  ];
                                  rows[
                                    Math.max(
                                      0,
                                      Math.min(
                                        rows.length - 1,
                                        rows.indexOf(e.currentTarget) +
                                          (e.key === "ArrowDown" ? 1 : -1),
                                      ),
                                    )
                                  ]?.focus();
                                }
                              }}
                            >
                              <span role="cell">
                                <Who lane={from} color={colors.get(h.from.lane)} />
                              </span>
                              <span role="cell" className={"ui-arh-to flex items-center gap-2"}>
                                <Icon icon={ArrowRight01Icon} size={12} />
                                <Who
                                  lane={to}
                                  color={colors.get(h.to.lane)}
                                  busy={h.to.status === "active"}
                                />
                              </span>
                              <span
                                role="cell"
                                className={
                                  "ui-arh-what text-left overflow-hidden whitespace-nowrap text-ellipsis"
                                }
                                dir="auto"
                                title={asks ? h.to.title : (h.what ?? h.to.title)}
                              >
                                {asks ? (
                                  <>
                                    <span
                                      className={
                                        "ui-arh-badge inline-flex items-center h-5 px-[7px] py-0 rounded-[10px] text-[12px] font-medium whitespace-nowrap"
                                      }
                                      data-state="waiting"
                                    >
                                      Needs you
                                    </span>
                                    {h.to.title}
                                  </>
                                ) : (
                                  (h.what ?? h.to.title)
                                )}
                              </span>
                              {asks ? (
                                <span
                                  role="cell"
                                  className={"ui-arh-askcell flex justify-end gap-1.5"}
                                  onClick={(e) => e.stopPropagation()}
                                  onKeyDown={(e) => e.stopPropagation()}
                                >
                                  <ControlButton
                                    type="button"
                                    className={
                                      "ui-arh-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 px-2.5 py-0 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium whitespace-nowrap [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease,_background-color_140ms_ease] ui-arh-btn--sm"
                                    }
                                    onClick={reject}
                                    aria-label={`Reject: ${h.to.title}`}
                                  >
                                    <Icon icon={Cancel01Icon} size={14} />
                                    <span className="ui-arh-btn__label">Reject</span>
                                  </ControlButton>
                                  <ControlButton
                                    type="button"
                                    className={
                                      "ui-arh-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 px-2.5 py-0 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium whitespace-nowrap [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease,_background-color_140ms_ease] ui-arh-btn--sm ui-arh-btn--primary"
                                    }
                                    onClick={approve}
                                    aria-label={`Approve: ${h.to.title}`}
                                  >
                                    <Icon icon={CheckmarkCircle02Icon} size={14} />
                                    Approve
                                  </ControlButton>
                                </span>
                              ) : (
                                <>
                                  <span role="cell">
                                    <span
                                      className={
                                        "ui-arh-badge inline-flex items-center h-5 px-[7px] py-0 rounded-[10px] text-[12px] font-medium whitespace-nowrap"
                                      }
                                      data-state={st}
                                    >
                                      {label}
                                    </span>
                                  </span>
                                  <span
                                    role="cell"
                                    data-num
                                    className={"ui-arh-num tabular-nums ui-arh-at"}
                                  >
                                    {h.at ?? "–"}
                                    <Icon icon={ArrowDown01Icon} size={14} />
                                  </span>
                                </>
                              )}
                            </div>

                            {/* What's behind the handoff: the task that gave it and the one that took it */}
                            <div
                              className={"ui-arh-more grid"}
                              id={`${uid}-${h.id}`}
                              role="row"
                              inert={!isOpen}
                            >
                              <div
                                className={"ui-arh-more__clip min-h-0 overflow-hidden"}
                                role="cell"
                              >
                                <div className={"ui-arh-more__body grid gap-0 opacity-0"}>
                                  <Step task={h.from} lane={from} color={colors.get(h.from.lane)} />
                                  <Step task={h.to} lane={to} color={colors.get(h.to.lane)} />
                                  <div
                                    className={
                                      "ui-arh-step relative grid [grid-template-columns:var(--arh-cols)] items-start gap-4 px-2 py-[5px] text-[13px] leading-5 ui-arh-step--foot"
                                    }
                                  >
                                    <ControlButton
                                      type="button"
                                      className={
                                        "ui-arh-link inline-flex flex-none items-center gap-1 h-6 -mr-1.5 px-1.5 py-0 rounded-[5px] text-[12px] font-medium"
                                      }
                                      onClick={() => openTask(h.to)}
                                    >
                                      Show in diagram
                                      <Icon icon={ArrowUpRight01Icon} size={13} />
                                    </ControlButton>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </section>
          )}
        </div>
        {toast}
      </div>
    </WorkspaceShellScreen>
  );
}

export default HandoffExplorerScreen;

/* ---------- Styles ---------- */
