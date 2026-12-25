"use client";

import { useWindowKeyDown, useAnnouncement } from "./internal/accessibility";
import { agoLong } from "./internal/format";
import { fileSource } from "./internal/app-shell-support";
import "./request-inbox.css";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "@voidmix/ui/lib/use-isomorphic-layout-effect";
import ArrowLeft01Icon from "@hugeicons/core-free-icons/ArrowLeft01Icon";
import ArrowTurnBackwardIcon from "@hugeicons/core-free-icons/ArrowTurnBackwardIcon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import Brain02Icon from "@hugeicons/core-free-icons/Brain02Icon";
import CheckListIcon from "@hugeicons/core-free-icons/CheckListIcon";
import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon";
import HelpCircleIcon from "@hugeicons/core-free-icons/HelpCircleIcon";
import InboxIcon from "@hugeicons/core-free-icons/InboxIcon";
import LayoutGridIcon from "@hugeicons/core-free-icons/LayoutGridIcon";
import Message01Icon from "@hugeicons/core-free-icons/Message01Icon";
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon";
import SplitIcon from "@hugeicons/core-free-icons/SplitIcon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import type { IconSvgElement } from "@hugeicons/react";
import { Button } from "@voidmix/ui/components/button";
import {
  WorkspaceShellScreen,
  ArtifactChips,
  EmptyState,
  Icon,
  Loading,
  Skeleton,
  Wireframe,
  rove,
  useToast,
  useWorkArea,
  type WorkspaceShellScreenProps,
  type ShellArtifact,
  type ShellBlock,
  type ShellGroup,
  type ShellNavItem,
  type WorkspaceSource,
} from "./workspace-shell";
import { isTyping } from "./internal/is-typing";
import { refundBatch, refundRequests, readyRefundTotal } from "./internal/refund-review";

export type InboxKind = "decision" | "pick" | "approval" | "question";

export type InboxBlock = ShellBlock;
export type InboxOption = {
  id: string;
  title: string;

  summary?: string;

  recommended?: boolean;

  pros?: string[];
  cons?: string[];

  wireframe?: InboxBlock[];

  preview?: ReactNode;
};

export type InboxFact = { label: string; value: string };

export type InboxAnswer = { option?: string; text?: string } | "approve" | "decline";
export type InboxItem = {
  id: string;
  kind: InboxKind;
  question: string;

  context?: string;

  task: string;

  at: number;
  unread?: boolean;

  options?: InboxOption[];

  facts?: InboxFact[];

  suggestions?: string[];

  done?: {
    answer: InboxAnswer;
    at: number;

    label?: string;

    outcome?: string[];

    artifacts?: string[];
  };
};
export type InboxTab = "open" | "done";

const minutesAgo = (m: number) => Date.now() - m * 60_000;

const nav = (open: number): ShellNavItem[] => [
  { label: "Thread", icon: Message01Icon },
  { label: "Inbox", icon: InboxIcon, count: open || undefined },
  { label: "Tasks", icon: CheckListIcon },
  { label: "Memory", icon: Brain02Icon },
];
const groups: ShellGroup[] = [
  { label: "Workspace", items: [{ label: "Settings", icon: Settings01Icon }] },
];

const wire = {
  illustration: [
    { x: 48, y: 16, w: 24, h: 20, r: 5, tone: "mid" },
    { x: 34, y: 44, w: 52, h: 4, tone: "mid" },
    { x: 42, y: 52, w: 36, h: 3, tone: "soft" },
    { x: 50, y: 61, w: 20, h: 7, r: 3, tone: "ink" },
  ],
  checklist: [
    { x: 12, y: 12, w: 44, h: 5, tone: "mid" },
    { x: 12, y: 22, w: 96, h: 3, r: 1.5, tone: "soft" },
    { x: 12, y: 22, w: 32, h: 3, r: 1.5, tone: "ink" },
    { x: 12, y: 34, w: 8, h: 8, r: 4, tone: "ink" },
    { x: 26, y: 36, w: 54, h: 4, tone: "mid" },
    { x: 12, y: 48, w: 8, h: 8, r: 4, tone: "soft" },
    { x: 26, y: 50, w: 46, h: 4, tone: "soft" },
    { x: 12, y: 62, w: 8, h: 8, r: 4, tone: "soft" },
    { x: 26, y: 64, w: 38, h: 4, tone: "soft" },
  ],
  sample: [
    { x: 14, y: 46, w: 10, h: 22, tone: "soft" },
    { x: 30, y: 36, w: 10, h: 32, tone: "soft" },
    { x: 46, y: 50, w: 10, h: 18, tone: "soft" },
    { x: 62, y: 28, w: 10, h: 40, tone: "soft" },
    { x: 78, y: 40, w: 10, h: 28, tone: "soft" },
    { x: 94, y: 22, w: 10, h: 46, tone: "soft" },
    { x: 34, y: 12, w: 52, h: 12, r: 6, tone: "ink" },
  ],
  bars: [
    { x: 14, y: 40, w: 12, h: 28, tone: "mid" },
    { x: 34, y: 28, w: 12, h: 40, tone: "mid" },
    { x: 54, y: 46, w: 12, h: 22, tone: "mid" },
    { x: 74, y: 20, w: 12, h: 48, tone: "ink" },
    { x: 94, y: 34, w: 12, h: 34, tone: "mid" },
  ],
  line: [
    { x: 12, y: 54, w: 24, h: 3, tone: "mid" },
    { x: 34, y: 44, w: 26, h: 3, tone: "mid" },
    { x: 58, y: 48, w: 24, h: 3, tone: "mid" },
    { x: 80, y: 26, w: 28, h: 3, tone: "ink" },
  ],
} satisfies Record<string, InboxBlock[]>;

const dispatchTask = "Dock 4 dispatch recovery";
const refundTask = "Refund batch " + refundBatch.id;

const sampleItems: InboxItem[] = [
  {
    id: "loading-window",
    kind: "decision",
    question: "Where should the late truck unload?",
    context:
      "Dock 4 is blocked for inspection. The relief truck arrives at 15:10 and must unload by 16:00.",
    task: dispatchTask,
    at: minutesAgo(4),
    unread: true,
    options: [
      {
        id: "dock-2",
        title: "Reserve Dock 2",
        summary: "Uses the confirmed 15:20 opening",
        recommended: true,
        pros: ["Keeps the delivery on site", "Allows 40 minutes for unloading"],
        cons: ["Requires one additional forklift operator"],
      },
      {
        id: "annex",
        title: "Route to the annex",
        summary: "A bay is already open",
        pros: ["Can unload immediately"],
        cons: ["Adds an afternoon transfer for 11 pallets"],
      },
    ],
  },
  {
    id: "refund-draft",
    kind: "approval",
    question: `Approve the $${readyRefundTotal} refund draft?`,
    context:
      "Two requests passed validation. The damaged-delivery request is held for Finance review.",
    task: refundTask,
    at: minutesAgo(16),
    unread: true,
    facts: [
      { label: "Batch", value: refundBatch.id },
      {
        label: "Ready records",
        value: refundRequests
          .slice(0, 2)
          .map((request) => request.id)
          .join(", "),
      },
      { label: "On hold", value: refundRequests[2].id },
    ],
  },
  {
    id: "handover-layout",
    kind: "pick",
    question: "Which layout should lead the shift handover?",
    context: "The incoming crew needs to identify unassigned work quickly on a handheld device.",
    task: "Shift handover",
    at: minutesAgo(27),
    unread: true,
    options: [
      { id: "checklist", title: "Open items", wireframe: wire.checklist, recommended: true },
      { id: "map", title: "Dock map", wireframe: wire.illustration },
      { id: "volume", title: "Volume by bay", wireframe: wire.sample },
    ],
  },
  {
    id: "notice",
    kind: "question",
    question: "What should the carrier notice include?",
    context:
      "The receiving crew has confirmed the new loading window. The notice awaits its delivery instructions.",
    task: dispatchTask,
    at: minutesAgo(54),
    suggestions: [
      "Include new bay and slot",
      "Add the gate contact",
      "Request driver confirmation",
    ],
  },
  {
    id: "label-release",
    kind: "approval",
    question: "Release 14 replacement labels?",
    task: "Replacement labels",
    at: minutesAgo(28 * 60),
    facts: [
      { label: "Batch", value: "LBL-162" },
      { label: "Validation", value: "14 labels match their order references" },
    ],
    done: {
      answer: "approve",
      at: minutesAgo(27 * 60),
      outcome: ["Labels released to the dispatch desk", "The original labels remain archived"],
      artifacts: ["label-checks.csv"],
    },
  },
  {
    id: "volume-report",
    kind: "pick",
    question: "Compare daily volume or show the running total?",
    task: "Shift handover",
    at: minutesAgo(44 * 60),
    options: [
      { id: "bars", title: "Daily volume", wireframe: wire.bars },
      { id: "line", title: "Running total", wireframe: wire.line },
    ],
    done: {
      answer: { option: "bars" },
      at: minutesAgo(43 * 60),
      outcome: ["Daily volume is shown beside the handover checklist"],
      artifacts: ["handover-volume.csv"],
    },
  },
];

