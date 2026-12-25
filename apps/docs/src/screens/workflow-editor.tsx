"use client";

import { clamp, useCanvasWheel, type View, gridStep, typing } from "./internal/canvas";
import "./workflow-editor.css";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "@voidmix/ui/lib/use-isomorphic-layout-effect";
import AiBrain01Icon from "@hugeicons/core-free-icons/AiBrain01Icon";
import Alert02Icon from "@hugeicons/core-free-icons/Alert02Icon";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Book02Icon from "@hugeicons/core-free-icons/Book02Icon";
import Building03Icon from "@hugeicons/core-free-icons/Building03Icon";
import Calendar03Icon from "@hugeicons/core-free-icons/Calendar03Icon";
import CalculatorIcon from "@hugeicons/core-free-icons/CalculatorIcon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import CheckmarkBadge01Icon from "@hugeicons/core-free-icons/CheckmarkBadge01Icon";
import Clock01Icon from "@hugeicons/core-free-icons/Clock01Icon";
import CloudUploadIcon from "@hugeicons/core-free-icons/CloudUploadIcon";
import CodeIcon from "@hugeicons/core-free-icons/CodeIcon";
import Comment01Icon from "@hugeicons/core-free-icons/Comment01Icon";
import Cursor01Icon from "@hugeicons/core-free-icons/Cursor01Icon";
import DashboardSquare02Icon from "@hugeicons/core-free-icons/DashboardSquare02Icon";
import DatabaseIcon from "@hugeicons/core-free-icons/DatabaseIcon";
import Delete02Icon from "@hugeicons/core-free-icons/Delete02Icon";
import FileScriptIcon from "@hugeicons/core-free-icons/FileScriptIcon";
import FitToScreenIcon from "@hugeicons/core-free-icons/FitToScreenIcon";
import FlashIcon from "@hugeicons/core-free-icons/FlashIcon";
import Folder01Icon from "@hugeicons/core-free-icons/Folder01Icon";
import GitBranchIcon from "@hugeicons/core-free-icons/GitBranchIcon";
import GitCompareIcon from "@hugeicons/core-free-icons/GitCompareIcon";
import GitMergeIcon from "@hugeicons/core-free-icons/GitMergeIcon";
import Globe02Icon from "@hugeicons/core-free-icons/Globe02Icon";
import HourglassIcon from "@hugeicons/core-free-icons/HourglassIcon";
import LayoutTemplateIcon from "@hugeicons/core-free-icons/LayoutTemplateIcon";
import Link01Icon from "@hugeicons/core-free-icons/Link01Icon";
import Mail01Icon from "@hugeicons/core-free-icons/Mail01Icon";
import MinusSignIcon from "@hugeicons/core-free-icons/MinusSignIcon";
import Notification03Icon from "@hugeicons/core-free-icons/Notification03Icon";
import PlayCircleIcon from "@hugeicons/core-free-icons/PlayCircleIcon";
import PlayIcon from "@hugeicons/core-free-icons/PlayIcon";
import Plug01Icon from "@hugeicons/core-free-icons/Plug01Icon";
import PlusSignIcon from "@hugeicons/core-free-icons/PlusSignIcon";
import RepeatIcon from "@hugeicons/core-free-icons/RepeatIcon";
import Rocket01Icon from "@hugeicons/core-free-icons/Rocket01Icon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import SecondBracketIcon from "@hugeicons/core-free-icons/SecondBracketIcon";
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon";
import SparklesIcon from "@hugeicons/core-free-icons/SparklesIcon";
import StopCircleIcon from "@hugeicons/core-free-icons/StopCircleIcon";
import Table01Icon from "@hugeicons/core-free-icons/Table01Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import UserAdd01Icon from "@hugeicons/core-free-icons/UserAdd01Icon";
import UserMultiple02Icon from "@hugeicons/core-free-icons/UserMultiple02Icon";
import WebhookIcon from "@hugeicons/core-free-icons/WebhookIcon";
import WorkflowSquare01Icon from "@hugeicons/core-free-icons/WorkflowSquare01Icon";
import type { IconSvgElement } from "@hugeicons/react";
import { Select } from "@voidmix/ui/components/select";
import { TextArea } from "@voidmix/ui/components/text-area";
import { TextField } from "@voidmix/ui/components/text-field";
import { Switch as LibrarySwitch } from "@voidmix/ui/components/switch";
import {
  WorkspaceShellScreen,
  Dropdown,
  EmptyState,
  Icon,
  Loading,
  Skeleton,
  Spinner,
  rove,
  useToast,
  type WorkspaceShellScreenProps,
  type MenuItem,
  type ShellGroup,
  type ShellNavItem,
} from "./workspace-shell";
import { readReducedMotion as reducedMotion } from "../../../../packages/ui/src/internal/reduced-motion";

const nav: ShellNavItem[] = [
  { label: "Workflows", icon: WorkflowSquare01Icon },
  { label: "Runs", icon: PlayCircleIcon, count: 3 },
  { label: "Templates", icon: LayoutTemplateIcon },
  { label: "Integrations", icon: Plug01Icon },
  { label: "Variables", icon: SecondBracketIcon },
  { label: "Data tables", icon: Table01Icon },
];
const groups: ShellGroup[] = [
  {
    label: "Workspace",
    items: [
      { label: "Knowledge", icon: Book02Icon },
      { label: "Settings", icon: Settings01Icon },
    ],
  },
];

export type WfKind = "trigger" | "agent" | "tool" | "logic" | "action";

export type WfNodeType = {
  type: string;
  label: string;
  kind: WfKind;
  icon: IconSvgElement;

  sub: string;

  description: string;
};
export type WfPaletteGroup = { id: string; label: string; items: WfNodeType[] };

export type WfConfig = {
  source?: string;
  fileMode?: "all" | "specific";
  exts?: string[];
  active?: boolean;
  model?: string;
  instructions?: string;
  tools?: string[];
  method?: string;
  url?: string;
  conditions?: { field: string; op: string; value: string }[];
  table?: string;
  operation?: string;
  channel?: string;
  message?: string;
};
export type WfNode = {
  id: string;
  type: string;
  title: string;

  sub?: string;

  description?: string;
  x: number;
  y: number;
  config?: WfConfig;
};

export type WfEdge = { id: string; from: string; port: string; to: string };

const paletteGroups: WfPaletteGroup[] = [
  {
    id: "triggers",
    label: "Triggers",
    items: [
      {
        type: "signup",
        label: "New signup",
        kind: "trigger",
        icon: UserAdd01Icon,
        sub: "[auth.user_created]",
        description: "Starts a run when someone creates an account.",
      },
      {
        type: "upload",
        label: "Document upload",
        kind: "trigger",
        icon: CloudUploadIcon,
        sub: "[storage.upload]",
        description: "Starts a run when a file lands in a folder or a form.",
      },
      {
        type: "schedule",
        label: "Schedule",
        kind: "trigger",
        icon: Calendar03Icon,
        sub: "[cron]",
        description: "Starts a run at set times, e.g. every Monday at 9:00.",
      },
      {
        type: "hook-in",
        label: "Webhook",
        kind: "trigger",
        icon: WebhookIcon,
        sub: "[POST /hooks]",
        description: "Starts a run when another app calls its URL.",
      },
    ],
  },
  {
    id: "tools",
    label: "Tools",
    items: [
      {
        type: "agent",
        label: "AI Agent",
        kind: "agent",
        icon: AiBrain01Icon,
        sub: "[agent.run]",
        description: "Reads the run's data and decides, writes or calls tools with a model.",
      },
      {
        type: "http",
        label: "HTTP request",
        kind: "tool",
        icon: Globe02Icon,
        sub: "[http.get]",
        description: "Calls any API and passes its answer on.",
      },
      {
        type: "calc",
        label: "Calculation",
        kind: "tool",
        icon: CalculatorIcon,
        sub: "[math.eval]",
        description: "Works out a value from the run's data.",
      },
      {
        type: "parser",
        label: "File parser",
        kind: "tool",
        icon: FileScriptIcon,
        sub: "[file.parse]",
        description: "Turns a PDF, sheet or document into fields.",
      },
      {
        type: "validate",
        label: "Validation",
        kind: "tool",
        icon: CheckmarkBadge01Icon,
        sub: "[schema.check]",
        description: "Checks the data against rules and stops bad input.",
      },
    ],
  },
  {
    id: "logic",
    label: "Logic",
    items: [
      {
        type: "branch",
        label: "Branch",
        kind: "logic",
        icon: GitBranchIcon,
        sub: "[if / else]",
        description: "Sends the run one way or the other, by a condition.",
      },
      {
        type: "merge",
        label: "Merge",
        kind: "logic",
        icon: GitMergeIcon,
        sub: "[merge.all]",
        description: "Waits for several paths and joins their data.",
      },
      {
        type: "wait",
        label: "Wait",
        kind: "logic",
        icon: HourglassIcon,
        sub: "[delay]",
        description: "Pauses the run for a while, or until a set time.",
      },
      {
        type: "loop",
        label: "Loop",
        kind: "logic",
        icon: RepeatIcon,
        sub: "[for.each]",
        description: "Runs the next steps once for every item in a list.",
      },
    ],
  },
  {
    id: "actions",
    label: "Actions",
    items: [
      {
        type: "database",
        label: "Database",
        kind: "action",
        icon: DatabaseIcon,
        sub: "[record.insert]",
        description: "Creates or updates a record in one of your data tables.",
      },
      {
        type: "notify",
        label: "Notification",
        kind: "action",
        icon: Notification03Icon,
        sub: "[notify.send]",
        description: "Posts a message to a channel or a person.",
      },
      {
        type: "email",
        label: "Send email",
        kind: "action",
        icon: Mail01Icon,
        sub: "[email.send]",
        description: "Sends an email from one of your templates.",
      },
      {
        type: "hook-out",
        label: "Webhook call",
        kind: "action",
        icon: Link01Icon,
        sub: "[POST url]",
        description: "Sends the run's data to a webhook URL, then ends the run.",
      },
      {
        type: "end",
        label: "End",
        kind: "action",
        icon: StopCircleIcon,
        sub: "[end]",
        description: "Ends the run here.",
      },
    ],
  },
];

const nodes: WfNode[] = [
  {
    id: "n1",
    type: "signup",
    title: "New signup",
    description: "When a user signs up",
    x: 0,
    y: 0,
    config: { source: "Sign-up form", active: true },
  },
  {
    id: "n2",
    type: "upload",
    title: "Document upload",
    description: "When a contract is uploaded",
    x: 330,
    y: 0,
    config: { fileMode: "specific", exts: [".pdf", ".docx"], active: true },
  },
  {
    id: "n3",
    type: "agent",
    title: "Classify customer",
    description: "Classifies plan and size",
    x: 0,
    y: 150,
    config: {
      model: "Auto",
      instructions:
        "Read the signup and the company domain. Decide the segment – Startup, Mid-market or Enterprise – and say why in one line.",
      tools: ["CRM lookup", "Web search"],
    },
  },
  {
    id: "n4",
    type: "http",
    title: "Enrich company",
    description: "Looks the company up by its domain",
    x: 0,
    y: 300,
    config: {
      method: "GET",
      url: "https://api.clearbit.com/v2/companies/find?domain={{user.domain}}",
    },
  },
  {
    id: "n5",
    type: "branch",
    title: "Branch",
    description: "Pro plans go to sales",
    x: 0,
    y: 450,
    config: { conditions: [{ field: "customer.plan", op: "equals", value: "Pro" }] },
  },
  {
    id: "n6",
    type: "notify",
    title: "Notify team",
    description: "#sales on Slack",
    x: -160,
    y: 600,
    config: { channel: "#sales", message: "New Pro signup: {{user.name}} from {{company.name}}" },
  },
  {
    id: "n7",
    type: "database",
    title: "Create record",
    description: "Adds the customer",
    x: 160,
    y: 600,
    config: { table: "customers", operation: "Insert" },
  },
];
const edges: WfEdge[] = [
  { id: "e1", from: "n1", port: "out", to: "n3" },
  { id: "e2", from: "n3", port: "out", to: "n4" },
  { id: "e3", from: "n4", port: "out", to: "n5" },
  { id: "e4", from: "n5", port: "yes", to: "n6" },
  { id: "e5", from: "n5", port: "no", to: "n7" },
];

const testPayload = {
  user: {
    id: "usr_8f2k41",
    name: "Ada Brooks",
    email: "ada@brightline.io",
    domain: "brightline.io",
  },
  customer: { plan: "Pro", seats: 12 },
  signed_up_at: "2026-11-05T09:41:12.084Z",
};

const stepCost: Record<string, { ms: number; credits: number }> = {
  signup: { ms: 11, credits: 0.1 },
  agent: { ms: 1420, credits: 2.4 },
  http: { ms: 318, credits: 0.5 },
  branch: { ms: 2, credits: 0 },
  notify: { ms: 204, credits: 0.2 },
  database: { ms: 38, credits: 0.3 },
};

const kindLabel: Record<WfKind, string> = {
  trigger: "Trigger",
  agent: "Agent",
  tool: "Tool",
  logic: "Logic",
  action: "Action",
};
const allTypes = paletteGroups.flatMap((g) => g.items);
const typeOf = (n: WfNode): WfNodeType =>
  allTypes.find((t) => t.type === n.type) ?? {
    type: n.type,
    label: n.type,
    kind: "tool",
    icon: Globe02Icon,
    sub: "",
    description: "",
  };

const sources = [
  { label: "Sign-up form", icon: UserAdd01Icon },
  { label: "Upload form", icon: CloudUploadIcon },
  { label: "Shared folder", icon: Folder01Icon },
  { label: "Email inbox", icon: Mail01Icon },
];
const extensions = [
  ".pdf",
  ".doc",
  ".docx",
  ".txt",
  ".rtf",
  ".odt",
  ".csv",
  ".xls",
  ".xlsx",
  ".png",
  ".jpg",
  ".svg",
  ".json",
  ".xml",
  ".zip",
  ".eml",
];
const models = [
  { label: "Auto", description: "Picks the best model for each step", icon: SparklesIcon },
  { label: "Fast", description: "Short answers, lowest cost", icon: FlashIcon },
  { label: "Reasoning", description: "Thinks longer on hard calls", icon: AiBrain01Icon },
];
const agentTools = ["CRM lookup", "Web search", "Send email", "Calculator"];
const methods = ["GET", "POST", "PUT", "DELETE"];

const NODE_W = 272;

const NODE_H = 110;

const TAG_H = 26;

const PLUS_H = 34;

const snap = (v: number) => Math.round(v / 10) * 10;

type Port = { id: string; label?: string; dx: number };

const outPorts = (n: WfNode): Port[] =>
  n.type === "end"
    ? []
    : n.type === "branch"
      ? [
          { id: "yes", label: "Yes", dx: 80 },
          { id: "no", label: "No", dx: NODE_W - 80 },
        ]
      : [{ id: "out", dx: NODE_W / 2 }];

const inPoint = (n: WfNode) => ({ x: n.x + NODE_W / 2, y: n.y });
const outPoint = (n: WfNode, p: Port) => ({ x: n.x + p.dx, y: n.y + NODE_H });
const hasInput = (n: WfNode) => typeOf(n).kind !== "trigger";

const curve = (x1: number, y1: number, x2: number, y2: number) => {
  const d = Math.max(28, Math.abs(y2 - y1) / 2);
  return `M${x1} ${y1} C${x1} ${y1 + d} ${x2} ${y2 - d} ${x2} ${y2}`;
};

const curvePoint = (x1: number, y1: number, x2: number, y2: number, t: number) => {
  const d = Math.max(28, Math.abs(y2 - y1) / 2);
  const u = 1 - t;
  const bez = (a: number, b: number, c: number, e: number) =>
    u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * e;
  return { x: bez(x1, x1, x2, x2), y: bez(y1, y1 + d, y2 - d, y2) };
};

const startConfig = (t: WfNodeType): WfConfig =>
  t.kind === "trigger"
    ? { active: true, fileMode: "all", exts: [] }
    : t.kind === "agent"
      ? { model: "Auto", instructions: "", tools: [] }
      : t.type === "http"
        ? { method: "GET", url: "" }
        : t.type === "branch"
          ? { conditions: [{ field: "customer.plan", op: "equals", value: "" }] }
          : {};

const configured = (n: WfNode) => typeOf(n).kind !== "trigger" || !!n.config?.source;

