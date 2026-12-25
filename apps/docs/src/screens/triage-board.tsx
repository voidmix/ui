"use client";

import { useWindowKeyDown } from "./internal/accessibility";
import "./triage-board.css";
import { refundBatch, refundRequests, readyRefundTotal } from "./internal/refund-review";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "@voidmix/ui/lib/use-isomorphic-layout-effect";
import AiMagicIcon from "@hugeicons/core-free-icons/AiMagicIcon";
import Analytics01Icon from "@hugeicons/core-free-icons/Analytics01Icon";
import Brain02Icon from "@hugeicons/core-free-icons/Brain02Icon";
import Calendar03Icon from "@hugeicons/core-free-icons/Calendar03Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import CheckListIcon from "@hugeicons/core-free-icons/CheckListIcon";
import FilterIcon from "@hugeicons/core-free-icons/FilterIcon";
import InboxIcon from "@hugeicons/core-free-icons/InboxIcon";
import Layout3ColumnIcon from "@hugeicons/core-free-icons/Layout3ColumnIcon";
import LeftToRightListBulletIcon from "@hugeicons/core-free-icons/LeftToRightListBulletIcon";
import Message01Icon from "@hugeicons/core-free-icons/Message01Icon";
import PlusSignIcon from "@hugeicons/core-free-icons/PlusSignIcon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon";
import Shield01Icon from "@hugeicons/core-free-icons/Shield01Icon";
import Task01Icon from "@hugeicons/core-free-icons/Task01Icon";
import Wrench01Icon from "@hugeicons/core-free-icons/Wrench01Icon";
import {
  WorkspaceShellScreen,
  Dropdown,
  EmptyState,
  Icon,
  Loading,
  Skeleton,
  useToast,
  useWorkArea,
  type WorkspaceShellScreenProps,
  type ShellGroup,
  type ShellNavItem,
} from "./workspace-shell";
import { pixelPattern, WAVE } from "../../../../packages/ui/src/internal/pixel-pattern";
import { createUseNow } from "../../../../packages/ui/src/internal/use-now";
import { isTyping } from "./internal/is-typing";
import { prefersReducedMotion as reduced } from "../../../../packages/ui/src/internal/reduced-motion";

export type BoardTaskStatus = "waiting" | "failed" | "running" | "done" | "stopped";
export type BoardTaskStep = { label: string; time?: string };
export type BoardAgent = { id: string; name: string; color?: string };
export type BoardTask = {
  id: string;
  title: string;

  description?: string;

  agent: string;
  status: BoardTaskStatus;

  startedAt?: number;

  elapsed?: number;

  sources?: number;

  tools?: number;

  steps?: BoardTaskStep[];
};
type Lane = "needs" | "running" | "done";
type View = "board" | "list";

const nav: ShellNavItem[] = [
  { label: "Thread", icon: Message01Icon },
  { label: "Inbox", icon: InboxIcon, count: 2 },
  { label: "Tasks", icon: CheckListIcon },
  { label: "Memory", icon: Brain02Icon },
  { label: "Skills", icon: AiMagicIcon },
];
const groups: ShellGroup[] = [
  {
    label: "Workspace",
    items: [
      { label: "Schedules", icon: Calendar03Icon },
      { label: "Activity", icon: Task01Icon },
      { label: "Usage", icon: Analytics01Icon },
      { label: "Permissions", icon: Shield01Icon },
      { label: "Settings", icon: Settings01Icon },
    ],
  },
];

export const sampleAgents: BoardAgent[] = [
  { id: "billing", name: "Billing reviewer", color: "#0190fe" },
  { id: "dispatch", name: "Dispatch lead", color: "#a651f0" },
  { id: "inventory", name: "Inventory reconciler", color: "#13b3a0" },
  { id: "support", name: "Support coordinator", color: "#d15586" },
];