export type InboxTaskInfo = {
  goal?: string;

  project?: string;
  status?: "running" | "paused" | "done";

  started?: string;

  steps?: { label: string; done?: boolean }[];

  artifacts?: string[];
};

const sampleTasks: Record<string, InboxTaskInfo> = {
  [dispatchTask]: {
    goal: "Confirm an unloading point and advise the carrier before the relief truck reaches the gate.",
    project: "Dispatch",
    status: "running",
    started: "Today",
    steps: [
      { label: "Check the Dock 4 closure", done: true },
      { label: "Confirm alternatives", done: true },
      { label: "Reserve the replacement slot" },
      { label: "Send instructions to the carrier" },
    ],
    artifacts: ["dispatch-handover.md", "dock-availability.csv"],
  },
  [refundTask]: {
    goal: "Prepare a refund draft with supporting records for Finance.",
    project: "Returns",
    status: "running",
    started: "Today",
    steps: [
      { label: "Check captured charges", done: true },
      { label: "Separate the request that needs Finance", done: true },
      { label: "Record the reviewer’s decision" },
    ],
    artifacts: ["refund-evidence.csv"],
  },
  "Shift handover": {
    goal: "Give the next crew a clear list of work without an owner.",
    project: "Dispatch",
    status: "running",
    steps: [{ label: "Collect open tasks", done: true }, { label: "Choose a default view" }],
    artifacts: ["handover-volume.csv"],
  },
  "Replacement labels": {
    goal: "Release replacement labels once each one matches its order.",
    project: "Dispatch",
    status: "done",
    steps: [
      { label: "Match order references", done: true },
      { label: "Release the labels", done: true },
    ],
    artifacts: ["label-checks.csv"],
  },
};

export type InboxArtifact = ShellArtifact;

const sampleOpen = [
  { task: dispatchTask, name: "dispatch-handover.md" },
  { task: dispatchTask, name: "dock-availability.csv" },
];

const sampleArtifacts: Record<string, InboxArtifact> = {
  "dispatch-handover.md": {
    updated: "Updated just now",
    doc: {
      title: "Relief truck handover",
      paragraphs: [
        "The truck reaches the gate at 15:10. The receiving crew needs a confirmed bay before 15:20.",
      ],
      bullets: [
        "Check in at the north gate",
        "Keep Dock 4 closed until inspection ends",
        "Confirm who will operate the extra forklift",
      ],
    },
  },
  "dock-availability.csv": {
    table: [
      ["Dock", "Available", "Notes"],
      ["Dock 2", "15:20", "Requires a second operator"],
      ["Dock 4", "Unavailable", "Inspection hold"],
      ["Annex", "Now", "Requires a pallet transfer"],
    ],
  },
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
  "handover-volume.csv": {
    table: [
      ["Shift", "Pallets"],
      ["Morning", "46"],
      ["Afternoon", "62"],
    ],
  },
  "label-checks.csv": {
    table: [
      ["Batch", "Matched", "Outstanding"],
      ["LBL-162", "14", "0"],
    ],
  },
};

const sampleSuggested = [
  fileSource("dispatch-handover.md", dispatchTask),
  fileSource("dock-availability.csv", dispatchTask),
  fileSource("refund-evidence.csv", refundTask),
];

const KIND: Record<InboxKind, { label: string; icon: IconSvgElement }> = {
  decision: { label: "Decision", icon: SplitIcon },
  pick: { label: "Pick one", icon: LayoutGridIcon },
  approval: { label: "Approval", icon: CheckmarkCircle02Icon },
  question: { label: "Question", icon: HelpCircleIcon },
};

const defaultLabels = {
  inbox: "Inbox",
  open: "Open",
  done: "Done",
  send: "Send",
  later: "Later",
  approve: "Approve",
  decline: "Decline",
  reopen: "Reopen",
  back: "Inbox",
  recommended: "Recommended",
  reply: "Or tell it something else…",
  answer: "Write your answer…",
  sent: "Sent – it'll take it from here",
  caughtUp: "You're all caught up",
  tasks: "View tasks",
  approval: "Approval",
};
export type InboxLabels = Partial<typeof defaultLabels> & {
  running?: (count: number) => string;
};

const number0 = new Intl.NumberFormat("en");

const ago = (at: number, now: number) => {
  const m = Math.max(0, Math.round((now - at) / 60_000));
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  return d === 1 ? "Yesterday" : `${d}d`;
};

const answerLabel = (item: InboxItem, a: InboxAnswer) => {
  if (a === "approve") return "Approved";
  if (a === "decline") return "Declined";
  const option = item.options?.find((o) => o.id === a.option)?.title;
  const text = a.text ? `“${a.text}”` : "";
  return [option, text].filter(Boolean).join(" – ") || "Answered";
};

type Draft = { option?: string; text: string };
const draftFor = (item: InboxItem): Draft => ({
  option: item.options?.find((o) => o.recommended)?.id,
  text: "",
});

export type RequestInboxScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  workspace?: string;

  items?: InboxItem[];

  running?: number;

  defaultTab?: InboxTab;

  defaultSelected?: string;

  onDecide?: (id: string, answer: InboxAnswer) => void;

  onLater?: (id: string) => void;

  onReopen?: (id: string) => void;

  onSelect?: (id: string | null) => void;

  tasks?: Record<string, InboxTaskInfo>;

  artifacts?: Record<string, InboxArtifact>;

  defaultOpenArtifacts?: { task: string; name: string }[];

  onOpenArtifact?: (task: string, name: string) => void;

  onArtifactChange?: (name: string, artifact: InboxArtifact) => void;

  suggested?: WorkspaceSource[];

  labels?: InboxLabels;

  loading?: boolean;

  empty?: boolean;
};

const noItems: InboxItem[] = [];
const noOpen: { task: string; name: string }[] = [];

const SENT_MS = 1100;
const FOLD_MS = 280;