export type Detail = {
  text: string;
  mono?: string;
  chips?: string[];
  files?: string[];
  warn?: boolean;
};
const opText: Record<string, string> = { equals: "=", not: "≠", contains: "contains" };
const short = (url: string) => url.replace(/^https?:\/\//, "");
const detailOf = (n: WfNode, list: WfNode[], links: WfEdge[]): Detail => {
  const t = typeOf(n);
  const c = n.config ?? {};

  const said = n.description?.trim() || t.description.replace(/\.$/, "");
  const sub = (n.sub ?? t.sub).replace(/^\[|\]$/g, "");
  const titleOf = (id?: string) => {
    const x = list.find((y) => y.id === id);
    return x ? x.title || typeOf(x).label : "…";
  };
  if (t.kind === "trigger") {
    if (t.type === "upload") {
      const files = c.fileMode === "specific" && c.exts?.length ? c.exts : ["Any file"];
      return configured(n)
        ? { text: said, files }
        : { text: "Choose where events come from", files, warn: true };
    }
    const more = c.source;
    if (!configured(n))
      return {
        text: "Choose where events come from",
        mono: [sub, more].filter(Boolean).join(" · "),
        warn: true,
      };
    return { text: said, mono: [sub, more].filter(Boolean).join(" · ") };
  }
  if (t.kind === "agent") return { text: said, chips: [c.model ?? "Auto", ...(c.tools ?? [])] };
  if (t.type === "http")
    return {
      text: said,
      mono: c.url
        ? `${c.method ?? "GET"} ${short(c.url)} · 3 fields`
        : `${c.method ?? "GET"} – no URL yet`,
    };
  if (t.type === "branch") {
    const cond = c.conditions?.[0];
    const out = (port: string) =>
      titleOf(links.find((e) => e.from === n.id && e.port === port)?.to);
    return {
      text: cond
        ? `${cond.field.split(".").pop()} ${opText[cond.op] ?? cond.op} ${cond.value || "…"}`
        : "No condition yet",
      mono: `Yes → ${out("yes")} · No → ${out("no")}`,
    };
  }
  if (t.type === "database")
    return {
      text: said,
      mono: `${(c.table ?? "table").toLowerCase()} · ${(c.operation ?? "insert").toLowerCase()}`,
    };
  if (t.type === "notify")
    return {
      text: n.description?.trim() || (c.channel ? `${c.channel} on Slack` : said),
      mono: c.message || "No message yet",
    };
  if (t.type === "email")
    return { text: c.channel ? `To ${c.channel}` : said, mono: c.message || "No message yet" };
  return { text: said, mono: sub };
};

const slug = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "") || "node";

type Step = {
  node: string;
  title: string;
  kind: WfKind;
  ms: number;
  credits: number;
  via?: string;
  error?: string;
};

export type WfStepResult = { ms?: number; credits?: number; error?: string };

type Run = { id: number; at: number; phase: "travel" | "run"; steps: Step[]; started: string };

const TRAVEL_MS = 520;
const TRACE_MS = 1500;

const plan = (
  list: WfNode[],
  links: WfEdge[],
  results: Record<string, WfStepResult> = {},
): Step[] => {
  const start = list.find(
    (n) => typeOf(n).kind === "trigger" && configured(n) && n.config?.active !== false,
  );
  if (!start) return [];
  const steps: Step[] = [];
  const seen = new Set<string>();
  let failed = false;
  const visit = (n: WfNode, via?: string) => {
    if (seen.has(n.id) || failed) return;
    seen.add(n.id);
    const t = typeOf(n);
    const cost = stepCost[n.type] ?? { ms: 24, credits: 0.1 };
    const r = results[n.id] ?? {};
    steps.push({
      node: n.id,
      title: n.title.trim() || t.label,
      kind: t.kind,
      ms: r.ms ?? cost.ms,
      credits: r.credits ?? cost.credits,
      via,
      error: r.error,
    });

    if (r.error) return void (failed = true);
    const out = links.filter((e) => e.from === n.id && (n.type !== "branch" || e.port === "yes"));
    for (const e of out) {
      const next = list.find((x) => x.id === e.to);
      if (next) visit(next, e.id);
    }
  };
  visit(start);
  return steps;
};