const MIN = 60_000;
export const makeSampleTasks = (now = Date.now()): BoardTask[] => [
  {
    id: refundBatch.id,
    title: "Review refund draft " + refundBatch.id,
    description: `Two records cleared for $${readyRefundTotal}. ${refundRequests[2].id} is held for Finance.`,
    agent: "billing",
    status: "waiting",
    startedAt: now - 8 * MIN,
    sources: 3,
    tools: 5,
    steps: [
      { label: "Matched each request to its charge", time: "8m ago" },
      { label: "Confirmed the missing item against the packing slip", time: "6m ago" },
      { label: "Separated the request above the approval limit", time: "2m ago" },
      { label: "Waiting for a reviewer to approve the draft", time: "now" },
    ],
  },
  {
    id: "warehouse-rotation",
    title: "Reserve a warehouse loading window",
    description:
      "Dock 4 is occupied during the requested window. Try again with the arrival estimate.",
    agent: "dispatch",
    status: "failed",
    elapsed: 82_000,
    sources: 2,
    tools: 3,
    steps: [
      { label: "Read the carrier arrival estimate", time: "9m ago" },
      { label: "Reservation was declined because Dock 4 is occupied", time: "8m ago" },
    ],
  },
  {
    id: "inventory-count",
    title: "Reconcile the east aisle count",
    description: "Comparing handheld counts with the stock ledger before requesting a recount.",
    agent: "inventory",
    status: "running",
    startedAt: now - 3 * MIN,
    sources: 4,
    tools: 6,
    steps: [
      { label: "Loaded 196 counted items", time: "3m ago" },
      { label: "Reviewing three variances", time: "now" },
    ],
  },
  {
    id: "packaging-damage",
    title: "Prepare a packaging damage brief",
    description: "Group the photos by pallet and identify the orders the carrier needs to inspect.",
    agent: "support",
    status: "running",
    startedAt: now - 2 * MIN,
    sources: 8,
    tools: 4,
    steps: [
      { label: "Collected photos from the dispatch desk", time: "2m ago" },
      { label: "Matching photos to pallet numbers", time: "now" },
    ],
  },
  {
    id: "returns-digest",
    title: "Publish the afternoon returns digest",
    description: "Archived the digest and added the two open cases to the next shift’s handover.",
    agent: "support",
    status: "done",
    elapsed: 3 * MIN + 12_000,
    sources: 3,
    tools: 5,
    steps: [
      { label: "Checked which returns were still open", time: "21m ago" },
      { label: "Filed the digest and linked the shift handover", time: "18m ago" },
    ],
  },
  {
    id: "carrier-labels",
    title: "Verify replacement labels",
    description:
      "Matched the replacement labels to the original orders and saved the verification sheet.",
    agent: "dispatch",
    status: "done",
    elapsed: 4 * MIN + 30_000,
    sources: 2,
    tools: 3,
    steps: [
      { label: "Matched 14 labels against their order references", time: "54m ago" },
      { label: "Saved the verification sheet", time: "50m ago" },
    ],
  },
];

const LANES: { id: Lane; label: string }[] = [
  { id: "needs", label: "Needs you" },
  { id: "running", label: "Running" },
  { id: "done", label: "Done" },
];
const laneOf = (s: BoardTaskStatus): Lane =>
  s === "waiting" || s === "failed" ? "needs" : s === "running" ? "running" : "done";
const STATE: Record<BoardTaskStatus, string> = {
  waiting: "Waiting for you",
  failed: "Failed",
  running: "Running",
  done: "Done in",
  stopped: "Stopped",
};
const live = (s: BoardTaskStatus) => s === "running" || s === "waiting";
const pad = (n: number) => String(n).padStart(2, "0");
const clock = (time: number) => {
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

const EASE = "cubic-bezier(0.32, 0.72, 0.24, 1)";

const useNow = createUseNow(1000);
function Clock({ since, fixed }: { since?: number; fixed: number }) {
  const now = useNow(since !== undefined);
  return <>{clock(since !== undefined ? now - since : fixed)}</>;
}

function AgentMark({ id, color, busy }: { id: string; color?: string; busy?: boolean }) {
  return (
    <span
      className={"ui-aib-agent grid flex-none gap-[1.5px] w-4 h-4"}
      data-busy={busy || undefined}
      style={color ? ({ "--aib-mark": color } as CSSProperties) : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i key={i} data-on={on ? "" : undefined} style={{ animationDelay: `${WAVE[i]}ms` }} />
      ))}
    </span>
  );
}

