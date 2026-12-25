"use client";

import { useWindowKeyDown, useAnnouncement } from "./internal/accessibility";
import { agoLong, ago } from "./internal/format";
import { fileSource } from "./internal/app-shell-support";
import "./workspace-tasks.css";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import Alert02Icon from "@hugeicons/core-free-icons/Alert02Icon";
import Add01Icon from "@hugeicons/core-free-icons/Add01Icon";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Brain02Icon from "@hugeicons/core-free-icons/Brain02Icon";
import CheckListIcon from "@hugeicons/core-free-icons/CheckListIcon";
import File02Icon from "@hugeicons/core-free-icons/File02Icon";
import Folder01Icon from "@hugeicons/core-free-icons/Folder01Icon";
import InboxIcon from "@hugeicons/core-free-icons/InboxIcon";
import Message01Icon from "@hugeicons/core-free-icons/Message01Icon";
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import {
  WorkspaceShellScreen,
  ArtifactChips,
  Dropdown,
  EmptyState,
  Icon,
  Loading,
  Skeleton,
  rove,
  useToast,
  useWorkArea,
  type WorkspaceShellScreenProps,
  type ShellArtifact,
  type ShellGroup,
  type ShellNavItem,
  type WorkspaceSource,
} from "./workspace-shell";
import { isTyping } from "./internal/is-typing";
import { refundBatch, refundRequests, readyRefundTotal } from "./internal/refund-review";

export type TaskStep = { label: string; done?: boolean };

export type TaskAsk = {
  id: string;
  question: string;

  kind?: "decision" | "pick" | "approval" | "question";
};

export type TaskDecision = { question: string; answer: string; at: number };
export type AgentTask = {
  id: string;
  title: string;

  project: string;

  status?: "planning" | "running" | "paused";

  statusText?: string;

  steps?: TaskStep[];

  artifacts?: string[];

  asks?: TaskAsk[];

  needs?: number;

  updatedAt: number;

  done?: boolean;

  goal?: string;

  started?: string;

  history?: string[];

  decided?: TaskDecision[];
};
export type TasksTab = "active" | "done";
export type TaskArtifact = ShellArtifact;

const minutesAgo = (m: number) => Date.now() - m * 60_000;

const nav = (needs: number): ShellNavItem[] => [
  { label: "Thread", icon: Message01Icon },
  { label: "Inbox", icon: InboxIcon, count: needs || undefined },
  { label: "Tasks", icon: CheckListIcon },
  { label: "Memory", icon: Brain02Icon },
];
const groups: ShellGroup[] = [
  { label: "Workspace", items: [{ label: "Settings", icon: Settings01Icon }] },
];

const sampleTasks: AgentTask[] = [
  {
    id: refundBatch.id,
    title: "Refund batch " + refundBatch.id,
    project: "Returns",
    status: "running",
    statusText: "Awaiting approval",
    updatedAt: minutesAgo(6),
    goal: "Prepare a validated refund draft and send the exception to Finance.",
    started: "Today",
    asks: [
      {
        id: "refund-draft",
        kind: "approval",
        question: `Approve the $${readyRefundTotal} refund draft?`,
      },
    ],
    steps: [
      { label: "Match requests to captured charges", done: true },
      { label: "Separate the held request", done: true },
      { label: "Record the reviewer’s decision" },
    ],
    artifacts: ["refund-evidence.csv"],
    history: ["Draft sent for review", "One exception routed to Finance"],
  },
  {
    id: "dock-recovery",
    title: "Dock 4 dispatch recovery",
    project: "Dispatch",
    status: "running",
    statusText: "Choosing an unloading slot",
    updatedAt: minutesAgo(14),
    goal: "Find an available bay before the relief truck arrives.",
    started: "Today",
    asks: [
      { id: "loading-window", kind: "decision", question: "Where should the late truck unload?" },
    ],
    steps: [
      { label: "Confirm the dock closure", done: true },
      { label: "Check the annex and Dock 2", done: true },
      { label: "Reserve the selected loading window" },
    ],
    artifacts: ["dock-availability.csv", "dispatch-handover.md"],
    history: ["Dock 2 confirmed as available at 15:20", "Original reservation released"],
  },
  {
    id: "shift-handover",
    title: "Prepare the next shift handover",
    project: "Dispatch",
    status: "planning",
    statusText: "Waiting for the inventory count",
    updatedAt: minutesAgo(28),
    goal: "Summarize open work and assign owners before the next crew starts.",
    steps: [
      { label: "Collect unfinished dispatch items", done: true },
      { label: "Check on waiting inventory counts" },
    ],
    artifacts: ["dispatch-handover.md"],
  },
  {
    id: "receiving-report",
    title: "Check received stock against delivery notes",
    project: "Inventory",
    status: "paused",
    statusText: "Handheld scanner is offline",
    updatedAt: minutesAgo(56),
    goal: "Reconcile the east aisle count against the stock ledger.",
    steps: [{ label: "Read stock locations", done: true }, { label: "Import handheld counts" }],
    history: ["Paused until the replacement scanner is available"],
  },
  {
    id: "labels",
    title: "Release replacement labels",
    project: "Dispatch",
    done: true,
    updatedAt: minutesAgo(26 * 60),
    goal: "Confirm each label matches its order before sending the batch to the dock.",
    steps: [
      { label: "Match 14 labels", done: true },
      { label: "Release the batch", done: true },
    ],
    artifacts: ["label-checks.csv"],
    decided: [
      {
        question: "Release the verified labels?",
        answer: "Approved the batch",
        at: minutesAgo(26 * 60),
      },
    ],
    history: ["Label batch LBL-162 released"],
  },
];