const ms = (v: number) => {
  if (!Number.isFinite(v) || v < 0) return "–";
  if (v < 1000) return `${Math.round(v)}ms`;
  if (v < 60_000) return `${(v / 1000).toFixed(2)}s`;
  const s = Math.round(v / 1000);
  if (s < 3600) return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
  const m = Math.round(s / 60);
  return m < 1440
    ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`
    : `${number0.format(Math.floor(m / 1440))}d ${Math.floor((m % 1440) / 60)}h`;
};
const number0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const number2 = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 3,
});
const credits = (v: number) =>
  Number.isFinite(v) ? `${number2.format(v)} ${v === 1 ? "credit" : "credits"}` : "–";
const dollars = (v: number) => (Number.isFinite(v) ? `≈ ${money.format(v / 100)}` : "");
const plural = (n: number, one: string, many: string) =>
  `${number0.format(n)} ${n === 1 ? one : many}`;

const graphemes =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;
const firstGrapheme = (s: string) => {
  const t = s.trim();
  if (!t) return "";
  const g = graphemes
    ? graphemes.segment(t)[Symbol.iterator]().next().value?.segment
    : Array.from(t)[0];
  return (g ?? "").toUpperCase();
};

const Spin = () => <Spinner className={"ui-wf-spin w-3.5 h-3.5"} />;
const Done = () => (
  <span
    className={"ui-wf-done grid flex-none place-items-center w-4 h-4 rounded-[50%]"}
    aria-hidden="true"
  >
    <Icon icon={Tick02Icon} size={10} stroke={2.4} />
  </span>
);
const Failed = () => (
  <span
    className={"ui-wf-done grid flex-none place-items-center w-4 h-4 rounded-[50%]"}
    data-failed
    aria-hidden="true"
  >
    <Icon icon={Cancel01Icon} size={10} stroke={2.4} />
  </span>
);
const KindBadge = ({ kind }: { kind: WfKind }) => (
  <span className={"ui-wf-badge flex-none text-[11px] leading-4"}>{kindLabel[kind]}</span>
);

const middle = (label: string, max = 28) => {
  if (label.length <= max) return label;
  const tail = Math.min(12, Math.floor(max / 2.5));
  return `${label.slice(0, max - tail - 1).trimEnd()}…${label.slice(-tail)}`;
};
const FileIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path
      d="M3.3 1h3.9L10 3.8v6.4c0 .72-.58 1.3-1.3 1.3H3.3c-.72 0-1.3-.58-1.3-1.3V2.3C2 1.58 2.58 1 3.3 1Z"
      fill="currentColor"
      opacity="0.45"
    />
    <path d="M7.2 1v1.8c0 .55.45 1 1 1H10Z" fill="currentColor" />
    <path d="M4 6.6h4M4 8.6h2.6" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
  </svg>
);
const TableIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path
      d="M3.3 1h3.9L10 3.8v6.4c0 .72-.58 1.3-1.3 1.3H3.3c-.72 0-1.3-.58-1.3-1.3V2.3C2 1.58 2.58 1 3.3 1Z"
      fill="currentColor"
      opacity="0.45"
    />
    <path d="M7.2 1v1.8c0 .55.45 1 1 1H10Z" fill="currentColor" />
    <rect x="3.4" y="5.6" width="2.3" height="1.6" rx="0.4" fill="currentColor" />
    <rect x="6.3" y="5.6" width="2.3" height="1.6" rx="0.4" fill="currentColor" />
    <rect x="3.4" y="7.8" width="2.3" height="1.6" rx="0.4" fill="currentColor" />
    <rect x="6.3" y="7.8" width="2.3" height="1.6" rx="0.4" fill="currentColor" />
  </svg>
);
const FolderIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path
      d="M1.4 3.1c0-.72.58-1.3 1.3-1.3h1.72c.38 0 .73.19.94.5l.6.9h3.34c.72 0 1.3.58 1.3 1.3V6H1.4Z"
      fill="currentColor"
    />
    <path
      d="M1 6.95C.86 6.3 1.36 5.7 2.02 5.7h7.96c.66 0 1.16.6 1.02 1.25l-.5 2.4a1.3 1.3 0 0 1-1.27 1.05H2.77A1.3 1.3 0 0 1 1.5 9.35Z"
      fill="currentColor"
      opacity="0.45"
    />
  </svg>
);

const fileIcon = (name: string) => {
  const ext = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1).toLowerCase() : "";
  return !ext ? (
    <FolderIcon />
  ) : ["csv", "xls", "xlsx", "ods", "tsv"].includes(ext) ? (
    <TableIcon />
  ) : (
    <FileIcon />
  );
};

function FileChip({
  name,
  picked,
  disabled,
  onToggle,
}: {
  name: string;
  picked?: boolean;
  disabled?: boolean;
  onToggle?: () => void;
}) {
  const inner = (
    <>
      {fileIcon(name)}
      <span className={"ui-wf-file__name min-w-0 overflow-hidden text-ellipsis"}>
        {middle(name)}
      </span>
      {picked && <Icon icon={Cancel01Icon} size={10} stroke={2.2} />}
    </>
  );
  return onToggle ? (
    <button
      type="button"
      className={
        "ui-wf-file inline-flex flex-none items-center gap-[5px] min-w-0 max-w-full h-6 text-[12px] leading-[18px] whitespace-nowrap"
      }
      aria-pressed={!!picked}
      aria-label={`${name}${picked ? ", picked" : ""}`}
      title={name}
      disabled={disabled}
      onClick={onToggle}
    >
      {inner}
    </button>
  ) : (
    <span
      className={
        "ui-wf-file inline-flex flex-none items-center gap-[5px] min-w-0 max-w-full h-6 text-[12px] leading-[18px] whitespace-nowrap"
      }
      data-picked={picked || undefined}
      title={name}
    >
      {inner}
    </span>
  );
}

const trapTab = (e: KeyboardEvent<HTMLElement>) => {
  if (e.key !== "Tab") return;
  const list = [
    ...e.currentTarget.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not([type="hidden"]), textarea, [tabindex]:not([tabindex="-1"])',
    ),
  ].filter((el) => el.offsetParent !== null);
  if (!list.length) return;
  const first = list[0];
  const last = list[list.length - 1];
  if (e.shiftKey && (getActiveElement() === first || getActiveElement() === e.currentTarget))
    (e.preventDefault(), last.focus());
  else if (!e.shiftKey && getActiveElement() === last) (e.preventDefault(), first.focus());
};

export type WorkflowEditorScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  workspace?: string;

  project?: string;

  nodes?: WfNode[];

  edges?: WfEdge[];

  palette?: WfPaletteGroup[];

  branch?: string;

  comments?: WfComment[];

  stepResults?: Record<string, WfStepResult>;

  labels?: { publish?: string };

  loading?: boolean;

  empty?: boolean;
};

type Tool = "select" | "comment";

type Comment = {
  id: string;
  x: number;
  y: number;
  text: string;
  open: boolean;
  posted?: boolean;
  author?: string;
};
export type WfComment = { id: string; x: number; y: number; text: string; author?: string };
export type RunTab = "Payload" | "Triggers" | "Errors" | "Timeline" | "Runs";
type Gesture =
  | { type: "pan"; sx: number; sy: number; view: View; moved: boolean; background: boolean }
  | { type: "node"; id: string; sx: number; sy: number; ox: number; oy: number; moved: boolean }
  | { type: "wire"; from: string; port: string }
  | { type: "pinch"; d: number; mx: number; my: number; view: View };

export function WorkflowEditorScreen({
  workspace = "Northwind",
  project = "Customer onboarding",
  nodes: nodeList = nodes,
  edges: edgeList = edges,
  palette = paletteGroups,
  branch = "Main",
  comments: commentList = [],
  stepResults = {},
  labels = {},
  loading = false,
  empty: emptyProp = false,
  ...props
}: WorkflowEditorScreenProps) {
  const empty = emptyProp && !loading;
  const [items, setItems] = useState(() => (empty ? [] : nodeList));
  const [links, setLinks] = useState(() => (empty ? [] : edgeList));
  const [view, setView] = useState<View>({ x: 80, y: 120, k: 1 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const [size, setSize] = useState({ w: 0, h: 0, root: 0 });
  const [narrow, setNarrow] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(true);
  const [tool, setTool] = useState<Tool>("select");
  const [space, setSpace] = useState(false);
  const [panning, setPanning] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [settingsId, setSettingsId] = useState<string | null>(null);
  const [picker, setPicker] = useState<{ from: string; port: string; x: number; y: number } | null>(
    null,
  );
  const [comments, setComments] = useState<Comment[]>(() =>
    (empty ? [] : commentList).map((c) => ({ ...c, open: false, posted: true })),
  );
  const [tip, setTip] = useState<{ type: string; text: string; x: number; y: number } | null>(null);
  const [runOpen, setRunOpen] = useState(false);
  const [runH, setRunH] = useState(280);
  const [resizing, setResizing] = useState(false);
  const [tab, setTab] = useState<RunTab>("Runs");
  const [runs, setRuns] = useState<Run[]>([]);
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null);

  const [wire, setWire] = useState<{
    from: string;
    port: string;
    x: number;
    y: number;
    to: string | null;
  } | null>(null);

  const [ghost, setGhost] = useState<{ type: string; x: number; y: number; over: boolean } | null>(
    null,
  );
  const [toast, showToast] = useToast();

  const root = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const vp = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  const engaged = useRef(false);
  const removed = useRef<{ node: WfNode; edges: WfEdge[] }[]>([]);
  const nextId = useRef(
    Math.max(0, ...nodeList.map((n) => Number(n.id.replace(/\D/g, "")) || 0)) + 1,
  );
  const focusPanel = useRef(false);
  const fitted = useRef<View | null>(null);
  const lastViewport = useRef({ w: 0, h: 0 });
  const narrowNow = useRef(false);

  const scaleOf = () => {
    const el = vp.current;
    return el ? el.getBoundingClientRect().width / el.offsetWidth || 1 : 1;
  };

  const local = (cx: number, cy: number) => {
    const r = vp.current?.getBoundingClientRect();
    const s = scaleOf();
    return r ? { x: (cx - r.left) / s, y: (cy - r.top) / s } : { x: 0, y: 0 };
  };
  const toWorld = (p: { x: number; y: number }, v = viewRef.current) => ({
    x: (p.x - v.x) / v.k,
    y: (p.y - v.y) / v.k,
  });
  const focusNode = (id: string) =>
    requestAnimationFrame(() =>
      root.current
        ?.querySelector<HTMLElement>(`[data-node="${id}"]`)
        ?.focus({ preventScroll: true }),
    );

  useLayoutEffect(() => {
    const el = root.current;
    const canvas = vp.current;
    if (!el || !canvas) return;
    const measure = () => {
      const isNarrow = el.offsetWidth < 640;

      if (isNarrow !== narrowNow.current) {
        narrowNow.current = isNarrow;
        setNarrow(isNarrow);
        setPaletteOpen(!isNarrow);
      }
      setSize({ w: canvas.offsetWidth, h: canvas.offsetHeight, root: el.offsetHeight });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  const fit = (list = items, first = false, height?: number) => {
    const w = vp.current?.offsetWidth ?? size.w;

    const h = height ?? vp.current?.offsetHeight ?? size.h;
    if (!w || !h) return;
    if (!list.length) return setView({ x: w / 2, y: h / 2, k: 1 });
    const minX = Math.min(...list.map((n) => n.x));
    const minY = Math.min(...list.map((n) => n.y)) - TAG_H;
    const maxX = Math.max(...list.map((n) => n.x + NODE_W));
    const maxY = Math.max(...list.map((n) => n.y + NODE_H + PLUS_H));
    const left = !narrow && paletteOpen ? 236 : 16;
    const right = !narrow && settingsId ? 340 : 16;

    const top = 64;
    const bottom = 72;
    const aw = Math.max(80, w - left - right - 48);
    const ah = Math.max(80, h - top - bottom - 24);

    const minimumZoom = first ? (narrow ? 0.6 : 0.9) : 0.2;
    const k = clamp(Math.min(aw / (maxX - minX), ah / (maxY - minY)), minimumZoom, 1);
    const wide = (maxX - minX) * k > aw;
    const tall = (maxY - minY) * k > ah;
    const next = {
      x: (wide ? left + 8 : left + 24 + (aw - (maxX - minX) * k) / 2) - minX * k,
      y: (tall ? top : top + 12 + (ah - (maxY - minY) * k) / 2) - minY * k,
      k,
    };
    fitted.current = next;
    setView(next);
  };

  useLayoutEffect(() => {
    const { w, h } = size;
    const previous = lastViewport.current;
    if (!w || !h || (previous.w === w && previous.h === h)) return;
    lastViewport.current = { w, h };
    // Follow the canvas while auto-fitted. Keep a manual view unless resizing lost every node.
    const { x, y, k } = view;
    const left = !narrow && paletteOpen ? 236 : 0;
    const right = !narrow && settingsId ? w - 340 : w;
    if (
      !previous.w ||
      fitted.current === view ||
      !items.some(
        (node) =>
          x + (node.x + NODE_W) * k > left &&
          x + node.x * k < right &&
          y + (node.y + NODE_H) * k > 56 &&
          y + node.y * k < h - 52,
      )
    )
      fit(items, !narrow);
  });

  const [wasEmpty, setWasEmpty] = useState(empty);
  if (wasEmpty !== empty) {
    setWasEmpty(empty);
    setItems(empty ? [] : nodeList);
    setLinks(empty ? [] : edgeList);
    setComments((empty ? [] : commentList).map((c) => ({ ...c, open: false, posted: true })));
    setRuns([]);
    setRunOpen(false);
    setSelected(null);
    setSelectedEdge(null);
    setSettingsId(null);
    setPicker(null);
    setWire(null);
    setGhost(null);
  }
  const refit = useRef(empty);
  useLayoutEffect(() => {
    if (refit.current === empty) return;
    refit.current = empty;
    gesture.current = null;
    removed.current = [];
    fit(empty ? [] : nodeList, !narrow);
  });

  const zoomAt = (p: { x: number; y: number }, factor: number) =>
    setView((v) => {
      const k = clamp(v.k * factor, 0.2, 2);
      return { k, x: p.x - (p.x - v.x) * (k / v.k), y: p.y - (p.y - v.y) * (k / v.k) };
    });
  const zoomBy = (factor: number) => zoomAt({ x: size.w / 2, y: size.h / 2 }, factor);

  useCanvasWheel(vp, engaged, zoomAt, setView);

  useEffect(() => {
    const down = (e: globalThis.KeyboardEvent) => {
      if (
        e.key !== " " ||
        typing(e.target) ||
        (e.target instanceof HTMLElement && e.target.closest("button"))
      )
        return;
      if (!root.current?.contains(getActiveElement())) return;
      e.preventDefault();
      setSpace(true);
    };
    const up = (e: globalThis.KeyboardEvent) => e.key === " " && setSpace(false);
    const blur = () => setSpace(false);
    document.addEventListener("keydown", down);
    document.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      document.removeEventListener("keydown", down);
      document.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  const update = (id: string, change: Partial<WfNode>) =>
    setItems((list) => list.map((n) => (n.id === id ? { ...n, ...change } : n)));
  const updateConfig = (id: string, change: Partial<WfConfig>) =>
    setItems((list) =>
      list.map((n) => (n.id === id ? { ...n, config: { ...n.config, ...change } } : n)),
    );
  const freePort = (n: WfNode) =>
    outPorts(n).find((p) => !links.some((e) => e.from === n.id && e.port === p.id));

  const place = (x: number, y: number, list = items) => {
    let at = x;

    while (
      list.some(
        (n) =>
          at < n.x + NODE_W + 24 && n.x < at + NODE_W + 24 && Math.abs(n.y - y) < NODE_H + TAG_H,
      )
    )
      at += 40;
    return { x: snap(at), y: snap(y) };
  };

  const add = (
    type: string,
    opts: { at?: { x: number; y: number }; from?: { node: string; port: string } } = {},
  ) => {
    const t = allTypes.find((x) => x.type === type);

    if (!t || loading) return;
    const id = `n${nextId.current++}`;
    const fromNode = opts.from && items.find((n) => n.id === opts.from?.node);
    let pos: { x: number; y: number };
    if (opts.at) pos = { x: snap(opts.at.x), y: snap(opts.at.y) };
    else if (fromNode) {
      const p = outPorts(fromNode).find((x) => x.id === opts.from?.port);

      pos = place(
        fromNode.x + (p?.dx ?? NODE_W / 2) - NODE_W / 2,
        fromNode.y + NODE_H + TAG_H + 14,
      );
    } else {
      const c = toWorld({ x: size.w / 2, y: size.h / 2 });
      pos = place(c.x - NODE_W / 2, c.y - NODE_H / 2);
    }
    const config = startConfig(t);
    setItems((list) => [...list, { id, type, title: t.label, x: pos.x, y: pos.y, config }]);
    if (fromNode && opts.from && t.kind !== "trigger")
      setLinks((list) => [
        ...list,
        { id: `e${id}`, from: fromNode.id, port: opts.from!.port, to: id },
      ]);
    setSelected(id);
    focusNode(id);
    showToast(`${t.label} added`);
  };

  const addNext = (type: string) => {
    if (skipPick.current) return;
    const t = allTypes.find((x) => x.type === type);
    const after = items.find((n) => n.id === selected);
    const port = after && freePort(after);
    if (after && port && t?.kind !== "trigger")
      add(type, { from: { node: after.id, port: port.id } });
    else add(type);
    if (narrow) setPaletteOpen(false);
  };

  const remove = (id: string) => {
    const node = items.find((n) => n.id === id);
    if (!node) return;
    const at = items.indexOf(node);
    removed.current.push({ node, edges: links.filter((e) => e.from === id || e.to === id) });
    setItems((list) => list.filter((n) => n.id !== id));
    setLinks((list) => list.filter((e) => e.from !== id && e.to !== id));
    if (settingsId === id) setSettingsId(null);
    setSelected(null);
    showToast(`${node.title || typeOf(node).label} removed · ⌘Z to undo`);

    const next = items[at + 1] ?? items[at - 1];
    if (next) focusNode(next.id);
    else requestAnimationFrame(() => vp.current?.focus({ preventScroll: true }));
  };
  const undo = () => {
    const last = removed.current.pop();
    if (!last) return;
    setItems((list) => [...list, last.node]);
    setLinks((list) => [...list, ...last.edges.filter((e) => !list.some((x) => x.id === e.id))]);
    setSelected(last.node.id);
    focusNode(last.node.id);
    showToast(`${last.node.title || typeOf(last.node).label} is back`);
  };

  const openSettings = (id: string, withFocus = false) => {
    setSelected(id);
    setSettingsId(id);
    setPicker(null);
    focusPanel.current = withFocus;
  };
  const closeSettings = () => {
    const id = settingsId;
    const inside = !!panelRef.current?.contains(getActiveElement());
    setSettingsId(null);
    if (id && inside) focusNode(id);
  };
  useEffect(() => {
    if (settingsId && focusPanel.current) panelRef.current?.focus({ preventScroll: true });
    focusPanel.current = false;
  }, [settingsId]);

  const live = runOpen ? runs[0] : undefined;
  const current = live && live.at < live.steps.length ? live.steps[live.at] : undefined;

  const running = current && live?.phase === "run" ? current.node : null;
  const travelling = current && live?.phase === "travel" ? current.via : undefined;

  const sender = current?.via
    ? items.find((n) => n.id === links.find((e) => e.id === current.via)?.from)
    : undefined;
  const senderKind = sender ? typeOf(sender).kind : undefined;
  const travel = travelling && senderKind ? { edge: travelling, kind: senderKind } : undefined;
  const doneNodes = new Map(
    live ? live.steps.slice(0, live.at).map((s) => [s.node, s.ms] as const) : [],
  );
  const failedNodes = new Set(
    live ? live.steps.slice(0, live.at).flatMap((s) => (s.error ? [s.node] : [])) : [],
  );

  const announce = (() => {
    const r = runs[0];
    if (!r || !runOpen) return "";
    if (!r.steps.length) return "Nothing to run – no trigger is set up";
    const last = r.steps[r.at - 1];
    if (r.at >= r.steps.length) {
      const total = r.steps.reduce((n, x) => n + x.ms, 0);
      return last?.error
        ? `Test run failed at ${last.title}: ${last.error}`
        : `Test run finished: ${plural(r.steps.length, "step", "steps")} in ${ms(total)}`;
    }
    return last
      ? `${last.title} done in ${ms(last.ms)}. Running ${r.steps[r.at].title}`
      : `Running ${r.steps[0].title}`;
  })();

  const litEdges = new Set(
    live
      ? live.steps
          .slice(1, live.at + (live.phase === "run" ? 1 : 0))
          .flatMap((s) => (s.via ? [s.via] : []))
      : [],
  );

  const lastRun = new Map(
    !live && runs[0] ? runs[0].steps.slice(0, runs[0].at).map((s) => [s.node, s.ms] as const) : [],
  );
  const startRun = () => {
    if (loading) return;
    const steps = plan(items, links, stepResults);
    const now = new Date();
    setRuns((list) =>
      [
        {
          id: (list[0]?.id ?? 0) + 1,
          at: 0,
          phase: "run" as const,
          steps,
          started: now.toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          }),
        },
        ...list,
      ].slice(0, 5),
    );

    setRunOpen(true);
    setTab("Runs");
  };

  useEffect(() => {
    const run = runs[0];
    if (!run || run.at >= run.steps.length || loading) return;
    const calm = reducedMotion();
    const wait = run.phase === "travel" ? TRAVEL_MS : calm ? 600 : TRACE_MS;
    const t = window.setTimeout(
      () =>
        setRuns((list) => {
          const r = list[0];
          if (r?.id !== run.id) return list;
          const next =
            r.phase === "travel"
              ? { ...r, phase: "run" as const }
              : {
                  ...r,
                  at: r.at + 1,
                  phase: (!calm && r.steps[r.at + 1]?.via ? "travel" : "run") as Run["phase"],
                };
          return [next, ...list.slice(1)];
        }),
      wait,
    );
    return () => window.clearTimeout(t);
  }, [runs, loading]);

  useEffect(() => {
    if (!loading) return;
    gesture.current = null;
    setWire(null);
    setPicker(null);
    setSettingsId(null);
    setRunOpen(false);
    setSelected(null);
    setSelectedEdge(null);
  }, [loading]);

  const [follow, setFollow] = useState(false);
  useEffect(() => {
    if (!running) return;
    const n = items.find((x) => x.id === running);
    const h = vp.current?.offsetHeight ?? size.h;
    if (!n) return;
    const v = viewRef.current;
    const top = (n.y - TAG_H) * v.k + v.y;
    const bottom = (n.y + NODE_H) * v.k + v.y;
    const dy = bottom > h - 80 ? h - 80 - bottom : top < 60 ? 60 - top : 0;
    if (!dy) return;
    setFollow(true);
    setView({ ...v, y: v.y + dy });
    const t = window.setTimeout(() => setFollow(false), 700);
    return () => window.clearTimeout(t);
  }, [running]);
  const closeRun = () => {
    const inside = !!root.current?.querySelector(".ui-wf-run")?.contains(getActiveElement());
    setRunOpen(false);
    if (inside)
      requestAnimationFrame(() =>
        root.current?.querySelector<HTMLElement>(".ui-wf-tb__run")?.focus({ preventScroll: true }),
      );
  };
  const errors = items.filter((n) => !configured(n));

  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector(".ui-as-cmd")) return;
      const at = getActiveElement();
      if (wire) {
        gesture.current = null;
        setWire(null);
      } else if (picker) {
        const from = picker;
        setPicker(null);
        requestAnimationFrame(() =>
          root.current
            ?.querySelector<HTMLElement>(`[data-add="${from.from}:${from.port}"]`)
            ?.focus({ preventScroll: true }),
        );
      } else if (settingsId) closeSettings();
      else if (paletteOpen && (narrow || root.current?.querySelector(".ui-wf-pal")?.contains(at))) {
        setPaletteOpen(false);
        setTip(null);
        requestAnimationFrame(() =>
          root.current
            ?.querySelector<HTMLElement>(".ui-wf-tb__add")
            ?.focus({ preventScroll: true }),
        );
      } else if (runOpen && root.current?.querySelector(".ui-wf-run")?.contains(at)) closeRun();
      else if (tool !== "select") setTool("select");
      else if (selectedEdge) setSelectedEdge(null);
      else if (selected) setSelected(null);
      else return;
      e.preventDefault();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  });

  const shortcuts = (e: KeyboardEvent<HTMLElement>) => {
    if (typing(e.target) || e.altKey) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && removed.current.length) {
      e.preventDefault();
      return undo();
    }
    if (e.metaKey || e.ctrlKey) return;
    const k = e.key;
    if ((k === "Delete" || k === "Backspace") && selectedEdge) {
      e.preventDefault();
      return disconnect(selectedEdge);
    }
    if (k === "v" || k === "V") setTool("select");
    else if (k === "c" || k === "C") setTool("comment");
    else if (k === "+" || k === "=") zoomBy(1.2);
    else if (k === "-") zoomBy(1 / 1.2);
    else if (k === "!" || (k === "1" && e.shiftKey)) fit();
    else return;
    e.preventDefault();
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    engaged.current = true;
    const target = e.target as HTMLElement;
    if (target.closest("button, input, textarea, .ui-wf-comment, .ui-wf-pin")) return;
    const p = local(e.clientX, e.clientY);
    pointers.current.set(e.pointerId, p);
    e.currentTarget.setPointerCapture(e.pointerId);

    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = {
        type: "pinch",
        d: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        mx: (a.x + b.x) / 2,
        my: (a.y + b.y) / 2,
        view: viewRef.current,
      };
      return;
    }
    if (e.button !== 0 && e.button !== 1) return;

    const out = target.closest<HTMLElement>("[data-out]")?.dataset.out;
    if (out && e.button === 0 && !space) {
      const [from, port] = out.split(":");
      const w = toWorld(p);
      gesture.current = { type: "wire", from, port };
      setWire({ from, port, x: w.x, y: w.y, to: null });
      setSelectedEdge(null);
      return;
    }

    const edge = target.closest<SVGElement>("[data-edge]")?.dataset.edge;
    if (edge && e.button === 0 && !space && tool === "select") {
      setSelectedEdge(edge);
      setSelected(null);
      setSettingsId(null);
      vp.current?.focus({ preventScroll: true });
      return;
    }
    const nodeEl = target.closest<HTMLElement>("[data-node]");
    const node = nodeEl && items.find((n) => n.id === nodeEl.dataset.node);
    if (node && tool === "select" && !space && e.button === 0) {
      setSelectedEdge(null);
      gesture.current = {
        type: "node",
        id: node.id,
        sx: e.clientX,
        sy: e.clientY,
        ox: node.x,
        oy: node.y,
        moved: false,
      };
      return;
    }
    if (tool === "comment" && !node && e.button === 0 && !loading) {
      const w = toWorld(p);
      const id = `c${Date.now()}`;
      setComments((list) => [
        ...list.map((c) => ({ ...c, open: false })),
        { id, x: snap(w.x), y: snap(w.y), text: "", open: true },
      ]);
      setTool("select");
      return;
    }
    gesture.current = {
      type: "pan",
      sx: e.clientX,
      sy: e.clientY,
      view: viewRef.current,
      moved: false,
      background: !node,
    };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (pointers.current.has(e.pointerId))
      pointers.current.set(e.pointerId, local(e.clientX, e.clientY));
    const g = gesture.current;
    if (!g) return;
    if (g.type === "pinch") {
      const [a, b] = [...pointers.current.values()];
      if (!a || !b) return;
      const k = clamp((g.view.k * Math.hypot(a.x - b.x, a.y - b.y)) / g.d, 0.2, 2);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      setView({
        k,
        x: mx - (g.mx - g.view.x) * (k / g.view.k),
        y: my - (g.my - g.view.y) * (k / g.view.k),
      });
      return;
    }
    if (g.type === "wire") {
      const w = toWorld(local(e.clientX, e.clientY));
      setWire((d) => (d ? { ...d, x: w.x, y: w.y, to: wireTarget(g.from, g.port, w) } : d));
      return;
    }
    const s = scaleOf();
    const dx = (e.clientX - g.sx) / s;
    const dy = (e.clientY - g.sy) / s;
    if (!g.moved && Math.hypot(dx, dy) < 3) return;
    g.moved = true;
    if (g.type === "pan") {
      setPanning(true);
      setView({ ...g.view, x: g.view.x + dx, y: g.view.y + dy });
    } else {
      const k = viewRef.current.k;
      update(g.id, { x: snap(g.ox + dx / k), y: snap(g.oy + dy / k) });
    }
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (g?.type === "pinch") {
      const rest = [...pointers.current.entries()][0];
      gesture.current = null;
      if (rest) pointers.current.delete(rest[0]);
      return;
    }
    gesture.current = null;
    setPanning(false);
    if (g?.type === "wire") {
      if (wire?.to && e.type !== "pointercancel") connect(g.from, g.port, wire.to);
      setWire(null);
      return;
    }
    if (!g || g.moved || e.type === "pointercancel") return;

    if (g.type === "node") openSettings(g.id);
    else if (g.background) {
      setSelected(null);
      setSelectedEdge(null);
      setSettingsId(null);
      setPicker(null);
    }
  };

  const canWire = (from: string, port: string, to: WfNode) =>
    to.id !== from &&
    hasInput(to) &&
    !links.some((e) => e.from === from && e.port === port && e.to === to.id);

  const wireTarget = (from: string, port: string, w: { x: number; y: number }) => {
    const k = viewRef.current.k;
    let best: { id: string; d: number } | null = null;
    for (const n of items) {
      if (!canWire(from, port, n)) continue;
      const on = w.x >= n.x && w.x <= n.x + NODE_W && w.y >= n.y && w.y <= n.y + NODE_H;
      const i = inPoint(n);
      const d = on ? 0 : Math.hypot(i.x - w.x, i.y - w.y) * k;
      if (d < 28 && (!best || d < best.d)) best = { id: n.id, d };
    }
    return best?.id ?? null;
  };
  const connect = (from: string, port: string, to: string) => {
    const target = items.find((n) => n.id === to);
    if (!target || !canWire(from, port, target)) return;
    setLinks((list) => [...list, { id: `e${Date.now().toString(36)}`, from, port, to }]);
    showToast(`Connected to ${target.title || typeOf(target).label}`);
  };
  const disconnect = (id: string) => {
    const edge = links.find((e) => e.id === id);
    if (!edge) return;
    setLinks((list) => list.filter((e) => e.id !== id));
    if (selectedEdge === id) setSelectedEdge(null);
    const to = items.find((n) => n.id === edge.to);
    showToast(`Connection to ${to?.title || "node"} removed`);
  };

  const pending = useRef<{
    type: string;
    sx: number;
    sy: number;
    id: number;
    started: boolean;
  } | null>(null);
  const skipPick = useRef(false);
  const paletteDrag = useRef({
    move: (_e: globalThis.PointerEvent) => {},
    up: (_e: globalThis.PointerEvent) => {},
  });
  const startPaletteDrag = (type: string, e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    pending.current = { type, sx: e.clientX, sy: e.clientY, id: e.pointerId, started: false };
  };
  paletteDrag.current.move = (e) => {
    const p = pending.current;
    if (!p || e.pointerId !== p.id || !area.current || !vp.current) return;
    if (!p.started && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 5) return;
    if (!p.started) {
      p.started = true;
      setTip(null);

      if (narrow) setPaletteOpen(false);
    }
    const a = area.current.getBoundingClientRect();
    const s = a.width / area.current.offsetWidth || 1;
    const v = vp.current.getBoundingClientRect();
    const pal = narrow ? null : root.current?.querySelector(".ui-wf-pal")?.getBoundingClientRect();
    const inside =
      e.clientX >= v.left && e.clientX <= v.right && e.clientY >= v.top && e.clientY <= v.bottom;
    const onPalette =
      !!pal &&
      e.clientX >= pal.left &&
      e.clientX <= pal.right &&
      e.clientY >= pal.top &&
      e.clientY <= pal.bottom;
    setGhost({
      type: p.type,
      x: (e.clientX - a.left) / s,
      y: (e.clientY - a.top) / s,
      over: inside && !onPalette,
    });
  };
  paletteDrag.current.up = (e) => {
    const p = pending.current;
    if (!p || e.pointerId !== p.id) return;
    pending.current = null;
    if (!p.started) return;

    skipPick.current = true;
    window.setTimeout(() => (skipPick.current = false));
    setGhost(null);
    if (e.type === "pointercancel" || !ghost?.over) return;
    const w = toWorld(local(e.clientX, e.clientY));
    add(p.type, { at: { x: w.x - NODE_W / 2, y: w.y - NODE_H / 2 } });
  };
  useEffect(() => {
    const move = (e: globalThis.PointerEvent) => paletteDrag.current.move(e);
    const up = (e: globalThis.PointerEvent) => paletteDrag.current.up(e);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);

  const reveal = (n: WfNode) => {
    const v = viewRef.current;
    const sx = n.x * v.k + v.x;
    const sy = n.y * v.k + v.y;
    const left = !narrow && paletteOpen ? 240 : 24;
    const right = size.w - (!narrow && settingsId ? 344 : 24);
    let x = v.x;
    let y = v.y;
    if (sx < left) x += left - sx;
    else if (sx + NODE_W * v.k > right) x -= sx + NODE_W * v.k - right;
    if (sy < 64) y += 64 - sy;
    else if (sy + NODE_H * v.k > size.h - 72) y -= sy + NODE_H * v.k - (size.h - 72);
    if (x !== v.x || y !== v.y) setView({ ...v, x, y });
  };

  const order = [...items].sort((a, b) => a.y - b.y || a.x - b.x);

  const tabNode = items.some((n) => n.id === selected) ? selected : order[0]?.id;
  const goNode = (id?: string) => {
    if (!id) return;
    setSelected(id);
    setSelectedEdge(null);
    focusNode(id);
  };

  const neighbour = (n: WfNode, key: string) => {
    const at = order.indexOf(n);
    if (key === "Home") return order[0]?.id;
    if (key === "End") return order[order.length - 1]?.id;
    if (key === "ArrowDown") {
      const out = outPorts(n).flatMap((p) =>
        links.filter((e) => e.from === n.id && e.port === p.id).map((e) => e.to),
      );
      return out[0] ?? order[at + 1]?.id;
    }
    if (key === "ArrowUp") return links.find((e) => e.to === n.id)?.from ?? order[at - 1]?.id;
    const left = key === "ArrowLeft";
    const row = items.filter(
      (m) => m.id !== n.id && Math.abs(m.y - n.y) < NODE_H && (left ? m.x < n.x : m.x > n.x),
    );
    row.sort((a, b) => Math.abs(a.x - n.x) - Math.abs(b.x - n.x));
    return row[0]?.id ?? order[at + (left ? -1 : 1)]?.id;
  };
  const edgesOf = (id: string) => [
    ...links.filter((e) => e.from === id),
    ...links.filter((e) => e.to === id),
  ];
  const focusEdge = (id: string) =>
    requestAnimationFrame(() =>
      root.current
        ?.querySelector<SVGElement>(`[data-edge="${id}"]`)
        ?.focus({ preventScroll: true }),
    );

  const edgeHome = useRef<string | null>(null);

  const onNodeKey = (e: KeyboardEvent<HTMLElement>, n: WfNode) => {
    if (e.target !== e.currentTarget) return;
    const k = e.key;
    if (k === "Enter" || k === " ") {
      e.preventDefault();
      openSettings(n.id, true);
    } else if (k === "Delete" || k === "Backspace") {
      e.preventDefault();
      remove(n.id);
    } else if (k.startsWith("Arrow") && e.altKey) {
      e.preventDefault();
      const step = e.shiftKey ? 50 : 10;
      const dx = k === "ArrowLeft" ? -step : k === "ArrowRight" ? step : 0;
      const dy = k === "ArrowUp" ? -step : k === "ArrowDown" ? step : 0;
      setSelected(n.id);
      update(n.id, { x: n.x + dx, y: n.y + dy });
    } else if (k.startsWith("Arrow") || k === "Home" || k === "End") {
      e.preventDefault();
      goNode(neighbour(n, k));
    } else if (k === "e" || k === "E") {
      const first = edgesOf(n.id)[0];
      if (!first)
        return showToast(
          "No connections yet – drag from an output, or use Connect to… in its settings",
        );
      e.preventDefault();
      e.stopPropagation();
      edgeHome.current = n.id;
      focusEdge(first.id);
    } else if (k === "a" || k === "A") {
      const port = freePort(n);
      const btn =
        port && root.current?.querySelector<HTMLElement>(`[data-add="${n.id}:${port.id}"]`);
      if (!btn || !port) return;
      e.preventDefault();
      e.stopPropagation();
      openPicker(n, port.id, btn);
    }
  };
  const onEdgeKey = (e: KeyboardEvent<SVGPathElement>, edge: WfEdge) => {
    const home =
      edgeHome.current && items.some((n) => n.id === edgeHome.current)
        ? edgeHome.current
        : edge.from;
    const k = e.key;
    if (k === "Delete" || k === "Backspace") {
      disconnect(edge.id);
      goNode(home);
    } else if (k === "Escape" || k === "ArrowUp") goNode(k === "Escape" ? home : edge.from);
    else if (k === "ArrowDown") goNode(edge.to);
    else if (k === "ArrowLeft" || k === "ArrowRight" || k === "e" || k === "E") {
      const list = edgesOf(home);
      const at = list.findIndex((x) => x.id === edge.id);
      const next = list[(at + (k === "ArrowLeft" ? -1 : 1) + list.length) % list.length];
      if (next) focusEdge(next.id);
    } else return;
    e.preventDefault();
    e.stopPropagation();
  };

  const showTip = (t: WfNodeType | null, el?: HTMLElement) => {
    if (!t || !el || narrow || !area.current) return setTip(null);
    const r = el.getBoundingClientRect();
    const a = area.current.getBoundingClientRect();
    const s = a.width / area.current.offsetWidth || 1;
    setTip({
      type: t.type,
      text: t.description,
      x: (r.right - a.left) / s + 10,
      y: (r.top - a.top + r.height / 2) / s,
    });
  };

  const openPicker = (n: WfNode, port: string, el: HTMLElement) => {
    if (!area.current) return;
    const r = el.getBoundingClientRect();
    const a = area.current.getBoundingClientRect();
    const s = a.width / area.current.offsetWidth || 1;
    const aw = area.current.offsetWidth;
    const ah = area.current.offsetHeight;

    const x = clamp((r.left + r.width / 2 - a.left) / s - 120, 8, aw - 248);
    const below = (r.bottom - a.top) / s + 8;
    const y =
      below + 340 > ah - 8 ? clamp((r.top - a.top) / s - 348, 8, Math.max(8, ah - 340)) : below;
    setSelected(n.id);
    setPicker({ from: n.id, port, x, y });
  };

  const wireFrom = wire && items.find((n) => n.id === wire.from);
  const wirePort = wireFrom && outPorts(wireFrom).find((p) => p.id === wire.port);
  const wireStart = wireFrom && wirePort ? outPoint(wireFrom, wirePort) : null;
  const wireTo = wire?.to ? items.find((n) => n.id === wire.to) : undefined;
  const settingsNode = items.find((n) => n.id === settingsId);
  const sheet = narrow && (paletteOpen || !!settingsNode);

  return (
    <WorkspaceShellScreen
      active="Workflows"
      nav={nav}
      groups={groups}
      workspace={workspace}
      workspaceMeta="Team · 12 members"
      sideCards={false}
      {...props}
    >
      <div
        ref={root}
        className={"ui-wf relative flex flex-col h-full min-h-0 overflow-hidden"}
        data-narrow={narrow || undefined}
        data-resizing={resizing || undefined}
        style={
          { "--run-h": `${runH}px`, "--run-space": `${runOpen ? runH : 0}px` } as CSSProperties
        }
        onKeyDown={shortcuts}
      >
        <div
          ref={area}
          className={"ui-wf__area relative flex-1 min-h-0 overflow-hidden"}
          data-settings={(settingsNode && !narrow) || undefined}
          data-palette={(paletteOpen && !narrow) || undefined}
        >
          <div
            className={
              "ui-wf-top absolute left-2.5 right-2.5 z-8 flex items-center justify-between gap-2 pointer-events-none"
            }
          >
            <PathBar
              org={workspace.trim() || "Workspace"}
              project={project}
              branch={branch}
              onPick={showToast}
            />
            <button
              type="button"
              className={
                "ui-wf-btn ui-wf-btn--primary ui-wf-publish inline-flex h-9 max-w-1/3 flex-none items-center justify-center gap-1.5 rounded-lg px-3 transition-colors"
              }
              aria-label={labels.publish ?? "Publish"}
              title={labels.publish ?? "Publish"}
              onClick={() => showToast("Published to Production")}
            >
              <Icon icon={Rocket01Icon} size={14} />
              <span className="truncate">{labels.publish ?? "Publish"}</span>
            </button>
          </div>
          {paletteOpen && (
            <NodePalette
              groups={palette}
              sheet={narrow}
              tip={tip?.type}
              onPick={addNext}
              onDragStart={startPaletteDrag}
              onTip={showTip}
              onClose={() => {
                setPaletteOpen(false);
                setTip(null);
              }}
            />
          )}
          <div
            ref={vp}
            className={
              "ui-wf-vp absolute inset-0 overflow-hidden outline-none select-none cursor-default"
            }
            tabIndex={-1}
            role="group"
            aria-label="Workflow canvas"
            aria-roledescription="canvas"
            data-tool={space ? "hand" : tool}
            data-panning={panning || undefined}
            data-wiring={wire ? "" : undefined}
            data-follow={follow || undefined}
            style={
              {
                backgroundSize: `${gridStep(view.k)}px ${gridStep(view.k)}px`,
                backgroundPosition: `${view.x}px ${view.y}px`,
              } as CSSProperties
            }
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}

            onScroll={(e) => {
              e.currentTarget.scrollLeft = 0;
              e.currentTarget.scrollTop = 0;
            }}
          >
            <div
              className={"ui-wf-world absolute top-0 left-0 w-0 h-0"}
              style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}
            >
              {loading ? (
                <CanvasSkeleton nodes={items} edges={links} />
              ) : (
                <>
                  <EdgeLayer
                    nodes={items}
                    edges={links}
                    lit={litEdges}
                    selected={selectedEdge}
                    travel={travel}
                    onEdgeKey={onEdgeKey}
                    onEdgeFocus={(edge) => {
                      setSelectedEdge(edge.id);
                      setSelected(null);
                    }}
                    draft={
                      wire && wireStart
                        ? {
                            x1: wireStart.x,
                            y1: wireStart.y,
                            ...(wireTo
                              ? { x2: inPoint(wireTo).x, y2: inPoint(wireTo).y }
                              : { x2: wire.x, y2: wire.y }),
                            snapped: !!wireTo,
                          }
                        : null
                    }
                  />
                  <EdgeMarks nodes={items} edges={links} />
                  {items.map((n) => (
                    <NodeCard
                      key={n.id}
                      node={n}
                      selected={selected === n.id}
                      detail={detailOf(n, items, links)}
                      run={
                        running === n.id
                          ? "running"
                          : failedNodes.has(n.id)
                            ? "failed"
                            : doneNodes.has(n.id)
                              ? "done"
                              : undefined
                      }
                      took={doneNodes.get(n.id) ?? lastRun.get(n.id)}
                      last={!doneNodes.has(n.id) && lastRun.has(n.id)}
                      arrival={running === n.id ? senderKind : undefined}
                      freePorts={outPorts(n)
                        .filter((p) => !links.some((e) => e.from === n.id && e.port === p.id))
                        .map((p) => p.id)}
                      pickerOpen={picker?.from === n.id ? picker.port : undefined}
                      wire={
                        wire
                          ? wire.to === n.id
                            ? "snap"
                            : canWire(wire.from, wire.port, n)
                              ? "valid"
                              : undefined
                          : undefined
                      }
                      tabStop={tabNode === n.id}
                      onAdd={(port, el) => openPicker(n, port, el)}
                      onKeyDown={(e) => onNodeKey(e, n)}
                      onFocus={(visible) => {
                        setSelected(n.id);
                        setSelectedEdge(null);
                        if (visible) reveal(n);
                      }}
                    />
                  ))}
                  {comments.map((c) => (
                    <CommentPin
                      key={c.id}
                      comment={c}
                      author={c.author ?? props.user?.name ?? "Alex Morgan"}
                      scale={() => view.k * scaleOf()}
                      onChange={(change) =>
                        setComments((list) =>
                          list.map((x) =>
                            x.id === c.id
                              ? { ...x, ...change }
                              : change.open
                                ? { ...x, open: false }
                                : x,
                          ),
                        )
                      }
                      onDelete={() => {
                        setComments((list) => list.filter((x) => x.id !== c.id));
                        if (c.text.trim()) showToast("Comment deleted");
                        vp.current?.focus({ preventScroll: true });
                      }}
                      onResolve={() => {
                        setComments((list) => list.filter((x) => x.id !== c.id));
                        showToast("Comment resolved");
                        vp.current?.focus({ preventScroll: true });
                      }}
                    />
                  ))}
                </>
              )}
            </div>
            {!loading && items.length === 0 && (
              <div
                className={
                  "ui-wf-empty absolute inset-0 grid place-items-center p-6 pointer-events-none"
                }
              >
                <EmptyState
                  bare
                  icon={FlashIcon}
                  title="Add a trigger"
                  text="Every workflow starts with a trigger – drag one in from the palette, or add it here."
                  action={
                    <button
                      type="button"
                      className={
                        "ui-wf-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_opacity_140ms_ease]"
                      }
                      onClick={() =>
                        narrow || !paletteOpen ? setPaletteOpen(true) : add("signup")
                      }
                    >
                      <Icon icon={PlusSignIcon} size={14} />
                      Add trigger
                    </button>
                  }
                />
              </div>
            )}
          </div>

          {tip && !narrow && paletteOpen && (
            <span
              id="ui-wf-tip"
              role="tooltip"
              className={
                "ui-wf-tip absolute z-9 [width:max-content] max-w-[220px] [padding:7px_10px] rounded-[8px] [background:var(--ui-overlay,_var(--ui-shell-card))] [box-shadow:var(--ui-shadow-popover,_var(--wf-float))] [translate:0_-50%] text-[12px] leading-4 [color:var(--ui-shell-text)] pointer-events-none [animation:ui-wf-fade_160ms_ease_both]"
              }
              style={{ left: tip.x, top: tip.y }}
            >
              {tip.text}
            </span>
          )}
          {picker && (
            <NodePicker
              groups={palette}
              x={narrow ? 8 : picker.x}
              y={narrow ? 8 : picker.y}
              onPick={(type) => {
                const from = picker;
                setPicker(null);
                add(type, { from: { node: from.from, port: from.port } });
              }}
              onClose={() => setPicker(null)}
            />
          )}

          <CanvasToolbar
            tool={tool}
            zoom={view.k}
            paletteOpen={paletteOpen}
            running={!!running}
            disabled={loading}
            onTool={setTool}
            onPalette={() => {
              setPaletteOpen((o) => !o);
              setTip(null);
            }}
            onFit={() => fit()}
            onZoom={zoomBy}
            onZoomReset={() => zoomAt({ x: size.w / 2, y: size.h / 2 }, 1 / view.k)}
            onRun={startRun}
          />

          {ghost && (
            <div
              className={"ui-wf-ghost absolute z-10 w-0 h-0 pointer-events-none"}
              data-over={ghost.over || undefined}
              style={{ left: ghost.x, top: ghost.y, transform: `scale(${view.k})` }}
              inert
              aria-hidden="true"
            >
              {(() => {
                const t = allTypes.find((x) => x.type === ghost.type);
                return t ? (
                  <NodeCard
                    preview
                    node={{
                      id: "ghost",
                      type: t.type,
                      title: t.label,
                      x: -NODE_W / 2,
                      y: -NODE_H / 2,
                      config: startConfig(t),
                    }}
                    freePorts={[]}
                  />
                ) : null;
              })()}
            </div>
          )}
          {toast}
        </div>

        <RunPanel
          open={runOpen}
          height={runH}
          maxHeight={Math.max(180, size.root - 200)}
          tab={tab}
          runs={runs}
          nodes={items}
          errors={errors}
          announce={announce}
          onTab={setTab}
          onResize={setRunH}
          onResizing={setResizing}
          onClose={closeRun}
          onRun={startRun}
          onPick={(id) => {
            setSelected(id);
            const n = items.find((x) => x.id === id);
            if (n) reveal(n);
          }}
          onOpenSettings={(id) => openSettings(id, true)}
        />
        {sheet && (
          <div
            className={"ui-wf-scrim absolute inset-0 z-6"}
            aria-hidden="true"
            onClick={() => (settingsNode ? setSettingsId(null) : setPaletteOpen(false))}
          />
        )}
        {settingsNode && (
          <NodeSettings
            key={settingsNode.id}
            panelRef={panelRef}
            node={settingsNode}
            sheet={narrow}
            nodes={items}
            edges={links}
            onConnect={(port, to) => connect(settingsNode.id, port, to)}
            onDisconnect={disconnect}
            onChange={(change) => update(settingsNode.id, change)}
            onConfig={(change) => updateConfig(settingsNode.id, change)}
            onRemove={() => remove(settingsNode.id)}
            onClose={closeSettings}
          />
        )}
      </div>
    </WorkspaceShellScreen>
  );
}

function PathBar({
  org,
  project,
  branch: firstBranch,
  onPick,
}: {
  org: string;
  project: string;
  branch: string;
  onPick: (text: string) => void;
}) {
  const [branch, setBranch] = useState(firstBranch);
  const [proj, setProj] = useState(project);
  const crumb =
    (label: ReactNode, title: string, badge?: ReactNode) =>
    ({ open, toggle }: { open: boolean; toggle: () => void }) => (
      <button
        type="button"
        className={
          "ui-wf-crumb inline-flex items-center gap-1.5 min-w-0 max-w-[260px] h-7 text-[13px] font-medium"
        }
        aria-haspopup="menu"
        aria-expanded={open}
        title={title}
        onClick={toggle}
      >
        {label}
        {badge}
        <Icon icon={ArrowDown01Icon} size={12} />
      </button>
    );
  const logo = (
    <span
      className="ui-wf-logo grid size-full place-items-center rounded-[5px] text-[10.5px] leading-none font-semibold"
      aria-hidden="true"
    >
      {firstGrapheme(org)}
    </span>
  );
  const orgItems: MenuItem[] = [
    {
      label: org,
      description: "Team · 12 members",
      logo,
      checked: true,
    },
    {
      label: "Personal",
      description: "Free",
      icon: UserAdd01Icon,
      checked: false,
      onSelect: () => onPick("Switched to Personal"),
    },
    {
      label: "Organisation settings",
      icon: Settings01Icon,
      divider: true,
      onSelect: () => onPick("Open organisation settings here"),
    },
    { label: "Members", icon: UserMultiple02Icon, onSelect: () => onPick("Open members here") },
    {
      label: "New organisation",
      icon: Building03Icon,
      divider: true,
      onSelect: () => onPick("Create an organisation here"),
    },
  ];
  const projects = [project, "Invoice processing", "Support triage"];
  const projectItems: MenuItem[] = [
    ...projects.map((p) => ({
      label: p,
      icon: DashboardSquare02Icon,
      checked: p === proj,
      onSelect: () => setProj(p),
    })),
    {
      label: "New project",
      icon: PlusSignIcon,
      divider: true,
      onSelect: () => onPick("Create a project here"),
    },
    {
      label: "Project settings",
      icon: Settings01Icon,
      onSelect: () => onPick("Open project settings here"),
    },
  ];
  const branchItems: MenuItem[] = [
    ...(firstBranch !== "Main"
      ? [
          {
            label: firstBranch,
            description: "Draft",
            icon: GitBranchIcon,
            checked: branch === firstBranch,
            onSelect: () => setBranch(firstBranch),
          },
        ]
      : []),
    {
      label: "Main",
      description: "Production",
      icon: GitBranchIcon,
      checked: branch === "Main",
      onSelect: () => setBranch("Main"),
    },
    {
      label: "Staging",
      description: "Preview",
      icon: GitBranchIcon,
      checked: branch === "Staging",
      onSelect: () => setBranch("Staging"),
    },
    {
      label: "enrich-v2",
      description: "Draft · 2 changes",
      icon: GitBranchIcon,
      checked: branch === "enrich-v2",
      onSelect: () => setBranch("enrich-v2"),
    },
    {
      label: "New branch",
      icon: PlusSignIcon,
      divider: true,
      onSelect: () => onPick("Branch created from Main"),
    },
    {
      label: "Compare changes",
      icon: GitCompareIcon,
      onSelect: () => onPick("Open the diff here"),
    },
  ];
  return (
    <nav className={"ui-wf-path flex items-center gap-0.5 min-w-0 h-9"} aria-label="Workflow path">
      <Dropdown
        className="ui-wf-path__org"
        items={orgItems}
        trigger={crumb(
          <>
            <span className="size-[18px] flex-none">{logo}</span>
            <span
              className={
                "ui-wf-crumb__text min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
              }
              dir="auto"
            >
              {org}
            </span>
          </>,
          org,
          <span className={"ui-wf-plan"}>Team</span>,
        )}
      />
      <i aria-hidden="true">/</i>
      <Dropdown
        items={projectItems}
        trigger={crumb(
          <span
            className={"ui-wf-crumb__text min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"}
            dir="auto"
          >
            {proj}
          </span>,
          proj,
        )}
      />
      <i aria-hidden="true">/</i>
      <Dropdown
        items={branchItems}
        trigger={crumb(
          <span
            className={"ui-wf-crumb__text min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"}
            dir="auto"
          >
            {branch}
          </span>,
          branch,
          <span className={"ui-wf-env"}>
            {branch === "Main" ? "Production" : branch === "Staging" ? "Preview" : "Draft"}
          </span>,
        )}
      />
    </nav>
  );
}

function PaletteList({
  groups,
  tip,
  onPick,
  onDragStart,
  onTip,
  filter = "",
  skipTriggers,
  roving,
}: {
  groups: WfPaletteGroup[];

  roving?: boolean;

  onDragStart?: (type: string, e: PointerEvent<HTMLElement>) => void;

  tip?: string;
  onPick: (type: string) => void;
  onTip?: (t: WfNodeType | null, el?: HTMLElement) => void;
  filter?: string;

  skipTriggers?: boolean;
}) {
  const q = filter.trim().toLowerCase();
  const shown = groups
    .filter((g) => !(skipTriggers && g.id === "triggers"))
    .map((g) => ({
      ...g,
      items: g.items.filter(
        (t) => !q || t.label.toLowerCase().includes(q) || t.description.toLowerCase().includes(q),
      ),
    }))
    .filter((g) => g.items.length);
  const [active, setActive] = useState<string | null>(null);
  const flat = shown.flatMap((g) => g.items.map((t) => t.type));
  const stop = active && flat.includes(active) ? active : flat[0];
  if (!shown.length)
    return <p className={"ui-wf-pal__none m-2 text-[13px]"}>No nodes match “{filter.trim()}”</p>;
  return (
    <div
      className={"ui-wf-pal__groups flex flex-col"}
      onKeyDown={(e) => {
        if (!roving || !["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
        const list = [...e.currentTarget.querySelectorAll<HTMLElement>(".ui-wf-pal__item")];
        const at = list.indexOf(getActiveElement() as HTMLElement);
        const next =
          e.key === "Home"
            ? 0
            : e.key === "End"
              ? list.length - 1
              : clamp(at + (e.key === "ArrowDown" ? 1 : -1), 0, list.length - 1);
        e.preventDefault();
        list[next]?.focus();
      }}
    >
      {shown.map((g) => (
        <section key={g.id} className="ui-wf-pal__group" aria-label={g.label}>
          <h3
            className={
              "ui-wf-pal__head flex items-center gap-1.5 h-7 m-0 text-[10px] font-medium leading-4 uppercase"
            }
          >
            {g.label}
            <span>{g.items.length}</span>
          </h3>
          {g.items.map((t) => (
            <button
              key={t.type}
              type="button"
              className={
                "ui-wf-pal__item flex items-center gap-2 w-full h-[30px] py-0 px-2 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] text-[13px] text-left [color:var(--ui-shell-ink)] cursor-pointer [transition:background-color_120ms_ease]"
              }
              data-drag={onDragStart ? "" : undefined}
              tabIndex={roving ? (stop === t.type ? 0 : -1) : undefined}
              aria-describedby={tip === t.type ? "ui-wf-tip" : undefined}
              onClick={() => onPick(t.type)}
              onPointerEnter={(e) => onTip?.(t, e.currentTarget)}
              onPointerLeave={() => onTip?.(null)}
              onFocus={(e) => {
                setActive(t.type);
                if (e.currentTarget.matches(":focus-visible")) onTip?.(t, e.currentTarget);
              }}
              onBlur={() => onTip?.(null)}
              onPointerDown={(e) => onDragStart?.(t.type, e)}
            >
              <span className={"ui-wf-pal__icon grid flex-none place-items-center w-[18px]"}>
                <Icon icon={t.icon} size={15} />
              </span>
              <span className={"ui-wf-pal__text grid min-w-0"}>
                <span
                  className={"ui-wf-pal__label overflow-hidden whitespace-nowrap text-ellipsis"}
                >
                  {t.label}
                </span>
                <span
                  className={
                    "ui-wf-pal__desc hidden overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
                  }
                >
                  {t.description}
                </span>
              </span>
            </button>
          ))}
        </section>
      ))}
    </div>
  );
}

function NodePalette({
  groups,
  sheet,
  tip,
  onPick,
  onDragStart,
  onTip,
  onClose,
}: {
  groups: WfPaletteGroup[];
  sheet: boolean;
  tip?: string;
  onPick: (type: string) => void;
  onDragStart: (type: string, e: PointerEvent<HTMLElement>) => void;
  onTip: (t: WfNodeType | null, el?: HTMLElement) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (sheet)
      ref.current?.querySelector<HTMLElement>(".ui-wf-pal__item")?.focus({ preventScroll: true });
  }, [sheet]);
  return (
    <aside
      ref={ref}
      className={
        "ui-wf-pal absolute top-14 bottom-2.5 left-2.5 z-6 flex flex-col w-[216px] [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--wf-float)] [animation:ui-wf-in-left_260ms_var(--ui-shell-ease)_both]"
      }
      aria-label="Add nodes"
      role={sheet ? "dialog" : undefined}
      aria-modal={sheet || undefined}
      data-sheet={sheet || undefined}
      onKeyDown={sheet ? trapTab : undefined}
    >
      <header
        className={
          "ui-wf-pal__top flex flex-none items-center justify-between h-10 text-[13px] font-medium"
        }
      >
        <span>{sheet ? "Add node" : "Nodes"}</span>
        <button
          type="button"
          className={"ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px]"}
          aria-label="Close nodes"
          onClick={onClose}
        >
          <Icon icon={Cancel01Icon} size={14} />
        </button>
      </header>
      <div
        className={"ui-wf-pal__scroll flex-1 min-h-0 overflow-y-auto"}
        onScroll={() => onTip(null)}
      >
        <PaletteList
          groups={groups}
          tip={tip}
          onPick={onPick}
          onDragStart={onDragStart}
          onTip={onTip}
          roving
        />
      </div>
    </aside>
  );
}

function NodePicker({
  groups,
  x,
  y,
  onPick,
  onClose,
}: {
  groups: WfPaletteGroup[];
  x: number;
  y: number;
  onPick: (type: string) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const down = (e: globalThis.PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!ref.current?.contains(t) && !t.closest("[data-add]")) onClose();
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [onClose]);
  const first = groups
    .filter((g) => g.id !== "triggers")
    .flatMap((g) => g.items)
    .find((t) => !q.trim() || t.label.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div
      ref={ref}
      className={"ui-wf-picker absolute z-9 flex flex-col w-[240px] max-h-[340px]"}
      role="dialog"
      aria-label="Add a node here"
      style={{ left: x, top: y }}

      onBlur={(e) => {
        const to = e.relatedTarget as Node | null;
        if (to && !e.currentTarget.contains(to)) onClose();
      }}
    >
      <label className={"ui-wf-picker__search flex flex-none items-center gap-2 h-10"}>
        <Icon icon={Search01Icon} size={14} />
        <input
          autoFocus
          value={q}
          placeholder="Search nodes…"
          aria-label="Search nodes"
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && first) {
              e.preventDefault();
              onPick(first.type);
            }
            if (e.key === "ArrowDown") {
              e.preventDefault();
              ref.current?.querySelector<HTMLElement>(".ui-wf-pal__item")?.focus();
            }
          }}
        />
      </label>
      <div
        className={"ui-wf-picker__list flex-1 min-h-0 overflow-y-auto"}
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          const list = [...(ref.current?.querySelectorAll<HTMLElement>(".ui-wf-pal__item") ?? [])];
          const at = list.indexOf(getActiveElement() as HTMLElement);
          e.preventDefault();
          if (e.key === "ArrowUp" && at <= 0) ref.current?.querySelector("input")?.focus();
          else list[clamp(at + (e.key === "ArrowDown" ? 1 : -1), 0, list.length - 1)]?.focus();
        }}
      >
        <PaletteList groups={groups} filter={q} skipTriggers onPick={onPick} />
      </div>
    </div>
  );
}

const TRACE_D = (() => {
  const w = NODE_W;
  const h = NODE_H;
  const r = 10;
  return `M${w / 2},${h} H${r} A${r},${r} 0 0 1 0,${h - r} V${r} A${r},${r} 0 0 1 ${r},0 H${w - r} A${r},${r} 0 0 1 ${w},${r} V${h - r} A${r},${r} 0 0 1 ${w - r},${h} Z`;
})();

function NodeCard({
  node,
  detail,
  selected,
  run,
  took,
  last,
  arrival,
  freePorts,
  pickerOpen,
  wire,
  preview,
  tabStop,
  onAdd,
  onKeyDown,
  onFocus,
}: {
  node: WfNode;

  tabStop?: boolean;

  detail?: Detail;
  selected?: boolean;
  run?: "running" | "done" | "failed";

  took?: number;
  last?: boolean;

  arrival?: WfKind;
  freePorts: string[];

  pickerOpen?: string;

  wire?: "valid" | "snap";

  preview?: boolean;
  onAdd?: (port: string, el: HTMLElement) => void;
  onKeyDown?: (e: KeyboardEvent<HTMLElement>) => void;

  onFocus?: (visible: boolean) => void;
}) {
  const t = typeOf(node);
  const ok = configured(node);
  const title = node.title.trim() || t.label;
  const off = t.kind === "trigger" && node.config?.active === false;
  const d = detail ?? detailOf(node, [], []);

  const chip: { text: string; tone?: "warn" | "done"; icon?: ReactNode } =
    run === "running"
      ? { text: "Running", icon: <Spin /> }
      : run === "failed"
        ? {
            text: "Failed",
            tone: "warn",
            icon: <Icon icon={Cancel01Icon} size={11} stroke={2.4} />,
          }
        : run === "done"
          ? {
              text: ms(took ?? 0),
              tone: "done",
              icon: <Icon icon={Tick02Icon} size={11} stroke={2.4} />,
            }
          : !ok
            ? { text: "Not configured", tone: "warn" }
            : off
              ? { text: "Paused" }
              : last && took !== undefined
                ? { text: `Last run ${ms(took)}` }
                : t.kind === "agent"
                  ? { text: plural(node.config?.tools?.length ?? 0, "tool", "tools") }
                  : t.type === "branch"
                    ? { text: "2 paths" }
                    : t.type === "http"
                      ? { text: node.config?.method ?? "GET" }
                      : { text: "Ready" };
  return (
    <div
      className={"ui-wf-node absolute flex flex-col gap-2 w-[272px] h-[110px] cursor-grab"}
      data-node={preview ? undefined : node.id}
      data-kind={t.kind}
      data-selected={selected || undefined}
      data-run={run}
      data-off={off || undefined}
      data-wire={wire}
      data-arrived={arrival}
      style={{ left: node.x, top: node.y }}
      tabIndex={!preview && tabStop ? 0 : -1}
      role={preview ? undefined : "button"}
      aria-hidden={preview || undefined}
      aria-pressed={preview ? undefined : !!selected}
      aria-label={preview ? undefined : `${title}, ${kindLabel[t.kind]}, ${chip.text}`}
      aria-keyshortcuts={
        preview
          ? undefined
          : "Enter Delete A E Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight"
      }
      onKeyDown={onKeyDown}
      onFocus={(e) =>
        e.target === e.currentTarget && onFocus?.(e.currentTarget.matches(":focus-visible"))
      }
    >
      <span
        className={
          "ui-wf-node__kind absolute [bottom:calc(100%_+_6px)] left-0 py-0.5 px-1.5 [border-radius:var(--ui-radius-sm,_5px)] [background:var(--kind-bg)] text-[10px] font-medium leading-4 [letter-spacing:0.5px] uppercase [color:var(--kind)] whitespace-nowrap"
        }
        aria-hidden="true"
      >
        {kindLabel[t.kind]}
      </span>
      {arrival && (
        <span
          className={"ui-wf-arrive absolute inset-0 overflow-hidden pointer-events-none opacity-0"}
          data-from={arrival}
          aria-hidden="true"
        />
      )}
      {run === "running" && (
        <svg
          className={
            "ui-wf-trace absolute inset-0 w-full h-full overflow-visible pointer-events-none"
          }
          viewBox={`0 0 ${NODE_W} ${NODE_H}`}
          aria-hidden="true"
        >
          <g className={"ui-wf-trace__glow"}>
            {[1, 2, 3].map((i) => (
              <path
                key={i}
                className={`ui-wf-trace__seg fill-none [stroke:var(--kind)] [stroke-linecap:round] opacity-0 ui-wf-trace__seg--${i}`}
                d={TRACE_D}
                pathLength={1}
              />
            ))}
          </g>
          {[1, 2, 3].map((i) => (
            <path
              key={i}
              className={`ui-wf-trace__line [stroke-width:1] ui-wf-trace__seg fill-none [stroke:var(--kind)] [stroke-linecap:round] opacity-0 ui-wf-trace__seg--${i}`}
              d={TRACE_D}
              pathLength={1}
            />
          ))}
        </svg>
      )}
      <span className={"ui-wf-node__head flex items-center gap-2 min-w-0 h-6"}>
        <span
          className={"ui-wf-node__tile grid flex-none place-items-center w-6 h-6 rounded-[7px]"}
          aria-hidden="true"
        >
          <Icon icon={ok ? t.icon : Alert02Icon} size={14} />
        </span>
        <b title={title} dir="auto">
          {title}
        </b>
        <span
          className={
            "ui-wf-node__chip inline-flex flex-none items-center gap-1 max-w-[120px] h-5 text-[11px] font-medium leading-4 whitespace-nowrap tabular-nums"
          }
          data-tone={chip.tone}
        >
          {chip.icon}
          {chip.text}
        </span>
      </span>
      <span
        className={
          "ui-wf-node__line flex-none overflow-hidden h-[18px] pl-8 text-[12.5px] leading-[18px] whitespace-nowrap text-ellipsis [color:var(--ui-shell-text)]"
        }
        data-warn={d.warn || undefined}
        title={d.text}
        dir="auto"
      >
        {d.text}
      </span>
      <span className={"ui-wf-node__well flex flex-none items-center min-w-0 h-9"}>
        {d.files ? (
          <span className="ui-wf-node__files" title={d.files.join(", ")}>
            {d.files.slice(0, d.files.length > 3 ? 2 : 3).map((f) => (
              <FileChip key={f} name={f} />
            ))}
            {d.files.length > 3 && (
              <span
                className={
                  "ui-wf-node__more inline-flex flex-none items-center h-6 text-[12px] leading-[18px] tabular-nums"
                }
              >
                +{number0.format(d.files.length - 2)}
              </span>
            )}
          </span>
        ) : d.chips ? (
          <span
            className="ui-wf-node__chips"
            title={
              d.chips.length > 3 ? `${d.chips[0]} · ${d.chips.slice(1).join(", ")}` : undefined
            }
          >
            {d.chips.slice(0, d.chips.length > 3 ? 2 : 3).map((c, i) => (
              <span
                key={`${i}-${c}`}
                className={
                  "ui-wf-node__tag inline-flex flex-none items-center gap-[3px] h-6 text-[12px] leading-[18px] whitespace-nowrap"
                }
                data-model={i === 0 || undefined}
                title={i === 0 ? `Model: ${c}` : c}
                dir="auto"
              >
                {i === 0 && <Icon icon={SparklesIcon} size={10} />}
                <span>{c}</span>
              </span>
            ))}
            {d.chips.length > 3 && (
              <span
                className={
                  "ui-wf-node__more inline-flex flex-none items-center h-6 text-[12px] leading-[18px] tabular-nums"
                }
              >
                +{number0.format(d.chips.length - 2)}
              </span>
            )}
          </span>
        ) : (
          <code
            className={
              "ui-wf-node__mono overflow-hidden text-[11px] leading-4 whitespace-nowrap text-ellipsis"
            }
            title={d.mono}
          >
            {d.mono || "–"}
          </code>
        )}
      </span>
      {hasInput(node) && (
        <span
          className={
            "ui-wf-port absolute w-2 h-2 rounded-[50%] [background:var(--ui-shell-card)] [box-shadow:0_0_0_1px_var(--wf-port)] [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_scale_160ms_var(--ui-shell-ease)] ui-wf-port--in"
          }
          aria-hidden="true"
        />
      )}
      {outPorts(node).map((p) => (
        <span key={p.id} className={"ui-wf-out absolute top-[100%] w-0 h-0"} style={{ left: p.dx }}>
          <span
            className={
              "ui-wf-port absolute w-2 h-2 rounded-[50%] [background:var(--ui-shell-card)] [box-shadow:0_0_0_1px_var(--wf-port)] [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_scale_160ms_var(--ui-shell-ease)] ui-wf-port--out"
            }
            data-out={preview ? undefined : `${node.id}:${p.id}`}
            title={preview ? undefined : "Drag to connect"}
            aria-hidden="true"
          />
          {p.label && freePorts.includes(p.id) && (
            <span
              className={
                "ui-wf-out__label absolute top-[3px] left-[7px] text-[10px] font-medium leading-[14px] uppercase whitespace-nowrap"
              }
            >
              {p.label}
            </span>
          )}
          {freePorts.includes(p.id) && (
            <button
              type="button"
              className={
                "ui-wf-add absolute top-2 left-[-14px] grid place-items-center box-content w-4 h-4"
              }
              data-add={`${node.id}:${p.id}`}
              data-tip="Add node"

              tabIndex={-1}
              aria-label={`Add node after ${title}${p.label ? ` (${p.label})` : ""}`}
              aria-expanded={pickerOpen === p.id}
              aria-haspopup="dialog"
              onClick={(e) => onAdd?.(p.id, e.currentTarget)}
            >
              <Icon icon={PlusSignIcon} size={10} stroke={2.4} />
            </button>
          )}
        </span>
      ))}
    </div>
  );
}

const skelKind = [52, 52, 40, 30, 36, 44, 44];
const skelTitle = [84, 120, 116, 104, 52, 88, 96];
const skelChip = [44, 96, 52, 36, 52, 44, 44];
const skelLine = [124, 160, 176, 196, 140, 112, 132];
const skelWell = [96, 120, 148, 200, 128, 156, 112];

function CanvasSkeleton({ nodes, edges }: { nodes: WfNode[]; edges: WfEdge[] }) {
  const at = (list: number[], i: number) => list[i % list.length];
  return (
    <Loading label="Loading workflow" className={"ui-wf-skel-world absolute top-0 left-0 w-0 h-0"}>
      <svg
        className={
          "ui-wf-edges absolute top-0 left-0 w-px h-px overflow-visible pointer-events-none"
        }
        aria-hidden="true"
      >
        {edges.map((e) => {
          const c = edgeCurve(nodes, e);
          return c ? (
            <path
              key={e.id}
              className={
                "ui-wf-edge fill-none [stroke:var(--wf-edge)] [stroke-width:1.25] [transition:stroke_140ms_ease]"
              }
              d={c.d}
            />
          ) : null;
        })}
      </svg>
      {nodes.map((n, i) => (
        <div
          key={n.id}
          className={"ui-wf-node absolute flex flex-col gap-2 w-[272px] h-[110px] cursor-grab"}
          data-skel=""
          style={{ left: n.x, top: n.y }}
        >
          <span
            className={
              "ui-wf-node__kind absolute [bottom:calc(100%_+_6px)] left-0 py-0.5 px-1.5 [border-radius:var(--ui-radius-sm,_5px)] [background:var(--kind-bg)] text-[10px] font-medium leading-4 [letter-spacing:0.5px] uppercase [color:var(--kind)] whitespace-nowrap ui-wf-skel-kind flex items-center h-5"
            }
          >
            <Skeleton width={at(skelKind, i)} height={8} />
          </span>
          <span className={"ui-wf-node__head flex items-center gap-2 min-w-0 h-6"}>
            <Skeleton width={24} height={24} radius={7} />
            <span className={"ui-wf-skel-title flex flex-1 items-center min-w-0 h-5"}>
              <Skeleton width={at(skelTitle, i)} height={10} />
            </span>
            <Skeleton width={at(skelChip, i)} height={20} radius={5} />
          </span>
          <span
            className={
              "ui-wf-node__line flex-none overflow-hidden h-[18px] pl-8 text-[12.5px] leading-[18px] whitespace-nowrap text-ellipsis [color:var(--ui-shell-text)] ui-wf-skel-line flex items-center"
            }
          >
            <Skeleton width={at(skelLine, i)} height={8} />
          </span>
          <span className={"ui-wf-node__well flex flex-none items-center min-w-0 h-9"}>
            <Skeleton width={at(skelWell, i)} height={8} />
          </span>
        </div>
      ))}
    </Loading>
  );
}

const edgeCurve = (nodes: WfNode[], e: WfEdge) => {
  const a = nodes.find((n) => n.id === e.from);
  const b = nodes.find((n) => n.id === e.to);
  if (!a || !b) return null;
  const p = outPorts(a).find((x) => x.id === e.port) ?? outPorts(a)[0];
  if (!p) return null;
  const o = outPoint(a, p);
  const i = inPoint(b);
  return { o, i, d: curve(o.x, o.y, i.x, i.y), label: p.label, from: a };
};

function EdgeLayer({
  nodes,
  edges,
  lit,
  selected,
  travel,
  draft,
  onEdgeKey,
  onEdgeFocus,
}: {
  nodes: WfNode[];
  edges: WfEdge[];
  lit: Set<string>;
  selected: string | null;

  onEdgeKey?: (e: KeyboardEvent<SVGPathElement>, edge: WfEdge) => void;
  onEdgeFocus?: (edge: WfEdge) => void;

  travel?: { edge: string; kind: WfKind };
  draft?: { x1: number; y1: number; x2: number; y2: number; snapped: boolean } | null;
}) {
  return (
    <svg
      className={"ui-wf-edges absolute top-0 left-0 w-px h-px overflow-visible pointer-events-none"}
    >
      {edges.map((e) => {
        const c = edgeCurve(nodes, e);
        if (!c) return null;
        const to = nodes.find((n) => n.id === e.to);
        const name = (n?: WfNode) => (n ? n.title.trim() || typeOf(n).label : "node");
        return (
          <g key={e.id}>
            <path
              className={"ui-wf-edge-hit fill-none cursor-pointer"}
              d={c.d}
              data-edge={e.id}
              tabIndex={-1}
              role="button"
              aria-label={`Connection from ${name(c.from)}${c.label ? ` (${c.label})` : ""} to ${name(to)}`}
              aria-keyshortcuts="Delete ArrowUp ArrowDown ArrowLeft ArrowRight"
              onKeyDown={(ev) => onEdgeKey?.(ev, e)}
              onFocus={() => onEdgeFocus?.(e)}
            />
            <path
              className={
                "ui-wf-edge fill-none [stroke:var(--wf-edge)] [stroke-width:1.25] [transition:stroke_140ms_ease]"
              }
              d={c.d}
              data-selected={selected === e.id || undefined}
              aria-hidden="true"
            />
            {lit.has(e.id) && (
              <path
                className={
                  "ui-wf-edge fill-none [stroke:var(--wf-edge)] [stroke-width:1.25] [transition:stroke_140ms_ease] ui-wf-edge--lit"
                }
                d={c.d}
                pathLength={1}
                aria-hidden="true"
              />
            )}
            {travel?.edge === e.id && (
              <FlowTrail key={`${e.id}-trail`} d={c.d} kind={travel.kind} />
            )}
          </g>
        );
      })}
      {draft && (
        <path
          aria-hidden="true"
          className={
            "ui-wf-edge fill-none [stroke:var(--wf-edge)] [stroke-width:1.25] [transition:stroke_140ms_ease] ui-wf-edge--draft"
          }
          data-snapped={draft.snapped || undefined}
          d={curve(draft.x1, draft.y1, draft.x2, draft.y2)}
        />
      )}
    </svg>
  );
}

function EdgeMarks({ nodes, edges }: { nodes: WfNode[]; edges: WfEdge[] }) {
  return (
    <>
      {edges.map((e) => {
        const c = edgeCurve(nodes, e);
        if (!c?.label) return null;
        const at = curvePoint(c.o.x, c.o.y, c.i.x, c.i.y, 0.42);
        return (
          <span
            key={e.id}
            className={
              "ui-wf-edge-tag absolute text-[10px] font-medium leading-[14px] uppercase whitespace-nowrap pointer-events-none"
            }
            style={{ left: at.x, top: at.y }}
            aria-hidden="true"
          >
            {c.label}
          </span>
        );
      })}
    </>
  );
}

function FlowTrail({ d, kind }: { d: string; kind: WfKind }) {
  const path = useRef<SVGPathElement>(null);
  const grad = useRef<SVGLinearGradientElement>(null);
  const id = useId();
  useEffect(() => {
    const el = path.current;
    const g = grad.current;
    if (!el || !g) return;
    const total = el.getTotalLength();
    if (!total) return;
    const trail = total * 0.5;
    const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const raw = Math.min((now - start) / TRAVEL_MS, 1);
      const head = ease(raw) * total;
      const tail = Math.max(0, head - trail);

      el.setAttribute("stroke-dasharray", `${tail} 0 ${head - tail} ${total}`);
      const a = el.getPointAtLength(tail);
      const b = el.getPointAtLength(head);
      g.setAttribute("x1", `${a.x}`);
      g.setAttribute("y1", `${a.y}`);
      g.setAttribute("x2", `${b.x}`);
      g.setAttribute("y2", `${b.y}`);
      if (raw < 1) frame = requestAnimationFrame(tick);
    };
    el.setAttribute("stroke-dasharray", `0 ${total}`);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [d]);
  return (
    <g className="ui-wf-flow" data-kind={kind}>
      <defs>
        <linearGradient ref={grad} id={id} gradientUnits="userSpaceOnUse">
          <stop offset="0%" className={"ui-wf-flow__stop"} stopOpacity={0} />
          <stop offset="100%" className={"ui-wf-flow__stop"} stopOpacity={1} />
        </linearGradient>
      </defs>
      <path ref={path} className={"ui-wf-flow__line fill-none"} d={d} stroke={`url(#${id})`} />
    </g>
  );
}

