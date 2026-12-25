"use client";

import { useAnnouncement } from "./internal/accessibility";
import { fileSource } from "./internal/app-shell-support";
import "./workspace-conversation.css";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "@voidmix/ui/lib/use-isomorphic-layout-effect";
import Alert02Icon from "@hugeicons/core-free-icons/Alert02Icon";
import ArrowDown02Icon from "@hugeicons/core-free-icons/ArrowDown02Icon";
import ArrowLeft01Icon from "@hugeicons/core-free-icons/ArrowLeft01Icon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import ArrowUp02Icon from "@hugeicons/core-free-icons/ArrowUp02Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import Brain02Icon from "@hugeicons/core-free-icons/Brain02Icon";
import CheckListIcon from "@hugeicons/core-free-icons/CheckListIcon";
import Clock01Icon from "@hugeicons/core-free-icons/Clock01Icon";
import File02Icon from "@hugeicons/core-free-icons/File02Icon";
import InboxIcon from "@hugeicons/core-free-icons/InboxIcon";
import Message01Icon from "@hugeicons/core-free-icons/Message01Icon";
import Mic01Icon from "@hugeicons/core-free-icons/Mic01Icon";
import Refresh01Icon from "@hugeicons/core-free-icons/Refresh01Icon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import ServerStack01Icon from "@hugeicons/core-free-icons/ServerStack01Icon";
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import Video01Icon from "@hugeicons/core-free-icons/Video01Icon";
import BubbleChatAddIcon from "@hugeicons/core-free-icons/BubbleChatAddIcon";
import PencilEdit02Icon from "@hugeicons/core-free-icons/PencilEdit02Icon";
import type { IconSvgElement } from "@hugeicons/react";
import { ChatComposer, type ChatModel } from "@voidmix/ui/components/chat-composer";
import { Button } from "@voidmix/ui/components/button";
import {
  WorkspaceShellScreen,
  EmptyState,
  ArtifactChips,
  Icon,
  Loading,
  Skeleton,
  Spinner,
  Wireframe,
  fileGlyph,
  useShellWorkArea,
  useWorkArea,
  type WorkspaceShellScreenProps,
  type ShellArtifact,
  type ShellBlock,
  type ShellGroup,
  type ShellNavItem,
  type WorkArea,
  type WorkspaceSource,
} from "./workspace-shell";
import { isTyping } from "./internal/is-typing";
import { prefersReducedMotion as reduced } from "../../../../packages/ui/src/internal/reduced-motion";

export type ThreadConnection = "online" | "offline" | "reconnecting";
export type ThreadTool = {
  id: string;

  label: string;
  icon?: IconSvgElement;
  status: "running" | "done" | "failed" | "stopped";

  startedAt?: number;

  ms?: number;

  error?: string;
};

export type ThreadTask = {
  id: string;
  title: string;

  status: string;
  steps?: { done: number; total: number };
  done?: boolean;
};

export type ThreadAsk = {
  id: string;
  question: string;
  task: string;
  kind?: "decision" | "pick" | "approval" | "question";
};

export type ThreadOption = {
  id: string;
  title: string;
  summary?: string;
  recommended?: boolean;
  wireframe?: ShellBlock[];
};

export type ThreadDecision = ThreadAsk & {
  taskId?: string;

  options?: ThreadOption[];

  facts?: { label: string; value: string }[];
};

export type ThreadAnswer = { option?: string; text?: string } | "approve" | "decline";

export type ThreadTaskDetail = {
  goal?: string;
  project?: string;

  started?: string;
  steps?: { label: string; done?: boolean }[];

  history?: string[];

  artifacts?: string[];

  decided?: { question: string; answer: string; at: number }[];
};
export type ThreadPart =
  | { kind: "text"; text: string }
  | { kind: "tools"; id: string; tools: ThreadTool[] }
  | { kind: "task"; task: ThreadTask }
  | { kind: "decision"; ask: ThreadAsk }
  | { kind: "artifacts"; names: string[] }
  | { kind: "error"; text: string; retry?: boolean };
export type ThreadAttachment = {
  id: string;
  name: string;

  size: number;
  kind?: "file" | "image" | "video" | "voice";

  seconds?: number;
};
export type ThreadUserMessage = {
  id: string;
  role: "user";
  text: string;

  at: number;
  attachments?: ThreadAttachment[];

  status?: "sent" | "queued" | "sending" | "failed";

  answer?: { id: string; question: string };
};
export type ThreadAgentMessage = {
  id: string;
  role: "agent";
  at: number;
  parts: ThreadPart[];

  streaming?: boolean;

  stopped?: boolean;
};
export type ThreadMessage = ThreadUserMessage | ThreadAgentMessage;

export type ThreadSimulation =
  | "live"
  | "decision"
  | "scrolled"
  | "offline"
  | "uploading"
  | "dictating"
  | "away"
  | "error";

type Upload = ThreadAttachment & {
  file?: File;
  progress: number;
  state: "uploading" | "paused" | "done" | "failed" | "waiting" | "transcribing";
};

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

const tasks = {
  ingest: {
    id: "ingest",
    title: "Ingest pipeline",
    status: "Picking a queue",
    steps: { done: 2, total: 4 },
  },
  dashboard: {
    id: "dashboard",
    title: "Client dashboard",
    status: "Drawing the empty states",
    steps: { done: 1, total: 3 },
  },
  weekly: {
    id: "weekly",
    title: "Weekly update",
    status: "Ready to send",
    steps: { done: 2, total: 3 },
  },
  api: {
    id: "api",
    title: "API migration",
    status: "Moving our own apps",
    steps: { done: 1, total: 4 },
  },
  auth: {
    id: "auth",
    title: "Auth refactor",
    status: "Merged and on staging",
    done: true,
    steps: { done: 2, total: 2 },
  },
  usage: {
    id: "usage",
    title: "Usage page",
    status: "Shipped to Northwind",
    done: true,
    steps: { done: 3, total: 3 },
  },
  docs: {
    id: "docs",
    title: "Docs site",
    status: "Published with four guides",
    done: true,
    steps: { done: 3, total: 3 },
  },
} satisfies Record<string, ThreadTask>;
const asks = {
  queue: {
    id: "queue",
    kind: "decision",
    question: "Which queue should the ingest service use?",
    task: "Ingest pipeline",
  },
  emptyState: {
    id: "empty-state",
    kind: "pick",
    question: "Which empty state for the dashboard?",
    task: "Client dashboard",
  },
  weekly: {
    id: "weekly",
    kind: "approval",
    question: "Send the weekly update to Northwind?",
    task: "Weekly update",
  },
} satisfies Record<string, ThreadAsk>;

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
} satisfies Record<string, ShellBlock[]>;

const decisions = {
  queue: {
    ...asks.queue,
    taskId: "ingest",
    options: [
      {
        id: "kafka",
        title: "Kafka",
        summary: "A durable log – a day of events to replay after a bad deploy",
        recommended: true,
      },
      { id: "sqs", title: "SQS", summary: "Managed, nothing to run – but no replay" },
      {
        id: "pg",
        title: "Postgres queue",
        summary: "The database you already have – won't keep up with the bursts",
      },
      { id: "nats", title: "NATS JetStream", summary: "Light, with replay – a smaller community" },
    ],
  },
  emptyState: {
    ...asks.emptyState,
    taskId: "dashboard",
    options: [
      { id: "illustration", title: "Illustration", wireframe: wire.illustration },
      { id: "checklist", title: "Setup checklist", wireframe: wire.checklist, recommended: true },
      { id: "sample", title: "Sample data", wireframe: wire.sample },
    ],
  },
  weekly: {
    ...asks.weekly,
    taskId: "weekly",
    facts: [
      { label: "To", value: "Dana Reyes, Northwind" },
      { label: "Subject", value: "Week 45: ingest is live, dashboard in review" },
      {
        label: "Body",
        value: "Ingest runs on staging and took Tuesday's spike without losing an event…",
      },
    ],
  },
} satisfies Record<string, ThreadDecision>;

const followUps: Record<
  string,
  (answer: ThreadAnswer, label: string) => { text: string; task?: Partial<ThreadTask> }
> = {
  queue: (a, label) =>
    typeof a === "object" && a.option
      ? {
          text: `Going with ${label} – deploying to staging now. I'll run the smoke test and tell you here when it's green.`,
          task: { status: "Deploying to staging", steps: { done: 3, total: 4 } },
        }
      : {
          text: `Got it – “${label}”. I'll hold the deploy until that's settled and come back if I need more.`,
        },
  "empty-state": (a, label) =>
    typeof a === "object" && a.option
      ? {
          text: `${label} it is – I'll build it into the dashboard and show you the first version here.`,
          task: { status: "Building the empty state", steps: { done: 2, total: 3 } },
        }
      : { text: `Noted – “${label}”. I'll draw that one and bring it back to you.` },
  weekly: (a) =>
    a === "approve"
      ? {
          text: "Sent to Dana. I'll tell you here when she answers.",
          task: { status: "Sent to Northwind", done: true, steps: { done: 3, total: 3 } },
        }
      : a === "decline"
        ? {
            text: "Okay, it stays a draft. Tell me what to change and I'll redo it.",
            task: { status: "Waiting for your changes" },
          }
        : {
            text: "Got it – I'll change the draft and ask you again before it goes out.",
            task: { status: "Redrafting" },
          },
};

const sampleTaskDetails: Record<string, ThreadTaskDetail> = {
  ingest: {
    goal: "Take in Northwind's order events and keep a day of them to replay after a bad deploy.",
    project: "Northwind",
    started: "Mon, Nov 3",
    steps: [
      { label: "Draft the event schema", done: true },
      { label: "Load test at 20k a minute", done: true },
      { label: "Pick a queue" },
      { label: "Deploy to staging" },
    ],
    history: [
      "Asked you which queue to use",
      "Load test passed at 20k events a minute",
      "Wrote the design doc and the event schema",
    ],
    artifacts: ["ingest-design.md", "load-test-results.csv", "event-schema.json", "deploy.yaml"],
    decided: [
      {
        question: "Which format for the events?",
        answer: "JSON with a version field",
        at: minutesAgo(60 * 70),
      },
    ],
  },
  dashboard: {
    goal: "A usage dashboard Northwind's team opens every morning.",
    project: "Northwind",
    started: "Tue, Oct 28",
    steps: [
      { label: "Usage page", done: true },
      { label: "Empty state" },
      { label: "Alerts page" },
    ],
    history: [
      "Drew three empty states for you to pick from",
      "Usage page shipped with daily bars",
      "Northwind opened it 31 times this week",
    ],
    decided: [
      { question: "Which chart for the usage page?", answer: "Bars", at: minutesAgo(49 * 60) },
    ],
  },
  weekly: {
    goal: "Tell Northwind what shipped this week and what needs their answer.",
    project: "Northwind",
    started: "Today",
    steps: [
      { label: "Collect merged work", done: true },
      { label: "Draft the email", done: true },
      { label: "Send it" },
    ],
    history: ["Drafted the email for you to approve", "Collected 14 merged changes from this week"],
  },
  api: {
    goal: "Move every client from the v1 API to v2 without breaking a running integration.",
    project: "Platform",
    started: "Mon, Oct 20",
    steps: [
      { label: "Ship v2", done: true },
      { label: "Move our own apps" },
      { label: "Decide on the v1 end date" },
      { label: "Write to the clients" },
    ],
    history: [
      "Moving our own apps to v2",
      "v2 shipped",
      "Two clients still call v1 – about 4% of traffic",
    ],
  },
  auth: {
    goal: "One sign-in flow for web and mobile before the demo.",
    project: "Platform",
    started: "Fri, Oct 24",
    steps: [
      { label: "Refactor", done: true },
      { label: "Merge", done: true },
    ],
    history: [
      "Deployed to staging before the demo",
      "Merged into main – 41 files, all checks green",
    ],
    decided: [
      {
        question: "Merge the auth refactor before the demo?",
        answer: "Approved",
        at: minutesAgo(29 * 60),
      },
    ],
  },
  usage: {
    goal: "Show Northwind their daily usage, one bar per day.",
    project: "Northwind",
    started: "Tue, Oct 28",
    steps: [
      { label: "Query", done: true },
      { label: "Chart", done: true },
      { label: "Ship", done: true },
    ],
    history: ["Shipped to Northwind", "Daily bars, as you picked"],
    decided: [
      { question: "Which chart for the usage page?", answer: "Bars", at: minutesAgo(49 * 60) },
    ],
  },
  docs: {
    goal: "A docs site for the eval kit, ready before the launch.",
    project: "Evalkit",
    started: "Mon, Nov 2",
    steps: [
      { label: "Structure", done: true },
      { label: "Guides", done: true },
      { label: "Publish", done: true },
    ],
    history: ["Published with four guides", "Structure agreed in the thread"],
  },
};

const done = (id: string, label: string, ms: number, icon?: IconSvgElement): ThreadTool => ({
  id,
  label,
  icon,
  status: "done",
  ms,
});

const history = (): ThreadMessage[] => [
  {
    id: "h1",
    role: "user",
    at: minutesAgo(230),
    text: "Morning. Northwind first this week – the ingest pipeline, the client dashboard and the weekly update. Keep the API migration moving on the side.",
  },
  {
    id: "h2",
    role: "agent",
    at: minutesAgo(229),
    parts: [
      {
        kind: "tools",
        id: "h2-tools",
        tools: [
          done("a", "Read the Northwind brief", 800, File02Icon),
          done("b", "Looked through the open tasks", 1400, CheckListIcon),
          done("c", "Read last week's thread", 2100, Message01Icon),
        ],
      },
      {
        kind: "text",
        text: "On it. I split it into four tasks and started them side by side – you'll only hear from me when something needs a decision.",
      },
      { kind: "task", task: tasks.dashboard },
      { kind: "task", task: tasks.api },
    ],
  },
  { id: "h3", role: "user", at: minutesAgo(70), text: "How did the ingest load test go?" },
  {
    id: "h4",
    role: "agent",
    at: minutesAgo(69),
    parts: [
      {
        kind: "tools",
        id: "h4-tools",
        tools: [
          done("a", "Read load-test-results.csv", 600, File02Icon),
          done("b", "Compared it with last week's run", 1100, Search01Icon),
        ],
      },
      {
        kind: "text",
        text: "It passed at 20k events a minute: p95 stayed under 100 ms and errors at 0.02%. Past 30k it starts to fall behind – well above Northwind's bursts.",
      },
      { kind: "artifacts", names: ["load-test-results.csv", "ingest-design.md"] },
    ],
  },
];