const sampleArtifacts: Record<string, TaskArtifact> = {
  "refund-evidence.csv": {
    table: [
      ["Record", "Reason", "Amount", "Outcome"],
      ...refundRequests.map(({ id, reason, amount, outcome }) => [
        id,
        reason,
        "$" + amount,
        outcome,
      ]),
    ],
  },
  "dock-availability.csv": {
    table: [
      ["Location", "Open"],
      ["Dock 2", "15:20"],
      ["Dock 4", "No"],
      ["Annex", "Now"],
    ],
  },
  "dispatch-handover.md": {
    doc: {
      title: "Afternoon dispatch handover",
      paragraphs: ["The relief truck reaches the north gate at 15:10."],
      bullets: ["Keep Dock 4 closed", "Confirm a bay", "Assign one more forklift operator"],
    },
  },
  "label-checks.csv": {
    table: [
      ["Batch", "Verified"],
      ["LBL-162", "14 of 14"],
    ],
  },
};

const sampleSuggested = [
  fileSource("refund-evidence.csv", "Returns"),
  fileSource("dock-availability.csv", "Dispatch"),
  fileSource("dispatch-handover.md", "Dispatch"),
];

const defaultLabels = {
  tasks: "Tasks",
  active: "Active",
  done: "Done",
  newTask: "New task",
  create: "Create",
  placeholder: "Describe what you want done…",
  needsYou: "Needs you",
  showAgents: "Show agents",
  steps: "Steps",
  happened: "What happened so far",
  artifacts: "Artifacts",
  decided: "Decided",
  planning: "Planning",
  running: "Running",
  paused: "Paused",
  waiting: "Waiting on you",
  noTasks: "No tasks",
  emptyActive: "No active tasks",
  emptyActiveText: "Say what you want done – New task starts one.",
  emptyDone: "Nothing done yet",
  emptyDoneText: "Finished tasks land here, with what they produced.",
  noTask: "No task open",
  noTaskText: "Open a task to see where it is.",
  created: "Task created",
  writeFirst: "Say what you want done first",
  decide: "Decide",
  decisionOne: "1 decision waiting",
  decisionMany: "{n} decisions waiting",
};
export type TasksLabels = Partial<typeof defaultLabels>;

const number0 = new Intl.NumberFormat("en");

const weekday = new Intl.DateTimeFormat("en", { weekday: "short" });
const monthDay = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });

const dayOf = (at: number, now: number) => {
  const start = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  const days = Math.round((start(now) - start(at)) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return days < 7 ? weekday.format(at) : monthDay.format(at);
};

type Labels = typeof defaultLabels;

const statusOf = (t: AgentTask, now: number, l: Labels) => {
  if (t.done) return `${l.done} · ${dayOf(t.updatedAt, now)}`;
  if (t.statusText) return t.statusText;
  if (needsOf(t) > 0) return l.waiting;
  return t.status === "planning" ? l.planning : t.status === "paused" ? l.paused : l.running;
};

const needsOf = (t: AgentTask) => (t.done ? 0 : t.asks ? t.asks.length : (t.needs ?? 0));
const openAsks = (t: AgentTask) => (t.done ? [] : (t.asks ?? []));
const progressOf = (t: AgentTask) => {
  const steps = t.steps ?? [];
  return steps.length ? steps.filter((s) => s.done).length / steps.length : 0;
};

const quietFocus = (el: HTMLElement | null | undefined, quiet = true) => {
  if (!el) return;
  if (quiet) {
    el.setAttribute("data-quiet", "");
    el.addEventListener("blur", () => el.removeAttribute("data-quiet"), { once: true });
  }
  el.focus({ preventScroll: true });
};
const groupKey = (project: string) => `g:${project}`;
const rowKey = (id: string) => `t:${id}`;

export type WorkspaceTasksScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  workspace?: string;

  tasks?: AgentTask[];

  projects?: string[];

  artifacts?: Record<string, TaskArtifact>;

  defaultTab?: TasksTab;

  defaultSelected?: string | null;

  onSelect?: (id: string) => void;

  onCreate?: (task: AgentTask) => void;

  onOpenInbox?: (taskId: string, itemId?: string) => void;

  onOpenArtifact?: (task: string, name: string) => void;

  onArtifactChange?: (name: string, artifact: TaskArtifact) => void;

  suggested?: WorkspaceSource[];

  labels?: TasksLabels;

  loading?: boolean;

  empty?: boolean;
};

const NO_TASKS: AgentTask[] = [];

const GLIDE_MS = 420;