const initialsOf = (name: string) => {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(
      (w, i, all) =>
        w && !(i > 0 && i === all.length - 1 && /^(jr\.?|sr\.?|i{2,3}|iv|v)$/i.test(w)),
    );
  if (!words.length) return "?";

  const one = firstGrapheme(words[0]);
  return (
    words.length > 1 && !/[\u3040-\u9fff]/.test(one)
      ? one + firstGrapheme(words[words.length - 1])
      : one
  ).toUpperCase();
};

function CommentPin({
  comment,
  author,
  onChange,
  onDelete,
  onResolve,
  scale,
}: {
  comment: Comment;
  author: string;

  scale: () => number;
  onChange: (change: Partial<Comment>) => void;
  onDelete: () => void;
  onResolve: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const initials = initialsOf(author);

  const drag = useRef<{
    sx: number;
    sy: number;
    ox: number;
    oy: number;
    k: number;
    moved: boolean;
  } | null>(null);
  const fold = (focusPin: boolean) => {
    if (!comment.text.trim()) return onDelete();

    onChange({ open: false, posted: true });
    if (focusPin)
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLElement>(`[data-pin="${comment.id}"]`)
          ?.focus({ preventScroll: true }),
      );
  };
  const foldRef = useRef(fold);
  foldRef.current = fold;

  useEffect(() => {
    if (!comment.open) return;
    const down = (e: globalThis.PointerEvent) =>
      !ref.current?.contains(e.target as Node) && foldRef.current(false);
    const frame = requestAnimationFrame(() => document.addEventListener("pointerdown", down));
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", down);
    };
  }, [comment.open]);

  useEffect(() => {
    if (!comment.open) return;
    const frame = requestAnimationFrame(() => {
      const t = ref.current?.querySelector("textarea");
      t?.focus({ preventScroll: true });
      t?.setSelectionRange(t.value.length, t.value.length);
    });
    return () => cancelAnimationFrame(frame);
  }, [comment.open]);

  if (!comment.open)
    return (
      <button
        type="button"
        className="ui-wf-pin"
        data-pin={comment.id}
        style={{ left: comment.x, top: comment.y }}
        aria-label={`Comment by ${author}: ${comment.text}`}
        aria-expanded={false}
        aria-description="Drag or use the arrow keys to move it"
        title={comment.text}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = {
            sx: e.clientX,
            sy: e.clientY,
            ox: comment.x,
            oy: comment.y,
            k: scale(),
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.sx;
          const dy = e.clientY - d.sy;
          if (!d.moved && Math.hypot(dx, dy) < 4) return;
          d.moved = true;
          onChange({ x: Math.round(d.ox + dx / d.k), y: Math.round(d.oy + dy / d.k) });
        }}
        onPointerUp={() => {
          const d = drag.current;
          drag.current = null;
          if (d && !d.moved) onChange({ open: true });
        }}
        onPointerCancel={() => (drag.current = null)}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 50 : 10;
          const move = {
            ArrowLeft: [-step, 0],
            ArrowRight: [step, 0],
            ArrowUp: [0, -step],
            ArrowDown: [0, step],
          }[e.key];
          if (move) {
            e.preventDefault();
            e.stopPropagation();
            onChange({ x: comment.x + move[0], y: comment.y + move[1] });
          } else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onChange({ open: true });
          }
        }}
      >
        {initials}
      </button>
    );
  return (
    <div
      ref={ref}
      className={
        "ui-wf-comment absolute flex flex-col w-[240px] [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-overlay,_var(--ui-shell-card))] [box-shadow:var(--ui-shadow-popover,_var(--wf-float))] [translate:0_-28px] [animation:ui-wf-pop_180ms_var(--ui-shell-ease)_both]"
      }
      role="group"
      aria-label={`Comment by ${author}`}
      style={{ left: comment.x, top: comment.y }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        fold(true);
      }}
    >
      <div className={"ui-wf-comment__head flex items-center gap-0.5 h-9"}>
        <button
          type="button"
          className={"ui-wf-comment__who flex flex-1 items-center gap-2 min-w-0 h-7 text-left"}
          aria-expanded
          aria-label={`Collapse comment by ${author}`}
          onClick={() => fold(true)}
        >
          <span className="ui-wf-pin ui-wf-pin--small" aria-hidden="true">
            {initials}
          </span>
          <b title={author}>{author}</b>
          <small>now</small>
        </button>
        {comment.posted ? (
          <button
            type="button"
            className={"ui-wf-comment__act relative grid flex-none place-items-center w-7 h-7"}
            aria-label="Close comment"
            data-tip="Close"
            onClick={() => fold(true)}
          >
            <Icon icon={Cancel01Icon} size={14} />
          </button>
        ) : (
          <button
            type="button"
            className={"ui-wf-comment__act relative grid flex-none place-items-center w-7 h-7"}
            aria-label="Post comment"
            data-tip="Post"
            disabled={!comment.text.trim()}
            onClick={() => fold(true)}
          >
            <Icon icon={Tick02Icon} size={14} />
          </button>
        )}
      </div>
      <textarea
        value={comment.text}
        rows={3}
        aria-label="Comment"
        aria-description="Enter posts, Shift+Enter starts a new line"
        placeholder="Add a comment…"
        onChange={(e) => onChange({ text: e.target.value })}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
          e.preventDefault();
          if (comment.text.trim()) fold(true);
        }}
      />
      {comment.posted && (
        <div className={"ui-wf-comment__foot flex justify-end gap-1.5"}>
          <button
            type="button"
            className={
              "ui-wf-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_opacity_140ms_ease]"
            }
            onClick={onDelete}
          >
            Delete
          </button>
          <button
            type="button"
            className={
              "ui-wf-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_opacity_140ms_ease] ui-wf-btn--primary"
            }
            disabled={!comment.text.trim()}
            onClick={onResolve}
          >
            Resolve
          </button>
        </div>
      )}
    </div>
  );
}