const whileAway = (): ThreadMessage[] => [
  {
    id: "w1",
    role: "agent",
    at: minutesAgo(42),
    parts: [
      {
        kind: "text",
        text: "While you were out: the auth refactor is merged and on staging, the usage page shipped to Northwind, and the Evalkit docs are published.",
      },
      { kind: "task", task: tasks.auth },
      { kind: "task", task: tasks.usage },
      { kind: "task", task: tasks.docs },
    ],
  },
  {
    id: "w2",
    role: "agent",
    at: minutesAgo(18),
    parts: [
      { kind: "text", text: "Two things need you before I can go on." },
      { kind: "decision", ask: asks.emptyState },
      { kind: "decision", ask: asks.weekly },
    ],
  },
];

const STORY_ASK = "Good. Get ingest onto staging today – and tell me what you need from me.";
const STORY_TOOLS: { id: string; label: string; icon: IconSvgElement; ms: number }[] = [
  { id: "t1", label: "Read ingest-design.md", icon: File02Icon, ms: 1200 },
  { id: "t2", label: "Checked the staging cluster", icon: ServerStack01Icon, ms: 2600 },
  { id: "t3", label: "Compared Kafka, SQS and a Postgres queue", icon: Search01Icon, ms: 4200 },
];
const STORY_TEXT_A =
  "Staging is ready and the load test holds. One thing I can't decide for you: which queue the service runs on.";
const STORY_TEXT_B =
  " Kafka keeps a day of events to replay after a bad deploy; SQS is less to run but can't replay. I'd pick Kafka.";
const STORY_TEXT_C =
  "Once you've picked, I'll deploy to staging and run the smoke test. The deploy plan is ready:";
const SAMPLE_TRANSCRIPT =
  "Push the deploy to after lunch, and send Dana the canary numbers once they're in.";

const sampleArtifacts: Record<string, ShellArtifact> = {
  "ingest-design.md": {
    updated: "Updated 2h ago",
    doc: {
      title: "Ingest service – design",
      paragraphs: [
        "Order events come in from three shops. The service takes them in, checks them against the schema and hands them to the pipeline.",
      ],
      bullets: [
        "Bursts up to 20k events a minute",
        "Retries with backoff, then a dead letter",
        "A day of events kept for replays",
      ],
    },
  },
  "load-test-results.csv": {
    updated: "Updated yesterday",
    table: [
      ["Events / min", "p50", "p95", "p99", "Errors", "CPU"],
      ["5,000", "21 ms", "38 ms", "61 ms", "0", "18%"],
      ["10,000", "27 ms", "52 ms", "88 ms", "0", "31%"],
      ["20,000", "41 ms", "96 ms", "180 ms", "0.02%", "58%"],
      ["30,000", "160 ms", "410 ms", "1,240 ms", "1.8%", "94%"],
    ],
  },
  "deploy.yaml": {
    updated: "Updated 1h ago",
    code: `service: ingest
image: northwind/ingest:1.8.2
replicas: 3
queue: kafka   # waiting on your pick
rollout:
  strategy: canary
  steps: [10, 50, 100]
  pause: 10m`,
  },
  "event-schema.json": {
    updated: "Updated Mon",
    code: `{
  "id": "evt_…",
  "type": "order.created",
  "shop": "northwind-eu",
  "at": "2026-11-06T09:41:00Z",
  "total": { "amount": 129.0, "currency": "EUR" }
}`,
  },
};

const sampleSuggested = [
  fileSource("deploy.yaml", "Ingest pipeline"),
  fileSource("load-test-results.csv", "Ingest pipeline"),
  fileSource("ingest-design.md", "Ingest pipeline"),
];

const defaultLabels = {
  title: "Today",
  orchestrator: "Orchestrator",
  conversation: "Conversation",
  emptyTitle: "No chats yet",
  emptyText:
    "Start a chat with the orchestrator – what it does and makes shows up here as it goes.",
  emptyAction: "Start a chat",
  placeholder: "Ask for anything…",
  listening: "Listening…",
  transcribing: "Transcribing…",
  send: "Send",
  stop: "Stop",
  attach: "Attach",
  uploadFile: "Upload a file",
  photoVideo: "Photo or video",
  dictate: "Dictate",
  dictateDone: "Done",
  dictateDiscard: "Discard",
  needsYou: "Needs you",
  decide: "Decide",
  open: "Open",
  retry: "Retry",
  retryNow: "Retry now",
  stopped: "Stopped",
  waiting: "Waiting to send",
  sending: "Sending…",
  failedSend: "Couldn't send",
  offline: "Connection lost – reconnecting…",
  reconnecting: "Reconnecting…",
  backOnline: "Back online",
  uploadFailed: "Upload failed",
  pausedOffline: "Paused – offline",
  savedOffline: "Saved – will transcribe when you're back online",
  voiceNote: "Voice note",
  away: "While you were away",
  markRead: "Mark as read",
  openTasks: "Open Tasks",
  openInbox: "Open Inbox",
  jump: "Jump to latest",
  answerOwn: "Something else…",
  later: "Later",
  show: "Show",
  recommended: "Recommended",
  approve: "Approve",
  decline: "Decline",
  approved: "Approved",
  declined: "Declined",
  asked: "Asked",
  answeredBelow: "answered below",
  waitingOnYou: "waiting",
  answered: "Answered",
  showInTasks: "Show in Tasks",
  steps: "Steps",
  happened: "What happened so far",
  artifacts: "Artifacts",
  decided: "Decided",
  waitUploads: "Waiting for the upload to finish",
  fixUploads: "Retry or remove the failed upload first",
};
export type ThreadLabels = Partial<typeof defaultLabels>;
type Labels = typeof defaultLabels;