export function RequestInboxScreen({
  workspace = refundBatch.workspace,
  items: itemProp = sampleItems,
  running = 3,
  defaultTab = "open",
  defaultSelected,
  onDecide,
  onLater,
  onReopen,
  onSelect,
  tasks = sampleTasks,
  artifacts = sampleArtifacts,
  defaultOpenArtifacts: openProp = sampleOpen,
  onOpenArtifact,
  onArtifactChange,
  suggested,
  labels: labelProp = {},
  loading,
  empty,
  ...props
}: RequestInboxScreenProps) {
  const itemList = empty ? noItems : itemProp;
  const defaultOpenArtifacts = empty ? noOpen : openProp;
  const labels = { ...defaultLabels, ...labelProp };
  const runningLine =
    labelProp.running ??
    ((n: number) =>
      n === 1
        ? "1 task keeps running in the background"
        : `${number0.format(n)} tasks keep running in the background`);

  const [items, setItems] = useState(itemList);
  useEffect(() => setItems(itemList), [itemList]);
  const start = defaultSelected ? itemList.find((i) => i.id === defaultSelected) : undefined;
  const [tab, setTab] = useState<InboxTab>(start ? (start.done ? "done" : "open") : defaultTab);
  const [picked, setPicked] = useState<Record<InboxTab, string | null>>({
    open: start && !start.done ? start.id : null,
    done: start?.done ? start.id : null,
  });
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [sent, setSent] = useState<{ id: string; label: string } | null>(null);
  const [leaving, setLeaving] = useState<string[]>([]);
  const [narrow, setNarrow] = useState(false);
  const [view, setView] = useState<"list" | "detail">(start ? "detail" : "list");
  const [now, setNow] = useState(() => Date.now());
  const [said, announce] = useAnnouncement();
  const [toast, showToast] = useToast();

  const root = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLHeadingElement>(null);
  const replyRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const emptyRef = useRef<HTMLHeadingElement>(null);
  const timers = useRef<number[]>([]);

  const focusNext = useRef<"head" | "row" | "empty" | null>(null);
  const narrowNow = useRef(false);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => {
      const next = el.offsetWidth < 640;
      if (next === narrowNow.current) return;
      narrowNow.current = next;
      setNarrow(next);
      setView("list");
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const openItems = useMemo(
    () => items.filter((i) => !i.done && !leaving.includes(i.id)),
    [items, leaving],
  );

  const openRows = useMemo(() => items.filter((i) => !i.done), [items]);
  const doneItems = useMemo(
    () => items.filter((i) => i.done).sort((a, b) => b.done!.at - a.done!.at),
    [items],
  );
  const shown = tab === "open" ? openItems : doneItems;
  const rows = tab === "open" ? openRows : doneItems;
  const currentId =
    sent?.id ?? (shown.some((i) => i.id === picked[tab]) ? picked[tab] : (shown[0]?.id ?? null));
  const current = items.find((i) => i.id === currentId) ?? null;
  const draft = current ? (drafts[current.id] ?? draftFor(current)) : { text: "" };

  const task = current?.task ?? "Task";
  const ws = useWorkArea({
    tabs: [
      {
        id: "task",
        title: (!loading && current?.task) || "Task",
        icon: CheckListIcon,
        content: loading ? (
          <TaskSkeleton />
        ) : !current ? (
          <div className={"ui-ib-center grid flex-1 place-items-center"}>
            <EmptyState
              bare
              icon={CheckListIcon}
              title="No task open"
              text="The task behind the item you pick shows up here."
            />
          </div>
        ) : (
          current && (
            <TaskPanel
              name={current.task}
              info={tasks[current.task]}
              waiting={openItems.filter((i) => i.task === current.task).length}
              decided={items
                .filter((i) => i.task === current.task && i.done && i.id !== current.id)
                .sort((a, b) => b.done!.at - a.done!.at)}
              now={now}
              onOpenDone={(id) => {
                setTab("done");
                setPicked((p) => ({ ...p, done: id }));
              }}
              onOpenArtifact={(name) => {
                ws.open(name, current.task);
              }}
            />
          )
        ),
      },
      ...defaultOpenArtifacts.map((f) => ({ artifact: f.name, from: f.task })),
    ],
    defaultTabs: ["task"],
    initialTabs: ["task", ...defaultOpenArtifacts.map((f) => f.name)],
    artifacts,
    onOpenArtifact: (name, from) => onOpenArtifact?.(from ?? task, name),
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
    if (loading || !current?.unread) return;
    const id = current.id;
    const t = window.setTimeout(
      () => setItems((l) => l.map((i) => (i.id === id ? { ...i, unread: false } : i))),
      600,
    );
    return () => window.clearTimeout(t);
  }, [current?.id, current?.unread, loading]);

  const lastSelected = useRef<string | null>(null);
  useEffect(() => {
    if (loading || lastSelected.current === currentId) return;
    lastSelected.current = currentId;
    onSelect?.(currentId);
  }, [currentId, onSelect, loading]);

  useEffect(() => {
    const to = focusNext.current;
    if (!to) return;
    focusNext.current = null;
    if (to === "head") headRef.current?.focus({ preventScroll: true });
    else if (to === "empty") emptyRef.current?.focus({ preventScroll: true });
    else if (to === "row")
      listRef.current
        ?.querySelector<HTMLElement>('[role="option"][tabindex="0"]')
        ?.focus({ preventScroll: true });
  });

  const focusInside = () => {
    const a = getActiveElement();
    return !a || a === document.body || !!root.current?.contains(a);
  };
  const setDraft = (id: string, next: Partial<Draft>) =>
    setDrafts((d) => {
      const item = items.find((i) => i.id === id);
      const base = d[id] ?? (item ? draftFor(item) : { text: "" });
      return { ...d, [id]: { ...base, ...next } };
    });

  const select = (id: string, focus?: "row" | "head") => {
    setPicked((p) => ({ ...p, [tab]: id }));
    if (focus) focusNext.current = focus;
  };
  const move = (step: number) => {
    if (!shown.length || sent) return;
    const at = shown.findIndex((i) => i.id === currentId);
    const next = shown[Math.min(shown.length - 1, Math.max(0, at + step))];
    if (!next || next.id === currentId) return;
    const inList = !!listRef.current?.contains(getActiveElement());
    const inDetail =
      !inList && !!root.current?.querySelector(".ui-ib-detail")?.contains(getActiveElement());
    select(next.id, inList ? "row" : inDetail ? "head" : undefined);
  };
  const openDetail = (focus = true) => {
    if (!narrow) return;
    setView("detail");
    if (focus) focusNext.current = "head";
  };
  const backToList = () => {
    setView("list");
    focusNext.current = "row";
  };
  const switchTab = (t: InboxTab) => {
    if (sent) return;
    setTab(t);
  };

  const finish = (item: InboxItem, answer: InboxAnswer) => {
    const label = answerLabel(item, answer);
    const inside = focusInside();
    setSent({ id: item.id, label });
    onDecide?.(item.id, answer);
    const left = openItems.length - 1;
    announce(`Sent. ${left > 0 ? `${number0.format(left)} left.` : "You're all caught up."}`);

    if (inside) focusNext.current = "head";
    const at = openItems.findIndex((i) => i.id === item.id);
    const next = openItems[at + 1] ?? openItems[at - 1];
    timers.current.push(
      window.setTimeout(() => {
        setLeaving((l) => [...l, item.id]);
        setPicked((p) => ({ ...p, open: next?.id ?? null }));
        setSent(null);
        if (inside) focusNext.current = next ? "head" : "empty";
      }, SENT_MS),
      window.setTimeout(() => {
        setItems((l) =>
          l.map((i) =>
            i.id === item.id ? { ...i, unread: false, done: { answer, at: Date.now(), label } } : i,
          ),
        );
        setLeaving((l) => l.filter((id) => id !== item.id));
      }, SENT_MS + FOLD_MS),
    );
  };

  const nudge = (text: string) => {
    showToast(text);
    announce(text);
  };
  const send = (option?: string) => {
    if (!current || current.done || sent) return;
    const choice = option ?? draft.option;
    const text = draft.text.trim();
    if (current.kind === "approval") return finish(current, text ? { text } : "approve");
    if (current.kind === "question") {
      if (!text) return nudge("Write an answer first");
      return finish(current, { text });
    }
    if (!choice && !text) return nudge("Pick an option first");
    finish(current, { ...(choice ? { option: choice } : {}), ...(text ? { text } : {}) });
  };
  const decline = () => {
    if (current && !current.done && !sent) finish(current, "decline");
  };
  const later = () => {
    if (!current || current.done || sent) return;
    if (openItems.length < 2) return nudge("It's the only one left");
    const at = openItems.findIndex((i) => i.id === current.id);
    const next = openItems[at + 1] ?? openItems[0];
    const inside = focusInside();
    setItems((l) => [...l.filter((i) => i.id !== current.id), { ...current, unread: false }]);
    setPicked((p) => ({ ...p, open: next.id }));
    onLater?.(current.id);
    if (inside) focusNext.current = "head";
    showToast("Moved to the end of the list");
    announce(`Later. Next: ${next.question}`);
  };
  const reopen = () => {
    if (!current?.done) return;
    const item = { ...current, done: undefined };
    setItems((l) => [item, ...l.filter((i) => i.id !== item.id)]);
    setDrafts((d) => ({ ...d, [item.id]: draftFor(item) }));
    setTab("open");
    setPicked((p) => ({ ...p, open: item.id }));
    onReopen?.(item.id);
    focusNext.current = "head";
    announce(`Reopened. ${number0.format(openItems.length + 1)} open.`);
  };
  const pickIndex = (i: number) => {
    const o = current?.options?.[i];
    if (!o || !current || current.done || sent) return;
    setDraft(current.id, { option: o.id });
  };
  const focusReply = () => {
    if (!current || current.done || sent) return;
    if (narrow && view === "list") setView("detail");
    window.requestAnimationFrame(() => replyRef.current?.focus());
  };

  const onKey = (e: globalThis.KeyboardEvent) => {
    if (loading) return;
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const t = getActiveElement();
    if (t && t !== document.body && !root.current?.contains(t)) return;
    if (isTyping(t)) {
      if (e.key === "Escape") {
        e.preventDefault();
        headRef.current?.focus({ preventScroll: true });
      } else if (e.key === "Enter" && !e.shiftKey && (t as HTMLElement).closest(".ui-ib-detail")) {
        e.preventDefault();
        send();
      }
      return;
    }
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const onRow = !!(t as HTMLElement | null)?.closest('[role="option"]');
    if (k === "Escape") {
      if (narrow && view === "detail") {
        e.preventDefault();
        backToList();
      }
      return;
    }
    if (
      k === "j" ||
      k === "k" ||
      ((k === "ArrowDown" || k === "ArrowUp") && (!t || t === document.body))
    ) {
      e.preventDefault();
      if (narrow && view === "detail" && (k === "ArrowDown" || k === "ArrowUp")) return;
      return move(k === "j" || k === "ArrowDown" ? 1 : -1);
    }
    if (tab !== "open" || !current) return;
    if (/^[1-9]$/.test(k) && current.options?.length && (!narrow || view === "detail")) {
      e.preventDefault();
      return pickIndex(Number(k) - 1);
    }
    if (k === "l") {
      e.preventDefault();
      return later();
    }
    if (k === "r" || k === "/") {
      e.preventDefault();
      return focusReply();
    }
    if (k === "Enter") {
      const el = t as HTMLElement | null;
      const radio = el?.closest<HTMLElement>('[role="radio"]');
      if (radio) {
        e.preventDefault();
        return send(radio.dataset.option);
      }

      if (el && el !== document.body && el.closest("button, a, [role='tab']")) return;
      if (narrow && view === "list") {
        if (onRow) {
          e.preventDefault();
          openDetail();
        }
        return;
      }
      e.preventDefault();
      send();
    }
  };
  useWindowKeyDown(onKey);

  const onListKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      return move(step);
    }
    if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const target = e.key === "Home" ? shown[0] : shown[shown.length - 1];
      if (target && !sent) select(target.id, "row");
      return;
    }
    if (e.key === " " && narrow) {
      e.preventDefault();
      openDetail();
    }
  };

  const showList = !narrow || view === "list";
  const showDetail = !narrow || view === "detail";

  const noData = (
    <div className={"ui-ib-center grid flex-1 place-items-center"}>
      <EmptyState
        bare
        icon={InboxIcon}
        title="Nothing in your inbox yet"
        text="When the orchestrator needs a decision, an approval or an answer from you, it lands here."
        action={
          <Button
            variant="secondary"
            size="sm"
            icon={<Icon icon={Message01Icon} size={15} />}
            onClick={() => props.onNavigate?.("Thread")}
          >
            Go to Thread
          </Button>
        }
      />
    </div>
  );
  const headingId = useId();
  const openCount = openItems.length;

  return (
    <WorkspaceShellScreen
      active="Inbox"
      nav={nav(loading ? 0 : openCount)}
      groups={groups}
      workspace={workspace}
      workspaceMeta="Pro · Personal"
      sideCards={false}
      workArea={ws}
      panelTitle="Task"
      panelWidth={{ default: 380, min: 300, max: 520 }}
      {...props}
    >
      <div
        ref={root}
        className="ui-ib"
        data-narrow={narrow || undefined}
        data-view={narrow ? view : undefined}
      >
        {showList && (
          <aside className={"ui-ib-list flex flex-col min-w-0 min-h-0"} aria-label={labels.inbox}>
            <header
              className={"ui-ib-list__head flex flex-none items-center justify-between gap-2"}
            >
              <h1
                className={
                  "ui-ib-list__title flex items-baseline gap-2 min-w-0 m-0 text-[13px] font-medium leading-5"
                }
              >
                {labels.inbox}
                {!loading && (
                  <span
                    className={
                      "ui-ib-num tabular-nums ui-ib-list__count text-[13px] font-normal [color:var(--ui-shell-faint)]"
                    }
                    aria-label={`${number0.format(openCount)} open`}
                  >
                    {openCount > 0 ? number0.format(openCount) : ""}
                  </span>
                )}
              </h1>
              <div
                className={"ui-ib-seg flex flex-none gap-0.5"}
                role="tablist"
                aria-label="Show"
                onKeyDown={(e) => rove(e, ["open", "done"] as const, tab, switchTab)}
              >
                {(["open", "done"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    id={`ui-ib-tab-${t}`}
                    aria-selected={tab === t}
                    aria-controls="ui-ib-rows"
                    tabIndex={tab === t ? 0 : -1}
                    onClick={() => switchTab(t)}
                  >
                    {t === "open" ? labels.open : labels.done}
                  </button>
                ))}
              </div>
            </header>
            {loading ? (
              <Loading
                label={labels.inbox}
                className={
                  "ui-ib-rows flex-1 min-h-0 overflow-y-auto [padding:6px_8px_16px] outline-none"
                }
              >
                {SKEL_QS.map((w, i) => (
                  <div
                    key={i}
                    className={
                      "ui-ib-row grid items-start gap-x-3 h-14 overflow-hidden cursor-pointer"
                    }
                    data-skel=""
                  >
                    <span
                      className={"ui-ib-skel-line flex items-center min-w-0"}
                      style={{ height: 20 }}
                    >
                      <Skeleton width={16} height={16} radius={4} />
                    </span>
                    <span className={"ui-ib-row__text flex flex-col min-w-0"}>
                      <SkelLine h={20} w={w} />
                      <SkelLine h={16} w={SKEL_TASKS[i]} small />
                    </span>
                  </div>
                ))}
              </Loading>
            ) : narrow && items.length === 0 ? (
              noData
            ) : (
              <div
                ref={listRef}
                id="ui-ib-rows"
                className={
                  "ui-ib-rows flex-1 min-h-0 overflow-y-auto [padding:6px_8px_16px] outline-none"
                }
                role="listbox"
                aria-labelledby={`ui-ib-tab-${tab}`}
                onKeyDown={onListKey}
              >
                {rows.map((item) => (
                  <InboxRow
                    key={item.id}
                    item={item}
                    now={now}
                    selected={item.id === currentId}
                    tabStop={item.id === currentId || (!currentId && item === rows[0])}
                    sending={sent?.id === item.id}
                    gone={leaving.includes(item.id)}
                    onPick={() => {
                      if (sent) return;
                      select(item.id);
                      openDetail(false);
                    }}
                  />
                ))}
                {rows.length === 0 && (
                  <p className={"ui-ib-rows__empty m-0 text-[13px] leading-5"}>
                    {tab === "open" ? "Nothing waiting on you" : "Nothing done yet"}
                  </p>
                )}
              </div>
            )}
          </aside>
        )}

        {showDetail && (
          <section
            className={"ui-ib-detail relative flex flex-col min-w-0 min-h-0 overflow-y-auto"}
            aria-labelledby={!loading && current ? headingId : undefined}
            aria-label={!loading && current ? undefined : labels.inbox}
          >
            {narrow && (
              <div className={"ui-ib-back sticky top-0 z-2 flex items-center"}>
                <button
                  type="button"
                  className={
                    "ui-ib-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease] ui-ib-btn--quiet"
                  }
                  onClick={backToList}
                >
                  <Icon icon={ArrowLeft01Icon} size={16} />
                  <span>{labels.back}</span>
                </button>
              </div>
            )}
            {loading ? (
              <ColumnSkeleton />
            ) : current ? (
              <article
                key={current.id}
                className={"ui-ib-col box-border w-full max-w-[640px]"}
                data-sent={sent?.id === current.id || undefined}
              >
                <p
                  className={"ui-ib-meta flex items-center gap-2 min-w-0 m-0 text-[12px] leading-4"}
                >
                  <span
                    className={"ui-ib-meta__glyph grid flex-none place-items-center w-3.5 h-4"}
                    data-kind={current.done ? "done" : current.kind}
                    aria-hidden="true"
                  >
                    <Icon icon={current.done ? Tick02Icon : KIND[current.kind].icon} size={14} />
                  </span>
                  {current.kind === "approval" && !current.done && (
                    <span
                      className={
                        "ui-ib-badge flex-none text-[11px] font-medium leading-[18px] whitespace-nowrap"
                      }
                      data-tone="approval"
                    >
                      {labels.approval}
                    </span>
                  )}
                  <span
                    className={
                      "ui-ib-meta__text flex gap-1.5 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                    }
                  >
                    {current.task}
                    <i aria-hidden="true">·</i>
                    {current.done ? labels.done : agoLong(current.at, now)}
                  </span>
                </p>
                <h2
                  ref={headRef}
                  id={headingId}
                  className={
                    "ui-ib-q [margin:10px_0_0] text-[24px] font-medium leading-8 [letter-spacing:-0.24px] [color:var(--ui-shell-ink)] text-balance wrap-anywhere"
                  }
                  tabIndex={-1}
                  dir="auto"
                >
                  {current.question}
                </h2>

                {current.done ? (
                  <DoneView
                    item={current}
                    now={now}
                    reopenLabel={labels.reopen}
                    onReopen={reopen}
                    onOpenArtifact={(name) => ws.open(name, current.task)}
                  />
                ) : sent?.id === current.id ? (
                  <Sent title={labels.sent} detail={sent.label} />
                ) : (
                  <>
                    {current.context && (
                      <p
                        className={
                          "ui-ib-context [display:-webkit-box] [margin:12px_0_0] overflow-hidden text-[14px] leading-[22px] [color:var(--ui-shell-text)] text-pretty"
                        }
                        dir="auto"
                      >
                        {current.context}
                      </p>
                    )}
                    <div className={"ui-ib-answer mt-8"}>
                      {current.kind === "decision" && current.options && (
                        <Options
                          options={current.options}
                          value={draft.option}
                          recommended={labels.recommended}
                          onPick={(id) => setDraft(current.id, { option: id })}
                        />
                      )}
                      {current.kind === "pick" && current.options && (
                        <Variants
                          options={current.options}
                          value={draft.option}
                          onPick={(id) => setDraft(current.id, { option: id })}
                        />
                      )}
                      {current.kind === "approval" && current.facts && (
                        <Facts facts={current.facts} />
                      )}
                      {current.kind === "question" && (
                        <Answer
                          inputRef={replyRef as RefObject<HTMLTextAreaElement | null>}
                          value={draft.text}
                          placeholder={labels.answer}
                          suggestions={current.suggestions ?? []}
                          onChange={(text) => setDraft(current.id, { text })}
                        />
                      )}
                    </div>
                    <div className={"ui-ib-foot flex items-center gap-2 mt-4"}>
                      {current.kind !== "question" && (
                        <input
                          ref={replyRef as RefObject<HTMLInputElement | null>}
                          className={
                            "ui-ib-reply box-border flex-1 min-w-0 h-8 py-0 px-3 [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-ink)] outline-none [transition:box-shadow_140ms_ease]"
                          }
                          type="text"
                          value={draft.text}
                          placeholder={labels.reply}
                          aria-label="Tell it something else"
                          aria-keyshortcuts="R"
                          dir="auto"
                          onChange={(e) => setDraft(current.id, { text: e.target.value })}
                        />
                      )}
                      <div className={"ui-ib-actions flex flex-none items-center gap-2 ml-auto"}>
                        <button
                          type="button"
                          className={
                            "ui-ib-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease] ui-ib-btn--quiet"
                          }
                          aria-keyshortcuts="L"
                          onClick={later}
                        >
                          <span>{labels.later}</span>
                        </button>
                        {current.kind === "approval" && (
                          <button
                            type="button"
                            className={
                              "ui-ib-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease]"
                            }
                            onClick={decline}
                          >
                            <span>{labels.decline}</span>
                          </button>
                        )}
                        <SendButton
                          label={
                            current.kind === "approval" && !draft.text.trim()
                              ? labels.approve
                              : labels.send
                          }
                          ready={
                            current.kind === "approval" ||
                            (current.kind === "question"
                              ? !!draft.text.trim()
                              : !!draft.option || !!draft.text.trim())
                          }
                          onSend={() => send()}
                        />
                      </div>
                    </div>
                  </>
                )}
              </article>
            ) : items.length === 0 ? (
              noData
            ) : tab === "open" ? (
              <CaughtUp
                headRef={emptyRef}
                title={labels.caughtUp}
                text={runningLine(running)}
                action={labels.tasks}
                onAction={() => props.onNavigate?.("Tasks")}
              />
            ) : (
              <div className={"ui-ib-center grid flex-1 place-items-center"}>
                <EmptyState
                  bare
                  icon={Tick02Icon}
                  title="Nothing done yet"
                  text="What you answer shows up here, with what you chose."
                />
              </div>
            )}
          </section>
        )}

        <p
          className={
            "ui-ib-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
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

const SKEL_QS = [212, 176, 236, 160, 196];
const SKEL_TASKS = [96, 120, 84, 108, 92];

function SkelLine({ h, w, small }: { h: number; w: number | string; small?: boolean }) {
  return (
    <span className={"ui-ib-skel-line flex items-center min-w-0"} style={{ height: h }}>
      <Skeleton width={w} height={small ? 8 : 10} />
    </span>
  );
}

function ColumnSkeleton() {
  return (
    <Loading label="Loading the item" className={"ui-ib-col box-border w-full max-w-[640px]"}>
      <div
        className={"ui-ib-meta flex items-center gap-2 min-w-0 m-0 text-[12px] leading-4"}
        data-skel=""
      >
        <Skeleton width={14} height={14} radius={4} />
        <Skeleton width={136} height={8} />
      </div>
      <div
        className={
          "ui-ib-q [margin:10px_0_0] text-[24px] font-medium leading-8 [letter-spacing:-0.24px] [color:var(--ui-shell-ink)] text-balance wrap-anywhere ui-ib-skel-q flex items-center h-8"
        }
        data-skel=""
      >
        <Skeleton width="72%" height={16} />
      </div>
      <div
        className={
          "ui-ib-context [display:-webkit-box] [margin:12px_0_0] overflow-hidden text-[14px] leading-[22px] [color:var(--ui-shell-text)] text-pretty ui-ib-skel-context"
        }
        data-skel=""
      >
        <SkelLine h={22} w="94%" />
        <SkelLine h={22} w="58%" />
      </div>
      <div className={"ui-ib-answer mt-8"}>
        <div className={"ui-ib-options flex flex-col gap-0.5 p-1"} data-skel="">
          {[
            [120, 236],
            [96, 200],
            [148, 252],
          ].map(([t, d], i) => (
            <div key={i} className={"ui-ib-opt grid gap-x-3 w-full min-h-14 text-left"}>
              <Skeleton width={20} height={20} radius={5} />
              <span className={"ui-ib-opt__body flex flex-col min-w-0"}>
                <SkelLine h={20} w={t} />
                <SkelLine h={20} w={d} />
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className={"ui-ib-foot flex items-center gap-2 mt-4"} data-skel="">
        <Skeleton className="ui-ib-skel-reply" width="auto" height={32} radius={8} />
        <div className={"ui-ib-actions flex flex-none items-center gap-2 ml-auto"}>
          <Skeleton width={68} height={28} radius={6} />
          <Skeleton width={64} height={28} radius={6} />
        </div>
      </div>
    </Loading>
  );
}

function TaskSkeleton() {
  return (
    <Loading label="Loading the task" className={"ui-ib-task flex flex-col gap-5"}>
      <div className={"ui-ib-skel-goal grid"} data-skel="">
        <SkelLine h={20} w="92%" />
        <SkelLine h={20} w="56%" />
      </div>
      <dl className={"ui-ib-task__props grid gap-0.5 m-0"} data-skel="">
        {(["Status", "Project", "Started"] as const).map((l, i) => (
          <div key={l}>
            <dt>{l}</dt>
            <dd>
              <Skeleton width={[112, 72, 80][i]} height={10} />
            </dd>
          </div>
        ))}
      </dl>
      <section className={"ui-ib-task__section flex flex-col gap-2"} data-skel="">
        <h3 className={"ui-ib-task__label flex gap-1.5 m-0 text-[12px] font-medium leading-4"}>
          Steps
        </h3>
        <div className={"ui-ib-steps grid list-none"}>
          {[148, 168, 88, 120].map((w, i) => (
            <div
              key={i}
              className={"ui-ib-step relative flex items-center gap-2.5 min-h-7 text-[13px]"}
            >
              <Skeleton width={15} height={15} radius="50%" />
              <Skeleton width={w} height={10} />
            </div>
          ))}
        </div>
      </section>
    </Loading>
  );
}

function InboxRow({
  item,
  now,
  selected,
  tabStop,
  sending,
  gone,
  onPick,
}: {
  item: InboxItem;
  now: number;
  selected: boolean;
  tabStop: boolean;
  sending: boolean;
  gone: boolean;
  onPick: () => void;
}) {
  const kind = KIND[item.kind];
  const time = item.done ? ago(item.done.at, now) : ago(item.at, now);
  return (
    <div className={"ui-ib-row-wrap grid"} data-gone={gone || undefined}>
      <div
        role="option"
        className={"ui-ib-row grid items-start gap-x-3 h-14 overflow-hidden cursor-pointer"}
        data-id={item.id}
        aria-selected={selected}
        aria-label={`${kind.label}: ${item.question}. ${item.task}, ${item.done ? `answered ${agoLong(item.done.at, now)}` : agoLong(item.at, now)}${item.unread ? ", unread" : ""}`}
        tabIndex={tabStop && !gone ? 0 : -1}
        title={item.question}
        data-sending={sending || undefined}
        onClick={onPick}
      >
        <span
          className={"ui-ib-row__glyph grid place-items-center h-5"}
          data-kind={sending || item.done ? "done" : item.kind}
          aria-hidden="true"
        >
          <Icon icon={sending || item.done ? Tick02Icon : kind.icon} size={16} />
        </span>
        <span className={"ui-ib-row__text flex flex-col min-w-0"}>
          <span
            className={
              "ui-ib-row__q overflow-hidden text-[13px] leading-5 whitespace-nowrap text-ellipsis"
            }
            dir="auto"
          >
            {item.question}
          </span>
          <span
            className={
              "ui-ib-row__meta flex gap-1.5 min-w-0 text-[12px] leading-4 whitespace-nowrap"
            }
          >
            <span className={"ui-ib-row__task min-w-0 overflow-hidden text-ellipsis"} dir="auto">
              {item.task}
            </span>
            <i aria-hidden="true">·</i>
            <span className={"ui-ib-num tabular-nums"}>{time}</span>
          </span>
        </span>
        <span
          className={"ui-ib-dot w-1.5 h-1.5 mt-[7px] rounded-[50%] opacity-0"}
          data-on={item.unread || undefined}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

function Options({
  options,
  value,
  recommended,
  onPick,
}: {
  options: InboxOption[];
  value?: string;
  recommended: string;
  onPick: (id: string) => void;
}) {
  const ids = options.map((o) => o.id);
  return (
    <div
      className={"ui-ib-options flex flex-col gap-0.5 p-1"}
      role="radiogroup"
      aria-label="Options"
      onKeyDown={(e) => rove(e, ids, value ?? "", onPick)}
    >
      {options.map((o, i) => {
        const on = value === o.id;
        const more = [
          ...(o.pros ?? []).slice(0, 2).map((t) => ["+", t] as const),
          ...(o.cons ?? []).slice(0, 2).map((t) => ["–", t] as const),
        ];
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            className={"ui-ib-opt grid gap-x-3 w-full min-h-14 text-left"}
            data-option={o.id}
            aria-checked={on}
            aria-keyshortcuts={i < 9 ? String(i + 1) : undefined}
            tabIndex={on || (!value && i === 0) ? 0 : -1}
            onClick={() => onPick(o.id)}
          >
            <span
              className={
                "ui-ib-opt__num grid place-items-center w-5 h-5 [border-radius:var(--ui-radius-sm,_5px)] [box-shadow:inset_0_0_0_0.5px_var(--ui-shell-line-strong)] text-[11px] leading-5 [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease,_box-shadow_140ms_ease] ui-ib-num tabular-nums"
              }
              aria-hidden="true"
            >
              {i + 1}
            </span>
            <span className={"ui-ib-opt__body flex flex-col min-w-0"}>
              <span className={"ui-ib-opt__head flex items-center gap-2 min-w-0 h-5"}>
                <span
                  className={
                    "ui-ib-opt__title min-w-0 overflow-hidden text-[13px] font-medium leading-5 whitespace-nowrap text-ellipsis"
                  }
                  dir="auto"
                >
                  {o.title}
                </span>
                {o.recommended && (
                  <span
                    className={
                      "ui-ib-badge flex-none text-[11px] font-medium leading-[18px] whitespace-nowrap"
                    }
                    data-tone="rec"
                  >
                    {recommended}
                  </span>
                )}
              </span>
              {o.summary && (
                <span
                  className={
                    "ui-ib-opt__sum overflow-hidden text-[13px] leading-5 whitespace-nowrap text-ellipsis"
                  }
                  dir="auto"
                >
                  {o.summary}
                </span>
              )}
              {more.length > 0 && (
                <span
                  className={"ui-ib-opt__more grid opacity-0"}
                  data-open={on || undefined}
                  aria-hidden={!on}
                >
                  <span className={"ui-ib-opt__more-in flex flex-col min-h-0 overflow-hidden"}>
                    {more.map(([sign, t]) => (
                      <span
                        key={sign + t}
                        className={"ui-ib-opt__line flex gap-2 text-[12px] leading-[18px]"}
                        data-sign={sign === "+" ? "pro" : "con"}
                      >
                        <b aria-hidden="true">{sign}</b>
                        <span
                          className={
                            "ui-ib-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
                          }
                        >
                          {sign === "+" ? "Pro: " : "Con: "}
                        </span>
                        <span dir="auto">{t}</span>
                      </span>
                    ))}
                  </span>
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Variants({
  options,
  value,
  onPick,
}: {
  options: InboxOption[];
  value?: string;
  onPick: (id: string) => void;
}) {
  const ids = options.map((o) => o.id);
  return (
    <div
      className={"ui-ib-variants grid gap-1.5 m-[-6px]"}
      role="radiogroup"
      aria-label="Variants"
      style={{ "--n": options.length } as CSSProperties}
      onKeyDown={(e) => rove(e, ids, value ?? "", onPick)}
    >
      {options.map((o, i) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          className={"ui-ib-variant flex flex-col gap-2 min-w-0 text-left"}
          data-option={o.id}
          aria-checked={value === o.id}
          aria-keyshortcuts={i < 9 ? String(i + 1) : undefined}
          tabIndex={value === o.id || (!value && i === 0) ? 0 : -1}
          onClick={() => onPick(o.id)}
        >
          <span className={"ui-ib-variant__thumb block overflow-hidden rounded-[6px]"}>
            {o.preview ?? <Wireframe blocks={o.wireframe ?? []} />}
          </span>
          <span className={"ui-ib-variant__label flex items-center gap-2 min-w-0"}>
            <span
              className={
                "ui-ib-variant__num grid flex-none place-items-center w-[18px] h-[18px] [border-radius:var(--ui-radius-sm,_5px)] [box-shadow:inset_0_0_0_0.5px_var(--ui-shell-line-strong)] text-[11px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-ib-num tabular-nums"
              }
              aria-hidden="true"
            >
              {i + 1}
            </span>
            <span
              className={
                "ui-ib-variant__title min-w-0 overflow-hidden text-[13px] font-medium leading-5 whitespace-nowrap text-ellipsis"
              }
              dir="auto"
            >
              {o.title}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

function Facts({ facts }: { facts: InboxFact[] }) {
  return (
    <dl className={"ui-ib-facts m-0"}>
      {facts.map((f) => (
        <div key={f.label} className={"ui-ib-fact grid gap-x-3 items-center min-h-10"}>
          <dt>{f.label}</dt>
          <dd dir="auto" title={f.value}>
            {f.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Answer({
  inputRef,
  value,
  placeholder,
  suggestions,
  onChange,
}: {
  inputRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
  placeholder: string;
  suggestions: string[];
  onChange: (text: string) => void;
}) {
  return (
    <div className={"ui-ib-free flex flex-col gap-3"}>
      <textarea
        ref={inputRef}
        className={
          "ui-ib-reply box-border flex-1 min-w-0 h-8 py-0 px-3 [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-ink)] outline-none [transition:box-shadow_140ms_ease] ui-ib-reply--area"
        }
        rows={3}
        value={value}
        placeholder={placeholder}
        aria-label="Your answer"
        aria-keyshortcuts="R"
        dir="auto"
        onChange={(e) => onChange(e.target.value)}
      />
      {suggestions.length > 0 && (
        <div className={"ui-ib-chips flex flex-wrap gap-1.5"} role="group" aria-label="Suggestions">
          {suggestions.slice(0, 3).map((s) => (
            <button
              key={s}
              type="button"
              className={
                "ui-ib-chip h-7 max-w-full overflow-hidden text-[13px] whitespace-nowrap text-ellipsis"
              }
              aria-pressed={value === s}
              onClick={() => {
                onChange(s);
                inputRef.current?.focus();
              }}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SendButton({
  label,
  ready,
  onSend,
}: {
  label: string;
  ready: boolean;
  onSend: () => void;
}) {
  return (
    <button
      type="button"
      className={
        "ui-ib-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease] ui-ib-btn--send"
      }
      aria-disabled={!ready || undefined}
      aria-keyshortcuts="Enter"
      onClick={onSend}
    >
      <span>{label}</span>
    </button>
  );
}

function Sent({ title, detail }: { title: string; detail: string }) {
  return (
    <div className={"ui-ib-sent flex items-start gap-3 mt-8"}>
      <svg
        className={"ui-ib-sent__mark flex-none w-6 h-6 overflow-visible"}
        viewBox="0 0 24 24"
        width="24"
        height="24"
        aria-hidden="true"
      >
        <circle className={"ui-ib-sent__ring stroke-none"} cx="12" cy="12" r="10.25" />
        <path className={"ui-ib-sent__tick fill-none"} d="m7.6 12.3 3 3 5.8-6.2" pathLength={1} />
      </svg>
      <div className={"ui-ib-sent__text flex flex-col min-w-0 pt-0.5"}>
        <b>{title}</b>
        <span dir="auto">{detail}</span>
      </div>
    </div>
  );
}

function DoneView({
  item,
  now,
  reopenLabel,
  onReopen,
  onOpenArtifact,
}: {
  item: InboxItem;
  now: number;
  reopenLabel: string;
  onReopen: () => void;
  onOpenArtifact: (name: string) => void;
}) {
  const d = item.done!;
  const a = d.answer;
  const chosen =
    typeof a === "object" && a.option ? item.options?.find((o) => o.id === a.option) : undefined;
  const words = typeof a === "object" ? a.text : undefined;
  const label = d.label ?? answerLabel(item, a);
  const outcome = (d.outcome ?? []).slice(0, 3);
  const files = d.artifacts ?? [];
  return (
    <div className={"ui-ib-done flex flex-col gap-4 mt-7"}>
      {item.context && (
        <p
          className={
            "ui-ib-context [display:-webkit-box] [margin:12px_0_0] overflow-hidden text-[14px] leading-[22px] [color:var(--ui-shell-text)] text-pretty ui-ib-context--done"
          }
          dir="auto"
        >
          {item.context}
        </p>
      )}
      <div className={"ui-ib-chosen text-[13px] leading-5"}>
        <div
          className={"ui-ib-chosen__row flex items-center gap-2.5 min-h-11"}
          data-declined={a === "decline" || undefined}
        >
          <Icon icon={a === "decline" ? Cancel01Icon : Tick02Icon} size={16} />
          <span
            className={
              "ui-ib-chosen__label flex-1 min-w-0 overflow-hidden font-medium whitespace-nowrap text-ellipsis"
            }
            dir="auto"
            title={label}
          >
            {label}
          </span>
          <span className={"ui-ib-chosen__when flex-none text-[12px]"}>{agoLong(d.at, now)}</span>
        </div>
        {(chosen?.summary ||
          (chosen?.pros?.length ?? 0) > 0 ||
          (item.kind === "pick" && chosen?.wireframe) ||
          (item.kind === "approval" && item.facts?.length) ||
          words) && (
          <div className={"ui-ib-chosen__body flex items-start gap-3.5 mt-[-6px]"}>
            {item.kind === "pick" && chosen?.wireframe && (
              <span className={"ui-ib-chosen__thumb flex-none w-24 overflow-hidden rounded-[6px]"}>
                <Wireframe blocks={chosen.wireframe} />
              </span>
            )}
            <div className={"ui-ib-chosen__lines flex flex-col gap-0.5 min-w-0"}>
              {chosen?.summary && (
                <span className={"ui-ib-chosen__sum text-[13px] leading-5"} dir="auto">
                  {chosen.summary}
                </span>
              )}
              {chosen?.pros?.slice(0, 2).map((t) => (
                <span
                  key={t}
                  className={"ui-ib-opt__line flex gap-2 text-[12px] leading-[18px]"}
                  data-sign="pro"
                >
                  <b aria-hidden="true">+</b>
                  <span dir="auto">{t}</span>
                </span>
              ))}
              {item.kind === "approval" &&
                item.facts?.map((f) => (
                  <span
                    key={f.label}
                    className={"ui-ib-chosen__fact grid gap-3 text-[12px] leading-5"}
                  >
                    <span>{f.label}</span>
                    <span dir="auto" title={f.value}>
                      {f.value}
                    </span>
                  </span>
                ))}
              {words && (
                <span className={"ui-ib-chosen__words text-[13px] leading-5"} dir="auto">
                  “{words}”
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {(outcome.length > 0 || files.length > 0) && (
        <section className={"ui-ib-since flex flex-col gap-2"} aria-label="Since then">
          <h3 className={"ui-ib-task__label flex gap-1.5 m-0 text-[12px] font-medium leading-4"}>
            Since then
          </h3>
          {outcome.length > 0 && (
            <ul className={"ui-ib-since__list grid gap-1 m-0 p-0 list-none"}>
              {outcome.map((t) => (
                <li key={t} dir="auto">
                  {t}
                </li>
              ))}
            </ul>
          )}
          {files.length > 0 && <ArtifactChips names={files} onOpen={onOpenArtifact} />}
        </section>
      )}

      <div
        className={"ui-ib-actions flex flex-none items-center gap-2 ml-auto ui-ib-actions--start"}
      >
        <button
          type="button"
          className={
            "ui-ib-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease]"
          }
          onClick={onReopen}
        >
          <Icon icon={ArrowTurnBackwardIcon} size={16} />
          <span>{reopenLabel}</span>
        </button>
      </div>
    </div>
  );
}

function CaughtUp({
  headRef,
  title,
  text,
  action,
  onAction,
}: {
  headRef: RefObject<HTMLHeadingElement | null>;
  title: string;
  text: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <div className={"ui-ib-center grid flex-1 place-items-center"}>
      <div className={"ui-ib-caught flex flex-col items-center text-center"}>
        <svg
          className={
            "ui-ib-sent__mark flex-none w-6 h-6 overflow-visible ui-ib-caught__mark w-9 h-9"
          }
          viewBox="0 0 24 24"
          width="24"
          height="24"
          aria-hidden="true"
        >
          <circle className={"ui-ib-sent__ring stroke-none"} cx="12" cy="12" r="10.25" />
          <path className={"ui-ib-sent__tick fill-none"} d="m7.6 12.3 3 3 5.8-6.2" pathLength={1} />
        </svg>
        <h2
          ref={headRef}
          className={"ui-ib-caught__title text-[15px] font-medium leading-6"}
          tabIndex={-1}
        >
          {title}
        </h2>
        <p className={"ui-ib-caught__text text-[13px] leading-5"}>{text}</p>
        <button
          type="button"
          className={
            "ui-ib-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease]"
          }
          onClick={onAction}
        >
          <Icon icon={CheckListIcon} size={16} />
          <span>{action}</span>
        </button>
      </div>
    </div>
  );
}

function ProgressRing({ value }: { value: number }) {
  const r = 2;
  const c = 2 * Math.PI * r;
  return (
    <svg
      className={"ui-ib-ring flex-none"}
      viewBox="0 0 14 14"
      width="14"
      height="14"
      aria-hidden="true"
    >
      <circle cx="7" cy="7" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle
        cx="7"
        cy="7"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth={r * 2}
        strokeDasharray={`${c * Math.min(1, Math.max(0, value))} ${c}`}
        transform="rotate(-90 7 7)"
      />
    </svg>
  );
}

function TaskPanel({
  name,
  info = {},
  waiting,
  decided,
  now,
  onOpenDone,
  onOpenArtifact,
}: {
  name: string;
  info?: InboxTaskInfo;
  waiting: number;
  decided: InboxItem[];
  now: number;
  onOpenDone: (id: string) => void;
  onOpenArtifact: (name: string) => void;
}) {
  const steps = info.steps ?? [];
  const doneSteps = steps.filter((x) => x.done).length;
  const next = steps.findIndex((x) => !x.done);
  const status =
    info.status === "done"
      ? "Done"
      : info.status === "paused"
        ? "Paused"
        : waiting > 0
          ? "Waiting on you"
          : "Running";
  return (
    <div className={"ui-ib-task flex flex-col gap-5"} aria-label={`Task: ${name}`}>
      {info.goal && (
        <p className={"ui-ib-task__goal m-0 text-[13px] leading-5"} dir="auto">
          {info.goal}
        </p>
      )}
      <dl className={"ui-ib-task__props grid gap-0.5 m-0"}>
        <div>
          <dt>Status</dt>
          <dd>
            {info.status === "done" ? (
              <Icon icon={Tick02Icon} size={14} />
            ) : (
              <ProgressRing value={steps.length ? doneSteps / steps.length : 0} />
            )}
            <span>{status}</span>
            {steps.length > 0 && (
              <span
                className={"ui-ib-num tabular-nums ui-ib-task__faint [color:var(--ui-shell-faint)]"}
              >
                {doneSteps}/{steps.length}
              </span>
            )}
          </dd>
        </div>
        {info.project && (
          <div>
            <dt>Project</dt>
            <dd>
              <span dir="auto" title={info.project}>
                {info.project}
              </span>
            </dd>
          </div>
        )}
        {info.started && (
          <div>
            <dt>Started</dt>
            <dd>
              <span>{info.started}</span>
            </dd>
          </div>
        )}
      </dl>

      {steps.length > 0 && (
        <section className={"ui-ib-task__section flex flex-col gap-2"} aria-label="Steps">
          <h3 className={"ui-ib-task__label flex gap-1.5 m-0 text-[12px] font-medium leading-4"}>
            Steps
          </h3>
          <ol className={"ui-ib-steps grid list-none"}>
            {steps.map((x, i) => {
              const state = x.done ? "done" : i === next ? (waiting > 0 ? "you" : "now") : "later";
              return (
                <li
                  key={x.label}
                  className={"ui-ib-step relative flex items-center gap-2.5 min-h-7 text-[13px]"}
                  data-state={state}
                >
                  <span
                    className={
                      "ui-ib-step__mark relative z-1 grid flex-none place-items-center w-[15px] h-[15px] rounded-[50%]"
                    }
                    aria-hidden="true"
                  >
                    {x.done && <Icon icon={Tick02Icon} size={10} stroke={2.6} />}
                  </span>
                  <span
                    className={
                      "ui-ib-step__label min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                    }
                    dir="auto"
                    title={x.label}
                  >
                    {x.label}
                  </span>
                  {state === "you" && (
                    <span
                      className={
                        "ui-ib-step__note flex-none ml-auto text-[11px] font-medium leading-[18px]"
                      }
                    >
                      Needs you
                    </span>
                  )}
                  <span
                    className={
                      "ui-ib-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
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

      {(info.artifacts?.length ?? 0) > 0 && (
        <section className={"ui-ib-task__section flex flex-col gap-2"} aria-label="Artifacts">
          <h3 className={"ui-ib-task__label flex gap-1.5 m-0 text-[12px] font-medium leading-4"}>
            Artifacts{" "}
            <span
              className={"ui-ib-num tabular-nums ui-ib-task__faint [color:var(--ui-shell-faint)]"}
            >
              {info.artifacts!.length}
            </span>
          </h3>
          <ArtifactChips names={info.artifacts!} onOpen={onOpenArtifact} />
        </section>
      )}

      {decided.length > 0 && (
        <section className={"ui-ib-task__section flex flex-col gap-2"} aria-label="Decided">
          <h3 className={"ui-ib-task__label flex gap-1.5 m-0 text-[12px] font-medium leading-4"}>
            Decided
          </h3>
          <ul className={"ui-ib-decided grid gap-0 p-0.5 list-none"}>
            {decided.slice(0, 3).map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  className={"ui-ib-decided__row flex items-center gap-2.5 w-full p-2 text-left"}
                  onClick={() => onOpenDone(d.id)}
                >
                  <Icon icon={Tick02Icon} size={14} />
                  <span className={"ui-ib-decided__text grid min-w-0"}>
                    <span
                      className={
                        "ui-ib-decided__q overflow-hidden text-[13px] leading-5 whitespace-nowrap text-ellipsis"
                      }
                      dir="auto"
                      title={d.question}
                    >
                      {d.question}
                    </span>
                    <span
                      className={
                        "ui-ib-decided__a overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
                      }
                      dir="auto"
                    >
                      {d.done!.label ?? answerLabel(d, d.done!.answer)} · {agoLong(d.done!.at, now)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