export function WorkspaceTasksScreen({
  workspace = refundBatch.workspace,
  tasks: taskList = sampleTasks,
  projects: projectList,
  artifacts = sampleArtifacts,
  defaultTab = "active",
  defaultSelected = refundBatch.id,
  onSelect,
  onCreate,
  onOpenInbox,
  onOpenArtifact,
  onArtifactChange,
  suggested,
  labels: labelProp = {},
  loading,
  empty: noData = false,
  onNavigate,
  ...props
}: WorkspaceTasksScreenProps) {
  const labels = { ...defaultLabels, ...labelProp };

  const source = noData && !loading ? NO_TASKS : taskList;
  const [tasks, setTasks] = useState(source);
  useEffect(() => setTasks(source), [source]);
  const [tab, setTab] = useState<TasksTab>(defaultTab);
  const [selected, setSelected] = useState<string | null>(defaultSelected);
  const [folded, setFolded] = useState<string[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const [draft, setDraft] = useState("");
  const [draftProject, setDraftProject] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [said, announce] = useAnnouncement();
  const [toast, showToast] = useToast();

  const root = useRef<HTMLDivElement>(null);
  const treeRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const newRef = useRef<HTMLButtonElement>(null);

  const focusNext = useRef<string | null>(null);

  useEffect(() => {
    const kb = (e: globalThis.KeyboardEvent) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const nav =
        ["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(k) ||
        ((k === "j" || k === "k") && !isTyping(getActiveElement()));
      if (nav && !e.metaKey && !e.ctrlKey && !e.altKey) root.current?.setAttribute("data-kb", "");
    };
    const pointer = () => {
      root.current?.removeAttribute("data-kb");
    };
    window.addEventListener("keydown", kb, true);
    window.addEventListener("pointerdown", pointer, true);
    return () => {
      window.removeEventListener("keydown", kb, true);
      window.removeEventListener("pointerdown", pointer, true);
    };
  }, []);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => {
    if (!fresh) return;
    const t = window.setTimeout(() => setFresh(null), GLIDE_MS + 80);
    return () => window.clearTimeout(t);
  }, [fresh]);

  const projects = useMemo(() => {
    const seen = [...(projectList ?? [])];
    for (const t of tasks) if (!seen.includes(t.project)) seen.push(t.project);
    return seen;
  }, [projectList, tasks]);
  const inTab = useMemo(() => {
    const list = tasks.filter((t) => (tab === "done" ? t.done : !t.done));
    return tab === "done" ? [...list].sort((a, b) => b.updatedAt - a.updatedAt) : list;
  }, [tasks, tab]);
  const grouped = projects.map((project) => ({
    project,
    tasks: inTab.filter((t) => t.project === project),
  }));

  const order = grouped.flatMap((g) => [
    groupKey(g.project),
    ...(folded.includes(g.project) ? [] : g.tasks.map((t) => rowKey(t.id))),
  ]);
  const current =
    cursor && order.includes(cursor)
      ? cursor
      : selected && order.includes(rowKey(selected))
        ? rowKey(selected)
        : (order[0] ?? null);
  const task = tasks.find((t) => t.id === selected) ?? null;
  const needs = tasks.reduce((n, t) => n + needsOf(t), 0);
  const activeCount = tasks.filter((t) => !t.done).length;
  const doneCount = tasks.length - activeCount;

  const ws = useWorkArea({
    tabs: [
      {
        id: "task",
        title: (!loading && task?.title) || labels.tasks,
        icon: CheckListIcon,
        content: loading ? (
          <Loading
            className={
              "ui-at-task flex flex-col gap-5 [padding:2px_4px_16px] ui-at-skel-task gap-2 pt-[7px]"
            }
          >
            <Skeleton width="92%" height={10} />
            <Skeleton width="64%" height={10} />
            <span className={"ui-at-skel-props grid gap-0.5 mt-[18px]"}>
              {[72, 96, 56, 84].map((w, i) => (
                <span key={i}>
                  <Skeleton width={48} height={8} />
                  <Skeleton width={w} height={10} />
                </span>
              ))}
            </span>
          </Loading>
        ) : task ? (
          <TaskPanel
            key={task.id}
            task={task}
            now={now}
            labels={labels}
            onOpenArtifact={(name) => ws.open(name, task.title)}
            onInbox={() => openInbox(task.id)}
            onAgents={() => onNavigate?.("Agent Orchestration")}
          />
        ) : (
          <div
            className={"ui-at-task flex flex-col gap-5 [padding:2px_4px_16px] ui-at-task--empty"}
          >
            <EmptyState bare title={labels.noTask} text={labels.noTaskText} />
          </div>
        ),
      },
    ],
    defaultTabs: ["task"],
    artifacts,
    onOpenArtifact: (name, from) => onOpenArtifact?.(from ?? task?.title ?? "", name),
    onArtifactChange,
    newTab: {
      sources:
        suggested ??
        (artifacts === sampleArtifacts
          ? sampleSuggested
          : Object.keys(artifacts)
              .slice(0, 3)
              .map((name) => fileSource(name, "Artifact"))),
    },
  });

  useEffect(() => {
    const key = focusNext.current;
    if (!key) return;
    focusNext.current = null;
    treeRef.current
      ?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)
      ?.focus({ preventScroll: false });
  });

  const focusKey = (key: string) => {
    setCursor(key);
    focusNext.current = key;
  };

  const openInbox = (id: string) => {
    const t = tasks.find((x) => x.id === id);
    const item = t ? openAsks(t)[0]?.id : undefined;
    if (onOpenInbox) onOpenInbox(id, item);
    else onNavigate?.("Inbox");
  };
  const move = (step: number) => {
    if (!order.length) return;
    const at = current ? order.indexOf(current) : -1;
    const next = order[Math.min(order.length - 1, Math.max(0, at + step))];
    if (next) focusKey(next);
  };
  const openTask = (id: string) => {
    setSelected(id);
    setCursor(rowKey(id));

    ws.show("task");
    onSelect?.(id);
  };
  const setFold = (project: string, fold: boolean) => {
    setFolded((f) =>
      fold ? (f.includes(project) ? f : [...f, project]) : f.filter((p) => p !== project),
    );

    if (
      fold &&
      current?.startsWith("t:") &&
      tasks.find((t) => rowKey(t.id) === current)?.project === project
    )
      focusKey(groupKey(project));
  };
  const switchTab = (t: TasksTab) => {
    setTab(t);
    setCursor(null);
  };

  const startNew = () => {
    if (tab !== "active") switchTab("active");
    if (!draftProject) setDraftProject(task?.project ?? projects[0] ?? null);
    setComposing(true);
    window.requestAnimationFrame(() => inputRef.current?.focus());
  };
  const closeNew = (refocus = true) => {
    setComposing(false);
    setDraft("");

    if (refocus) window.requestAnimationFrame(() => quietFocus(newRef.current));
  };
  const create = () => {
    const brief = draft.trim();
    if (!brief) {
      showToast(labels.writeFirst);
      announce(labels.writeFirst);
      inputRef.current?.focus();
      return;
    }
    const project = draftProject ?? projects[0] ?? "Tasks";
    const t: AgentTask = {
      id: `task-${Date.now().toString(36)}`,
      title: titleOf(brief),
      project,
      status: "planning",
      statusText: labels.planning,
      updatedAt: Date.now(),
      goal: brief,
      started: "Today",
      history: ["You asked for it – the orchestrator is planning the steps"],
    };

    setTasks((l) => {
      const at = l.findIndex((x) => x.project === project);
      return at < 0 ? [...l, t] : [...l.slice(0, at), t, ...l.slice(at)];
    });
    setFolded((f) => f.filter((p) => p !== project));
    setFresh(t.id);
    setSelected(t.id);
    setCursor(rowKey(t.id));

    setDraft("");
    if (inputRef.current) {
      inputRef.current.style.height = "";
      inputRef.current.focus();
    }
    onCreate?.(t);
    onSelect?.(t.id);
    announce(`${labels.created} in ${project}`);
  };

  const onKey = (e: globalThis.KeyboardEvent) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const t = getActiveElement();
    if (t && t !== document.body && !root.current?.contains(t)) return;
    if (isTyping(t)) return;

    if ((t as HTMLElement | null)?.closest(".ui-as-popover")) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const inTree = !!treeRef.current?.contains(t);
    if (k === "Escape" && composing) {
      e.preventDefault();
      return closeNew();
    }
    if (k === "c" || k === "n") {
      e.preventDefault();
      return startNew();
    }
    if (
      k === "j" ||
      k === "k" ||
      ((k === "ArrowDown" || k === "ArrowUp") && (!t || t === document.body))
    ) {
      e.preventDefault();

      if (!inTree && current) return focusKey(current);
      return move(k === "j" || k === "ArrowDown" ? 1 : -1);
    }
  };
  useWindowKeyDown(onKey);

  const onTreeKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const key = (e.target as HTMLElement).closest<HTMLElement>("[data-key]")?.dataset.key;
    if (!key) return;
    const isGroup = key.startsWith("g:");
    const id = key.slice(2);
    const go = (fn: () => void) => {
      e.preventDefault();
      fn();
    };
    switch (e.key) {
      case "ArrowDown":
        return go(() => move(1));
      case "ArrowUp":
        return go(() => move(-1));
      case "Home":
        return go(() => order[0] && focusKey(order[0]));
      case "End":
        return go(() => order.length && focusKey(order[order.length - 1]));
      case "ArrowRight":
        if (!isGroup) return;
        return go(() => (folded.includes(id) ? setFold(id, false) : move(1)));
      case "ArrowLeft":
        if (isGroup) return go(() => setFold(id, true));
        return go(() => {
          const project = tasks.find((t) => t.id === id)?.project;
          if (project) focusKey(groupKey(project));
        });
      case "Enter":
      case " ":
        return go(() => (isGroup ? setFold(id, !folded.includes(id)) : openTask(id)));
    }
  };

  const tabs = ["active", "done"] as const;
  const empty = inTab.length === 0;

  return (
    <WorkspaceShellScreen
      active="Tasks"
      nav={nav(needs)}
      groups={groups}
      workspace={workspace}
      workspaceMeta="Pro · Personal"
      sideCards={false}
      workArea={ws}
      panelTitle="Task"
      panelWidth={{ default: 380, min: 300, max: 520 }}
      onNavigate={onNavigate}
      {...props}
    >
      <div ref={root} className="ui-at">
        <header className={"ui-at-head flex flex-none items-center gap-3"}>
          <h1
            className={
              "ui-at-title flex items-baseline gap-2 min-w-0 m-0 text-[13px] font-medium leading-5"
            }
          >
            {labels.tasks}
            {!loading && (
              <span
                className={
                  "ui-at-num tabular-nums ui-at-title__count text-[13px] font-normal [color:var(--ui-shell-faint)]"
                }
                aria-label={`${number0.format(tab === "active" ? activeCount : doneCount)} ${tab === "active" ? labels.active : labels.done}`.toLowerCase()}
              >
                {number0.format(tab === "active" ? activeCount : doneCount)}
              </span>
            )}
          </h1>
          <div
            className={"ui-at-seg flex flex-none gap-0.5"}
            role="tablist"
            aria-label="Show"
            onKeyDown={(e) => rove(e, tabs, tab, switchTab)}
          >
            {tabs.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                id={`ui-at-tab-${t}`}
                aria-selected={tab === t}
                aria-controls="ui-at-list"
                tabIndex={tab === t ? 0 : -1}
                onClick={() => switchTab(t)}
              >
                {t === "active" ? labels.active : labels.done}
              </button>
            ))}
          </div>
          <button
            ref={newRef}
            type="button"
            className={
              "ui-at-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease] ui-at-head__new relative ml-auto"
            }
            aria-label={labels.newTask}
            aria-keyshortcuts="C N"
            aria-expanded={composing}
            onClick={() => (composing ? inputRef.current?.focus() : startNew())}
          >
            <Icon icon={Add01Icon} size={14} />
            <span>{labels.newTask}</span>
          </button>
        </header>

        {composing && (
          <NewTaskRow
            inputRef={inputRef}
            value={draft}
            project={draftProject ?? projects[0] ?? ""}
            projects={projects}
            labels={labels}
            onChange={setDraft}
            onProject={(p) => {
              setDraftProject(p);
              window.setTimeout(() => inputRef.current?.focus(), 0);
            }}
            onCreate={create}
            onClose={() => closeNew()}
          />
        )}

        <div className={"ui-at-scroll flex min-h-0 overflow-y-auto"}>
          {loading ? (
            <Loading className={"ui-at-tree outline-none"}>
              {[3, 2].map((rows, gi) => (
                <div key={gi} className="ui-at-group">
                  <div
                    className={
                      "ui-at-ghead flex items-center gap-1.5 h-8 cursor-pointer select-none"
                    }
                    data-skel=""
                  >
                    <span className={"ui-at-ghead__chev grid flex-none place-items-center w-4"} />
                    <Skeleton width={14} height={14} radius={4} />
                    <Skeleton width={gi ? 72 : 96} height={10} />
                  </div>
                  {Array.from({ length: rows }, (_, i) => (
                    <div
                      key={i}
                      className={
                        "ui-at-row flex items-center gap-3 cursor-pointer text-[13px] leading-5"
                      }
                      data-skel=""
                    >
                      <Skeleton
                        className={"ui-at-mark flex-none"}
                        width={16}
                        height={16}
                        radius="50%"
                      />
                      <span
                        className={
                          "ui-at-row__main flex flex-1 items-baseline gap-2.5 min-w-0 ui-at-skel-main items-center"
                        }
                      >
                        <Skeleton width={[184, 148, 212][i]} height={10} />
                        <Skeleton width={[104, 128, 88][i]} height={10} />
                      </span>
                      <Skeleton width={28} height={8} />
                    </div>
                  ))}
                </div>
              ))}
            </Loading>
          ) : empty ? (
            <div
              id="ui-at-list"
              className={"ui-at-center grid flex-1 place-items-center"}
              role="tabpanel"
              aria-labelledby={`ui-at-tab-${tab}`}
            >
              <EmptyState
                bare
                icon={tab === "active" ? CheckListIcon : Tick02Icon}
                title={tab === "active" ? labels.emptyActive : labels.emptyDone}
                text={tab === "active" ? labels.emptyActiveText : labels.emptyDoneText}
                action={
                  tab === "active" ? (
                    <button
                      type="button"
                      className={
                        "ui-at-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease]"
                      }
                      onClick={startNew}
                    >
                      <Icon icon={Add01Icon} size={14} />
                      <span>{labels.newTask}</span>
                    </button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <div
              ref={treeRef}
              id="ui-at-list"
              className={"ui-at-tree outline-none"}
              role="tree"
              aria-labelledby={`ui-at-tab-${tab}`}
              onKeyDown={onTreeKey}
            >
              {grouped.map((g, gi) => {
                const open = !folded.includes(g.project);
                return (
                  <div key={g.project} className="ui-at-group" role="none">
                    <GroupHead
                      project={g.project}
                      count={g.tasks.length}
                      open={open}
                      tabStop={current === groupKey(g.project)}
                      pos={gi + 1}
                      size={grouped.length}
                      onToggle={() => {
                        setCursor(groupKey(g.project));
                        setFold(g.project, open);
                      }}
                      onFocus={() => setCursor(groupKey(g.project))}
                    />
                    {open &&
                      (g.tasks.length ? (
                        g.tasks.map((t, i) => (
                          <TaskRow
                            key={t.id}
                            task={t}
                            now={now}
                            labels={labels}
                            selected={t.id === selected}
                            tabStop={current === rowKey(t.id)}
                            fresh={t.id === fresh}
                            pos={i + 1}
                            size={g.tasks.length}
                            onOpen={() => openTask(t.id)}
                            onNeeds={() => openInbox(t.id)}
                            onFocus={() => setCursor(rowKey(t.id))}
                          />
                        ))
                      ) : (
                        <p
                          className={"ui-at-group__empty flex items-center m-0 text-[13px]"}
                          aria-hidden="true"
                        >
                          {labels.noTasks}
                        </p>
                      ))}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <p
          className={
            "ui-at-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
          }
          role="status"
          aria-live="polite"
        >
          {said}
        </p>
        {toast}
      </div>
    </WorkspaceShellScreen>
  );
}

function GroupHead({
  project,
  count,
  open,
  tabStop,
  pos,
  size,
  onToggle,
  onFocus,
}: {
  project: string;
  count: number;
  open: boolean;
  tabStop: boolean;
  pos: number;
  size: number;
  onToggle: () => void;
  onFocus: () => void;
}) {
  return (
    <div
      role="treeitem"
      className={"ui-at-ghead flex items-center gap-1.5 h-8 cursor-pointer select-none"}
      data-key={groupKey(project)}
      aria-level={1}
      aria-expanded={open}
      aria-posinset={pos}
      aria-setsize={size}
      aria-label={`${project}, ${count === 1 ? "1 task" : `${number0.format(count)} tasks`}`}
      tabIndex={tabStop ? 0 : -1}
      onClick={onToggle}
      onFocus={onFocus}
    >
      <span
        className={"ui-at-ghead__chev grid flex-none place-items-center w-4"}
        aria-hidden="true"
      >
        <Icon icon={ArrowDown01Icon} size={14} />
      </span>
      <span className={"ui-at-ghead__icon grid flex-none place-items-center"} aria-hidden="true">
        <Icon icon={Folder01Icon} size={14} />
      </span>
      <span
        className={
          "ui-at-ghead__name min-w-0 overflow-hidden text-[13px] font-medium leading-5 whitespace-nowrap text-ellipsis"
        }
        dir="auto"
        title={project}
      >
        {project}
      </span>
      <span
        className={
          "ui-at-num tabular-nums ui-at-ghead__count flex-none text-[12px] [color:var(--ui-shell-faint)]"
        }
        aria-hidden="true"
      >
        {number0.format(count)}
      </span>
    </div>
  );
}

function TaskRow({
  task,
  now,
  labels,
  selected,
  tabStop,
  fresh,
  pos,
  size,
  onOpen,
  onNeeds,
  onFocus,
}: {
  task: AgentTask;
  now: number;
  labels: Labels;
  selected: boolean;
  tabStop: boolean;
  fresh: boolean;
  pos: number;
  size: number;
  onOpen: () => void;

  onNeeds: () => void;
  onFocus: () => void;
}) {
  const status = statusOf(task, now, labels);
  const steps = task.steps ?? [];
  const doneSteps = steps.filter((s) => s.done).length;
  const files = task.artifacts?.length ?? 0;
  const needs = needsOf(task);
  const said = [
    task.title,
    status,
    needs ? `${labels.needsYou}${needs > 1 ? `, ${needs}` : ""}` : "",
    steps.length ? `${doneSteps} of ${steps.length} steps` : "",
    files ? `${files} ${files === 1 ? "artifact" : "artifacts"}` : "",
    task.done ? "" : `updated ${agoLong(task.updatedAt, now)}`,
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <div
      role="treeitem"
      className={"ui-at-row flex items-center gap-3 cursor-pointer text-[13px] leading-5"}
      data-key={rowKey(task.id)}
      data-done={task.done || undefined}
      data-fresh={fresh || undefined}
      aria-level={2}
      aria-posinset={pos}
      aria-setsize={size}
      aria-selected={selected}
      aria-label={said}
      tabIndex={tabStop ? 0 : -1}
      onClick={onOpen}
      onFocus={onFocus}
    >
      <TaskMark task={task} />
      <span className={"ui-at-row__main flex flex-1 items-baseline gap-2.5 min-w-0"}>
        <span
          className={"ui-at-row__title min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"}
          dir="auto"
          title={task.title}
        >
          {task.title}
        </span>
        <span
          className={"ui-at-row__status min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"}
          dir="auto"
        >
          {status}
        </span>
      </span>
      {needs > 0 && (
        <span
          className={
            "ui-at-badge flex-none py-0 px-1.5 [border-radius:calc(var(--ui-radius-sm,_5px)_-_1px)] [background:var(--at-wait-bg)] text-[11px] font-medium leading-[18px] [color:var(--at-wait-fg)] whitespace-nowrap ui-at-row__needs relative cursor-pointer [transition:filter_140ms_ease]"
          }
          aria-hidden="true"
          onClick={(e) => {
            e.stopPropagation();
            onNeeds();
          }}
        >
          {labels.needsYou}
          {needs > 1 && (
            <span className={"ui-at-num tabular-nums"}> · {number0.format(needs)}</span>
          )}
        </span>
      )}
      <span
        className={
          "ui-at-num tabular-nums ui-at-row__steps flex-none w-7 text-[12px] [color:var(--ui-shell-faint)] text-right"
        }
        aria-hidden="true"
      >
        {steps.length ? `${doneSteps}/${steps.length}` : ""}
      </span>
      <span
        className={
          "ui-at-num tabular-nums ui-at-row__files flex flex-none items-center justify-end gap-1 w-[34px] text-[12px] [color:var(--ui-shell-faint)]"
        }
        aria-hidden="true"
      >
        {files > 0 && (
          <>
            <Icon icon={File02Icon} size={13} />
            {number0.format(files)}
          </>
        )}
      </span>
      <span
        className={
          "ui-at-num tabular-nums ui-at-row__time flex-none w-7 text-[12px] [color:var(--ui-shell-muted)] text-right"
        }
        aria-hidden="true"
      >
        {ago(task.updatedAt, now)}
      </span>
    </div>
  );
}

const progressColor = (value: number, done?: boolean) =>
  done || value >= 1
    ? "var(--at-c-blue)"
    : value <= 0.25
      ? "var(--at-c-orange)"
      : value <= 0.5
        ? "var(--at-c-amber)"
        : "var(--at-c-teal)";

function TaskMark({ task }: { task: AgentTask }) {
  const planning = !task.done && task.status === "planning" && !(task.steps?.length ?? 0);
  const value = task.done ? 1 : progressOf(task);
  const r = 2;
  const c = 2 * Math.PI * r;
  return (
    <svg
      className={"ui-at-mark flex-none"}
      data-done={task.done ? "" : undefined}
      viewBox="0 0 14 14"
      width="14"
      height="14"
      aria-hidden="true"
      style={{ color: planning ? "var(--ui-shell-muted)" : progressColor(value, !!task.done) }}
    >
      <circle
        cx="7"
        cy="7"
        r="6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeDasharray={planning ? "2 1.77" : undefined}
        opacity={planning ? 0.7 : undefined}
      />
      {!planning && value > 0 && (
        <circle
          cx="7"
          cy="7"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={r * 2}
          strokeDasharray={`${c * value} ${c}`}
          transform="rotate(-90 7 7)"
        />
      )}
    </svg>
  );
}

const grow = (el: HTMLTextAreaElement) => {
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
};

const titleOf = (brief: string) => {
  const first =
    brief
      .split("\n")
      .find((l) => l.trim())
      ?.trim() ?? brief;
  return first.length > 72 ? `${first.slice(0, 71).trimEnd()}…` : first;
};

function NewTaskRow({
  inputRef,
  value,
  project,
  projects,
  labels,
  onChange,
  onProject,
  onCreate,
  onClose,
}: {
  inputRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
  project: string;
  projects: string[];
  labels: Labels;
  onChange: (text: string) => void;
  onProject: (project: string) => void;
  onCreate: () => void;
  onClose: () => void;
}) {
  return (
    <div className="ui-at-new" role="group" aria-label={labels.newTask}>
      <svg
        className={"ui-at-mark flex-none"}
        viewBox="0 0 14 14"
        width="14"
        height="14"
        aria-hidden="true"
      >
        <circle
          cx="7"
          cy="7"
          r="6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="2 1.77"
          opacity="0.7"
        />
      </svg>
      <textarea
        ref={inputRef}
        className={
          "ui-at-new__input flex-1 min-w-0 min-h-8 max-h-[168px] overflow-y-auto border-0 bg-transparent outline-none"
        }
        rows={1}
        value={value}
        placeholder={labels.placeholder}
        aria-label={labels.placeholder}
        aria-describedby="ui-at-new-hint"
        dir="auto"
        onChange={(e) => {
          onChange(e.target.value);
          grow(e.currentTarget);
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            onCreate();
          } else if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          }
        }}
      />
      <span
        id="ui-at-new-hint"
        className={
          "ui-at-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
        }
      >
        Enter creates the task, Shift+Enter starts a new line
      </span>
      <Dropdown
        align="end"
        title="Project"
        className={"ui-at-new__project flex-none min-w-0"}
        trigger={({ open, toggle }) => (
          <button
            type="button"
            className={
              "ui-at-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease] ui-at-btn--quiet"
            }
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label={`Project: ${project}`}
            onClick={toggle}
          >
            <Icon icon={Folder01Icon} size={14} />
            <span className={"ui-at-new__name min-w-0 overflow-hidden text-ellipsis"}>
              {project}
            </span>
            <Icon icon={ArrowDown01Icon} size={12} />
          </button>
        )}
        items={projects.map((p) => ({
          label: p,
          icon: Folder01Icon,
          checked: p === project,
          onSelect: () => onProject(p),
        }))}
      />
      <button
        type="button"
        className={
          "ui-at-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease] ui-at-btn--dark"
        }
        aria-disabled={!value.trim() || undefined}
        onClick={onCreate}
      >
        {labels.create}
      </button>
    </div>
  );
}

function TaskPanel({
  task,
  now,
  labels,
  onOpenArtifact,
  onInbox,
  onAgents,
}: {
  task: AgentTask;
  now: number;
  labels: Labels;
  onOpenArtifact: (name: string) => void;
  onInbox: () => void;
  onAgents: () => void;
}) {
  const steps = task.steps ?? [];
  const doneSteps = steps.filter((x) => x.done).length;
  const next = steps.findIndex((x) => !x.done);
  const needs = needsOf(task);
  const ask = openAsks(task)[0];
  const history = (task.history ?? []).slice(0, 4);
  const files = task.artifacts ?? [];
  const decided = [...(task.decided ?? [])].sort((a, b) => b.at - a.at).slice(0, 3);
  const waiting =
    needs === 1 ? labels.decisionOne : labels.decisionMany.replace("{n}", number0.format(needs));
  return (
    <div
      className={"ui-at-task flex flex-col gap-5 [padding:2px_4px_16px]"}
      aria-label={`Task: ${task.title}`}
    >
      {task.goal && (
        <p className={"ui-at-task__goal whitespace-pre-line m-0 text-[13px] leading-5"} dir="auto">
          {task.goal}
        </p>
      )}

      {needs > 0 && (
        <div className={"ui-at-needs flex items-center gap-3 min-h-14"}>
          <span className={"ui-at-needs__text flex min-w-0"}>
            <span className={"ui-at-needs__head flex items-center gap-2 min-w-0 mb-0.5"}>
              <span
                className={
                  "ui-at-badge flex-none py-0 px-1.5 [border-radius:calc(var(--ui-radius-sm,_5px)_-_1px)] [background:var(--at-wait-bg)] text-[11px] font-medium leading-[18px] [color:var(--at-wait-fg)] whitespace-nowrap"
                }
              >
                {labels.needsYou}
              </span>
              <span className={"ui-at-needs__count text-[12px] leading-4"}>{waiting}</span>
            </span>
            {ask && (
              <span
                className={"ui-at-needs__q text-[13px] leading-5"}
                dir="auto"
                title={ask.question}
              >
                {ask.question}
              </span>
            )}
          </span>
          <button
            type="button"
            className={
              "ui-at-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease] ui-at-btn--dark"
            }
            aria-label={`${labels.decide} in Inbox${ask ? `: ${ask.question}` : ""}`}
            onClick={onInbox}
          >
            {labels.decide}
          </button>
        </div>
      )}

      <dl className={"ui-at-task__props grid gap-0.5 m-0"}>
        <div>
          <dt>Status</dt>
          <dd>
            <TaskMark task={task} />
            <span>{statusOf(task, now, labels)}</span>
            {steps.length > 0 && (
              <span
                className={"ui-at-num tabular-nums ui-at-task__faint [color:var(--ui-shell-faint)]"}
              >
                {doneSteps}/{steps.length}
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt>Project</dt>
          <dd>
            <span dir="auto" title={task.project}>
              {task.project}
            </span>
          </dd>
        </div>
        {task.started && (
          <div>
            <dt>Started</dt>
            <dd>
              <span>{task.started}</span>
            </dd>
          </div>
        )}
      </dl>

      {steps.length > 0 && (
        <section className={"ui-at-task__section flex flex-col gap-2"} aria-label={labels.steps}>
          <h3 className={"ui-at-task__label flex gap-1.5 m-0 text-[12px] font-medium leading-4"}>
            {labels.steps}
          </h3>
          <ol className={"ui-at-steps grid list-none"}>
            {steps.map((x, i) => {
              const state = x.done ? "done" : i === next ? (needs > 0 ? "you" : "now") : "later";
              return (
                <li
                  key={x.label}
                  className={"ui-at-step relative flex items-center gap-2.5 min-h-7 text-[13px]"}
                  data-state={state}
                >
                  <span
                    className={
                      "ui-at-step__mark relative z-1 grid flex-none place-items-center w-[15px] h-[15px] rounded-[50%]"
                    }
                    aria-hidden="true"
                  >
                    {x.done && <Icon icon={Tick02Icon} size={10} stroke={2.6} />}
                  </span>
                  <span
                    className={
                      "ui-at-step__label min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                    }
                    dir="auto"
                    title={x.label}
                  >
                    {x.label}
                  </span>
                  {state === "you" && (
                    <span
                      className={
                        "ui-at-badge flex-none py-0 px-1.5 [border-radius:calc(var(--ui-radius-sm,_5px)_-_1px)] [background:var(--at-wait-bg)] text-[11px] font-medium leading-[18px] [color:var(--at-wait-fg)] whitespace-nowrap ui-at-step__note grid place-items-center w-[18px] h-[18px] ml-auto p-0"
                      }
                      role="img"
                      aria-label={labels.needsYou}
                      title={labels.needsYou}
                    >
                      <Icon icon={Alert02Icon} size={12} stroke={2} />
                    </span>
                  )}
                  <span
                    className={
                      "ui-at-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
                    }
                  >
                    {state === "done"
                      ? ", done"
                      : state === "you"
                        ? ", waiting on you"
                        : state === "now"
                          ? ", in progress"
                          : ""}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {history.length > 0 && (
        <section className={"ui-at-task__section flex flex-col gap-2"} aria-label={labels.happened}>
          <h3 className={"ui-at-task__label flex gap-1.5 m-0 text-[12px] font-medium leading-4"}>
            {labels.happened}
          </h3>
          <ul className={"ui-at-history grid gap-1 m-0 p-0 list-none"}>
            {history.map((line) => (
              <li key={line} dir="auto">
                {line}
              </li>
            ))}
          </ul>
        </section>
      )}

      {files.length > 0 && (
        <section
          className={"ui-at-task__section flex flex-col gap-2"}
          aria-label={labels.artifacts}
        >
          <h3 className={"ui-at-task__label flex gap-1.5 m-0 text-[12px] font-medium leading-4"}>
            {labels.artifacts}{" "}
            <span
              className={"ui-at-num tabular-nums ui-at-task__faint [color:var(--ui-shell-faint)]"}
            >
              {files.length}
            </span>
          </h3>
          <ArtifactChips names={files} onOpen={onOpenArtifact} />
        </section>
      )}

      {decided.length > 0 && (
        <section className={"ui-at-task__section flex flex-col gap-2"} aria-label={labels.decided}>
          <h3 className={"ui-at-task__label flex gap-1.5 m-0 text-[12px] font-medium leading-4"}>
            {labels.decided}
          </h3>
          <ul className={"ui-at-decided grid gap-0 list-none"}>
            {decided.map((d) => (
              <li key={d.question + d.at}>
                <Icon icon={Tick02Icon} size={14} />
                <span className={"ui-at-decided__text grid min-w-0"}>
                  <span
                    className={
                      "ui-at-decided__q overflow-hidden text-[13px] leading-5 whitespace-nowrap text-ellipsis"
                    }
                    dir="auto"
                    title={d.question}
                  >
                    {d.question}
                  </span>
                  <span
                    className={
                      "ui-at-decided__a overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
                    }
                    dir="auto"
                  >
                    {d.answer} · {agoLong(d.at, now)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className={"ui-at-task__links flex items-center gap-2 min-h-7"}>
        <button
          type="button"
          className={"ui-at-link inline-flex items-center gap-1 h-7 ml-auto text-[12px]"}
          onClick={onAgents}
        >
          <span>{labels.showAgents}</span>
          <Icon icon={ArrowRight01Icon} size={12} />
        </button>
      </div>
    </div>
  );
}