function StateMark({ status }: { status: BoardTaskStatus }) {
  return (
    <svg
      className={"ui-aib-state flex-none w-[13px] h-[13px]"}
      data-status={status}
      viewBox="0 0 14 14"
      aria-hidden="true"
    >
      {status === "running" && (
        <>
          <circle
            cx="7"
            cy="7"
            r="5"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.25"
            strokeWidth="1.6"
          />
          <path
            d="M7 2a5 5 0 0 1 5 5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </>
      )}
      {status === "waiting" && (
        <path
          d="M7 2.2 12.4 11.4H1.6Z"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      )}
      {status === "done" && (
        <>
          <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="7" cy="7" r="2.6" fill="currentColor" />
        </>
      )}
      {status === "failed" && (
        <>
          <circle cx="7" cy="7" r="5.4" fill="currentColor" />
          <path
            d="M7 4.3v3.1M7 9.6v.1"
            stroke="var(--ui-shell-card)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      )}
      {status === "stopped" && (
        <>
          <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M4.8 7h4.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

const LaneMark = ({ lane }: { lane: Lane }) => (
  <StateMark status={lane === "needs" ? "waiting" : lane === "running" ? "running" : "done"} />
);

export type TriageBoardScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  workspace?: string;

  tasks?: BoardTask[];
  agents?: BoardAgent[];
  defaultView?: View;

  defaultOpen?: string | null;
  onApprove?: (task: BoardTask) => void;
  onReject?: (task: BoardTask) => void;
  onRetry?: (task: BoardTask) => void;

  onOpen?: (task: BoardTask) => void;

  onCreate?: (task: BoardTask) => void;

  loading?: boolean;

  empty?: boolean;
};

export function TriageBoardScreen({
  workspace = refundBatch.workspace,
  tasks: tasksProp,
  agents = sampleAgents,
  defaultView = "board",
  defaultOpen = refundBatch.id,
  onApprove,
  onReject,
  onRetry,
  onOpen,
  onCreate,
  loading,
  empty: emptyProp,
  onNavigate,
  ...props
}: TriageBoardScreenProps) {
  const empty = !!emptyProp && !loading;

  const [sample] = useState(() => makeSampleTasks());
  const tasks = tasksProp ?? sample;
  const [items, setItems] = useState(() => (empty ? [] : tasks));
  useEffect(() => setItems(empty ? [] : tasks), [tasks, empty]);
  const [view, setView] = useState<View>(defaultView);
  const [opened, setOpened] = useState<string | null>(defaultOpen);
  const [scope, setScope] = useState<"all" | Lane>("all");
  const [hidden, setHidden] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [toast, showToast] = useToast();
  const root = useRef<HTMLDivElement>(null);
  const agentOf = (id: string) => agents.find((a) => a.id === id) ?? { id, name: id };

  const shownTasks = items.filter((t) => !hidden.includes(t.agent));

  const [placed, setPlaced] = useState<Record<string, Lane>>(() =>
    Object.fromEntries(items.map((t) => [t.id, laneOf(t.status)])),
  );
  const laneKey = items.map((t) => `${t.id}:${laneOf(t.status)}`).join("|");
  useEffect(() => {
    if (!items.some((t) => placed[t.id] !== laneOf(t.status))) return;
    const timer = window.setTimeout(
      () => setPlaced(Object.fromEntries(items.map((t) => [t.id, laneOf(t.status)]))),
      reduced() || !Object.keys(placed).length ? 0 : 900,
    );
    return () => window.clearTimeout(timer);
  }, [laneKey]);
  const laneFor = (t: BoardTask) => placed[t.id] ?? laneOf(t.status);

  const cards = useRef(new Map<string, HTMLElement>());
  const before = useRef(new Map<string, DOMRect>());
  const placedKey = JSON.stringify(placed) + view + scope + hidden.join();
  const lastKey = useRef(placedKey);
  if (root.current && lastKey.current !== placedKey)
    before.current = new Map(
      [...cards.current].map(([id, el]) => [id, el.getBoundingClientRect()]),
    );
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

  const change = (task: BoardTask, next: Partial<BoardTask>, step: string) =>
    setItems((l) =>
      l.map((t) =>
        t.id === task.id
          ? { ...t, ...next, steps: [...(t.steps ?? []), { label: step, time: "now" }] }
          : t,
      ),
    );
  const approve = (t: BoardTask) => {
    change(t, { status: "running", startedAt: Date.now() }, "You approved – continuing");
    showToast(`Approved “${t.title}”`);
    onApprove?.(t);
  };
  const reject = (t: BoardTask) => {
    change(
      t,
      { status: "stopped", elapsed: t.startedAt ? Date.now() - t.startedAt : t.elapsed },
      "You rejected it – stopped",
    );
    showToast(`Stopped “${t.title}”`);
    onReject?.(t);
  };
  const retry = (t: BoardTask) => {
    change(t, { status: "running", startedAt: Date.now(), elapsed: undefined }, "Retrying");
    onRetry?.(t);
  };
  const create = (title: string, agent: string) => {
    const t: BoardTask = {
      id: `t${Date.now()}`,
      title,
      agent,
      status: "running",
      startedAt: Date.now(),
      sources: 0,
      tools: 0,
      steps: [{ label: "Planning the work", time: "now" }],
      description: "Just started – reading what it needs.",
    };
    setItems((l) => [t, ...l]);
    setCreating(false);
    setScope("all");
    showToast(`${agentOf(agent).name} started “${title}”`);
    onCreate?.(t);
  };

  const targets = () => [...(root.current?.querySelectorAll<HTMLElement>("[data-task]") ?? [])];
  const step = (dir: number) => {
    const l = targets();
    if (!l.length) return;
    const i = l.indexOf(getActiveElement() as HTMLElement);
    (i < 0 ? l[0] : l[Math.min(l.length - 1, Math.max(0, i + dir))])?.focus();
  };
  const onKey = (e: globalThis.KeyboardEvent) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const t = getActiveElement();
    if (
      (t && t !== document.body && !root.current?.contains(t)) ||
      isTyping(t) ||
      document.querySelector(".ui-aib-modal, .ui-as-popover")
    )
      return;
    const k = e.key.toLowerCase();
    if (k === "j" || k === "k") {
      e.preventDefault();
      step(k === "j" ? 1 : -1);
    }
  };
  useWindowKeyDown(onKey);
  const arrowPick = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const l = [...e.currentTarget.querySelectorAll<HTMLElement>("button")];
    const i = l.indexOf(getActiveElement() as HTMLElement);
    const next = l[(i + (e.key === "ArrowRight" ? 1 : l.length - 1)) % l.length];
    e.preventDefault();
    next?.focus();
    next?.click();
  };

  const ref = (id: string) => (el: HTMLElement | null) => {
    if (el) cards.current.set(id, el);
    else cards.current.delete(id);
  };
  const foot = (t: BoardTask) => {
    const since = live(t.status) ? (t.startedAt ?? Date.now()) : undefined;
    const timed = t.status !== "failed" && (t.status !== "done" || t.elapsed !== undefined);
    return (
      <span
        className={"ui-aib-foot flex items-center justify-between gap-2.5 min-h-6 text-[12.5px]"}
      >
        <span
          className={
            "ui-aib-foot__state inline-flex items-center gap-[7px] min-w-0 whitespace-nowrap"
          }
        >
          <StateMark status={t.status} />
          <span className={"ui-aib-foot__word min-w-[2.6em] overflow-hidden text-ellipsis"}>
            {t.status === "done" && !timed
              ? "Done"
              : t.status === "waiting"
                ? "Waiting"
                : STATE[t.status]}
          </span>
          {timed && (
            <span className={"ui-aib-num tabular-nums ui-aib-foot__time"}>
              {live(t.status) && <span className="ui-aib-foot__dot">· </span>}
              <Clock since={since} fixed={t.elapsed ?? 0} />
            </span>
          )}
        </span>
        <span
          className={
            "ui-aib-counts inline-flex flex-none items-center ml-auto text-[12px] tabular-nums"
          }
        >
          {t.sources !== undefined && (
            <span title={`Sources read: ${exact.format(t.sources)}`}>
              <Icon icon={Search01Icon} size={12} />
              {compact.format(t.sources)}
            </span>
          )}
          {t.tools !== undefined && (
            <span title={`Tool calls: ${exact.format(t.tools)}`}>
              <Icon icon={Wrench01Icon} size={12} />
              {compact.format(t.tools)}
            </span>
          )}
        </span>
      </span>
    );
  };
  const show = (id: string) => {
    setOpened(id);
    ws.show("task");
  };
  const card = (t: BoardTask, i: number) => {
    const a = agentOf(t.agent);
    const open = opened === t.id;
    return (
      <li
        key={t.id}
        ref={ref(t.id)}
        className={
          "ui-aib-card flex-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [transition:box-shadow_160ms_ease] ui-as-rise"
        }
        style={{ "--i": i } as CSSProperties}
        data-status={t.status}
      >
        <button
          type="button"
          className={"ui-aib-card__main flex flex-col gap-1.5 w-full text-left"}
          data-task={t.id}
          aria-current={open || undefined}
          aria-label={`${t.title} – ${t.status === "done" ? "Done" : STATE[t.status]}, ${a.name}`}
          onClick={() => show(t.id)}
        >
          <b
            className={
              "ui-aib-card__title flex items-center gap-2 min-w-0 min-h-5 text-[13px] font-medium leading-5"
            }
          >
            <AgentMark id={a.id} color={a.color} busy={t.status === "running"} />
            <span dir="auto" title={t.title}>
              {t.title}
            </span>
          </b>
          <span
            className={"ui-aib-card__text h-[38px] ml-6 text-[12.5px] leading-[19px]"}
            dir="auto"
            data-empty={!t.description || undefined}
          >
            {t.description || "No description"}
          </span>
          {foot(t)}
        </button>
      </li>
    );
  };
  const row = (t: BoardTask, i: number) => {
    const a = agentOf(t.agent);
    const open = opened === t.id;
    return (
      <li
        key={t.id}
        ref={ref(t.id)}
        className={
          "ui-aib-row [border-radius:calc(var(--ui-radius-sm,_5px)_+_5px)] [transition:background-color_120ms_ease] ui-as-rise"
        }
        style={{ "--i": i } as CSSProperties}
        data-status={t.status}
      >
        <button
          type="button"
          className={
            "ui-aib-row__main flex items-center gap-3 w-full h-[42px] text-[13px] text-left"
          }
          data-task={t.id}
          aria-current={open || undefined}
          aria-label={`${t.title} – ${t.status === "done" ? "Done" : STATE[t.status]}, ${a.name}`}
          onClick={() => show(t.id)}
        >
          <AgentMark id={a.id} color={a.color} busy={t.status === "running"} />
          <b
            className={
              "ui-aib-row__title flex-none max-w-[34%] overflow-hidden font-medium whitespace-nowrap text-ellipsis"
            }
            dir="auto"
            title={t.title}
          >
            {t.title}
          </b>
          <span
            className={
              "ui-aib-row__text flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
            }
            dir="auto"
          >
            {t.description}
          </span>
          <span className={"ui-aib-row__end flex-none w-[290px] ml-auto"}>{foot(t)}</span>
        </button>
      </li>
    );
  };

  const task = loading ? undefined : items.find((t) => t.id === opened);
  const ws = useWorkArea({
    tabs: [
      {
        id: "task",
        title: loading ? "Loading" : task ? task.title : "Task",
        icon: InboxIcon,
        content: loading ? (
          <PanelSkeleton />
        ) : task ? (
          <TaskPanel
            key={task.id}
            task={task}
            agent={agentOf(task.agent)}
            onApprove={() => approve(task)}
            onReject={() => reject(task)}
            onRetry={() => retry(task)}
            onOpen={onOpen && (() => onOpen(task))}
          />
        ) : (
          <div
            className={
              "ui-aib-panel flex flex-col gap-6 [padding:8px_8px_24px] ui-aib-panel--empty"
            }
          >
            <EmptyState
              bare
              title="Nothing open"
              text="Pick a task to see what the agent did and what it needs from you."
            />
          </div>
        ),
      },
    ],
    defaultTabs: ["task"],
    newTab: false,
  });

  const lanes = LANES.filter((l) => scope === "all" || scope === l.id);
  const inLane = (lane: Lane) => shownTasks.filter((t) => laneFor(t) === lane);
  const count = (lane: Lane) => shownTasks.filter((t) => laneOf(t.status) === lane).length;
  const needs = count("needs");

  return (
    <WorkspaceShellScreen
      active="Inbox"
      nav={nav.map((n) =>
        n.label === "Inbox" ? { ...n, count: loading ? undefined : needs || undefined } : n,
      )}
      groups={groups}
      workspace={workspace}
      workspaceMeta="Pro · Personal"
      sideCards={false}
      workArea={ws}
      panelTitle="Task"
      panelWidth={{ default: 360, min: 300, max: 520 }}
      onNavigate={onNavigate}
      {...props}
    >
      <div ref={root} className={"ui-aib relative flex flex-col h-full min-h-0"} data-view={view}>
        <div
          className={"ui-aib__toolbar flex flex-none items-center justify-between gap-3 box-border"}
        >
          <span
            className={"ui-aib__scopes flex gap-1 min-w-0 overflow-x-auto m-[-2px] p-0.5"}
            role="tablist"
            aria-label="Tasks"
            onKeyDown={arrowPick}
          >
            {(["all", "needs", "running", "done"] as const).map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={scope === id}
                tabIndex={scope === id ? 0 : -1}
                onClick={() => setScope(id)}
              >
                {id === "all" ? "All tasks" : LANES.find((l) => l.id === id)!.label}
                {!loading && (
                  <span className={"ui-aib-num tabular-nums"}>
                    {id === "all" ? shownTasks.length : count(id)}
                  </span>
                )}
              </button>
            ))}
          </span>
          <span className={"ui-aib__tools flex flex-none items-center gap-1"}>
            <Dropdown
              align="end"
              title="Show agents"
              className="ui-aib__menu"
              items={agents.map((a) => ({
                label: a.name,
                logo: <AgentMark id={a.id} color={a.color} />,
                checked: !hidden.includes(a.id),
                onSelect: () =>
                  setHidden((h) => (h.includes(a.id) ? h.filter((x) => x !== a.id) : [...h, a.id])),
              }))}
              trigger={({ open, toggle: t }) => (
                <button
                  type="button"
                  className={"ui-aib__tool inline-flex items-center gap-1.5 h-7 text-[13px]"}
                  aria-expanded={open}
                  data-active={hidden.length > 0 || undefined}
                  onClick={t}
                >
                  <Icon icon={FilterIcon} size={15} />
                  <span className="ui-aib__tool-label">Agents</span>
                  {hidden.length > 0 && (
                    <span
                      className={
                        "ui-aib__badge grid place-items-center min-w-4 h-4 rounded-full text-[11px]"
                      }
                    >
                      {agents.length - hidden.length}
                    </span>
                  )}
                </button>
              )}
            />
            <span
              className={"ui-aib__views inline-flex gap-0.5 mr-1"}
              role="radiogroup"
              aria-label="View"
              onKeyDown={arrowPick}
            >
              {(["board", "list"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={view === v}
                  aria-label={v === "board" ? "Board" : "List"}
                  data-tip={v === "board" ? "Board" : "List"}
                  tabIndex={view === v ? 0 : -1}
                  onClick={() => setView(v)}
                >
                  <Icon
                    icon={v === "board" ? Layout3ColumnIcon : LeftToRightListBulletIcon}
                    size={15}
                  />
                </button>
              ))}
            </span>
            <button
              type="button"
              className={
                "ui-aib__new inline-flex flex-none items-center gap-1.5 h-7 text-[13px] font-medium whitespace-nowrap"
              }
              onClick={() => setCreating(true)}
            >
              <Icon icon={PlusSignIcon} size={14} />
              <span>New task</span>
            </button>
          </span>
        </div>

        {!loading && items.length === 0 ? (
          <div className={"ui-aib__none flex min-h-0"}>
            <EmptyState
              icon={InboxIcon}
              title="No tasks yet"
              text="When your agents work in the background, their tasks show up here – and what needs you comes first."
              action={
                <button
                  type="button"
                  className={
                    "ui-aib-btn inline-flex items-center gap-1.5 h-7 py-0 px-3 [border-radius:calc(var(--ui-radius,_7px)_+_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[12.5px] font-medium [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease,_opacity_140ms_ease]"
                  }
                  onClick={() => setCreating(true)}
                >
                  <Icon icon={PlusSignIcon} size={14} />
                  New task
                </button>
              }
            />
          </div>
        ) : view === "board" ? (
          <div
            className={"ui-aib__board flex flex-1 items-start gap-2.5 min-h-0 overflow-auto"}
            key="board"
          >
            {lanes.map((lane, li) => {
              const list = inLane(lane.id);
              return (
                <section
                  key={lane.id}
                  className={
                    "ui-aib-col flex max-w-[320px] min-w-0 [padding:4px_4px_6px] [border-radius:calc(var(--ui-radius-lg,_10px)_+_4px)] [background:var(--frame)] ui-as-rise"
                  }
                  style={{ "--i": li } as CSSProperties}
                  aria-label={lane.label}
                >
                  <header className={"ui-aib-col__head grid items-center h-9"}>
                    <LaneMark lane={lane.id} />
                    <span
                      className={
                        "ui-aib-col__label overflow-hidden text-[11px] font-medium text-center uppercase whitespace-nowrap text-ellipsis"
                      }
                    >
                      {lane.label}
                    </span>
                    {!loading && (
                      <span
                        className={
                          "ui-aib-col__count [justify-self:end] min-w-5 [padding:0_5px] [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] [background:var(--ui-shell-chip)] text-[11.5px] leading-[18px] text-center [color:var(--ui-shell-muted)] ui-aib-num tabular-nums"
                        }
                      >
                        {list.length > 999 ? "999+" : list.length}
                      </span>
                    )}
                  </header>
                  {loading ? (
                    <Loading
                      label={`Loading ${lane.label}`}
                      className={"ui-aib-col__cards flex flex-col gap-1.5"}
                    >
                      {[0, 1, 2].slice(0, 3 - li).map((i) => (
                        <div
                          key={i}
                          className={
                            "ui-aib-card flex-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [transition:box-shadow_160ms_ease] ui-aib-card--skel"
                          }
                          data-skel=""
                        >
                          <div
                            className={"ui-aib-card__main flex flex-col gap-1.5 w-full text-left"}
                          >
                            <span
                              className={
                                "ui-aib-card__title flex items-center gap-2 min-w-0 min-h-5 text-[13px] font-medium leading-5"
                              }
                            >
                              <Skeleton width={16} height={16} radius={4} />
                              <Skeleton width={[140, 110, 160][i]} height={10} />
                            </span>
                            <span
                              className={
                                "ui-aib-card__text h-[38px] ml-6 text-[12.5px] leading-[19px]"
                              }
                            >
                              <Skeleton width="92%" height={9} />
                              <Skeleton width="64%" height={9} />
                            </span>
                            <span
                              className={
                                "ui-aib-foot flex items-center justify-between gap-2.5 min-h-6 text-[12.5px]"
                              }
                            >
                              <Skeleton width={96} height={8} />
                              <Skeleton width={48} height={8} />
                            </span>
                          </div>
                        </div>
                      ))}
                    </Loading>
                  ) : (
                    <ul className={"ui-aib-col__cards flex flex-col gap-1.5"}>
                      {list.length === 0 && (
                        <li className={"ui-aib-col__empty text-[12.5px]"}>
                          {lane.id === "needs" ? "Nothing needs you" : "Nothing here"}
                        </li>
                      )}
                      {list.map(card)}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        ) : (
          <div className={"ui-aib__list flex-1 min-h-0 overflow-auto"} key="list">
            {lanes.map((lane) => {
              const list = inLane(lane.id);
              return (
                <section
                  key={lane.id}
                  className={"ui-aib-group flex flex-col gap-0.5"}
                  aria-label={lane.label}
                >
                  <header
                    className={
                      "ui-aib-group__head sticky top-0 z-1 flex items-center gap-2 h-[34px] mb-1 text-[12.5px] font-medium"
                    }
                  >
                    <LaneMark lane={lane.id} />
                    <span>{lane.label}</span>
                    {!loading && (
                      <span
                        className={
                          "ui-aib-col__count [justify-self:end] min-w-5 [padding:0_5px] [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] [background:var(--ui-shell-chip)] text-[11.5px] leading-[18px] text-center [color:var(--ui-shell-muted)] ui-aib-num tabular-nums"
                        }
                      >
                        {list.length}
                      </span>
                    )}
                  </header>
                  {loading ? (
                    <Loading
                      label={`Loading ${lane.label}`}
                      className={"ui-aib-rows flex flex-col gap-0.5"}
                    >
                      {[0, 1].map((i) => (
                        <div
                          key={i}
                          className={
                            "ui-aib-row [border-radius:calc(var(--ui-radius-sm,_5px)_+_5px)] [transition:background-color_120ms_ease]"
                          }
                          data-skel=""
                        >
                          <div
                            className={
                              "ui-aib-row__main flex items-center gap-3 w-full h-[42px] text-[13px] text-left"
                            }
                          >
                            <Skeleton width={16} height={16} radius={4} />
                            <Skeleton width={[160, 120][i]} height={10} />
                            <span
                              className={
                                "ui-aib-row__text flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                              }
                            >
                              <Skeleton width="70%" height={9} />
                            </span>
                          </div>
                        </div>
                      ))}
                    </Loading>
                  ) : (
                    <ul className={"ui-aib-rows flex flex-col gap-0.5"}>
                      {list.length === 0 && (
                        <li className={"ui-aib-col__empty text-[12.5px]"}>
                          {lane.id === "needs" ? "Nothing needs you" : "Nothing here"}
                        </li>
                      )}
                      {list.map(row)}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        )}
        <span
          className={"ui-aib-sr absolute w-px h-px overflow-hidden whitespace-nowrap"}
          aria-live="polite"
        >
          {loading
            ? ""
            : `${needs} ${needs === 1 ? "needs" : "need"} you, ${count("running")} running`}
        </span>
      </div>
      {creating &&
        root.current?.closest(".ui-as-app") &&
        createPortal(
          <NewTask agents={agents} onCreate={create} onClose={() => setCreating(false)} />,
          root.current.closest(".ui-as-app") as Element,
        )}
      {toast}
    </WorkspaceShellScreen>
  );
}

function TaskPanel({
  task: t,
  agent: a,
  onApprove,
  onReject,
  onRetry,
  onOpen,
}: {
  task: BoardTask;
  agent: BoardAgent;
  onApprove: () => void;
  onReject: () => void;
  onRetry: () => void;
  onOpen?: () => void;
}) {
  const steps = t.steps ?? [];
  const since = live(t.status) ? (t.startedAt ?? Date.now()) : undefined;
  const timed = t.status !== "failed" && (t.status !== "done" || t.elapsed !== undefined);
  const actions =
    t.status === "waiting" ? (
      <>
        <button
          type="button"
          className={
            "ui-aib-btn inline-flex items-center gap-1.5 h-7 py-0 px-3 [border-radius:calc(var(--ui-radius,_7px)_+_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[12.5px] font-medium [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease,_opacity_140ms_ease] ui-aib-btn--primary"
          }
          onClick={onApprove}
        >
          Approve
        </button>
        <button
          type="button"
          className={
            "ui-aib-btn inline-flex items-center gap-1.5 h-7 py-0 px-3 [border-radius:calc(var(--ui-radius,_7px)_+_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[12.5px] font-medium [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease,_opacity_140ms_ease]"
          }
          onClick={onReject}
        >
          Reject
        </button>
      </>
    ) : t.status === "failed" ? (
      <button
        type="button"
        className={
          "ui-aib-btn inline-flex items-center gap-1.5 h-7 py-0 px-3 [border-radius:calc(var(--ui-radius,_7px)_+_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[12.5px] font-medium [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease,_opacity_140ms_ease] ui-aib-btn--primary"
        }
        onClick={onRetry}
      >
        Retry
      </button>
    ) : (t.status === "running" || t.status === "done") && onOpen ? (
      <button
        type="button"
        className={
          "ui-aib-btn inline-flex items-center gap-1.5 h-7 py-0 px-3 [border-radius:calc(var(--ui-radius,_7px)_+_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[12.5px] font-medium [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease,_opacity_140ms_ease]"
        }
        onClick={onOpen}
      >
        Open
      </button>
    ) : null;
  return (
    <div className={"ui-aib-panel flex flex-col gap-6 [padding:8px_8px_24px]"} aria-label={t.title}>
      <div className={"ui-aib-panel__head grid gap-2"}>
        <h2
          className={"ui-aib-panel__title m-0 text-[15px] font-medium leading-[22px] wrap-anywhere"}
          dir="auto"
        >
          {t.title}
        </h2>
        {t.description && (
          <p className={"ui-aib-panel__desc m-0 text-[13px] leading-5 wrap-anywhere"} dir="auto">
            {t.description}
          </p>
        )}
        {actions && (
          <div className={"ui-aib-panel__acts flex flex-wrap gap-2 mt-1.5"}>{actions}</div>
        )}
      </div>

      <dl className={"ui-aib-props grid items-center gap-y-2.5 m-0 text-[13px]"}>
        <dt>Status</dt>
        <dd>
          <StateMark status={t.status} />
          <span>{t.status === "done" && !timed ? "Done" : STATE[t.status]}</span>
          {timed && (
            <span className={"ui-aib-num tabular-nums ui-aib-faint [color:var(--ui-shell-faint)]"}>
              <Clock since={since} fixed={t.elapsed ?? 0} />
            </span>
          )}
        </dd>
        <dt>Agent</dt>
        <dd>
          <AgentMark id={a.id} color={a.color} busy={t.status === "running"} />
          <span dir="auto">{a.name}</span>
        </dd>
        {t.sources !== undefined && (
          <>
            <dt>Sources</dt>
            <dd className={"ui-aib-num tabular-nums"}>
              <Icon icon={Search01Icon} size={13} />
              {exact.format(t.sources)} read
            </dd>
          </>
        )}
        {t.tools !== undefined && (
          <>
            <dt>Tools</dt>
            <dd className={"ui-aib-num tabular-nums"}>
              <Icon icon={Wrench01Icon} size={13} />
              {exact.format(t.tools)} {t.tools === 1 ? "call" : "calls"}
            </dd>
          </>
        )}
      </dl>

      <section className={"ui-aib-panel__section grid gap-3"} aria-label="What it did">
        <h3 className={"ui-aib-panel__label flex gap-1.5 m-0 text-[12px] font-medium leading-4"}>
          What it did <span className={"ui-aib-num tabular-nums"}>{steps.length}</span>
        </h3>
        {steps.length ? (
          <ol className={"ui-aib-steps relative grid gap-1.5"}>
            {steps.map((s, i) => (
              <li key={i} data-last={i === steps.length - 1 || undefined}>
                <span dir="auto">{s.label}</span>
                {s.time && <time>{s.time}</time>}
              </li>
            ))}
          </ol>
        ) : (
          <p className={"ui-aib-faint [color:var(--ui-shell-faint)]"}>No steps yet</p>
        )}
      </section>
    </div>
  );
}

function PanelSkeleton() {
  return (
    <Loading
      label="Loading the task"
      className={"ui-aib-panel flex flex-col gap-6 [padding:8px_8px_24px] ui-aib-panel--skel"}
    >
      <div className={"ui-aib-panel__head grid gap-2"}>
        <span className={"ui-aib-skel flex items-center h-5"} style={{ height: 22 }}>
          <Skeleton width="62%" height={12} />
        </span>
        <span className={"ui-aib-skel flex items-center h-5"}>
          <Skeleton width="94%" height={9} />
        </span>
        <span className={"ui-aib-skel flex items-center h-5"}>
          <Skeleton width="58%" height={9} />
        </span>
        <div className={"ui-aib-panel__acts flex flex-wrap gap-2 mt-1.5"}>
          <Skeleton width={84} height={28} radius={8} />
          <Skeleton width={70} height={28} radius={8} />
        </div>
      </div>
      <dl className={"ui-aib-props grid items-center gap-y-2.5 m-0 text-[13px]"}>
        {[96, 80, 56, 64].map((w, i) => (
          <div key={i} className={"ui-aib-props__skel contents"}>
            <Skeleton width={44} height={9} />
            <Skeleton width={w} height={9} />
          </div>
        ))}
      </dl>
      <section className={"ui-aib-panel__section grid gap-3"}>
        <span className={"ui-aib-skel flex items-center h-5"} style={{ height: 16 }}>
          <Skeleton width={72} height={8} />
        </span>
        <div className={"ui-aib-steps relative grid gap-1.5 ui-aib-steps--skel"}>
          {[78, 64, 70, 52].map((w, i) => (
            <span key={i} className={"ui-aib-skel flex items-center h-5"}>
              <Skeleton width={`${w}%`} height={9} />
            </span>
          ))}
        </div>
      </section>
    </Loading>
  );
}

function NewTask({
  agents,
  onCreate,
  onClose,
}: {
  agents: BoardAgent[];
  onCreate: (title: string, agent: string) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState("");
  const [agent, setAgent] = useState(agents[0]?.id ?? "");
  const opener = useRef(getActiveElement() as HTMLElement | null);
  const close = () => {
    onClose();
    opener.current?.focus();
  };
  const submit = () => title.trim() && agent && onCreate(title.trim(), agent);
  return (
    <div
      className={
        "ui-aib-modal absolute inset-0 z-70 flex items-center justify-center py-6 px-4 [background:rgba(0,_0,_0,_0.16)] [animation:ui-aib-fade_180ms_ease_both]"
      }
      onPointerDown={(e) => e.target === e.currentTarget && close()}
    >
      <div
        className={"ui-aib-modal__box flex flex-col w-full max-w-[480px] max-h-full overflow-auto"}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ui-aib-new-title"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            return close();
          }
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            return submit();
          }
          if (e.key !== "Tab") return;
          const l = [
            ...e.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), textarea"),
          ];
          if (e.shiftKey && getActiveElement() === l[0])
            (e.preventDefault(), l[l.length - 1]?.focus());
          else if (!e.shiftKey && getActiveElement() === l[l.length - 1])
            (e.preventDefault(), l[0]?.focus());
        }}
      >
        <header className={"ui-aib-modal__head flex items-start gap-2"}>
          <span className={"ui-aib-modal__heading grid flex-1 min-w-0"}>
            <b id="ui-aib-new-title">New task</b>
            <small>It runs in the background and shows up in Running</small>
          </span>
          <button
            type="button"
            className={"ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px]"}
            aria-label="Close"
            onClick={close}
          >
            <Icon icon={Cancel01Icon} size={15} />
          </button>
        </header>
        <div className={"ui-aib-modal__body grid gap-4"}>
          <label className={"ui-aib-field grid gap-1.5"}>
            <span>What should it do?</span>
            <textarea
              autoFocus
              rows={3}
              value={title}
              placeholder="e.g. Find every customer who hasn't logged in for 30 days"
              dir="auto"
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <div className={"ui-aib-field grid gap-1.5"}>
            <span id="ui-aib-new-agent">Agent</span>
            <div
              className={"ui-aib-pick flex flex-wrap gap-1.5"}
              role="radiogroup"
              aria-labelledby="ui-aib-new-agent"
            >
              {agents.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  role="radio"
                  aria-checked={agent === a.id}
                  onClick={() => setAgent(a.id)}
                >
                  <AgentMark id={a.id} color={a.color} />
                  {a.name}
                </button>
              ))}
            </div>
          </div>
        </div>
        <footer className={"ui-aib-modal__foot flex justify-end gap-2"}>
          <button
            type="button"
            className={"ui-aib-modal__cancel h-8 rounded-[8px] text-[13px]"}
            onClick={close}
          >
            Cancel
          </button>
          <button
            type="button"
            className={
              "ui-aib__new inline-flex flex-none items-center gap-1.5 h-7 text-[13px] font-medium whitespace-nowrap"
            }
            disabled={!title.trim()}
            onClick={submit}
          >
            Start task
          </button>
        </footer>
      </div>
    </div>
  );
}