const number0 = new Intl.NumberFormat("en");
const clock = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" });
const seconds1 = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const bytes = (n: number) =>
  n >= 1e6
    ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)} MB`
    : n >= 1e3
      ? `${Math.round(n / 1e3)} KB`
      : `${n} B`;
const plural = (n: number, one: string, many = `${one}s`) =>
  `${number0.format(n)} ${n === 1 ? one : many}`;
const uid = () => Math.random().toString(36).slice(2, 9);
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

const kindOf = (name: string, type = ""): ThreadAttachment["kind"] =>
  type.startsWith("video/") || /\.(mov|mp4|webm|m4v)$/i.test(name)
    ? "video"
    : type.startsWith("image/") || /\.(png|jpe?g|gif|webp|heic)$/i.test(name)
      ? "image"
      : "file";

const progressColor = (value: number, isDone?: boolean) =>
  isDone || value >= 1
    ? "var(--th-c-blue)"
    : value <= 0.25
      ? "var(--th-c-orange)"
      : value <= 0.5
        ? "var(--th-c-amber)"
        : "var(--th-c-teal)";

const openArtifact = (ws: WorkArea | null, name: string, from?: string) => {
  if (!ws) return;
  if (ws.state.tabs.length === 0) ws.state.openIn(ws.state.openNew(), name, from);
  else ws.open(name, from);
};

const appendText = (
  list: ThreadMessage[],
  id: string,
  chunk: string,
  newPart: boolean,
): ThreadMessage[] =>
  list.map((m) => {
    if (m.id !== id || m.role !== "agent") return m;
    const last = m.parts[m.parts.length - 1];
    if (newPart || last?.kind !== "text")
      return { ...m, parts: [...m.parts, { kind: "text", text: chunk.trimStart() }] };
    return { ...m, parts: [...m.parts.slice(0, -1), { kind: "text", text: last.text + chunk }] };
  });
const patchAgent = (
  list: ThreadMessage[],
  id: string,
  fn: (m: ThreadAgentMessage) => ThreadAgentMessage,
) => list.map((m) => (m.id === id && m.role === "agent" ? fn(m) : m));
const patchTools = (
  m: ThreadAgentMessage,
  fn: (t: ThreadTool) => ThreadTool,
): ThreadAgentMessage => ({
  ...m,
  parts: m.parts.map((p) => (p.kind === "tools" ? { ...p, tools: p.tools.map(fn) } : p)),
});

type Op =
  | { wait: number }
  | { apply: (l: ThreadMessage[]) => ThreadMessage[] }
  | { stream: { id: string; text: string; append?: boolean } }
  | { run: () => void }
  | { mark: string };

const storyOps = (
  hooks: { onStream?: () => void; dock?: (d: ThreadDecision) => void } = {},
): Op[] => {
  const id = "s2";
  return [
    { wait: 900 },
    { apply: (l) => [...l, { id: "s1", role: "user", at: Date.now(), text: STORY_ASK }] },
    { wait: 700 },
    {
      apply: (l) => [
        ...l,
        {
          id,
          role: "agent",
          at: Date.now(),
          streaming: true,
          parts: [
            {
              kind: "tools",
              id: "s2-tools",
              tools: STORY_TOOLS.map((t) => ({
                id: t.id,
                label: t.label,
                icon: t.icon,
                status: "running",
                startedAt: Date.now(),
              })),
            },
          ],
        },
      ],
    },

    ...STORY_TOOLS.flatMap((t, i): Op[] => [
      { wait: t.ms - (STORY_TOOLS[i - 1]?.ms ?? 0) },
      {
        apply: (l) =>
          patchAgent(l, id, (m) =>
            patchTools(m, (x) => (x.id === t.id ? { ...x, status: "done", ms: t.ms } : x)),
          ),
      },
    ]),
    { wait: 900 },
    { stream: { id, text: STORY_TEXT_A } },
    ...(hooks.onStream ? [{ run: hooks.onStream } as Op] : []),
    { mark: "mid" },
    { stream: { id, text: STORY_TEXT_B, append: true } },
    { wait: 300 },
    {
      apply: (l) =>
        patchAgent(l, id, (m) => ({
          ...m,
          parts: [...m.parts, { kind: "task", task: tasks.ingest }],
        })),
    },
    { wait: 500 },
    {
      apply: (l) =>
        patchAgent(l, id, (m) => ({
          ...m,
          parts: [...m.parts, { kind: "decision", ask: asks.queue }],
        })),
    },

    ...(hooks.dock ? [{ run: () => hooks.dock?.(decisions.queue) } as Op] : []),
    { wait: 500 },
    { stream: { id, text: STORY_TEXT_C } },
    { wait: 200 },
    {
      apply: (l) =>
        patchAgent(l, id, (m) => ({
          ...m,
          parts: [...m.parts, { kind: "artifacts", names: ["deploy.yaml", "ingest-design.md"] }],
        })),
    },
    { apply: (l) => patchAgent(l, id, (m) => ({ ...m, streaming: false })) },
  ];
};

const fastForward = (list: ThreadMessage[], ops: Op[], until?: string): [ThreadMessage[], Op[]] => {
  let l = list;
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    if ("mark" in op && op.mark === until) return [l, ops.slice(i + 1)];
    if ("apply" in op) l = op.apply(l);
    else if ("stream" in op) l = appendText(l, op.stream.id, op.stream.text, !op.stream.append);
  }
  return [l, []];
};

const replyOps = (): Op[] => {
  const id = `r-${uid()}`;
  return [
    { wait: 500 },
    {
      apply: (l) => [
        ...l,
        {
          id,
          role: "agent",
          at: Date.now(),
          streaming: true,
          parts: [
            {
              kind: "tools",
              id: `${id}-tools`,
              tools: [
                {
                  id: "a",
                  label: "Read the thread",
                  icon: Message01Icon,
                  status: "running",
                  startedAt: Date.now(),
                },
                {
                  id: "b",
                  label: "Checked the open tasks",
                  icon: CheckListIcon,
                  status: "running",
                  startedAt: Date.now(),
                },
              ],
            },
          ],
        },
      ],
    },
    { wait: 900 },
    {
      apply: (l) =>
        patchAgent(l, id, (m) =>
          patchTools(m, (x) => (x.id === "a" ? { ...x, status: "done", ms: 900 } : x)),
        ),
    },
    { wait: 800 },
    {
      apply: (l) =>
        patchAgent(l, id, (m) =>
          patchTools(m, (x) => (x.id === "b" ? { ...x, status: "done", ms: 1700 } : x)),
        ),
    },
    { wait: 700 },
    {
      stream: {
        id,
        text: "Noted – I've added it to the Ingest pipeline and I'll keep going. You'll hear from me here only if something needs a decision.",
      },
    },
    { apply: (l) => patchAgent(l, id, (m) => ({ ...m, streaming: false })) },
  ];
};

type Preset = {
  list: ThreadMessage[];
  ops: Op[];
  lastSeen?: number;
  uploads?: Upload[];
  draft?: string;
  recording?: boolean;
  offline?: boolean;

  decisions?: ThreadDecision[];
  folded?: boolean;
};

const presetFor = (
  simulate: ThreadSimulation | undefined,
  hooks: { onStream: () => void; dock: (d: ThreadDecision) => void },
): Preset => {
  const base = history();
  const [finished] = fastForward(base, storyOps());
  switch (simulate) {
    case "live":
      return { list: base, ops: storyOps({ dock: hooks.dock }) };
    case "decision":
      return { list: finished, ops: [], decisions: [decisions.queue, decisions.weekly] };
    case "scrolled":
      return {
        list: [...base, ...whileAway()],
        ops: storyOps({ onStream: hooks.onStream, dock: hooks.dock }),
        decisions: [decisions.emptyState, decisions.weekly],
        folded: true,
      };
    case "offline": {
      const [list, rest] = fastForward(base, storyOps({ dock: hooks.dock }), "mid");
      return {
        list: [
          ...list,
          {
            id: "q1",
            role: "user",
            at: Date.now(),
            text: "Use Kafka if replay holds up – I'll confirm after lunch.",
            status: "queued",
          },
        ],
        ops: rest,
        offline: true,
        uploads: [
          {
            id: "v1",
            name: "Voice note",
            kind: "voice",
            size: 190_000,
            seconds: 12,
            progress: 1,
            state: "waiting",
          },
        ],
      };
    }
    case "uploading":
      return {
        list: finished,
        ops: [],
        draft: "Here's the standup recording – pull out the decisions and file them.",
        decisions: [decisions.queue],
        folded: true,
        uploads: [
          {
            id: "u1",
            name: "standup-nov-7.mov",
            kind: "video",
            size: 48_200_000,
            progress: 0.22,
            state: "uploading",
          },
          {
            id: "u2",
            name: "q4-metrics.csv",
            kind: "file",
            size: 182_000,
            progress: 0.4,
            state: "failed",
          },
        ],
      };
    case "dictating":
      return {
        list: finished,
        ops: [],
        recording: true,
        decisions: [decisions.queue],
        folded: true,
      };
    case "away":
      return {
        list: [...base, ...whileAway()],
        ops: [],
        lastSeen: minutesAgo(60),
        decisions: [decisions.emptyState, decisions.weekly],
      };
    case "error": {
      const list = finished.map((m): ThreadMessage => {
        if (m.id !== "s2" || m.role !== "agent") return m;
        const tools = m.parts.find((p) => p.kind === "tools");
        return {
          ...m,
          parts: [
            ...(tools
              ? [
                  patchTools({ ...m, parts: [tools] }, (t) =>
                    t.id === "t2"
                      ? { ...t, status: "failed", ms: 30_000, error: "Timed out after 30s" }
                      : t,
                  ).parts[0],
                ]
              : []),
            {
              kind: "error",
              text: "Couldn't reach the staging cluster – the check timed out after 30 seconds.",
              retry: true,
            },
          ],
        };
      });
      return {
        list: [
          ...list,
          {
            id: "f1",
            role: "user",
            at: Date.now(),
            text: "Also send Dana the load test numbers.",
            status: "failed",
          },
        ],
        ops: [],
      };
    }
    default:
      return {
        list: [...base, ...whileAway()],
        ops: [],
        decisions: [decisions.emptyState, decisions.weekly],
      };
  }
};

export type WorkspaceConversationScreenProps = Pick<
  WorkspaceShellScreenProps,
  | "onNavigate"
  | "user"
  | "className"
  | "rail"
  | "chats"
  | "projects"
  | "nav"
  | "groups"
  | "active"
  | "defaultPanelOpen"
> & {
  workspace?: string;

  messages?: ThreadMessage[];

  onSend?: (text: string, attachments: ThreadAttachment[]) => void;

  onStop?: () => void;

  onRetry?: (messageId: string) => void;

  connection?: ThreadConnection;

  onReconnect?: () => void;

  lastSeen?: number;

  awayAfter?: number;

  onMarkRead?: () => void;

  running?: { running: number; needs: number };

  decisions?: ThreadDecision[];

  onDecide?: (id: string, answer: ThreadAnswer) => void;

  onLater?: (id: string) => void;

  tasks?: Record<string, ThreadTaskDetail>;

  onOpenTask?: (taskId: string) => void;

  onShowTask?: (taskId: string) => void;

  onOpenInbox?: (itemId?: string) => void;

  artifacts?: Record<string, ShellArtifact>;

  openArtifacts?: string[];

  models?: ChatModel[];

  suggested?: WorkspaceSource[];

  upload?: (file: File, progress: (p: number) => void, signal: AbortSignal) => Promise<void>;

  transcribe?: (clip: ThreadAttachment) => Promise<string>;

  simulate?: ThreadSimulation;

  loading?: boolean;

  empty?: boolean;

  labels?: ThreadLabels;
};

const SIM_SPEED = 3_000_000;

const BACKOFF = [5, 10, 20, 30];

const LINE_PX = 22;

export function WorkspaceConversationScreen({
  workspace = "Fieldwork",
  messages: messagesProp,
  onSend,
  onStop,
  onRetry,
  connection: connectionProp,
  onReconnect,
  lastSeen: lastSeenProp,
  awayAfter = 5,
  onMarkRead,
  running = { running: 9, needs: 5 },
  decisions: decisionsProp,
  onDecide,
  onLater,
  tasks: taskDetailsProp,
  onOpenTask,
  onShowTask,
  onOpenInbox,
  artifacts = sampleArtifacts,
  openArtifacts = [],
  models = [],
  suggested,
  upload,
  transcribe,
  simulate,
  loading = false,
  empty = false,
  labels: labelProp = {},
  onNavigate,
  ...props
}: WorkspaceConversationScreenProps) {
  const labels = { ...defaultLabels, ...labelProp };
  const controlled = messagesProp !== undefined;

  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const colRef = useRef<HTMLDivElement>(null);
  const awayRef = useRef<HTMLElement>(null);
  const scrollUpRef = useRef(() => {});
  const dockRef = useRef<(d: ThreadDecision) => void>(() => {});
  const dockEl = useRef<HTMLDivElement>(null);
  const footRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const composerInput = () => footRef.current?.querySelector<HTMLTextAreaElement>("textarea");

  const [preset] = useState(() =>
    presetFor(simulate, { onStream: () => scrollUpRef.current(), dock: (d) => dockRef.current(d) }),
  );
  const [list, setList] = useState<ThreadMessage[]>(messagesProp ?? preset.list);
  useEffect(() => {
    if (messagesProp) setList(messagesProp);
  }, [messagesProp]);
  const [draft, setDraft] = useState(preset.draft ?? "");

  const [uploads, setUploads] = useState<Upload[]>(loading ? [] : (preset.uploads ?? []));
  const [rec, setRec] = useState<number | null>(preset.recording && !loading ? Date.now() : null);
  const [levels, setLevels] = useState<number[]>(() => Array.from({ length: 56 }, () => 0.12));
  const [now, setNow] = useState(() => Date.now());
  const [said, announce] = useAnnouncement();

  const [net, setNet] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const [simOffline, setSimOffline] = useState(!!preset.offline && !loading);
  const [trying, setTrying] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [retryIn, setRetryIn] = useState(BACKOFF[0]);
  const [back, setBack] = useState(false);
  useEffect(() => {
    const on = () => setNet(true);
    const off = () => setNet(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  const base: ThreadConnection = connectionProp ?? (simOffline || !net ? "offline" : "online");
  const connection: ThreadConnection = base === "offline" && trying ? "reconnecting" : base;
  const online = connection === "online";
  const liveRef = useRef(online);
  liveRef.current = online;

  const reconnect = (manual: boolean) => {
    if (trying) return;
    setTrying(true);
    if (connectionProp) onReconnect?.();
    window.setTimeout(() => {
      setTrying(false);

      if (!connectionProp && simOffline && manual) return setSimOffline(false);
      if (!connectionProp && !simOffline && navigator.onLine) return setNet(true);
      setAttempt((a) => a + 1);
    }, 1100);
  };

  useEffect(() => {
    if (base !== "offline" || trying || loading) return;
    setRetryIn(BACKOFF[Math.min(attempt, BACKOFF.length - 1)]);
    const t = window.setInterval(() => setRetryIn((s) => s - 1), 1000);
    return () => window.clearInterval(t);
  }, [base, trying, attempt, loading]);
  const reconnectRef = useRef(reconnect);
  reconnectRef.current = reconnect;
  useEffect(() => {
    if (base === "offline" && !trying && retryIn <= 0) reconnectRef.current(false);
  }, [retryIn, base, trying]);

  const listRef = useRef(list);
  listRef.current = list;
  const wasOnline = useRef(online);
  useEffect(() => {
    const was = wasOnline.current;
    wasOnline.current = online;
    if (!online) {
      if (was) announce(labels.offline);
      return;
    }
    if (was) return;
    setAttempt(0);
    setBack(true);
    const t = window.setTimeout(() => setBack(false), 1800);
    uploads.filter((u) => u.state === "waiting").forEach(transcribeClip);
    return () => window.clearTimeout(t);
  }, [online]);

  const mounted = useRef(false);
  const runId = useRef(0);
  const busy = useRef(false);
  const queue = useRef<Op[][]>([]);
  const play = (ops: Op[]) => {
    if (busy.current) {
      queue.current.push(ops);
      return;
    }
    busy.current = true;
    const run = ++runId.current;
    const alive = () => mounted.current && run === runId.current;
    const gate = async () => {
      while (!liveRef.current) {
        await sleep(120);
        if (!alive()) return false;
      }
      return alive();
    };
    void (async () => {
      await sleep(0);
      for (const op of ops) {
        if (!(await gate())) return;
        if ("wait" in op) {
          let left = op.wait;
          while (left > 0) {
            await sleep(40);
            if (!alive()) return;
            if (liveRef.current) left -= 40;
          }
        } else if ("apply" in op) setList(op.apply);
        else if ("run" in op) op.run();
        else if ("stream" in op) {
          const words = op.stream.text.match(/\s*\S+/g) ?? [];
          for (let i = 0; i < words.length;) {
            if (!(await gate())) return;
            const n = i % 4 === 0 ? 2 : 1;
            const chunk = words.slice(i, i + n).join("");
            const first = i === 0 && !op.stream.append;
            i += n;
            setList((l) => appendText(l, op.stream.id, chunk, first));
            await sleep(reduced() ? 20 : 60);
          }
        }
      }
      if (!alive()) return;
      busy.current = false;
      const next = queue.current.shift();
      if (next) play(next);
    })();
  };
  const playRef = useRef(play);
  playRef.current = play;
  const loadingRef = useRef(loading);
  loadingRef.current = loading;

  const started = useRef(false);
  useEffect(() => {
    if (loading) return;
    mounted.current = true;
    if (!controlled) {
      if (started.current) setList(preset.list);
      if (preset.ops.length) playRef.current(preset.ops);
    }
    started.current = true;
    if (preset.uploads) setUploads((l) => (l.length ? l : preset.uploads!));
    if (preset.recording) setRec((r) => r ?? Date.now());
    if (preset.offline) setSimOffline(true);
    return () => {
      mounted.current = false;
      runId.current++;
      busy.current = false;
      queue.current = [];
    };
  }, [loading]);

  const streaming = !loading && list.some((m) => m.role === "agent" && m.streaming);
  const anyRunning =
    !loading &&
    list.some(
      (m) =>
        m.role === "agent" &&
        m.parts.some((p) => p.kind === "tools" && p.tools.some((t) => t.status === "running")),
    );

  useEffect(() => {
    if (!anyRunning) return;
    const t = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(t);
  }, [anyRunning]);

  const follow = useRef(new Map<string, Op[]>());
  const deliver = (m: ThreadUserMessage) => {
    if (m.answer) {
      const ops = follow.current.get(m.id);
      follow.current.delete(m.id);
      if (ops && !controlled) playRef.current(ops);
      return;
    }
    onSend?.(m.text, m.attachments ?? []);
    if (!controlled) playRef.current(replyOps());
  };
  const deliverRef = useRef(deliver);
  deliverRef.current = deliver;
  const hasQueued = list.some((message) => message.role === "user" && message.status === "queued");
  useEffect(() => {
    if (!hasQueued || !online || loading) return;
    const timer = window.setTimeout(() => {
      if (!liveRef.current || !mounted.current || loadingRef.current) return;
      const pending = listRef.current.filter(
        (m): m is ThreadUserMessage => m.role === "user" && m.status === "queued",
      );
      const ids = new Set(pending.map((m) => m.id));
      setList((messages) =>
        messages.map((m) =>
          ids.has(m.id) && m.role === "user" && m.status === "queued"
            ? { ...m, status: "sent" }
            : m,
        ),
      );
      pending.forEach((m) => deliverRef.current(m));
    }, 600);
    return () => window.clearTimeout(timer);
  }, [hasQueued, online, loading]);

  const stop = () => {
    runId.current++;
    busy.current = false;
    queue.current = [];
    setList((l) =>
      l.map((m) =>
        m.role === "agent" && m.streaming
          ? {
              ...patchTools(m, (t) =>
                t.status === "running"
                  ? { ...t, status: "stopped", ms: Date.now() - (t.startedAt ?? Date.now()) }
                  : t,
              ),
              streaming: false,
              stopped: true,
            }
          : m,
      ),
    );
    onStop?.();
    announce(labels.stopped);
  };
  const retry = (id: string) => {
    onRetry?.(id);
    const m = list.find((x) => x.id === id);
    if (!m) return;
    if (m.role === "user") {
      setList((messages) =>
        messages.map((message) =>
          message.id === id && message.role === "user" ? { ...message, status: "queued" } : message,
        ),
      );
      return;
    }
    if (controlled) return;

    const failed = m.parts.flatMap((p) =>
      p.kind === "tools" ? p.tools.filter((t) => t.status === "failed").map((t) => t.id) : [],
    );
    setList((l) =>
      patchAgent(l, id, (x) => ({
        ...patchTools({ ...x, parts: x.parts.filter((p) => p.kind !== "error") }, (t) =>
          failed.includes(t.id)
            ? { ...t, status: "running", error: undefined, startedAt: Date.now() }
            : t,
        ),
        streaming: true,
      })),
    );
    playRef.current([
      { wait: 1600 },
      {
        apply: (l) =>
          patchAgent(l, id, (x) =>
            patchTools(x, (t) => (failed.includes(t.id) ? { ...t, status: "done", ms: 1600 } : t)),
          ),
      },
      { wait: 500 },
      {
        stream: {
          id,
          text: "The staging cluster answers again – the check passed, so we're good to deploy once you've picked a queue.",
        },
      },
      { apply: (l) => patchAgent(l, id, (x) => ({ ...x, streaming: false })) },
    ]);
  };

  const followRef = useRef(true);
  const [following, setFollowing] = useState(true);
  const [dist, setDist] = useState(0);
  const [newLines, setNewLines] = useState(0);
  const baseH = useRef(0);
  const intentAt = useRef(0);
  const setFollow = (on: boolean) => {
    followRef.current = on;
    setFollowing(on);
    if (on) setNewLines(0);
    else baseH.current = scroller.current?.scrollHeight ?? 0;
  };
  const measure = () => {
    const el = scroller.current;
    if (el) setDist(el.scrollHeight - el.scrollTop - el.clientHeight);
  };
  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const d = el.scrollHeight - el.scrollTop - el.clientHeight;
    setDist(d);
    if (d < 40) {
      if (!followRef.current) setFollow(true);
    } else if (followRef.current && Date.now() - intentAt.current < 700) setFollow(false);
  };

  const intent = () => {
    intentAt.current = Date.now();
  };
  const jump = () => {
    setFollow(true);
    const el = scroller.current;
    el?.scrollTo({ top: el.scrollHeight, behavior: reduced() ? "auto" : "smooth" });
  };
  const jumpRef = useRef(jump);
  jumpRef.current = jump;
  scrollUpRef.current = () => {
    const el = scroller.current;
    if (!el) return;
    setFollow(false);

    el.scrollTop = Math.max(0, el.scrollHeight - el.clientHeight - 440);
  };
  useLayoutEffect(() => {
    const el = scroller.current;
    const col = colRef.current;
    if (!el || !col) return;
    const ro = new ResizeObserver(() => {
      if (loadingRef.current) return;
      if (followRef.current) el.scrollTop = el.scrollHeight;
      else setNewLines(Math.max(0, Math.round((el.scrollHeight - baseH.current) / LINE_PX)));
      measure();
    });
    ro.observe(col);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [seen, setSeen] = useState<number | undefined>(lastSeenProp ?? preset.lastSeen);
  useEffect(() => {
    if (lastSeenProp !== undefined) setSeen(lastSeenProp);
  }, [lastSeenProp]);
  useEffect(() => {
    let hiddenAt = 0;
    const h = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt >= awayAfter * 60_000) setSeen(hiddenAt);
    };
    document.addEventListener("visibilitychange", h);
    return () => document.removeEventListener("visibilitychange", h);
  }, [awayAfter]);
  const awayAt = seen === undefined ? -1 : list.findIndex((m) => m.at > seen);

  useLayoutEffect(() => {
    const el = scroller.current;
    const card = awayRef.current;
    if (!el || !card || awayAt < 0 || loading) return;
    el.scrollTop = Math.max(0, card.offsetTop - 20);
    if (el.scrollHeight - el.scrollTop - el.clientHeight > 40) setFollow(false);
    measure();
  }, [seen, loading]);
  const markRead = () => {
    setSeen(undefined);
    onMarkRead?.();
    announce("Marked as read");
    window.requestAnimationFrame(() => composerInput()?.focus({ preventScroll: true }));
  };

  const ctrls = useRef(new Map<string, AbortController>());
  const startUpload = (u: Upload) => {
    if (!upload || !u.file) return;
    const ctrl = new AbortController();
    ctrls.current.set(u.id, ctrl);
    upload(
      u.file,
      (p) =>
        setUploads((l) => l.map((x) => (x.id === u.id ? { ...x, progress: Math.min(1, p) } : x))),
      ctrl.signal,
    )
      .then(() =>
        setUploads((l) => l.map((x) => (x.id === u.id ? { ...x, progress: 1, state: "done" } : x))),
      )
      .catch(() => {
        if (ctrl.signal.aborted) return;
        setUploads((l) => l.map((x) => (x.id === u.id ? { ...x, state: "failed" } : x)));
        announce(`${labels.uploadFailed}: ${u.name}`);
      });
  };

  const simulating =
    !loading && !upload && uploads.some((u) => u.state === "uploading" || u.state === "paused");
  useEffect(() => {
    if (!simulating) return;
    const t = window.setInterval(() => {
      setUploads((l) =>
        l.map((u) => {
          if (u.state === "paused") return liveRef.current ? { ...u, state: "uploading" } : u;
          if (u.state !== "uploading") return u;
          if (!liveRef.current) return { ...u, state: "paused" };
          const p = Math.min(
            1,
            u.progress + ((SIM_SPEED * 0.2) / Math.max(u.size, 1)) * (0.6 + Math.random() * 0.8),
          );
          return p >= 1 ? { ...u, progress: 1, state: "done" } : { ...u, progress: p };
        }),
      );
    }, 200);
    return () => window.clearInterval(t);
  }, [simulating]);
  const addFiles = (files: FileList | null) => {
    if (!files?.length) return;
    const added: Upload[] = [...files].map((f) => ({
      id: uid(),
      name: f.name,
      size: f.size,
      kind: kindOf(f.name, f.type),
      file: f,
      progress: 0,
      state: online ? "uploading" : "paused",
    }));
    setUploads((l) => [...l, ...added]);
    added.forEach(startUpload);
    composerInput()?.focus();
  };
  const removeUpload = (id: string) => {
    ctrls.current.get(id)?.abort();
    ctrls.current.delete(id);
    setUploads((l) => l.filter((u) => u.id !== id));
  };
  const retryUpload = (id: string) => {
    const u = uploads.find((x) => x.id === id);
    if (!u) return;
    const next: Upload = { ...u, progress: 0, state: online ? "uploading" : "paused" };
    setUploads((l) => l.map((x) => (x.id === id ? next : x)));
    startUpload(next);
  };

  useEffect(() => {
    if (rec === null || loading) return;
    let phase = 0;
    const t = window.setInterval(
      () => {
        phase += 0.35;
        const speech = 0.35 + 0.35 * Math.abs(Math.sin(phase)) + Math.random() * 0.3;
        setLevels((l) => [...l.slice(1), Math.min(1, speech * (Math.random() > 0.12 ? 1 : 0.2))]);
      },
      reduced() ? 400 : 90,
    );
    return () => window.clearInterval(t);
  }, [rec, loading]);
  const transcribeClip = (clip: Upload) => {
    setUploads((l) => l.map((u) => (u.id === clip.id ? { ...u, state: "transcribing" } : u)));
    (transcribe ? transcribe(clip) : sleep(1000).then(() => SAMPLE_TRANSCRIPT))
      .then((text) => {
        setDraft((d) => (d.trim() ? `${d.trimEnd()} ${text}` : text));
        setUploads((l) => l.filter((u) => u.id !== clip.id));
      })
      .catch(() =>
        setUploads((l) => l.map((u) => (u.id === clip.id ? { ...u, state: "waiting" } : u))),
      );
  };
  const finishDictation = (keep: boolean) => {
    if (rec === null) return;
    const secs = Math.max(1, Math.round((Date.now() - rec) / 1000));
    setRec(null);
    window.requestAnimationFrame(() => composerInput()?.focus());
    if (!keep) return announce("Discarded");
    const clip: Upload = {
      id: uid(),
      name: labels.voiceNote,
      kind: "voice",
      size: secs * 16_000,
      seconds: secs,
      progress: 1,
      state: online ? "transcribing" : "waiting",
    };
    setUploads((l) => [...l, clip]);
    if (online) transcribeClip(clip);
    else announce(labels.savedOffline);
  };

  const [open, setOpen] = useState<ThreadDecision[]>(decisionsProp ?? preset.decisions ?? []);
  useEffect(() => {
    if (decisionsProp) setOpen(decisionsProp);
  }, [decisionsProp]);
  const [curId, setCurId] = useState<string | null>(null);
  const [folded, setFolded] = useState(!!preset.folded);
  const [answered, setAnswered] = useState<Record<string, string>>({});
  const [flash, setFlash] = useState(0);
  const [details, setDetails] = useState<Record<string, ThreadTaskDetail>>(
    taskDetailsProp ?? sampleTaskDetails,
  );
  useEffect(() => {
    if (taskDetailsProp) setDetails(taskDetailsProp);
  }, [taskDetailsProp]);
  const current = open.find((d) => d.id === curId) ?? open[0] ?? null;
  dockRef.current = (d) => {
    setOpen((l) => (l.some((x) => x.id === d.id) ? l : [...l, d]));
    setCurId(d.id);
    setFolded(false);
    announce(`${labels.needsYou}: ${d.question}`);
  };

  const showDecision = (id?: string) => {
    if (!open.length) return false;
    if (id && open.some((d) => d.id === id)) setCurId(id);
    setFolded(false);
    setFlash((n) => n + 1);
    window.requestAnimationFrame(() =>
      dockEl.current
        ?.querySelector<HTMLElement>('[role="option"][tabindex="0"]')
        ?.focus({ preventScroll: true }),
    );
    return true;
  };
  const later = () => {
    if (!current) return;
    setFolded(true);
    onLater?.(current.id);
    announce("Later – the decision waits above the composer");
    window.requestAnimationFrame(() => composerInput()?.focus({ preventScroll: true }));
  };
  const answerLabel = (d: ThreadDecision, a: ThreadAnswer) =>
    a === "approve"
      ? labels.approved
      : a === "decline"
        ? labels.declined
        : a.option
          ? (d.options?.find((o) => o.id === a.option)?.title ?? a.option)
          : (a.text ?? "");
  const answer = (d: ThreadDecision, a: ThreadAnswer, byKey: boolean) => {
    const label = answerLabel(d, a);
    setOpen((l) => l.filter((x) => x.id !== d.id));
    setCurId(null);
    setAnswered((x) => ({ ...x, [d.id]: label }));
    const msg: ThreadUserMessage = {
      id: `a-${uid()}`,
      role: "user",
      text: label,
      at: Date.now(),
      answer: { id: d.id, question: d.question },
      status: online ? "sent" : "queued",
    };
    setList((l) => [...l, msg]);
    jump();
    onDecide?.(d.id, a);
    announce(`${labels.answered}: ${label}`);

    if (d.taskId)
      setDetails((x) =>
        x[d.taskId!]
          ? {
              ...x,
              [d.taskId!]: {
                ...x[d.taskId!],
                decided: [
                  { question: d.question, answer: label, at: Date.now() },
                  ...(x[d.taskId!].decided ?? []),
                ],
              },
            }
          : x,
      );
    if (byKey) window.requestAnimationFrame(() => composerInput()?.focus({ preventScroll: true }));
    if (controlled) return;

    const f = followUps[d.id]?.(a, label) ?? { text: `Got it – ${label}. I'll take it from here.` };
    const rid = `r-${uid()}`;
    const ops: Op[] = [
      { wait: 450 },
      {
        apply: (l) => [
          ...l,
          { id: rid, role: "agent", at: Date.now(), streaming: true, parts: [] },
        ],
      },
      { wait: 350 },
      { stream: { id: rid, text: f.text } },
      ...(f.task && d.taskId ? [{ run: () => moveTask(d.taskId!, f.task!) } as Op] : []),
      { apply: (l) => patchAgent(l, rid, (m) => ({ ...m, streaming: false })) },
    ];
    if (online) playRef.current(ops);
    else follow.current.set(msg.id, ops);
  };

  const moveTask = (id: string, patch: Partial<ThreadTask>) => {
    setList((l) =>
      l.map((m) =>
        m.role === "agent"
          ? {
              ...m,
              parts: m.parts.map((p) =>
                p.kind === "task" && p.task.id === id ? { ...p, task: { ...p.task, ...patch } } : p,
              ),
            }
          : m,
      ),
    );
    setDetails((x) => {
      const t = x[id];
      if (!t?.steps || !patch.steps) return x;
      return {
        ...x,
        [id]: {
          ...t,
          steps: t.steps.map((st, i) => (i < patch.steps!.done ? { ...st, done: true } : st)),
          history: [patch.status ?? "Moved on", ...(t.history ?? [])],
        },
      };
    });
  };
  const needs = Math.max(0, running.needs - Object.keys(answered).length);
  const askState = (id: string): "waiting" | "answered" | "inbox" =>
    answered[id] !== undefined ? "answered" : open.some((d) => d.id === id) ? "waiting" : "inbox";
  const onAsk = (id: string) => {
    const state = askState(id);
    if (state === "answered") {
      const el = colRef.current?.querySelector<HTMLElement>(`[data-answer="${CSS.escape(id)}"]`);
      el?.scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" });
      return;
    }
    if (!showDecision(id)) openInbox(id);
  };

  const files = uploads.filter((u) => u.kind !== "voice");
  const pending = files.some((u) => u.state === "uploading" || u.state === "paused");
  const broken = files.some((u) => u.state === "failed");
  const ready = files.filter((u) => u.state === "done");
  const send = (typed: string) => {
    if (loading) return false;
    if (pending || broken) {
      announce(pending ? labels.waitUploads : labels.fixUploads);
      return false;
    }
    const text = typed.trim();
    if (!text && !ready.length) return false;
    const attachments: ThreadAttachment[] = ready.map(({ id, name, size, kind, seconds }) => ({
      id,
      name,
      size,
      kind,
      seconds,
    }));
    const msg: ThreadUserMessage = {
      id: `m-${uid()}`,
      role: "user",
      text,
      at: Date.now(),
      attachments: attachments.length ? attachments : undefined,
      status: online ? "sent" : "queued",
    };
    setList((l) => [...l, msg]);
    setUploads((l) => l.filter((u) => u.kind === "voice"));
    jump();
    if (online) deliver(msg);
    else announce(`${labels.waiting} – it goes out when you're back online`);
  };

  useEffect(() => {
    const h = (e: globalThis.KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
      const t = getActiveElement();
      if (t && t !== document.body && !root.current?.contains(t)) return;
      if ((t as HTMLElement | null)?.closest(".ui-as-popover") || isTyping(t)) return;
      if (e.key === "/") {
        e.preventDefault();
        composerInput()?.focus();
      } else if (e.key === "End") {
        e.preventDefault();
        if (!loadingRef.current) jumpRef.current();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const [taskId, setTaskId] = useState<string | null>(null);

  const taskCard = (id: string) => {
    let found: ThreadTask | undefined;
    for (const m of list)
      if (m.role === "agent")
        for (const p of m.parts) if (p.kind === "task" && p.task.id === id) found = p.task;
    return found;
  };
  const openTaskCard = taskId ? taskCard(taskId) : undefined;
  const ws = useWorkArea({
    tabs: [
      {
        id: "task",
        title: (!loading && openTaskCard?.title) || "Task",
        icon: CheckListIcon,
        content: loading ? (
          <TaskSkeleton />
        ) : openTaskCard ? (
          <TaskPanel
            key={openTaskCard.id}
            task={openTaskCard}
            detail={details[openTaskCard.id] ?? {}}
            waiting={open.find((d) => d.taskId === openTaskCard.id)}
            labels={labels}
            onDecide={(id) => showDecision(id)}
            onOpenArtifact={(name) => ws.open(name, openTaskCard.title)}
            onShow={() => (onShowTask ? onShowTask(openTaskCard.id) : onNavigate?.("Tasks"))}
          />
        ) : null,
      },

      ...openArtifacts.map((name) => ({ artifact: name })),
    ],
    initialTabs: openArtifacts,
    defaultTabs: ["new"],
    loading,
    artifacts,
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

  const openTask = (id: string) => {
    setTaskId(id);
    ws.show("task");
    onOpenTask?.(id);
  };
  const openInbox = (id?: string) => (onOpenInbox ? onOpenInbox(id) : onNavigate?.("Inbox"));

  const showJump =
    !loading && !following && dist > 120 && !(seen !== undefined && !streaming && newLines === 0);

  return (
    <WorkspaceShellScreen
      active="Thread"
      nav={nav(loading ? 0 : needs)}
      groups={groups}
      workspace={workspace}
      workspaceMeta="Pro · Personal"
      sideCards={false}
      chatsLoading={loading}
      workArea={ws}
      panelTitle="Artifacts"
      panelWidth={{ default: 420, min: 300, max: 640 }}
      onNavigate={onNavigate}
      {...{ defaultPanelOpen: false, ...props }}
    >
      <div ref={root} className={"ui-th relative flex flex-col h-full min-h-0 overflow-hidden"}>
        <header
          className={
            "ui-th-head absolute top-0 right-0 left-0 z-3 flex items-center gap-3 pointer-events-none"
          }
        >
          <h1
            className={
              "ui-th-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
            }
            dir="auto"
          >
            {labels.title}
          </h1>
          {!loading && (running.running > 0 || needs > 0) && (
            <div className={"ui-th-summary flex flex-none items-center gap-0 ml-auto"}>
              <button
                type="button"
                className={
                  "ui-th-summary__item inline-flex items-center gap-1.5 h-7 text-[12px] whitespace-nowrap"
                }
                aria-label={`${number0.format(running.running)} running – open Tasks`}
                onClick={() => onNavigate?.("Tasks")}
              >
                <span className={"ui-th-summary__ring w-2 h-2 rounded-[50%]"} aria-hidden="true" />
                <span className={"ui-th-num tabular-nums"}>
                  {number0.format(running.running)}
                </span>{" "}
                running
              </button>
              {needs > 0 && (
                <>
                  <span className={"ui-th-summary__sep text-[12px]"} aria-hidden="true">
                    ·
                  </span>
                  <button
                    type="button"
                    className={
                      "ui-th-summary__item inline-flex items-center gap-1.5 h-7 text-[12px] whitespace-nowrap"
                    }
                    aria-label={`${number0.format(needs)} need${needs === 1 ? "s" : ""} you – ${open.length ? "show the decision" : "open Inbox"}`}
                    onClick={() => showDecision() || openInbox()}
                  >
                    <span
                      className={"ui-th-summary__dot w-1.5 h-1.5 rounded-[50%]"}
                      aria-hidden="true"
                    />
                    <span className={"ui-th-num tabular-nums"}>{number0.format(needs)}</span> need
                    {needs === 1 ? "s" : ""} you
                  </button>
                </>
              )}
            </div>
          )}
        </header>

        <div className={"ui-th-body relative flex min-h-0"}>
          {!loading && (
            <ConnectionBanner
              connection={connection}
              back={back}
              retryIn={retryIn}
              labels={labels}
              onRetry={() => reconnect(true)}
            />
          )}
          <div
            ref={scroller}
            className={"ui-th-scroll relative flex-1 min-h-0 overflow-y-auto"}
            onScroll={onScroll}
            onWheel={intent}
            onTouchMove={intent}
            onPointerDown={intent}
            onKeyDown={intent}
          >
            <div
              ref={colRef}
              className={"ui-th-col flex flex-col gap-6 text-[14px] leading-[1.6]"}
              role="log"
              aria-live="polite"
              aria-busy={streaming || loading}
              aria-label={labels.conversation}
            >
              {loading ? (
                <ThreadSkeleton />
              ) : empty ? (
                <div className={"ui-th-empty grid flex-1 place-items-center"}>
                  <EmptyState
                    bare
                    icon={BubbleChatAddIcon}
                    title={labels.emptyTitle}
                    text={labels.emptyText}
                    action={
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Icon icon={PencilEdit02Icon} size={15} />}
                        onClick={() => onNavigate?.("New chat")}
                      >
                        {labels.emptyAction}
                      </Button>
                    }
                  />
                </div>
              ) : (
                list.map((m, i) => (
                  <Fragment key={m.id}>
                    {i === awayAt && seen !== undefined && (
                      <>
                        <AwayCard
                          cardRef={awayRef}
                          messages={list.slice(i)}
                          labels={labels}
                          onTask={openTask}
                          onInbox={(id) => (id ? onAsk(id) : openInbox())}
                          onTasks={() => onNavigate?.("Tasks")}
                        />
                        <ReadDivider since={seen} labels={labels} onRead={markRead} />
                      </>
                    )}
                    {m.role === "user" ? (
                      <UserMessage message={m} labels={labels} onRetry={() => retry(m.id)} />
                    ) : (
                      <AgentMessage
                        message={m}
                        first={list[i - 1]?.role !== "agent" || i === awayAt}
                        now={now}
                        labels={labels}
                        askState={askState}
                        onTask={openTask}
                        onAsk={onAsk}
                        onRetry={() => retry(m.id)}
                      />
                    )}
                  </Fragment>
                ))
              )}
            </div>
          </div>
          {showJump && <JumpPill lines={newLines} live={streaming} labels={labels} onJump={jump} />}
        </div>

        {}
        <div
          ref={footRef}
          className={"ui-th-foot flex-none"}
          data-loading={loading || undefined}

          onKeyDown={(e) => {
            if (e.key !== "Escape" || !(e.target as HTMLElement).matches("textarea")) return;
            if (rec !== null) {
              e.preventDefault();
              finishDictation(false);
            } else if (streaming) {
              e.preventDefault();
              stop();
            }
          }}
        >
          <div className={"ui-th-foot__col flex flex-col gap-2"}>
            <DockSlot
              decision={loading ? null : current}
              folded={folded}
              count={loading ? 0 : open.length}
              index={current ? open.indexOf(current) : 0}
              flash={flash}
              dockRef={dockEl}
              labels={labels}
              onPage={(step) => {
                if (!current) return;
                const at = open.indexOf(current);
                setCurId(open[(at + step + open.length) % open.length].id);
              }}
              onAnswer={(a, byKey) => current && answer(current, a, byKey)}
              onLater={later}
              onShow={() => showDecision()}
            />
            {(uploads.length > 0 || rec !== null || streaming) && (
              <div className={"ui-th-above flex flex-wrap items-center gap-2 min-w-0"}>
                {uploads.length > 0 && (
                  <ul
                    className={"ui-th-uploads flex flex-wrap gap-1.5 p-0 list-none cursor-default"}
                    aria-label="Attachments"
                  >
                    {uploads.map((u) => (
                      <UploadChip
                        key={u.id}
                        upload={u}
                        labels={labels}
                        onRemove={() => removeUpload(u.id)}
                        onRetry={() => retryUpload(u.id)}
                      />
                    ))}
                  </ul>
                )}
                {rec !== null && (
                  <div
                    className={"ui-th-voice flex flex-1 items-center gap-2 min-w-0"}
                    role="group"
                    aria-label="Dictating"
                  >
                    <button
                      type="button"
                      className={
                        "ui-th-icon relative grid flex-none place-items-center w-7 h-7 rounded-full [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease,_transform_140ms_var(--th-out)]"
                      }
                      aria-label={labels.dictateDiscard}
                      title={labels.dictateDiscard}
                      onClick={() => finishDictation(false)}
                    >
                      <Icon icon={Cancel01Icon} size={16} />
                    </button>
                    <span
                      className={"ui-th-voice__dot flex-none w-1.5 h-1.5 rounded-[50%]"}
                      aria-hidden="true"
                    />
                    <span
                      className={
                        "ui-th-wave flex flex-1 items-center gap-0.5 min-w-0 h-5 overflow-hidden"
                      }
                      aria-hidden="true"
                    >
                      {levels.map((l, i) => (
                        <i key={i} style={{ height: `${Math.round(3 + l * 15)}px` }} />
                      ))}
                    </span>
                    <span
                      className={
                        "ui-th-voice__time flex-none text-[12px] [color:var(--ui-shell-muted)] ui-th-num tabular-nums"
                      }
                      role="timer"
                      aria-label={`Recording, ${Math.floor((Date.now() - rec) / 1000)} seconds`}
                    >
                      {mmss((Date.now() - rec) / 1000)}
                    </span>
                    <button
                      type="button"
                      className={
                        "ui-th-icon relative grid flex-none place-items-center w-7 h-7 rounded-full [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease,_transform_140ms_var(--th-out)] ui-th-icon--card"
                      }
                      aria-label={labels.dictateDone}
                      title={labels.dictateDone}
                      onClick={() => finishDictation(true)}
                    >
                      <Icon icon={Tick02Icon} size={16} stroke={2.2} />
                    </button>
                  </div>
                )}
                {streaming && rec === null && (
                  <button
                    type="button"
                    className={
                      "ui-th-stop-pill inline-flex flex-none items-center gap-[7px] h-7 ml-auto rounded-full text-[12.5px] font-medium"
                    }
                    aria-keyshortcuts="Escape"
                    onClick={stop}
                  >
                    <span
                      className={"ui-th-stop__square w-[9px] h-[9px] rounded-[2px]"}
                      aria-hidden="true"
                    />
                    {labels.stop}
                  </button>
                )}
              </div>
            )}
            <ChatComposer
              sendDisabled={loading || empty}
              value={draft}
              onValueChange={setDraft}
              allowEmpty={ready.length > 0}
              placeholder={labels.placeholder}
              models={models}
              onSend={(text) => send(text)}
              onAttach={() => fileRef.current?.click()}
              tray={false}
            />
            <input
              ref={fileRef}
              type="file"
              multiple
              hidden
              tabIndex={-1}
              onChange={(e) => (addFiles(e.target.files), (e.target.value = ""))}
            />
          </div>
        </div>

        <p
          className={
            "ui-th-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
          }
          role="status"
          aria-live="polite"
        >
          {said}
        </p>
      </div>
    </WorkspaceShellScreen>
  );
}

function SkelLine({ w, h = 10, lh }: { w: number | string; h?: number; lh?: number }) {
  return (
    <span
      className={"ui-th-skel-line flex items-center min-w-0"}
      style={lh ? { height: lh } : undefined}
    >
      <Skeleton width={w} height={h} />
    </span>
  );
}

function SkelWho({ name }: { name: number }) {
  return (
    <span className={"ui-th-who flex items-center gap-2 h-[22px] text-[13px] font-medium"}>
      <Skeleton width={16} height={16} radius={4} />
      <Skeleton width={name} height={10} />
      <Skeleton width={36} height={8} />
    </span>
  );
}

function SkelTools({ w }: { w: number }) {
  return (
    <div className={"ui-th-tools flex flex-col items-start"} data-skel="">
      <span
        className={"ui-th-tools__head inline-flex items-center gap-2 max-w-full h-7 text-[13px]"}
      >
        <span className={"ui-th-tools__glyph grid flex-none place-items-center w-3.5 h-3.5"}>
          <Skeleton width={14} height={14} radius="50%" />
        </span>
        <Skeleton width={w} height={10} />
      </span>
    </div>
  );
}

function SkelTask({ title, status }: { title: number; status: number }) {
  return (
    <div
      className={
        "ui-th-card flex items-center gap-3 min-h-[52px] [padding:8px_8px_8px_12px] [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] cursor-pointer [transition:box-shadow_140ms_ease] [animation:ui-th-in_380ms_var(--th-out)_both] ui-th-task"
      }
      data-skel=""
    >
      <Skeleton className={"ui-th-ring flex-none"} width={14} height={14} radius="50%" />
      <span className={"ui-th-task__main flex min-w-0"}>
        <SkelLine w={title} lh={20} />
        <SkelLine w={status} h={8} lh={16} />
      </span>
      <Skeleton
        className={"ui-th-task__steps flex-none text-[12px] [color:var(--ui-shell-faint)]"}
        width={22}
        height={8}
      />
      <span className={"ui-th-skel-open flex flex-none items-center h-7"}>
        <Skeleton width={30} height={10} />
      </span>
    </div>
  );
}

function SkelText({ lines }: { lines: (number | string)[] }) {
  return (
    <div className={"ui-th-text grid gap-2.5"} data-skel="">
      <p>
        {lines.map((w, i) => (
          <SkelLine key={i} w={w} />
        ))}
      </p>
    </div>
  );
}

function SkelUser({ w }: { w: number }) {
  return (
    <div className={"ui-th-user flex flex-col items-end gap-1.5"} data-skel="">
      <p className={"ui-th-user__bubble max-w-[80%] m-0 whitespace-pre-wrap wrap-anywhere"}>
        <SkelLine w={w} />
      </p>
    </div>
  );
}

function ThreadSkeleton() {
  return (
    <Loading label="Loading the conversation" className="ui-th-skel">
      <SkelUser w={248} />
      <div
        className={"ui-th-agent flex flex-col items-stretch gap-3 min-w-0 wrap-anywhere"}
        data-skel=""
      >
        <SkelWho name={84} />
        <SkelTools w={112} />
        <SkelText lines={["100%", "94%", "52%"]} />
        <SkelTask title={168} status={120} />
        <SkelTask title={136} status={152} />
      </div>
      <SkelUser w={176} />
      <div
        className={"ui-th-agent flex flex-col items-stretch gap-3 min-w-0 wrap-anywhere"}
        data-skel=""
      >
        <SkelWho name={84} />
        <SkelTools w={112} />
        <SkelText lines={["100%", "68%"]} />
      </div>
    </Loading>
  );
}

function TaskSkeleton() {
  return (
    <Loading label="Loading the task" className={"ui-th-tp flex flex-col gap-5"}>
      <p className={"ui-th-tp__goal m-0 text-[13px] leading-5"} data-skel="">
        <SkelLine w="100%" lh={20} />
        <SkelLine w="64%" lh={20} />
      </p>
      <dl className={"ui-th-tp__props grid gap-0.5 m-0"} data-skel="">
        {[112, 96, 72].map((w, i) => (
          <div key={i}>
            <dt>
              <Skeleton width={[40, 44, 48][i]} height={8} />
            </dt>
            <dd>
              <Skeleton width={w} height={10} />
            </dd>
          </div>
        ))}
      </dl>
      <section className={"ui-th-tp__section flex flex-col gap-2"} data-skel="">
        <span className={"ui-th-tp__label flex gap-1.5 m-0 text-[12px] font-medium leading-4"}>
          <SkelLine w={36} h={8} lh={16} />
        </span>
        <ol className={"ui-th-tp__steps grid list-none"}>
          {[152, 128, 176, 112].map((w, i) => (
            <li
              key={i}
              className={"ui-th-tp__step relative flex items-center gap-2.5 min-h-7 text-[13px]"}
            >
              <Skeleton width={15} height={15} radius="50%" />
              <Skeleton width={w} height={10} />
            </li>
          ))}
        </ol>
      </section>
    </Loading>
  );
}

function UserMessage({
  message: m,
  labels,
  onRetry,
}: {
  message: ThreadUserMessage;
  labels: Labels;
  onRetry: () => void;
}) {
  return (
    <div
      className={"ui-th-user flex flex-col items-end gap-1.5"}
      data-status={m.status ?? "sent"}
      data-answer={m.answer?.id}
    >
      <span
        className={
          "ui-th-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
        }
      >
        {m.answer ? "You answered:" : "You said:"}
      </span>
      {m.answer && (
        <span
          className={
            "ui-th-user__context max-w-[80%] mr-1 overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
          }
          dir="auto"
          title={m.answer.question}
        >
          {labels.answered}: {m.answer.question}
        </span>
      )}
      {m.attachments && m.attachments.length > 0 && (
        <ul
          className={
            "ui-th-user__files flex flex-wrap justify-end gap-1.5 max-w-[80%] m-0 p-0 list-none"
          }
          aria-label="Attachments"
        >
          {m.attachments.map((a) => (
            <li
              key={a.id}
              className={
                "ui-th-file relative flex items-center gap-2 max-w-[280px] min-w-0 h-10 [padding:0_10px_0_6px] overflow-hidden [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
              }
            >
              <FileMark attachment={a} />
              <span className={"ui-th-file__text flex min-w-0"}>
                <span
                  className={
                    "ui-th-file__name overflow-hidden text-[12px] font-medium leading-4 [color:var(--ui-shell-ink)] whitespace-nowrap text-ellipsis"
                  }
                  title={a.name}
                >
                  {a.name}
                </span>
                <span
                  className={
                    "ui-th-file__meta flex items-center gap-1 min-w-0 overflow-hidden text-[11px] leading-4 [color:var(--ui-shell-muted)] whitespace-nowrap text-ellipsis ui-th-num tabular-nums"
                  }
                >
                  {a.kind === "voice" && a.seconds ? mmss(a.seconds) : bytes(a.size)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {m.text && (
        <p
          className={"ui-th-user__bubble max-w-[80%] m-0 whitespace-pre-wrap wrap-anywhere"}
          dir="auto"
        >
          {m.text}
        </p>
      )}
      {m.status === "queued" && (
        <span
          className={
            "ui-th-user__state inline-flex items-center gap-[5px] mr-1 text-[12px] leading-4 [color:var(--ui-shell-muted)]"
          }
        >
          <Icon icon={Clock01Icon} size={12} />
          {labels.waiting}
        </span>
      )}
      {m.status === "sending" && (
        <span
          className={
            "ui-th-user__state inline-flex items-center gap-[5px] mr-1 text-[12px] leading-4 [color:var(--ui-shell-muted)]"
          }
        >
          <Spinner size={12} />
          {labels.sending}
        </span>
      )}
      {m.status === "failed" && (
        <span
          className={
            "ui-th-user__state inline-flex items-center gap-[5px] mr-1 text-[12px] leading-4 [color:var(--ui-shell-muted)] ui-th-user__state--error"
          }
        >
          <span className={"ui-th-errmark grid flex-none place-items-center"} aria-hidden="true">
            <Icon icon={Alert02Icon} size={12} />
          </span>
          {labels.failedSend} ·
          <button
            type="button"
            className={
              "ui-th-link inline-flex items-center gap-1 h-6 py-0 px-1.5 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] text-[12px] font-medium [color:var(--ui-shell-text)] whitespace-nowrap [transition:background-color_140ms_ease,_color_140ms_ease]"
            }
            onClick={onRetry}
          >
            {labels.retry}
          </button>
        </span>
      )}
    </div>
  );
}

function AgentMessage({
  message: m,
  first,
  now,
  labels,
  askState,
  onTask,
  onAsk,
  onRetry,
}: {
  message: ThreadAgentMessage;
  first: boolean;
  now: number;
  labels: Labels;
  askState: (id: string) => "waiting" | "answered" | "inbox";
  onTask: (id: string) => void;
  onAsk: (id: string) => void;
  onRetry: () => void;
}) {
  const ws = useShellWorkArea();
  const last = m.parts.length - 1;
  return (
    <div
      className={"ui-th-agent flex flex-col items-stretch gap-3 min-w-0 wrap-anywhere"}
      data-streaming={m.streaming || undefined}
    >
      {first ? (
        <span className={"ui-th-who flex items-center gap-2 h-[22px] text-[13px] font-medium"}>
          <span
            className={"ui-th-avatar grid flex-none gap-[1.5px] w-4 h-4"}
            data-busy={m.streaming || undefined}
            aria-hidden="true"
          >
            {AVATAR.map((on, i) => (
              <i key={i} data-on={on || undefined} style={{ animationDelay: `${WAVE[i]}ms` }} />
            ))}
          </span>
          {labels.orchestrator}
          <time
            className={
              "ui-th-who__time text-[12px] font-normal [color:var(--ui-shell-faint)] ui-th-num tabular-nums"
            }
            dateTime={new Date(m.at).toISOString()}
          >
            {clock.format(m.at)}
          </time>
        </span>
      ) : (
        <span
          className={
            "ui-th-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
          }
        >
          {labels.orchestrator}:
        </span>
      )}
      {m.parts.map((p, i) => {
        const key = `${p.kind}-${i}`;
        switch (p.kind) {
          case "text":
            return (
              <div key={key} className={"ui-th-text grid gap-2.5"} dir="auto">
                {p.text.split(/\n{2,}/).map((para, j, all) => (
                  <p key={j}>
                    {para}
                    {m.streaming && i === last && j === all.length - 1 && (
                      <span
                        className={
                          "ui-th-caret inline-block w-0.5 h-[1.05em] ml-[3px] [vertical-align:-0.16em] rounded-[1px] [background:var(--ui-shell-ink)] [animation:ui-th-caret_1.1s_ease-in-out_infinite]"
                        }
                        aria-hidden="true"
                      />
                    )}
                  </p>
                ))}
              </div>
            );
          case "tools":
            return <ToolGroup key={p.id} tools={p.tools} now={now} />;
          case "task":
            return (
              <TaskCard key={key} task={p.task} labels={labels} onOpen={() => onTask(p.task.id)} />
            );
          case "decision":
            return (
              <AskLine
                key={key}
                ask={p.ask}
                state={askState(p.ask.id)}
                labels={labels}
                onClick={() => onAsk(p.ask.id)}
              />
            );
          case "artifacts":
            return (
              <div key={key} className={"ui-th-files mt-[-2px]"}>
                <ArtifactChips
                  names={p.names}
                  onOpen={(name) => openArtifact(ws, name, labels.title)}
                />
              </div>
            );
          case "error":
            return (
              <ErrorLine
                key={key}
                text={p.text}
                labels={labels}
                onRetry={p.retry ? onRetry : undefined}
              />
            );
        }
      })}
      {m.streaming && m.parts[last]?.kind !== "text" && m.parts[last]?.kind !== "tools" && (
        <span
          className={
            "ui-th-caret inline-block w-0.5 h-[1.05em] ml-[3px] [vertical-align:-0.16em] rounded-[1px] [background:var(--ui-shell-ink)] [animation:ui-th-caret_1.1s_ease-in-out_infinite] ui-th-caret--alone"
          }
          aria-hidden="true"
        />
      )}
      {m.stopped && (
        <span className={"ui-th-stopped inline-flex items-center gap-1.5 text-[12px]"}>
          <span
            className={"ui-th-stopped__mark w-[7px] h-[7px] rounded-[1.5px]"}
            aria-hidden="true"
          />
          {labels.stopped}
        </span>
      )}
    </div>
  );
}

function ToolGroup({ tools, now }: { tools: ThreadTool[]; now: number }) {
  const runningCount = tools.filter((t) => t.status === "running").length;
  const failed = tools.filter((t) => t.status === "failed").length;
  const stopped = tools.some((t) => t.status === "stopped");
  const allDone = runningCount === 0;
  const [manual, setManual] = useState<boolean | null>(null);

  const [hold, setHold] = useState(false);
  const wasRunning = useRef(!allDone);
  useEffect(() => {
    if (!allDone) {
      wasRunning.current = true;
      return;
    }
    if (!wasRunning.current) return;
    wasRunning.current = false;
    setHold(true);
    const t = window.setTimeout(() => setHold(false), 650);
    return () => window.clearTimeout(t);
  }, [allDone]);

  const open = manual ?? (!allDone || hold || failed > 0);
  const total = Math.max(0, ...tools.map((t) => t.ms ?? 0));
  const n = tools.length;
  const title = !allDone
    ? n === 1
      ? "Running a tool"
      : `Running ${n} tools in parallel`
    : stopped
      ? `Stopped · ${tools.filter((t) => t.status === "done").length} of ${n} ran`
      : `Ran ${plural(n, "tool")}${failed ? ` · ${failed} failed` : ` · ${seconds1(total)}`}`;
  const id = `ui-th-tools-${useId().replace(/:/g, "")}`;
  return (
    <div
      className={"ui-th-tools flex flex-col items-start"}
      data-open={open}
      data-state={!allDone ? "running" : failed ? "failed" : "done"}
    >
      <button
        type="button"
        className={"ui-th-tools__head inline-flex items-center gap-2 max-w-full h-7 text-[13px]"}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setManual(!open)}
      >
        <span
          className={"ui-th-tools__glyph grid flex-none place-items-center w-3.5 h-3.5"}
          aria-hidden="true"
        >
          {!allDone ? (
            <Spinner />
          ) : failed ? (
            <Icon icon={Alert02Icon} size={14} />
          ) : (
            <Icon icon={Tick02Icon} size={14} stroke={2.2} />
          )}
        </span>
        <span
          key={allDone ? "done" : "run"}
          className={
            "ui-th-tools__title relative min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
          }
          data-shimmer={!allDone || undefined}
          data-text={title}
        >
          {title}
        </span>
        <span
          className={"ui-th-tools__chev grid flex-none place-items-center opacity-0"}
          aria-hidden="true"
        >
          <Icon icon={ArrowRight01Icon} size={12} />
        </span>
      </button>
      <div className={"ui-th-tools__wrap grid w-full opacity-100"} id={id} inert={!open}>
        <ul className={"ui-th-tools__list min-h-0 overflow-hidden list-none"}>
          {tools.map((t) => (
            <li
              key={t.id}
              className={"ui-th-tool flex items-center gap-2 h-7 text-[13px]"}
              data-status={t.status}
            >
              <span
                className={"ui-th-tool__mark grid flex-none place-items-center w-3 h-3"}
                aria-hidden="true"
              >
                {t.status === "running" ? (
                  <Spinner size={12} />
                ) : t.status === "failed" ? (
                  <Icon icon={Alert02Icon} size={12} />
                ) : t.status === "stopped" ? (
                  <span className={"ui-th-tool__stop w-[7px] h-[7px] rounded-[1.5px]"} />
                ) : (
                  <Icon icon={Tick02Icon} size={12} stroke={2.4} />
                )}
              </span>
              {t.icon && (
                <span
                  className={"ui-th-tool__icon grid flex-none place-items-center"}
                  aria-hidden="true"
                >
                  <Icon icon={t.icon} size={13} />
                </span>
              )}
              <span
                className={
                  "ui-th-tool__label flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                }
                dir="auto"
                title={t.label}
              >
                {t.label}
                {t.error && <span className={"ui-th-tool__error"}> · {t.error}</span>}
              </span>
              <span
                className={
                  "ui-th-tool__time flex-none text-[12px] [color:var(--ui-shell-faint)] ui-th-num tabular-nums"
                }
              >
                {t.status === "running"
                  ? seconds1(Math.max(0, now - (t.startedAt ?? now)))
                  : t.ms !== undefined
                    ? seconds1(t.ms)
                    : ""}
              </span>
              <span
                className={
                  "ui-th-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
                }
              >
                {t.status === "running"
                  ? ", running"
                  : t.status === "failed"
                    ? ", failed"
                    : t.status === "stopped"
                      ? ", stopped"
                      : ", done"}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function TaskRing({ task }: { task: ThreadTask }) {
  const steps = task.steps;
  const value = task.done ? 1 : steps && steps.total ? steps.done / steps.total : 0;
  const r = 2;
  const c = 2 * Math.PI * r;
  return (
    <svg
      className={"ui-th-ring flex-none"}
      viewBox="0 0 14 14"
      width="14"
      height="14"
      aria-hidden="true"
      style={{ color: progressColor(value, task.done) }}
    >
      <circle cx="7" cy="7" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      {value > 0 && (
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

function TaskCard({
  task,
  labels,
  onOpen,
}: {
  task: ThreadTask;
  labels: Labels;
  onOpen: () => void;
}) {
  const steps = task.steps;
  return (
    <div
      className={
        "ui-th-card flex items-center gap-3 min-h-[52px] [padding:8px_8px_8px_12px] [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] cursor-pointer [transition:box-shadow_140ms_ease] [animation:ui-th-in_380ms_var(--th-out)_both] ui-th-task"
      }
      data-done={task.done || undefined}
      onClick={onOpen}
    >
      <TaskRing task={task} />
      <span className={"ui-th-task__main flex min-w-0"}>
        <span
          className={
            "ui-th-task__title overflow-hidden text-[13px] font-medium leading-5 whitespace-nowrap text-ellipsis"
          }
          dir="auto"
          title={task.title}
        >
          {task.title}
        </span>
        <span
          className={
            "ui-th-task__status overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
          }
          dir="auto"
        >
          {task.status}
        </span>
      </span>
      {steps && (
        <span
          className={
            "ui-th-task__steps flex-none text-[12px] [color:var(--ui-shell-faint)] ui-th-num tabular-nums"
          }
          aria-label={`${steps.done} of ${steps.total} steps`}
        >
          {steps.done}/{steps.total}
        </span>
      )}
      <button
        type="button"
        className={
          "ui-th-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease] ui-th-btn--quiet"
        }
        aria-label={`${labels.open} ${task.title} in Tasks – ${task.status}${steps ? `, ${steps.done} of ${steps.total} steps` : ""}`}
        onClick={(e) => {
          e.stopPropagation();
          onOpen();
        }}
      >
        {labels.open}
      </button>
    </div>
  );
}

function AskLine({
  ask,
  state,
  labels,
  onClick,
}: {
  ask: ThreadAsk;
  state: "waiting" | "answered" | "inbox";
  labels: Labels;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={"ui-th-ask flex items-center gap-2 w-full min-h-7 p-0 text-[13px] text-left"}
      data-state={state}
      onClick={onClick}
    >
      <span className={"ui-th-ask__dot flex-none w-1.5 h-1.5 rounded-[50%]"} aria-hidden="true" />
      <span
        className={"ui-th-ask__text min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"}
        dir="auto"
      >
        {labels.asked}: <span className={"ui-th-ask__q"}>{ask.question}</span>
      </span>
      <span className={"ui-th-ask__state flex-none"}>
        · {state === "answered" ? labels.answeredBelow : labels.waitingOnYou}
      </span>
    </button>
  );
}

function ErrorLine({
  text,
  labels,
  onRetry,
}: {
  text: string;
  labels: Labels;
  onRetry?: () => void;
}) {
  return (
    <div className={"ui-th-error flex items-center gap-2 min-h-7 text-[13px] leading-5"}>
      <span className={"ui-th-errmark grid flex-none place-items-center"} aria-hidden="true">
        <Icon icon={Alert02Icon} size={14} />
      </span>
      <span className={"ui-th-error__text flex-1 min-w-0"} dir="auto">
        {text}
      </span>
      {onRetry && (
        <button
          type="button"
          className={
            "ui-th-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease] ui-th-btn--quiet ui-th-error__retry ml-auto"
          }
          onClick={onRetry}
        >
          <Icon icon={Refresh01Icon} size={13} />
          <span>{labels.retry}</span>
        </button>
      )}
    </div>
  );
}

function AwayCard({
  cardRef,
  messages,
  labels,
  onTask,
  onInbox,
  onTasks,
}: {
  cardRef: RefObject<HTMLElement | null>;
  messages: ThreadMessage[];
  labels: Labels;
  onTask: (id: string) => void;
  onInbox: (id?: string) => void;
  onTasks: () => void;
}) {
  const doneTasks = new Map<string, ThreadTask>();
  const needs = new Map<string, ThreadAsk>();
  for (const m of messages)
    if (m.role === "agent")
      for (const p of m.parts) {
        if (p.kind === "task" && p.task.done) doneTasks.set(p.task.id, p.task);
        if (p.kind === "decision") needs.set(p.ask.id, p.ask);
      }
  const counts = [
    doneTasks.size ? `${number0.format(doneTasks.size)} done` : "",
    needs.size ? `${number0.format(needs.size)} need${needs.size === 1 ? "s" : ""} you` : "",
  ].filter(Boolean);
  const newCount = messages.length;
  return (
    <section
      ref={cardRef}
      className={"ui-th-away flex flex-col gap-1.5"}
      aria-label={`${labels.away}: ${counts.join(", ") || plural(newCount, "new message")}`}
    >
      <header className={"ui-th-away__head flex items-baseline gap-2"}>
        <span className={"ui-th-away__title text-[13px] font-medium leading-5"}>{labels.away}</span>
        <span
          className={
            "ui-th-away__counts text-[12px] [color:var(--ui-shell-muted)] ui-th-num tabular-nums"
          }
        >
          {counts.length ? counts.join(" · ") : plural(newCount, "new message")}
        </span>
      </header>
      {(doneTasks.size > 0 || needs.size > 0) && (
        <ul className={"ui-th-away__list grid m-0 p-0 list-none"}>
          {[...doneTasks.values()].map((t) => (
            <li key={t.id}>
              <button
                type="button"
                className={
                  "ui-th-away__row flex items-center gap-2.5 w-full h-8 text-[13px] text-left"
                }
                onClick={() => onTask(t.id)}
              >
                <TaskRing task={t} />
                <span
                  className={
                    "ui-th-away__name min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                  }
                  dir="auto"
                >
                  {t.title}
                </span>
                <span
                  className={
                    "ui-th-away__note min-w-0 overflow-hidden text-[12px] whitespace-nowrap text-ellipsis"
                  }
                  dir="auto"
                >
                  {t.status}
                </span>
              </button>
            </li>
          ))}
          {[...needs.values()].map((a) => (
            <li key={a.id}>
              <button
                type="button"
                className={
                  "ui-th-away__row flex items-center gap-2.5 w-full h-8 text-[13px] text-left"
                }
                onClick={() => onInbox(a.id)}
              >
                <span
                  className={"ui-th-away__dot grid flex-none place-items-center w-3.5 h-3.5"}
                  aria-hidden="true"
                />
                <span
                  className={
                    "ui-th-away__name min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                  }
                  dir="auto"
                >
                  {a.question}
                </span>
                <span
                  className={
                    "ui-th-badge flex-none py-0 px-1.5 [border-radius:calc(var(--ui-radius-sm,_5px)_-_1px)] [background:var(--th-wait-bg)] text-[11px] font-medium leading-[18px] [color:var(--th-wait-fg)] whitespace-nowrap"
                  }
                >
                  {labels.needsYou}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={"ui-th-away__links flex gap-1"}>
        <button
          type="button"
          className={
            "ui-th-link inline-flex items-center gap-1 h-6 py-0 px-1.5 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] text-[12px] font-medium [color:var(--ui-shell-text)] whitespace-nowrap [transition:background-color_140ms_ease,_color_140ms_ease]"
          }
          onClick={onTasks}
        >
          {labels.openTasks}
          <Icon icon={ArrowRight01Icon} size={12} />
        </button>
        {needs.size > 0 && (
          <button
            type="button"
            className={
              "ui-th-link inline-flex items-center gap-1 h-6 py-0 px-1.5 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] text-[12px] font-medium [color:var(--ui-shell-text)] whitespace-nowrap [transition:background-color_140ms_ease,_color_140ms_ease]"
            }
            onClick={() => onInbox()}
          >
            {labels.openInbox}
            <Icon icon={ArrowRight01Icon} size={12} />
          </button>
        )}
      </div>
    </section>
  );
}

function ReadDivider({
  since,
  labels,
  onRead,
}: {
  since: number;
  labels: Labels;
  onRead: () => void;
}) {
  return (
    <div className={"ui-th-divider flex items-center gap-2.5"}>
      <span className={"ui-th-divider__line flex-1 h-px"} aria-hidden="true" />
      <span className={"ui-th-divider__label flex-none text-[12px]"}>
        New since {clock.format(since)}
      </span>
      <span className={"ui-th-divider__line flex-1 h-px"} aria-hidden="true" />
      <button
        type="button"
        className={
          "ui-th-link inline-flex items-center gap-1 h-6 py-0 px-1.5 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] text-[12px] font-medium [color:var(--ui-shell-text)] whitespace-nowrap [transition:background-color_140ms_ease,_color_140ms_ease]"
        }
        onClick={onRead}
      >
        <Icon icon={Tick02Icon} size={12} />
        {labels.markRead}
      </button>
    </div>
  );
}

const AVATAR = [true, false, true, false, true, false, true, false, true];
const WAVE = [0, 90, 180, 90, 180, 270, 180, 270, 360];

function ConnectionBanner({
  connection,
  back,
  retryIn,
  labels,
  onRetry,
}: {
  connection: ThreadConnection;
  back: boolean;
  retryIn: number;
  labels: Labels;
  onRetry: () => void;
}) {
  const show = connection !== "online" || back;
  return (
    <div
      className={
        "ui-th-banner-wrap absolute top-2 right-0 left-0 z-4 flex justify-center pointer-events-none"
      }
      role="status"
      aria-live="polite"
    >
      {show && (
        <div
          className={
            "ui-th-banner inline-flex items-center gap-2 h-8 rounded-full text-[13px] whitespace-nowrap"
          }
          data-state={connection === "online" ? "back" : connection}
        >
          {connection === "online" ? (
            <span className={"ui-th-banner__ok grid place-items-center"} aria-hidden="true">
              <Icon icon={Tick02Icon} size={14} stroke={2.2} />
            </span>
          ) : (
            <Spinner />
          )}
          <span className="ui-th-banner__text">
            {connection === "online"
              ? labels.backOnline
              : connection === "reconnecting"
                ? labels.reconnecting
                : labels.offline}
          </span>
          {connection === "offline" && (
            <>
              <span
                className={
                  "ui-th-banner__count text-[12px] [color:var(--ui-shell-faint)] ui-th-num tabular-nums"
                }
                aria-hidden="true"
              >
                Retrying in {Math.max(0, retryIn)}s
              </span>
              <button
                type="button"
                className={
                  "ui-th-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease] ui-th-btn--quiet ui-th-banner__retry h-6 py-0 px-2 rounded-full"
                }
                onClick={onRetry}
              >
                {labels.retryNow}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function JumpPill({
  lines,
  live,
  labels,
  onJump,
}: {
  lines: number;
  live: boolean;
  labels: Labels;
  onJump: () => void;
}) {
  const count = lines > 0 ? plural(lines, "new line") : "";
  return (
    <button
      type="button"
      className={
        "ui-th-jump absolute bottom-3 left-[50%] z-3 inline-flex items-center gap-1.5 h-8 rounded-full text-[13px] font-medium whitespace-nowrap"
      }
      aria-label={[labels.jump, count, live ? "still writing" : ""].filter(Boolean).join(", ")}
      aria-keyshortcuts="End"
      onClick={onJump}
    >
      {live && <span className={"ui-th-jump__live w-1.5 h-1.5 rounded-[50%]"} aria-hidden="true" />}
      <span>{labels.jump}</span>
      {count && (
        <span
          className={
            "ui-th-jump__count font-normal [color:var(--ui-shell-muted)] ui-th-num tabular-nums"
          }
        >
          · {count}
        </span>
      )}
      <Icon icon={ArrowDown02Icon} size={14} />
    </button>
  );
}

function FileMark({ attachment: a }: { attachment: ThreadAttachment }) {
  if (a.kind === "voice")
    return (
      <span
        className={"ui-th-file__mark grid flex-none place-items-center w-7 h-7 rounded-[7px]"}
        data-kind="voice"
        aria-hidden="true"
      >
        <Icon icon={Mic01Icon} size={14} />
      </span>
    );
  if (a.kind === "video")
    return (
      <span
        className={"ui-th-file__mark grid flex-none place-items-center w-7 h-7 rounded-[7px]"}
        data-kind="video"
        aria-hidden="true"
      >
        <Icon icon={Video01Icon} size={14} />
      </span>
    );
  return (
    <span
      className={"ui-th-file__mark grid flex-none place-items-center w-7 h-7 rounded-[7px]"}
      aria-hidden="true"
    >
      {fileGlyph(a.name)}
    </span>
  );
}

function UploadRing({ value }: { value: number }) {
  const r = 5;
  const c = 2 * Math.PI * r;
  return (
    <svg
      className={"ui-th-upring flex-none"}
      viewBox="0 0 14 14"
      width="12"
      height="12"
      aria-hidden="true"
    >
      <circle
        cx="7"
        cy="7"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.16"
        strokeWidth="2"
      />
      <circle
        cx="7"
        cy="7"
        r={r}
        fill="none"
        stroke="var(--th-c-blue)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={`${c * Math.max(0.02, value)} ${c}`}
        transform="rotate(-90 7 7)"
      />
    </svg>
  );
}

function DockSlot({
  decision,
  folded,
  count,
  index,
  flash,
  dockRef,
  labels,
  onPage,
  onAnswer,
  onLater,
  onShow,
}: {
  decision: ThreadDecision | null;
  folded: boolean;
  count: number;
  index: number;
  flash: number;
  dockRef: RefObject<HTMLDivElement | null>;
  labels: Labels;
  onPage: (step: number) => void;
  onAnswer: (a: ThreadAnswer, byKey: boolean) => void;
  onLater: () => void;
  onShow: () => void;
}) {
  const last = useRef(decision);
  if (decision) last.current = decision;
  const shown = decision ?? last.current;
  const mode = !decision ? "none" : folded ? "min" : "full";
  return (
    <div
      className={"ui-th-dockwrap grid opacity-100 cursor-default"}
      data-mode={mode}
      inert={mode === "none"}
    >
      <div className={"ui-th-dockwrap__inner min-h-0 overflow-hidden"}>
        {mode === "min" ? (
          <div className={"ui-th-dockmin flex items-center gap-2 h-9 text-[12px]"}>
            <span className={"ui-th-dockmin__dot w-1.5 h-1.5 rounded-[50%]"} aria-hidden="true" />
            <span className={"ui-th-num tabular-nums"}>
              {count === 1 ? "1 decision waiting" : `${number0.format(count)} decisions waiting`}
            </span>
            <button
              type="button"
              className={
                "ui-th-link inline-flex items-center gap-1 h-6 py-0 px-1.5 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] text-[12px] font-medium [color:var(--ui-shell-text)] whitespace-nowrap [transition:background-color_140ms_ease,_color_140ms_ease]"
              }
              onClick={onShow}
            >
              {labels.show}
            </button>
          </div>
        ) : shown ? (
          <Dock
            key={shown.id}
            decision={shown}
            count={count}
            index={index}
            flash={flash}
            dockRef={dockRef}
            labels={labels}
            onPage={onPage}
            onAnswer={onAnswer}
            onLater={onLater}
          />
        ) : null}
      </div>
    </div>
  );
}

function Dock({
  decision: d,
  count,
  index,
  flash,
  dockRef,
  labels,
  onPage,
  onAnswer,
  onLater,
}: {
  decision: ThreadDecision;
  count: number;
  index: number;
  flash: number;
  dockRef: RefObject<HTMLDivElement | null>;
  labels: Labels;
  onPage: (step: number) => void;
  onAnswer: (a: ThreadAnswer, byKey: boolean) => void;
  onLater: () => void;
}) {
  const qid = `ui-th-dock-q-${useId().replace(/:/g, "")}`;
  const rows: {
    id: string;
    title: string;
    summary?: string;
    recommended?: boolean;
    wireframe?: ShellBlock[];
    answer: ThreadAnswer;
  }[] =
    d.kind === "approval"
      ? [
          { id: "approve", title: labels.approve, answer: "approve" },
          { id: "decline", title: labels.decline, answer: "decline" },
        ]
      : (d.options ?? []).slice(0, 5).map((o) => ({ ...o, answer: { option: o.id } }));
  const [at, setAt] = useState(() =>
    Math.max(
      0,
      rows.findIndex((r) => r.recommended),
    ),
  );
  const tiles = d.kind === "pick";

  const [own, setOwn] = useState("");
  const ownRef = useRef<HTMLInputElement>(null);
  const sendOwn = () => {
    const text = own.trim();
    if (!text) return ownRef.current?.focus();
    onAnswer({ text }, true);
  };

  const [pulse, setPulse] = useState(false);
  const firstFlash = useRef(flash);
  useEffect(() => {
    if (flash === firstFlash.current) return;
    setPulse(true);
    const t = window.setTimeout(() => setPulse(false), 700);
    return () => window.clearTimeout(t);
  }, [flash]);
  const focusRow = (i: number) => {
    setAt(i);
    dockRef.current?.querySelector<HTMLElement>(`[data-row="${i}"]`)?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "Escape") {
      e.preventDefault();
      return onLater();
    }
    if ((e.target as HTMLElement).getAttribute("role") !== "option") return;
    const n = Number(e.key);
    if (n >= 1 && n <= rows.length) {
      e.preventDefault();
      return onAnswer(rows[n - 1].answer, true);
    }
    if (n === rows.length + 1 || (e.key === "ArrowDown" && at === rows.length - 1)) {
      e.preventDefault();
      return ownRef.current?.focus();
    }
    const next = tiles ? ["ArrowRight", "ArrowDown"] : ["ArrowDown"];
    const prev = tiles ? ["ArrowLeft", "ArrowUp"] : ["ArrowUp"];
    if (next.includes(e.key)) (e.preventDefault(), focusRow(Math.min(rows.length - 1, at + 1)));
    else if (prev.includes(e.key)) (e.preventDefault(), focusRow(Math.max(0, at - 1)));
    else if (e.key === "Home") (e.preventDefault(), focusRow(0));
    else if (e.key === "End") (e.preventDefault(), e.stopPropagation(), focusRow(rows.length - 1));
    else if (e.key === "Enter" || e.key === " ")
      (e.preventDefault(), onAnswer(rows[at].answer, true));
  };
  return (
    <div
      ref={dockRef}
      className={"ui-th-dock flex flex-col gap-1.5"}
      role="group"
      aria-labelledby={qid}
      data-pulse={pulse || undefined}
      onKeyDown={onKey}
    >
      <div className={"ui-th-dock__head flex items-center gap-2 min-w-0 h-6"}>
        <span
          className={
            "ui-th-badge flex-none py-0 px-1.5 [border-radius:calc(var(--ui-radius-sm,_5px)_-_1px)] [background:var(--th-wait-bg)] text-[11px] font-medium leading-[18px] [color:var(--th-wait-fg)] whitespace-nowrap"
          }
        >
          {labels.needsYou}
        </span>
        <span
          className={
            "ui-th-dock__task min-w-0 overflow-hidden text-[12px] whitespace-nowrap text-ellipsis"
          }
          dir="auto"
        >
          {d.task}
        </span>
        <span className={"ui-th-dock__tools flex flex-none items-center gap-1 ml-auto"}>
          {count > 1 && (
            <span className={"ui-th-dock__pager inline-flex items-center gap-0.5 text-[12px]"}>
              <button
                type="button"
                className={"ui-th-dock__page grid place-items-center w-[22px] h-[22px]"}
                aria-label="Previous decision"
                onClick={() => onPage(-1)}
              >
                <Icon icon={ArrowLeft01Icon} size={12} />
              </button>
              <span className={"ui-th-num tabular-nums"} aria-live="polite">
                {index + 1} of {count}
              </span>
              <button
                type="button"
                className={"ui-th-dock__page grid place-items-center w-[22px] h-[22px]"}
                aria-label="Next decision"
                onClick={() => onPage(1)}
              >
                <Icon icon={ArrowRight01Icon} size={12} />
              </button>
            </span>
          )}
          <button
            type="button"
            className={
              "ui-th-link inline-flex items-center gap-1 h-6 py-0 px-1.5 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] text-[12px] font-medium [color:var(--ui-shell-text)] whitespace-nowrap [transition:background-color_140ms_ease,_color_140ms_ease]"
            }
            aria-keyshortcuts="Escape"
            onClick={onLater}
          >
            {labels.later}
          </button>
        </span>
      </div>
      <p id={qid} className={"ui-th-dock__q m-0 text-[14px] font-medium leading-5"} dir="auto">
        {d.question}
      </p>
      {d.facts && d.facts.length > 0 && (
        <dl className={"ui-th-dock__facts grid gap-0.5 m-0"}>
          {d.facts.slice(0, 3).map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd dir="auto">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div
        className={
          tiles ? "ui-th-dock__tiles grid grid-cols-3 gap-2" : "ui-th-dock__rows grid gap-0"
        }
        role="listbox"
        aria-labelledby={qid}
        aria-orientation={tiles ? "horizontal" : "vertical"}
      >
        {rows.map((r, i) => (
          <button
            key={r.id}
            type="button"
            role="option"
            className={
              tiles
                ? "ui-th-tile relative flex flex-col gap-1.5 min-w-0 p-0 text-left"
                : "ui-th-opt flex items-center w-full min-h-9 text-left"
            }
            data-row={i}
            aria-selected={i === at}
            aria-keyshortcuts={String(i + 1)}
            tabIndex={i === at ? 0 : -1}
            onFocus={() => setAt(i)}
            onClick={(e) => onAnswer(r.answer, e.detail === 0)}
          >
            {tiles && r.wireframe && (
              <span className="ui-th-tile__frame" aria-hidden="true">
                <Wireframe blocks={r.wireframe} />
              </span>
            )}
            <span className={"ui-th-opt__row flex flex-1 items-center gap-2.5 min-w-0"}>
              <span
                className={
                  "ui-th-opt__num grid flex-none place-items-center w-[22px] h-[22px] [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] [background:var(--ui-shell-chip)] text-[12px] font-medium [color:var(--ui-shell-muted)] ui-th-num tabular-nums"
                }
                aria-hidden="true"
              >
                {i + 1}
              </span>
              <span className={"ui-th-opt__text flex min-w-0"}>
                <span
                  className={
                    "ui-th-opt__title overflow-hidden text-[13px] font-medium leading-5 whitespace-nowrap text-ellipsis"
                  }
                  dir="auto"
                >
                  {r.title}
                </span>
                {!tiles && r.summary && (
                  <span
                    className={
                      "ui-th-opt__summary overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
                    }
                    dir="auto"
                  >
                    {r.summary}
                  </span>
                )}
              </span>
              {r.recommended && (
                <span
                  className={
                    "ui-th-tag flex-none text-[11px] font-medium leading-[18px] whitespace-nowrap"
                  }
                >
                  {labels.recommended}
                </span>
              )}
            </span>
          </button>
        ))}
      </div>
      <div
        className={"ui-th-own flex items-center gap-2.5 min-h-9 cursor-text"}
        onClick={(e) => e.target === e.currentTarget && ownRef.current?.focus()}
      >
        <span
          className={
            "ui-th-opt__num grid flex-none place-items-center w-[22px] h-[22px] [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] [background:var(--ui-shell-chip)] text-[12px] font-medium [color:var(--ui-shell-muted)] ui-th-num tabular-nums"
          }
          aria-hidden="true"
        >
          {rows.length + 1}
        </span>
        <input
          ref={ownRef}
          className={
            "ui-th-own__input flex-1 min-w-0 h-7 m-0 p-0 border-0 bg-transparent outline-none"
          }
          value={own}
          placeholder={labels.answerOwn}
          aria-label={`Your own answer: ${d.question}`}
          aria-keyshortcuts={String(rows.length + 1)}
          dir="auto"
          onChange={(e) => setOwn(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Enter") (e.preventDefault(), sendOwn());
            else if (e.key === "ArrowUp" && !own) (e.preventDefault(), focusRow(rows.length - 1));
          }}
        />
        <button
          type="button"
          className={
            "ui-th-send grid flex-none place-items-center w-7 h-7 ml-0.5 rounded-full [background:var(--ui-shell-ink)] [color:var(--ui-shell-card)] [transition:background-color_160ms_ease,_color_160ms_ease,_transform_140ms_var(--th-out),_filter_140ms_ease] ui-th-own__send"
          }
          aria-label={labels.send}
          title={labels.send}
          aria-disabled={!own.trim() || undefined}
          data-shown={own.trim() ? "" : undefined}
          onClick={sendOwn}
        >
          <Icon icon={ArrowUp02Icon} size={14} stroke={2} />
        </button>
      </div>
    </div>
  );
}

function TaskPanel({
  task,
  detail,
  waiting,
  labels,
  onDecide,
  onOpenArtifact,
  onShow,
}: {
  task: ThreadTask;
  detail: ThreadTaskDetail;
  waiting?: ThreadDecision;
  labels: Labels;
  onDecide: (id: string) => void;
  onOpenArtifact: (name: string) => void;
  onShow: () => void;
}) {
  const steps = detail.steps ?? [];
  const next = steps.findIndex((x) => !x.done);
  const history = (detail.history ?? []).slice(0, 4);
  const files = detail.artifacts ?? [];
  const decided = [...(detail.decided ?? [])].sort((a, b) => b.at - a.at).slice(0, 3);
  return (
    <div className={"ui-th-tp flex flex-col gap-5"} aria-label={`Task: ${task.title}`}>
      {detail.goal && (
        <p className={"ui-th-tp__goal m-0 text-[13px] leading-5"} dir="auto">
          {detail.goal}
        </p>
      )}
      {waiting && (
        <div className={"ui-th-tp__needs flex items-center gap-3 min-h-14"}>
          <span className={"ui-th-tp__needs-text flex items-start gap-0.5 min-w-0"}>
            <span
              className={
                "ui-th-badge flex-none py-0 px-1.5 [border-radius:calc(var(--ui-radius-sm,_5px)_-_1px)] [background:var(--th-wait-bg)] text-[11px] font-medium leading-[18px] [color:var(--th-wait-fg)] whitespace-nowrap"
              }
            >
              {labels.needsYou}
            </span>
            <span className={"ui-th-tp__needs-q text-[13px] leading-5"} dir="auto">
              {waiting.question}
            </span>
          </span>
          <button
            type="button"
            className={
              "ui-th-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease] ui-th-btn--dark"
            }
            aria-label={`${labels.decide}: ${waiting.question}`}
            onClick={() => onDecide(waiting.id)}
          >
            {labels.decide}
          </button>
        </div>
      )}
      <dl className={"ui-th-tp__props grid gap-0.5 m-0"}>
        <div>
          <dt>Status</dt>
          <dd>
            <TaskRing task={task} />
            <span>{task.status}</span>
            {task.steps && (
              <span
                className={"ui-th-num tabular-nums ui-th-tp__faint [color:var(--ui-shell-faint)]"}
              >
                {task.steps.done}/{task.steps.total}
              </span>
            )}
          </dd>
        </div>
        {detail.project && (
          <div>
            <dt>Project</dt>
            <dd>
              <span dir="auto">{detail.project}</span>
            </dd>
          </div>
        )}
        {detail.started && (
          <div>
            <dt>Started</dt>
            <dd>
              <span>{detail.started}</span>
            </dd>
          </div>
        )}
      </dl>
      {steps.length > 0 && (
        <section className={"ui-th-tp__section flex flex-col gap-2"} aria-label={labels.steps}>
          <h3 className={"ui-th-tp__label flex gap-1.5 m-0 text-[12px] font-medium leading-4"}>
            {labels.steps}
          </h3>
          <ol className={"ui-th-tp__steps grid list-none"}>
            {steps.map((x, i) => {
              const state = x.done ? "done" : i === next ? (waiting ? "you" : "now") : "later";
              return (
                <li
                  key={x.label}
                  className={
                    "ui-th-tp__step relative flex items-center gap-2.5 min-h-7 text-[13px]"
                  }
                  data-state={state}
                >
                  <span
                    className={
                      "ui-th-tp__mark relative z-1 grid flex-none place-items-center w-[15px] h-[15px] rounded-[50%]"
                    }
                    aria-hidden="true"
                  >
                    {x.done && <Icon icon={Tick02Icon} size={10} stroke={2.6} />}
                  </span>
                  <span
                    className={
                      "ui-th-tp__step-label min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                    }
                    dir="auto"
                  >
                    {x.label}
                  </span>
                  {state === "you" && (
                    <span
                      className={
                        "ui-th-badge flex-none py-0 px-1.5 [border-radius:calc(var(--ui-radius-sm,_5px)_-_1px)] [background:var(--th-wait-bg)] text-[11px] font-medium leading-[18px] [color:var(--th-wait-fg)] whitespace-nowrap ui-th-tp__note grid place-items-center w-[18px] h-[18px] ml-auto"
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
                      "ui-th-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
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
        <section className={"ui-th-tp__section flex flex-col gap-2"} aria-label={labels.happened}>
          <h3 className={"ui-th-tp__label flex gap-1.5 m-0 text-[12px] font-medium leading-4"}>
            {labels.happened}
          </h3>
          <ul className={"ui-th-tp__history grid gap-1 m-0 p-0 list-none"}>
            {history.map((line, i) => (
              <li key={`${i}-${line}`} dir="auto">
                {line}
              </li>
            ))}
          </ul>
        </section>
      )}
      {files.length > 0 && (
        <section className={"ui-th-tp__section flex flex-col gap-2"} aria-label={labels.artifacts}>
          <h3 className={"ui-th-tp__label flex gap-1.5 m-0 text-[12px] font-medium leading-4"}>
            {labels.artifacts}{" "}
            <span
              className={"ui-th-num tabular-nums ui-th-tp__faint [color:var(--ui-shell-faint)]"}
            >
              {files.length}
            </span>
          </h3>
          <ArtifactChips names={files} onOpen={onOpenArtifact} />
        </section>
      )}
      {decided.length > 0 && (
        <section className={"ui-th-tp__section flex flex-col gap-2"} aria-label={labels.decided}>
          <h3 className={"ui-th-tp__label flex gap-1.5 m-0 text-[12px] font-medium leading-4"}>
            {labels.decided}
          </h3>
          <ul className={"ui-th-tp__decided grid list-none"}>
            {decided.map((x) => (
              <li key={x.question + x.at}>
                <Icon icon={Tick02Icon} size={14} />
                <span className={"ui-th-tp__decided-text grid min-w-0"}>
                  <span
                    className={
                      "ui-th-tp__decided-q overflow-hidden text-[13px] leading-5 whitespace-nowrap text-ellipsis"
                    }
                    dir="auto"
                  >
                    {x.question}
                  </span>
                  <span
                    className={
                      "ui-th-tp__decided-a overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
                    }
                    dir="auto"
                  >
                    {x.answer}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className={"ui-th-tp__links flex justify-end"}>
        <button
          type="button"
          className={"ui-th-tp__link inline-flex items-center gap-1 h-7 text-[12px]"}
          onClick={onShow}
        >
          <span>{labels.showInTasks}</span>
          <Icon icon={ArrowRight01Icon} size={12} />
        </button>
      </div>
    </div>
  );
}

function UploadChip({
  upload: u,
  labels,
  onRemove,
  onRetry,
}: {
  upload: Upload;
  labels: Labels;
  onRemove: () => void;
  onRetry: () => void;
}) {
  let meta: ReactNode;
  switch (u.state) {
    case "uploading":
      meta = (
        <>
          <UploadRing value={u.progress} />
          {Math.round(u.progress * 100)}% · {bytes(u.size)}
        </>
      );
      break;
    case "paused":
      meta = (
        <>
          <UploadRing value={u.progress} />
          {labels.pausedOffline}
        </>
      );
      break;
    case "failed":
      meta = (
        <>
          <span className={"ui-th-errmark grid flex-none place-items-center"} aria-hidden="true">
            <Icon icon={Alert02Icon} size={11} />
          </span>
          {labels.uploadFailed} ·
          <button
            type="button"
            className={
              "ui-th-link inline-flex items-center gap-1 h-6 py-0 px-1.5 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] text-[12px] font-medium [color:var(--ui-shell-text)] whitespace-nowrap [transition:background-color_140ms_ease,_color_140ms_ease] ui-th-link--tight"
            }
            onClick={onRetry}
          >
            {labels.retry}
          </button>
        </>
      );
      break;
    case "waiting":
      meta = labels.savedOffline;
      break;
    case "transcribing":
      meta = (
        <>
          <Spinner size={11} />
          {labels.transcribing}
        </>
      );
      break;
    default:
      meta = u.kind === "voice" && u.seconds ? mmss(u.seconds) : bytes(u.size);
  }
  const name = u.kind === "voice" && u.seconds ? `${u.name} · ${mmss(u.seconds)}` : u.name;
  return (
    <li
      className={
        "ui-th-file relative flex items-center gap-2 max-w-[280px] min-w-0 h-10 [padding:0_10px_0_6px] overflow-hidden [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] ui-th-file--up"
      }
      data-state={u.state}
    >
      <FileMark attachment={u} />
      <span className={"ui-th-file__text flex min-w-0"}>
        <span
          className={
            "ui-th-file__name overflow-hidden text-[12px] font-medium leading-4 [color:var(--ui-shell-ink)] whitespace-nowrap text-ellipsis ui-th-num tabular-nums"
          }
          title={name}
        >
          {name}
        </span>
        <span
          className={
            "ui-th-file__meta flex items-center gap-1 min-w-0 overflow-hidden text-[11px] leading-4 [color:var(--ui-shell-muted)] whitespace-nowrap text-ellipsis ui-th-num tabular-nums"
          }
          role={u.state === "failed" ? "alert" : undefined}
        >
          {meta}
        </span>
      </span>
      <button
        type="button"
        className={"ui-th-file__x grid flex-none place-items-center w-[22px] h-[22px]"}
        aria-label={`${u.state === "uploading" || u.state === "paused" ? "Cancel upload of" : "Remove"} ${name}`}
        title={u.state === "uploading" ? "Cancel" : "Remove"}
        onClick={onRemove}
      >
        <Icon icon={Cancel01Icon} size={12} />
      </button>
      {u.state === "uploading" && (
        <span
          className={
            "ui-th-file__bar absolute right-2.5 bottom-0 left-2.5 h-0.5 overflow-hidden rounded-[1px]"
          }
          aria-hidden="true"
        >
          <span style={{ transform: `scaleX(${u.progress})` }} />
        </span>
      )}
    </li>
  );
}