function CanvasToolbar({
  tool,
  zoom,
  paletteOpen,
  running,
  disabled,
  onTool,
  onPalette,
  onFit,
  onZoom,
  onZoomReset,
  onRun,
}: {
  tool: Tool;
  zoom: number;
  paletteOpen: boolean;
  running: boolean;

  disabled?: boolean;
  onTool: (tool: Tool) => void;
  onPalette: () => void;
  onFit: () => void;
  onZoom: (factor: number) => void;
  onZoomReset: () => void;
  onRun: () => void;
}) {
  const btn = (
    label: string,
    icon: IconSvgElement,
    onClick: () => void,
    extra: { pressed?: boolean; key?: string; className?: string } = {},
  ) => (
    <button
      type="button"
      className={[
        "ui-wf-tb__btn relative grid place-items-center w-7 h-7 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]",
        extra.className,
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label={label}
      aria-pressed={extra.pressed}
      aria-keyshortcuts={extra.key}
      data-tip={extra.key ? `${label}  ${extra.key}` : label}
      onClick={onClick}
    >
      <Icon icon={icon} size={16} />
    </button>
  );
  return (
    <div
      className={"ui-wf-tb absolute bottom-3.5 left-[50%] z-5 flex items-center gap-0.5 p-1"}
      role="toolbar"
      aria-label="Canvas"
    >
      {btn("Add node", PlusSignIcon, onPalette, {
        pressed: paletteOpen,
        className: "ui-wf-tb__add",
      })}
      <span className={"ui-wf-tb__sep w-[0.5px] h-4"} aria-hidden="true" />
      {btn("Select", Cursor01Icon, () => onTool("select"), {
        pressed: tool === "select",
        key: "V",
      })}
      {btn("Comment", Comment01Icon, () => onTool(tool === "comment" ? "select" : "comment"), {
        pressed: tool === "comment",
        key: "C",
        className: "ui-wf-tb__comment",
      })}
      <span className={"ui-wf-tb__sep w-[0.5px] h-4"} aria-hidden="true" />
      {btn("Fit to view", FitToScreenIcon, onFit, { key: "⇧1" })}
      {btn("Zoom out", MinusSignIcon, () => onZoom(1 / 1.2), { key: "-" })}
      <button
        type="button"
        className={"ui-wf-tb__zoom relative w-11 h-7 text-[12px] tabular-nums"}
        aria-label={`Zoom ${Math.round(zoom * 100)}%, reset to 100%`}
        data-tip="Reset to 100%"
        onClick={onZoomReset}
      >
        {Math.round(zoom * 100)}%
      </button>
      {btn("Zoom in", PlusSignIcon, () => onZoom(1.2), { key: "+" })}
      <span className={"ui-wf-tb__sep w-[0.5px] h-4"} aria-hidden="true" />
      <button
        type="button"
        className={
          "ui-wf-tb__btn relative grid place-items-center w-7 h-7 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-wf-tb__run"
        }
        aria-label={running ? "Running…" : "Run workflow"}
        data-tip={running ? "Running…" : "Run test"}
        disabled={disabled}
        onClick={onRun}
      >
        {running ? <Spin /> : <Icon icon={PlayIcon} size={14} stroke={2.2} />}
      </button>
    </div>
  );
}

const tabIcons: Record<RunTab, IconSvgElement> = {
  Payload: CodeIcon,
  Triggers: FlashIcon,
  Errors: Alert02Icon,
  Timeline: Clock01Icon,
  Runs: PlayCircleIcon,
};
const runTabs: RunTab[] = ["Payload", "Triggers", "Errors", "Timeline", "Runs"];

function RunPanel({
  open,
  height,
  maxHeight,
  tab,
  runs,
  nodes,
  errors,
  announce,
  onTab,
  onResize,
  onResizing,
  onClose,
  onRun,
  onPick,
  onOpenSettings,
}: {
  open: boolean;
  height: number;
  maxHeight: number;
  tab: RunTab;
  runs: Run[];
  nodes: WfNode[];
  errors: WfNode[];

  announce: string;
  onTab: (tab: RunTab) => void;
  onResize: (height: number) => void;
  onResizing: (on: boolean) => void;
  onClose: () => void;
  onRun: () => void;
  onPick: (id: string) => void;
  onOpenSettings: (id: string) => void;
}) {
  const [folded, setFolded] = useState<number[]>([]);
  const drag = useRef<{ y: number; h: number; s: number } | null>(null);
  const run = runs[0];
  const busy = !!run && run.at < run.steps.length;

  const runErrors = run ? run.steps.slice(0, run.at).filter((s) => s.error) : [];
  const errorCount = errors.length + runErrors.length;
  const min = 160;
  const max = Math.max(min, maxHeight);
  const triggers = nodes.filter((n) => typeOf(n).kind === "trigger");

  const stepRow = (r: Run, s: Step, i: number) => {
    const state = i < r.at ? (s.error ? "failed" : "done") : "running";
    return (
      <li key={`${r.id}-${s.node}`} className={"ui-wf-step"} data-state={state}>
        <button
          type="button"
          className={"ui-wf-step__row"}
          aria-label={`${s.title}, ${kindLabel[s.kind]}, step ${i + 1} of ${r.steps.length}, ${state === "running" ? "running" : state === "failed" ? `failed after ${ms(s.ms)}` : `done in ${ms(s.ms)}, ${credits(s.credits)}`}`}
          onClick={() => onPick(s.node)}
        >
          <span className={"ui-wf-step__mark grid place-items-center w-4 h-4"}>
            {state === "done" ? <Done /> : state === "failed" ? <Failed /> : <Spin />}
          </span>
          <span
            className={"ui-wf-step__name min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"}
            title={s.title}
            dir="auto"
          >
            {s.title}
          </span>
          <KindBadge kind={s.kind} />
          <span className={"ui-wf-count flex-none text-[11px] leading-4 tabular-nums"}>
            {i + 1}/{r.steps.length}
          </span>
          <span
            className={"ui-wf-step__time text-[12px] text-right tabular-nums whitespace-nowrap"}
          >
            {state === "running" ? "Running…" : ms(s.ms)}
          </span>
          <span
            className={
              "ui-wf-step__cost overflow-hidden text-[12px] text-right tabular-nums whitespace-nowrap text-ellipsis"
            }
            title={state === "running" ? undefined : `${credits(s.credits)} ${dollars(s.credits)}`}
          >
            {state === "running" ? "" : credits(s.credits)}
          </span>
        </button>
        {state === "failed" && (
          <p className={"ui-wf-step__error text-[12px] leading-4"} title={s.error} dir="auto">
            {s.error}
          </p>
        )}
      </li>
    );
  };

  const totals = (r: Run) => {
    const done = r.steps.slice(0, r.at);
    return {
      ms: done.reduce((n, s) => n + s.ms, 0),
      credits: done.reduce((n, s) => n + s.credits, 0),
    };
  };

  const body = () => {
    if (tab === "Payload")
      return (
        <div className={"ui-wf-run__pad"}>
          <span className={"ui-wf-label block text-[10px] uppercase"}>Test payload</span>
          <pre
            className={
              "ui-wf-code m-0 text-[11.5px] leading-[18px] whitespace-pre-wrap select-text"
            }
          >
            {JSON.stringify(testPayload, null, 2)}
          </pre>
        </div>
      );
    if (tab === "Triggers")
      return triggers.length ? (
        <ul className={"ui-wf-list m-0 p-0 list-none"}>
          {triggers.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                className={
                  "ui-wf-list__row [grid-template-columns:16px_minmax(0,_max-content)_minmax(0,_1fr)_auto]"
                }
                onClick={() => onOpenSettings(n.id)}
              >
                <Icon icon={typeOf(n).icon} size={15} />
                <span
                  className={
                    "ui-wf-step__name min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                  }
                  title={n.title}
                >
                  {n.title || typeOf(n).label}
                </span>
                <span
                  className={
                    "ui-wf-list__meta min-w-0 overflow-hidden text-[12px] whitespace-nowrap text-ellipsis"
                  }
                >
                  {n.config?.source ?? "No source"}
                </span>
                <span
                  className={"ui-wf-tag text-[11px] leading-4 whitespace-nowrap"}
                  data-tone={
                    configured(n) ? (n.config?.active === false ? undefined : "ok") : "warn"
                  }
                >
                  {configured(n)
                    ? n.config?.active === false
                      ? "Paused"
                      : "Active"
                    : "Not configured"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          bare
          title="No triggers"
          text="A workflow starts with a trigger – add one from the palette."
        />
      );
    if (tab === "Errors")
      return errorCount ? (
        <ul className={"ui-wf-list m-0 p-0 list-none"}>
          {runErrors.map((s) => (
            <li key={`run-${s.node}`}>
              <button
                type="button"
                className={
                  "ui-wf-list__row [grid-template-columns:16px_minmax(0,_max-content)_minmax(0,_1fr)_auto] ui-wf-list__row--error"
                }
                onClick={() => onOpenSettings(s.node)}
              >
                <Icon icon={Alert02Icon} size={15} />
                <span
                  className={
                    "ui-wf-step__name min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                  }
                  title={s.title}
                  dir="auto"
                >
                  {s.title}
                </span>
                <span
                  className={
                    "ui-wf-list__meta min-w-0 overflow-hidden text-[12px] whitespace-nowrap text-ellipsis"
                  }
                  title={s.error}
                  dir="auto"
                >
                  {s.error}
                </span>
                <span
                  className={"ui-wf-tag text-[11px] leading-4 whitespace-nowrap"}
                  data-tone="warn"
                >
                  Failed
                </span>
              </button>
            </li>
          ))}
          {errors.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                className={
                  "ui-wf-list__row [grid-template-columns:16px_minmax(0,_max-content)_minmax(0,_1fr)_auto]"
                }
                onClick={() => onOpenSettings(n.id)}
              >
                <Icon icon={Alert02Icon} size={15} />
                <span
                  className={
                    "ui-wf-step__name min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                  }
                  title={n.title}
                >
                  {n.title || typeOf(n).label}
                </span>
                <span
                  className={
                    "ui-wf-list__meta min-w-0 overflow-hidden text-[12px] whitespace-nowrap text-ellipsis"
                  }
                >
                  Has no source yet – runs skip it
                </span>
                <span
                  className={"ui-wf-tag text-[11px] leading-4 whitespace-nowrap"}
                  data-tone="warn"
                >
                  Not configured
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          bare
          title="No errors"
          text="Every node is set up – the last run went through cleanly."
        />
      );
    if (tab === "Timeline") {
      if (!run?.steps.length)
        return (
          <EmptyState
            bare
            title="No timeline yet"
            text="Run the workflow to see how long each step takes."
          />
        );
      const total = run.steps.reduce((n, s) => n + s.ms, 0) || 1;
      let offset = 0;
      return (
        <ul className={"ui-wf-timeline grid gap-0.5 m-0 p-0 list-none"}>
          {run.steps.map((s, i) => {
            const left = (offset / total) * 100;
            offset += s.ms;
            return (
              <li
                key={s.node}
                data-state={i < run.at ? "done" : i === run.at ? "running" : "waiting"}
              >
                <span
                  className={
                    "ui-wf-step__name min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                  }
                  title={s.title}
                >
                  {s.title}
                </span>
                <span className={"ui-wf-timeline__track relative h-2 rounded-[4px]"}>
                  <i style={{ left: `${left}%`, width: `max(3px, ${(s.ms / total) * 100}%)` }} />
                </span>
                <span
                  className={
                    "ui-wf-step__time text-[12px] text-right tabular-nums whitespace-nowrap"
                  }
                >
                  {i < run.at ? ms(s.ms) : ""}
                </span>
              </li>
            );
          })}
        </ul>
      );
    }
    if (!runs.length)
      return (
        <EmptyState
          bare
          title="No runs yet"
          text="Press Run to test the workflow with the sample payload."
        />
      );
    return (
      <div className="ui-wf-runs">
        {runs.map((r, ri) => {
          const t = totals(r);
          const going = r.at < r.steps.length;
          const isFolded = ri === 0 ? folded.includes(r.id) : !folded.includes(-r.id);
          return (
            <section key={r.id} className="ui-wf-runs__run">
              <button
                type="button"
                className={"ui-wf-runs__head"}
                aria-expanded={!isFolded}
                onClick={() =>
                  setFolded((f) =>
                    ri === 0
                      ? f.includes(r.id)
                        ? f.filter((x) => x !== r.id)
                        : [...f, r.id]
                      : f.includes(-r.id)
                        ? f.filter((x) => x !== -r.id)
                        : [...f, -r.id],
                  )
                }
              >
                <span className={"ui-wf-step__mark grid place-items-center w-4 h-4"}>
                  {going ? (
                    <Spin />
                  ) : r.steps[r.steps.length - 1]?.error ? (
                    <Failed />
                  ) : r.steps.length ? (
                    <Done />
                  ) : (
                    <Icon icon={Alert02Icon} size={14} />
                  )}
                </span>
                <Icon icon={ArrowRight01Icon} size={12} />
                <b>Test run</b>
                <span className={"ui-wf-runs__id tabular-nums"}>#{r.id}</span>
                <span
                  className={
                    "ui-wf-list__meta min-w-0 overflow-hidden text-[12px] whitespace-nowrap text-ellipsis"
                  }
                >
                  {r.started}
                </span>
                <span
                  className={
                    "ui-wf-step__time text-[12px] text-right tabular-nums whitespace-nowrap"
                  }
                >
                  {r.steps.length ? ms(t.ms) : ""}
                </span>
                <span
                  className={
                    "ui-wf-step__cost overflow-hidden text-[12px] text-right tabular-nums whitespace-nowrap text-ellipsis"
                  }
                  title={dollars(t.credits)}
                >
                  {r.steps.length ? credits(t.credits) : "No trigger to start from"}
                </span>
              </button>
              {!isFolded && r.steps.length > 0 && (
                <ol className={"ui-wf-steps m-0 list-none"}>
                  {r.steps
                    .slice(0, Math.min(r.at + 1, r.steps.length))
                    .map((s, i) => stepRow(r, s, i))}
                </ol>
              )}
            </section>
          );
        })}
      </div>
    );
  };

  return (
    <section
      className={
        "ui-wf-run relative flex h-0 overflow-hidden [background:var(--ui-shell-panel)] [box-shadow:inset_0_0.5px_0_var(--ui-shell-line-strong)] opacity-0 [transition:height_340ms_var(--ui-shell-ease),_opacity_240ms_ease]"
      }
      data-open={open || undefined}
      aria-label="Run"
      inert={!open}
      aria-hidden={!open || undefined}
    >
      <div
        className={"ui-wf-run__grip absolute top-0 left-0 right-0 z-2 h-1.5"}
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize run panel"
        aria-valuenow={Math.round(height)}
        aria-valuemin={min}
        aria-valuemax={Math.round(max)}
        tabIndex={0}
        onPointerDown={(e) => {
          const el = e.currentTarget;
          el.setPointerCapture(e.pointerId);
          drag.current = {
            y: e.clientY,
            h: height,
            s: el.getBoundingClientRect().width / el.offsetWidth || 1,
          };
          onResizing(true);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d) onResize(clamp(d.h - (e.clientY - d.y) / d.s, min, max));
        }}
        onPointerUp={() => {
          drag.current = null;
          onResizing(false);
        }}
        onPointerCancel={() => {
          drag.current = null;
          onResizing(false);
        }}
        onDoubleClick={() => onResize(280)}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 64 : 16;
          if (e.key === "ArrowUp") onResize(clamp(height + step, min, max));
          else if (e.key === "ArrowDown") onResize(clamp(height - step, min, max));
          else if (e.key === "Home") onResize(min);
          else if (e.key === "End") onResize(max);
          else return;
          e.preventDefault();
        }}
      />
      <header className={"ui-wf-run__head flex flex-none items-center justify-between gap-2 h-11"}>
        <div
          className={"ui-wf-tabs flex gap-0.5 min-w-0 overflow-x-auto"}
          role="tablist"
          aria-label="Run details"
          onKeyDown={(e) => rove(e, runTabs, tab, onTab)}
        >
          {runTabs.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              id={`ui-wf-tab-${t}`}
              aria-selected={tab === t}
              aria-controls="ui-wf-run-body"
              tabIndex={tab === t ? 0 : -1}
              onClick={() => onTab(t)}
            >
              <Icon icon={tabIcons[t]} size={14} />
              <span>{t}</span>
              {t === "Errors" && errorCount > 0 && (
                <span className={"ui-wf-tabs__count min-w-4 text-[11px] leading-4 text-center"}>
                  {number0.format(errorCount)}
                </span>
              )}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={"ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px]"}
          aria-label="Close run panel"
          onClick={onClose}
        >
          <Icon icon={Cancel01Icon} size={15} />
        </button>
      </header>
      <div
        className={"ui-wf-run__body flex-1 min-h-0 overflow-y-auto"}
        id="ui-wf-run-body"
        role="tabpanel"
        aria-labelledby={`ui-wf-tab-${tab}`}
      >
        {body()}
      </div>
      <span
        className={
          "ui-wf-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
        }
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {announce}
      </span>
      <footer className={"ui-wf-run__foot flex flex-none justify-center p-2"}>
        <button
          type="button"
          className={
            "ui-wf-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_opacity_140ms_ease]"
          }
          disabled={busy}
          onClick={onRun}
        >
          {busy ? <Spin /> : <Icon icon={ArrowRight01Icon} size={14} />}
          {busy ? "Running…" : runs.length ? "Run again" : "Start test run"}
        </button>
      </footer>
    </section>
  );
}

function SelectField({
  label,
  value,
  items,
}: {
  label: string;
  value?: string;
  items: MenuItem[];
}) {
  return (
    <div className={"ui-wf-field flex flex-col gap-1.5 min-w-0"}>
      <span className="ui-wf-field__label">{label}</span>
      <Select
        className={"ui-wf-pick min-w-0"}
        aria-label={label}
        value={value ?? null}
        options={items.map((it) => ({
          value: it.label,
          label: it.label,
          description: it.description,
          icon: it.logo ?? (it.icon ? <Icon icon={it.icon} size={16} /> : undefined),
        }))}
        onChange={(v) => items.find((it) => it.label === v)?.onSelect?.()}
      />
    </div>
  );
}

const Switch = ({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) => (
  <LibrarySwitch
    className={"ui-wf-switch self-start"}
    size="sm"
    label={label}
    checked={checked}
    onChange={(e) => onChange(e.target.checked)}
  />
);

function NodeSettings({
  node,
  sheet,
  panelRef,
  nodes,
  edges,
  onConnect,
  onDisconnect,
  onChange,
  onConfig,
  onRemove,
  onClose,
}: {
  node: WfNode;
  sheet: boolean;
  panelRef: RefObject<HTMLElement | null>;

  nodes: WfNode[];
  edges: WfEdge[];
  onConnect: (port: string, to: string) => void;
  onDisconnect: (edge: string) => void;
  onChange: (change: Partial<WfNode>) => void;
  onConfig: (change: Partial<WfConfig>) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const t = typeOf(node);
  const c = node.config ?? {};
  const ok = configured(node);
  const exts = c.exts ?? [];
  const mode = c.fileMode ?? "all";

  const schema = JSON.stringify(
    {
      [slug(node.title || t.label)]: {
        type: t.type === "upload" ? "document_upload" : t.type,
        executed_at: "2026-11-05T09:41:12.084Z",
        node_id: `${node.id}-4f7a-97d3-7fd05d7ea6b6`,
        ...(t.type === "upload"
          ? { file: { name: "contract.pdf", extension: ".pdf", size: 184_320 } }
          : {}),
        ...(t.type === "signup" ? { user: testPayload.user } : {}),
        ...(t.kind === "agent" ? { segment: "Mid-market", confidence: 0.92 } : {}),
        ...(t.type === "http"
          ? { status: 200, company: { name: "Brightline", employees: 140 } }
          : {}),
        ...(t.type === "branch" ? { matched: "yes" } : {}),
        ...(t.type === "database" ? { record_id: "cus_31a9" } : {}),
        ...(t.type === "notify" ? { delivered: true } : {}),
      },
    },
    null,
    2,
  );

  const text = (
    label: string,
    value: string,
    set: (v: string) => void,
    opts: { placeholder?: string; mono?: boolean; area?: boolean } = {},
  ) => (
    <label className={"ui-wf-field flex flex-col gap-1.5 min-w-0"}>
      <span className="ui-wf-field__label">{label}</span>
      {opts.area ? (
        <TextArea
          className={"ui-wf-text min-w-0"}
          inputClassName={opts.mono ? "ui-wf-mono" : undefined}
          minRows={4}
          maxRows={12}
          value={value}
          placeholder={opts.placeholder}
          onChange={(e) => set(e.target.value)}
        />
      ) : (
        <TextField
          className={"ui-wf-text min-w-0"}
          inputClassName={opts.mono ? "ui-wf-mono" : undefined}
          value={value}
          placeholder={opts.placeholder}
          onChange={(e) => set(e.target.value)}
        />
      )}
    </label>
  );

  return (
    <aside
      ref={panelRef}
      className={"ui-wf-set absolute top-2.5 right-2.5 z-7 flex flex-col w-[320px] outline-none"}
      data-sheet={sheet || undefined}
      tabIndex={-1}
      aria-labelledby="ui-wf-set-title"
      role={sheet ? "dialog" : "region"}
      aria-modal={sheet || undefined}
      onKeyDown={sheet ? trapTab : undefined}
    >
      <header className={"ui-wf-set__head flex flex-none items-center gap-0.5 h-[52px]"}>
        <span
          className={"ui-wf-node__tile grid flex-none place-items-center w-6 h-6 rounded-[7px]"}
          data-tone={t.kind === "trigger" ? (ok ? "set" : "warn") : undefined}
          aria-hidden="true"
        >
          <Icon icon={t.icon} size={15} />
        </span>
        <span className={"ui-wf-set__title grid flex-1 min-w-0"}>
          <b id="ui-wf-set-title" title={node.title || t.label}>
            {node.title || t.label}
          </b>
          <small>
            {kindLabel[t.kind]} · {t.label}
          </small>
        </span>
        <button
          type="button"
          className={"ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px]"}
          aria-label={`Remove ${node.title || t.label}`}
          onClick={onRemove}
        >
          <Icon icon={Delete02Icon} size={15} />
        </button>
        <button
          type="button"
          className={"ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px]"}
          aria-label="Close settings"
          onClick={onClose}
        >
          <Icon icon={Cancel01Icon} size={15} />
        </button>
      </header>

      <div className={"ui-wf-set__body flex gap-4 min-h-0 overflow-y-auto"}>
        {t.kind === "trigger" && (
          <>
            {!ok && (
              <p className={"ui-wf-note flex gap-2 m-0 rounded-[8px] text-[12px] leading-4"}>
                <Icon icon={Alert02Icon} size={14} />
                Choose where events come from – until then, runs skip this trigger.
              </p>
            )}
            <SelectField
              label="Trigger source"
              value={c.source}
              items={sources.map((s) => ({
                label: s.label,
                icon: s.icon,
                checked: s.label === c.source,
                onSelect: () => onConfig({ source: s.label }),
              }))}
            />
            {t.type === "upload" && (
              <div className={"ui-wf-field flex flex-col gap-1.5 min-w-0"}>
                <span className="ui-wf-field__label" id="ui-wf-ext-label">
                  File extensions
                </span>
                <div
                  className={"ui-wf-radios flex flex-col gap-0.5"}
                  role="radiogroup"
                  aria-labelledby="ui-wf-ext-label"
                  onKeyDown={(e) =>
                    rove(e, ["all", "specific"] as const, mode, (v) => onConfig({ fileMode: v }))
                  }
                >
                  {(
                    [
                      ["all", "All file types"],
                      ["specific", "Specific file types"],
                    ] as const
                  ).map(([v, l]) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={mode === v}
                      tabIndex={mode === v ? 0 : -1}
                      onClick={() => onConfig({ fileMode: v })}
                    >
                      <span
                        className={"ui-wf-radio w-3.5 h-3.5 rounded-[50%]"}
                        aria-hidden="true"
                      />
                      {l}
                    </button>
                  ))}
                </div>
                <div
                  className={"ui-wf-chips flex flex-wrap gap-1"}
                  data-off={mode === "all" || undefined}
                  role="group"
                  aria-label="File types"
                >
                  {extensions.map((x) => {
                    const on = exts.includes(x);
                    return (
                      <FileChip
                        key={x}
                        name={x}
                        picked={on}
                        disabled={mode === "all"}
                        onToggle={() =>
                          onConfig({ exts: on ? exts.filter((e) => e !== x) : [...exts, x] })
                        }
                      />
                    );
                  })}
                </div>
              </div>
            )}
            <div className={"ui-wf-group flex flex-col gap-2.5 pt-3.5"}>
              <span className={"ui-wf-label block text-[10px] uppercase"}>Options</span>
              <Switch
                label="Trigger active"
                checked={c.active !== false}
                onChange={(on) => onConfig({ active: on })}
              />
              {text("Display name", node.title, (v) => onChange({ title: v }), {
                placeholder: t.label,
              })}
            </div>
          </>
        )}

        {t.kind === "agent" && (
          <>
            <SelectField
              label="Model"
              value={c.model ?? "Auto"}
              items={models.map((m) => ({
                label: m.label,
                description: m.description,
                icon: m.icon,
                checked: m.label === (c.model ?? "Auto"),
                onSelect: () => onConfig({ model: m.label }),
              }))}
            />
            {text("Instructions", c.instructions ?? "", (v) => onConfig({ instructions: v }), {
              area: true,
              placeholder: "What should the agent do with the run's data?",
            })}
            <div className={"ui-wf-field flex flex-col gap-1.5 min-w-0"}>
              <span className="ui-wf-field__label">Tools</span>
              <div className={"ui-wf-chips flex flex-wrap gap-1"} role="group" aria-label="Tools">
                {agentTools.map((x) => {
                  const on = (c.tools ?? []).includes(x);
                  return (
                    <button
                      key={x}
                      type="button"
                      className={"ui-wf-chip inline-flex items-center gap-1 h-6 text-[12px]"}
                      aria-pressed={on}
                      onClick={() =>
                        onConfig({
                          tools: on
                            ? (c.tools ?? []).filter((e) => e !== x)
                            : [...(c.tools ?? []), x],
                        })
                      }
                    >
                      {x}
                      {on && <Icon icon={Cancel01Icon} size={10} stroke={2.2} />}
                    </button>
                  );
                })}
              </div>
            </div>
            {text("Display name", node.title, (v) => onChange({ title: v }), {
              placeholder: t.label,
            })}
          </>
        )}

        {t.type === "http" && (
          <>
            <div className={"ui-wf-row grid gap-2"}>
              <SelectField
                label="Method"
                value={c.method ?? "GET"}
                items={methods.map((m) => ({
                  label: m,
                  icon: Globe02Icon,
                  checked: m === (c.method ?? "GET"),
                  onSelect: () => onConfig({ method: m }),
                }))}
              />
              {text("URL", c.url ?? "", (v) => onConfig({ url: v }), {
                mono: true,
                placeholder: "https://…",
              })}
            </div>
            {text("Display name", node.title, (v) => onChange({ title: v }), {
              placeholder: t.label,
            })}
          </>
        )}

        {t.type === "branch" && (
          <>
            <div className={"ui-wf-field flex flex-col gap-1.5 min-w-0"}>
              <span className="ui-wf-field__label">Go to Yes when</span>
              {(c.conditions ?? []).map((cond, i) => (
                <div key={i} className={"ui-wf-cond grid items-center gap-1.5"}>
                  <TextField
                    className={"ui-wf-text min-w-0"}
                    inputClassName="ui-wf-mono"
                    aria-label={`Condition ${i + 1} field`}
                    value={cond.field}
                    onChange={(e) =>
                      onConfig({
                        conditions: (c.conditions ?? []).map((x, j) =>
                          j === i ? { ...x, field: e.target.value } : x,
                        ),
                      })
                    }
                  />
                  <Select
                    className={"ui-wf-pick min-w-0"}
                    aria-label={`Condition ${i + 1} operator`}
                    value={cond.op}
                    options={(
                      [
                        ["equals", "equals", Tick02Icon],
                        ["not", "is not", Cancel01Icon],
                        ["contains", "contains", Search01Icon],
                      ] as const
                    ).map(([v, l, icon]) => ({
                      value: v,
                      label: l,
                      icon: <Icon icon={icon} size={16} />,
                    }))}
                    onChange={(v) =>
                      onConfig({
                        conditions: (c.conditions ?? []).map((x, j) =>
                          j === i ? { ...x, op: v as typeof cond.op } : x,
                        ),
                      })
                    }
                  />
                  <TextField
                    className={"ui-wf-text min-w-0"}
                    aria-label={`Condition ${i + 1} value`}
                    placeholder="Value"
                    value={cond.value}
                    onChange={(e) =>
                      onConfig({
                        conditions: (c.conditions ?? []).map((x, j) =>
                          j === i ? { ...x, value: e.target.value } : x,
                        ),
                      })
                    }
                  />
                  <button
                    type="button"
                    className={"ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px]"}
                    aria-label={`Remove condition ${i + 1}`}
                    disabled={(c.conditions ?? []).length < 2}
                    onClick={() =>
                      onConfig({ conditions: (c.conditions ?? []).filter((_, j) => j !== i) })
                    }
                  >
                    <Icon icon={Cancel01Icon} size={13} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className={
                  "ui-wf-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_opacity_140ms_ease] ui-wf-btn--quiet"
                }
                onClick={() =>
                  onConfig({
                    conditions: [
                      ...(c.conditions ?? []),
                      { field: "customer.seats", op: "equals", value: "" },
                    ],
                  })
                }
              >
                <Icon icon={PlusSignIcon} size={13} />
                Add condition
              </button>
            </div>
            {text("Display name", node.title, (v) => onChange({ title: v }), {
              placeholder: t.label,
            })}
          </>
        )}

        {t.type === "database" && (
          <>
            <SelectField
              label="Table"
              value={c.table}
              items={["Customers", "Companies", "Signups"].map((x) => ({
                label: x,
                icon: Table01Icon,
                checked: x === c.table,
                onSelect: () => onConfig({ table: x }),
              }))}
            />
            <SelectField
              label="Operation"
              value={c.operation ?? "Insert"}
              items={(
                [
                  ["Insert", PlusSignIcon],
                  ["Update", ArrowRight01Icon],
                  ["Upsert", DatabaseIcon],
                ] as const
              ).map(([x, icon]) => ({
                label: x,
                icon,
                checked: x === (c.operation ?? "Insert"),
                onSelect: () => onConfig({ operation: x }),
              }))}
            />
            {text("Display name", node.title, (v) => onChange({ title: v }), {
              placeholder: t.label,
            })}
          </>
        )}

        {(t.type === "notify" || t.type === "email") && (
          <>
            {text(
              t.type === "email" ? "To" : "Channel",
              c.channel ?? "",
              (v) => onConfig({ channel: v }),
              { mono: true, placeholder: t.type === "email" ? "team@northwind.dev" : "#channel" },
            )}
            {text("Message", c.message ?? "", (v) => onConfig({ message: v }), {
              area: true,
              placeholder: "Use {{fields}} from the run",
            })}
            {text("Display name", node.title, (v) => onChange({ title: v }), {
              placeholder: t.label,
            })}
          </>
        )}

        {t.kind !== "trigger" &&
          t.kind !== "agent" &&
          !["http", "branch", "database", "notify", "email"].includes(t.type) && (
            <>
              <p className={"ui-wf-set__about m-0 text-[13px] leading-5"}>{t.description}</p>
              {text("Display name", node.title, (v) => onChange({ title: v }), {
                placeholder: t.label,
              })}
            </>
          )}

        {outPorts(node).length > 0 && (
          <div className={"ui-wf-group flex flex-col gap-2.5 pt-3.5"}>
            <span className={"ui-wf-label block text-[10px] uppercase"}>Connections</span>
            {outPorts(node).map((p) => {
              const out = edges.filter((e) => e.from === node.id && e.port === p.id);
              const free = nodes.filter(
                (n) => n.id !== node.id && hasInput(n) && !out.some((e) => e.to === n.id),
              );
              return (
                <div key={p.id} className={"ui-wf-conns flex flex-col gap-1"}>
                  {p.label && <span className="ui-wf-field__label">{p.label}</span>}
                  {out.map((e) => {
                    const to = nodes.find((n) => n.id === e.to);
                    if (!to) return null;
                    return (
                      <span
                        key={e.id}
                        className={"ui-wf-conn flex items-center gap-2 h-8 text-[13px]"}
                      >
                        <Icon icon={typeOf(to).icon} size={14} />
                        <span title={to.title || typeOf(to).label}>
                          {to.title || typeOf(to).label}
                        </span>
                        <button
                          type="button"
                          className={"ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px]"}
                          aria-label={`Disconnect ${to.title || typeOf(to).label}`}
                          onClick={() => onDisconnect(e.id)}
                        >
                          <Icon icon={Cancel01Icon} size={13} />
                        </button>
                      </span>
                    );
                  })}
                  <Dropdown
                    className={"ui-wf-select flex min-w-0"}
                    title={free.length ? "Connect to" : undefined}
                    items={
                      free.length
                        ? free.map((n) => ({
                            label: n.title || typeOf(n).label,
                            description: kindLabel[typeOf(n).kind],
                            icon: typeOf(n).icon,
                            onSelect: () => onConnect(p.id, n.id),
                          }))
                        : [{ label: "No other node can take it", icon: Alert02Icon }]
                    }
                    trigger={({ open, toggle }) => (
                      <button
                        type="button"
                        className={
                          "ui-wf-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_opacity_140ms_ease] ui-wf-btn--quiet"
                        }
                        aria-haspopup="menu"
                        aria-expanded={open}
                        onClick={toggle}
                      >
                        <Icon icon={Link01Icon} size={13} />
                        Connect to…
                      </button>
                    )}
                  />
                </div>
              );
            })}
          </div>
        )}

        <div className={"ui-wf-field flex flex-col gap-1.5 min-w-0"}>
          <span className="ui-wf-field__label">
            Output schema <small>Example data</small>
          </span>
          <pre
            className={
              "ui-wf-code m-0 text-[11.5px] leading-[18px] whitespace-pre-wrap select-text"
            }
            tabIndex={0}
            aria-label="Output schema, example data"
          >
            {schema}
          </pre>
        </div>
      </div>
    </aside>
  );
}
