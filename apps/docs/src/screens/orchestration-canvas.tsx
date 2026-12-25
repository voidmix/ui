"use client";

import {
  clamp,
  useCanvasWheel,
  type View,
  gridStep,
  typing,
  trapTab,
  roveRows,
} from "./internal/canvas";
import { took, tokens } from "./internal/format";
import "./orchestration-canvas.css";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "@voidmix/ui/lib/use-isomorphic-layout-effect";
import Alert02Icon from "@hugeicons/core-free-icons/Alert02Icon";
import Analytics01Icon from "@hugeicons/core-free-icons/Analytics01Icon";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Book02Icon from "@hugeicons/core-free-icons/Book02Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import CheckListIcon from "@hugeicons/core-free-icons/CheckListIcon";
import Clock01Icon from "@hugeicons/core-free-icons/Clock01Icon";
import Coins01Icon from "@hugeicons/core-free-icons/Coins01Icon";
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import DashboardSquare02Icon from "@hugeicons/core-free-icons/DashboardSquare02Icon";
import DatabaseIcon from "@hugeicons/core-free-icons/DatabaseIcon";
import Download01Icon from "@hugeicons/core-free-icons/Download01Icon";
import File01Icon from "@hugeicons/core-free-icons/File01Icon";
import FitToScreenIcon from "@hugeicons/core-free-icons/FitToScreenIcon";
import GitCompareIcon from "@hugeicons/core-free-icons/GitCompareIcon";
import Layers01Icon from "@hugeicons/core-free-icons/Layers01Icon";
import Location01Icon from "@hugeicons/core-free-icons/Location01Icon";
import Message01Icon from "@hugeicons/core-free-icons/Message01Icon";
import MinusSignIcon from "@hugeicons/core-free-icons/MinusSignIcon";
import Note01Icon from "@hugeicons/core-free-icons/Note01Icon";
import PauseIcon from "@hugeicons/core-free-icons/PauseIcon";
import PlayCircleIcon from "@hugeicons/core-free-icons/PlayCircleIcon";
import PlayIcon from "@hugeicons/core-free-icons/PlayIcon";
import PlusSignIcon from "@hugeicons/core-free-icons/PlusSignIcon";
import RepeatIcon from "@hugeicons/core-free-icons/RepeatIcon";
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon";
import SparklesIcon from "@hugeicons/core-free-icons/SparklesIcon";
import StopIcon from "@hugeicons/core-free-icons/StopIcon";
import Task01Icon from "@hugeicons/core-free-icons/Task01Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import UserMultiple02Icon from "@hugeicons/core-free-icons/UserMultiple02Icon";
import WorkflowSquare01Icon from "@hugeicons/core-free-icons/WorkflowSquare01Icon";
import type { IconSvgElement } from "@hugeicons/react";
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
import { ContextMap, type ContextBlock } from "@voidmix/ui/components/context-map";
import {
  formatDollars,
  readyRefundTotal,
  refundBatch,
  refundEvents,
  refundRequests,
} from "./internal/refund-review";
import { readReducedMotion as reducedMotion } from "../../../../packages/ui/src/internal/reduced-motion";

export type AoStatus = "queued" | "running" | "waiting" | "done" | "failed" | "stopped";

export type AoMaker = "anthropic" | "openai" | "google" | "other";

export type AoTool = { id: string; label: string; icon: IconSvgElement };

export type AoTaskRow = {
  task: string;

  tool?: string;
  result: string;
  tokens: number;

  ms: number;

  status?: "done" | "running" | "failed";
};
export type AoAgent = {
  id: string;

  parent?: string;
  name: string;

  role: string;

  task: string;
  model: string;
  maker?: AoMaker;

  mark?: ReactNode;

  tools?: string[];
  status: AoStatus;

  start?: number;
  end?: number;
  tokensIn?: number;
  tokensOut?: number;

  tokensCached?: number;

  cost?: number;

  rate?: { tokens: number; cost: number };

  ask?: string;

  error?: string;

  retryOf?: string;
  tasks?: AoTaskRow[];

  context?: { blocks: ContextBlock[]; limit: number };
};
export type AoSpanKind = "agent" | "llm" | "tool";

export type AoSpan = {
  id: string;
  agent: string;
  name: string;
  kind: AoSpanKind;
  start: number;
  end?: number;
  status: "running" | "waiting" | "done" | "failed";
  detail?: string;
};
export type AoEventType = "start" | "handoff" | "tool" | "approval" | "error" | "retry" | "done";

export type AoEvent = { id: string; at: number; agent: string; type: AoEventType; text: string };

const nav: ShellNavItem[] = [
  { label: "Orchestrations", icon: WorkflowSquare01Icon },
  { label: "Runs", icon: PlayCircleIcon, count: 3 },
  { label: "Agents", icon: UserMultiple02Icon },
  { label: "Traces", icon: Analytics01Icon },
  { label: "Datasets", icon: DatabaseIcon },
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

const sampleTools: AoTool[] = [
  { id: "payments", label: "Payment records", icon: DatabaseIcon },
  { id: "support", label: "Support cases", icon: Message01Icon },
  { id: "receipts", label: "Receipt archive", icon: File01Icon },
  { id: "policy", label: "Refund rules", icon: Book02Icon },
  { id: "review", label: "Review queue", icon: CheckListIcon },
  { id: "draft", label: "Refund draft", icon: Note01Icon },
];

const [, receiptRequest, exception] = refundRequests;
const sampleElapsed = 30_600;

const reviewTool: Record<string, string> = {
  Payments: "payments",
  Support: "support",
  "Evidence store": "receipts",
  "Refund policy": "policy",
  "Review queue": "review",
};

function refundTask(id: string): AoTaskRow {
  const event = refundEvents.find((entry) => entry.id === id)!;
  return {
    task: event.label,
    result: event.output ?? event.error ?? "",
    tool: event.app && reviewTool[event.app],
    tokens: event.tokens ? event.tokens.in + event.tokens.out : 0,
    ms: event.duration * 1000,
    status: event.failed ? "failed" : "done",
  };
}

const sampleAgents: AoAgent[] = [
  {
    id: "coordinator",
    name: refundBatch.lead,
    role: "Coordinator",
    task: "Prepare batch " + refundBatch.id + " for Finance",
    model: refundBatch.model,
    maker: "anthropic",
    tools: ["review", "draft"],
    status: "running",
    start: 0,
    tokensIn: 2180,
    tokensOut: 311,
    cost: 0.012,
    rate: { tokens: 18, cost: 0.0001 },
    tasks: [
      refundTask("intake"),
      {
        task: "Combine the check results",
        tool: "draft",
        result: "Charge and evidence checks complete. One exception remains in review.",
        tokens: 1750,
        ms: 780,
        status: "running",
      },
    ],
  },
  {
    id: "payments",
    parent: "coordinator",
    name: "Payment reviewer",
    role: "Reconciliation",
    task: "Match each request to a captured charge",
    model: "Haiku",
    maker: "anthropic",
    tools: ["payments"],
    status: "done",
    start: 4000,
    end: 15_200,
    tasks: [refundTask("charge-match")],
  },
  {
    id: "evidence",
    parent: "coordinator",
    name: "Evidence reviewer",
    role: "Attachments",
    task: "Collect the proof behind " + receiptRequest.id,
    model: "Haiku",
    maker: "anthropic",
    tools: ["support", "receipts"],
    status: "done",
    start: 4000,
    end: 24_400,
    tasks: [refundTask("evidence")],
  },
  {
    id: "expired-receipt",
    parent: "evidence",
    name: "Receipt lookup",
    role: "Original attempt",
    task: "Open the attachment on " + receiptRequest.id,
    model: "Haiku",
    maker: "anthropic",
    tools: ["receipts"],
    status: "failed",
    start: 12_000,
    end: 15_200,
    error: "The attachment link expired before the receipt could be retrieved.",
    tasks: [refundTask("receipt")],
  },
  {
    id: "replacement-receipt",
    parent: "evidence",
    name: "Order lookup",
    role: "Retry",
    task: "Retrieve the receipt by order reference",
    model: "Haiku",
    maker: "anthropic",
    tools: ["receipts"],
    status: "done",
    start: 16_500,
    end: 24_400,
    retryOf: "expired-receipt",
    tasks: [refundTask("receipt-retry")],
  },
  {
    id: "policy",
    parent: "coordinator",
    name: "Policy reviewer",
    role: "Exceptions",
    task: "Review the " + formatDollars(exception.amount) + " exception",
    model: refundBatch.model,
    maker: "anthropic",
    tools: ["policy", "review"],
    status: "waiting",
    start: 4300,
    tokensIn: 3250,
    tokensOut: 462,
    cost: 0.018,
    ask:
      "Assign " +
      exception.id +
      " to Finance for approval above the " +
      formatDollars(refundBatch.limit) +
      " threshold?",
    tasks: [refundTask("policy")],
  },
  {
    id: "finance",
    parent: "policy",
    name: "Finance handoff",
    role: "Review queue",
    task: "Route the held request with its evidence",
    model: "Haiku",
    maker: "anthropic",
    tools: ["review"],
    status: "queued",
  },
  {
    id: "draft",
    parent: "coordinator",
    name: "Draft preparer",
    role: "Review note",
    task: "Prepare the " + formatDollars(readyRefundTotal) + " draft",
    model: refundBatch.model,
    maker: "anthropic",
    tools: ["draft", "review"],
    status: "running",
    start: 24_400,
    tokensIn: 3612,
    tokensOut: 412,
    cost: 0.021,
    rate: { tokens: 225, cost: 0.0015 },
    tasks: [
      {
        ...refundTask("write"),
        tool: "draft",
        status: "running",
        result: "Combining the verified charges and replacing the missing receipt reference.",
      },
    ],
  },
];

const sampleEvents: AoEvent[] = [
  {
    id: "batch-open",
    at: 0,
    agent: "coordinator",
    type: "start",
    text: "Opened batch " + refundBatch.id + " for review",
  },
  {
    id: "assign-payments",
    at: 4000,
    agent: "payments",
    type: "handoff",
    text: "Received the three payment references",
  },
  {
    id: "assign-evidence",
    at: 4000,
    agent: "evidence",
    type: "handoff",
    text: "Received the delivery evidence and receipt references",
  },
  {
    id: "assign-policy",
    at: 4300,
    agent: "policy",
    type: "handoff",
    text: "Received the current refund thresholds",
  },
  {
    id: "receipt-open",
    at: 12_000,
    agent: "expired-receipt",
    type: "tool",
    text: "Opened the attachment link for " + receiptRequest.id,
  },
  {
    id: "receipt-expired",
    at: 15_200,
    agent: "expired-receipt",
    type: "error",
    text: "Receipt attachment link expired",
  },
  {
    id: "payments-clear",
    at: 15_200,
    agent: "payments",
    type: "done",
    text: "Three captured charges reconciled",
  },
  {
    id: "receipt-fallback",
    at: 16_500,
    agent: "replacement-receipt",
    type: "retry",
    text: "Looked up the receipt through the order record",
  },
  {
    id: "finance-gate",
    at: 17_500,
    agent: "policy",
    type: "approval",
    text: exception.id + " exceeds the Finance review threshold",
  },
  {
    id: "receipt-restored",
    at: 24_400,
    agent: "replacement-receipt",
    type: "done",
    text: "Replacement receipt matched the missing item",
  },
  {
    id: "draft-start",
    at: 24_400,
    agent: "draft",
    type: "handoff",
    text: "Received the verified charges and the held exception",
  },
];

const CARD_W = 240;

const CARD_H = 110;

const TAG_H = 26;

const INDENT = 28;
const COL_GAP = 20;
const ROW_GAP = 72;
const STACK = CARD_H + TAG_H + 14;
const R = 10;

type Pos = { x: number; y: number; depth: number };
type Link = { id: string; from: string; to: string; d: string; dot: [number, number] };

const layout = (agents: AoAgent[]) => {
  const pos = new Map<string, Pos>();
  const links: Link[] = [];
  const kids = (id: string) => agents.filter((a) => a.parent === id);
  const root = agents.find((a) => !a.parent || !agents.some((b) => b.id === a.parent));
  if (!root) return { pos, links, w: 0, h: 0 };
  const depthBelow = (id: string): number =>
    Math.max(0, ...kids(id).map((k) => depthBelow(k.id) + 1));
  const top = kids(root.id);
  const rowY = CARD_H + ROW_GAP;
  let x = 0;
  let bottom = CARD_H;
  const hang = (a: AoAgent, ax: number, ay: number, depth: number): number => {
    pos.set(a.id, { x: ax, y: ay, depth });
    let y = ay;
    for (const k of kids(a.id)) {
      y += STACK;
      const kx = ax + INDENT;
      const x1 = ax + 18;
      const y1 = ay + CARD_H;
      const y2 = y + 24;
      links.push({
        id: `${a.id}>${k.id}`,
        from: a.id,
        to: k.id,
        d: `M${x1} ${y1}V${y2 - R}Q${x1} ${y2} ${x1 + R} ${y2}H${kx}`,
        dot: [x1, y1],
      });
      y = hang(k, kx, y, depth + 1);
    }
    return y;
  };
  for (const c of top) {
    const end = hang(c, x, rowY, 1);
    bottom = Math.max(bottom, end + CARD_H);
    x += CARD_W + INDENT * depthBelow(c.id) + COL_GAP;
  }
  const w = Math.max(CARD_W, x - COL_GAP);

  const rx = Math.round((w - CARD_W) / 2);
  pos.set(root.id, { x: rx, y: 0, depth: 0 });

  const x1 = rx + CARD_W / 2;
  const y1 = CARD_H;
  const mid = Math.round(y1 + (rowY - TAG_H - 4 - y1) / 2);
  for (const c of top) {
    const p = pos.get(c.id)!;
    const x2 = p.x + CARD_W / 2;
    const dx = x2 - x1;
    const sg = Math.sign(dx);
    const r = Math.min(R, Math.abs(dx) / 2, (p.y - mid) / 2);
    const r1 = Math.min(R, Math.abs(dx) / 2 - r, (mid - y1) / 2);
    const d =
      Math.abs(dx) < 12
        ? `M${x1} ${y1}V${p.y}`
        : `M${x1} ${y1}V${mid - r1}Q${x1} ${mid} ${x1 + sg * r1} ${mid}H${x2 - sg * r}Q${x2} ${mid} ${x2} ${mid + r}V${p.y}`;
    links.push({ id: `${root.id}>${c.id}`, from: root.id, to: c.id, d, dot: [x1, y1] });
  }
  return { pos, links, w, h: bottom };
};

const number0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

const dollars = (n: number) =>
  !Number.isFinite(n)
    ? "–"
    : n > 0 && n < 0.005
      ? "<$0.01"
      : `$${n < 100 ? n.toFixed(2) : number0.format(Math.round(n))}`;

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};
const firstGrapheme = (s: string) => Array.from(s.trim())[0]?.toUpperCase() ?? "";

type Live = {
  tokensIn: number;
  tokensOut: number;
  tokensCached: number;
  cost: number;
  ms?: number;
  counted: boolean;
  priced: boolean;
};
const liveOf = (a: AoAgent, now: number, base: number): Live => {
  const secs = a.status === "running" && a.rate ? Math.max(0, now - base) / 1000 : 0;
  const more = secs * (a.rate?.tokens ?? 0);
  return {
    tokensIn: (a.tokensIn ?? 0) + Math.round(more * 0.78),
    tokensOut: (a.tokensOut ?? 0) + Math.round(more * 0.22),
    tokensCached: a.tokensCached ?? 0,
    cost: (a.cost ?? 0) + secs * (a.rate?.cost ?? 0),
    ms: a.start === undefined ? undefined : Math.max(0, (a.end ?? now) - a.start),

    counted: a.tokensIn !== undefined || a.tokensOut !== undefined || !!a.rate?.tokens,
    priced: a.cost !== undefined || !!a.rate?.cost,
  };
};
const isLive = (s: AoStatus) => s === "running" || s === "waiting";

const STATUS: Record<AoStatus, string> = {
  queued: "Queued",
  running: "Running",
  waiting: "Needs you",
  done: "Done",
  failed: "Failed",
  stopped: "Stopped",
};

const spansOf = (a: AoAgent, tools: AoTool[], base: number): AoSpan[] => {
  if (a.start === undefined) return [];
  const own: AoSpan = {
    id: `${a.id}:run`,
    agent: a.id,
    name: a.name,
    kind: "agent",
    start: a.start,
    end: isLive(a.status) ? undefined : a.end,
    status:
      a.status === "failed"
        ? "failed"
        : a.status === "running"
          ? "running"
          : a.status === "waiting"
            ? "waiting"
            : "done",
    detail: a.model,
  };
  const rows = a.tasks ?? [];
  const plan: { kind: "llm" | "tool"; ms: number; row: AoTaskRow; open?: boolean }[] = [];
  for (const r of rows) {
    const open = r.status === "running";
    plan.push({ kind: "llm", ms: 300 + r.tokens * 0.12, row: r, open: open && !r.tool });
    if (r.tool) plan.push({ kind: "tool", ms: r.ms || 200, row: r, open });
  }
  const fixed = plan.filter((p) => !p.open);
  const need = fixed.reduce((n, p) => n + p.ms + 80, 200);

  const room =
    (a.end ?? Math.max(a.start + 1000, base)) - a.start - (plan.some((p) => p.open) ? 1200 : 300);
  const f = need > room ? Math.max(0.05, room / need) : 1;

  const llmMs = fixed.reduce((n, p) => n + (p.kind === "llm" ? p.ms : 0), 0);
  const stretch = need < room && llmMs ? 1 + (room - need) / llmMs : 1;
  let t = a.start + 200 * f;
  const out: AoSpan[] = [own];
  plan.forEach((p, i) => {
    const label =
      p.kind === "llm"
        ? a.model
        : (tools.find((x) => x.id === p.row.tool)?.label ?? p.row.tool ?? "Tool");
    const failed = p.row.status === "failed" && p.kind === "tool";
    if (p.open) {
      out.push({
        id: `${a.id}:${i}`,
        agent: a.id,
        name: label,
        kind: p.kind,
        start: Math.min(t, base - 600),
        status: isLive(a.status) ? "running" : a.status === "failed" ? "failed" : "done",
        end: isLive(a.status) ? undefined : a.end,
        detail: p.row.task,
      });
      return;
    }
    const d = p.ms * f * (p.kind === "llm" ? stretch : 1);
    out.push({
      id: `${a.id}:${i}`,
      agent: a.id,
      name: label,
      kind: p.kind,
      start: t,
      end: t + d,
      status: failed ? "failed" : "done",
      detail:
        p.kind === "llm"
          ? `${tokens(p.row.tokens)} ${Math.round(p.row.tokens) === 1 ? "token" : "tokens"}`
          : p.row.task,
    });
    t += d + 80 * f;
  });
  return out;
};

const contextOf = (a: AoAgent, tools: AoTool[]): { blocks: ContextBlock[]; limit: number } => {
  if (a.context) return a.context;
  const limit = 128_000;
  const rows = (a.tasks ?? []).filter((r) => r.result);
  const own = (a.tools ?? [])
    .map((id) => tools.find((t) => t.id === id))
    .filter((t): t is AoTool => !!t);
  const fixed: ContextBlock[] = [
    {
      id: "system",
      label: "System prompt",
      kind: "system",
      tokens: 2_400,
      detail: "Role, rules and output format",
    },
    {
      id: "tools",
      label: "Tools",
      kind: "tools",
      tokens: 900 + own.length * 640,
      detail: `${own.length} tools`,
      items: own.map((t) => ({ label: t.label, icon: <Icon icon={t.icon} size={12} /> })),
    },
    {
      id: "brief",
      label: a.parent ? "Handoff brief" : "Brief",
      kind: "memory",
      tokens: a.parent ? 1_900 : 3_200,
      detail: a.task,
    },
  ];
  const grown: ContextBlock[] = [
    ...rows.map((r, i): ContextBlock => ({
      id: `r${i}`,
      label: r.result,
      kind: "result",
      tokens: r.tokens,
      detail: r.task,
    })),
    {
      id: "chat",
      label: "Conversation",
      kind: "chat",
      tokens: Math.max(1_200, Math.round((a.tokensIn ?? 0) * 0.2)),
      detail: "Its turns so far",
    },
  ];

  const base = fixed.reduce((n, b) => n + b.tokens, 0);

  const want = Math.min(
    Math.round(limit * 0.94),
    Math.max(base + 4_000, Math.round((a.tokensIn ?? 0) * 0.85)),
  );
  const have = grown.reduce((n, b) => n + b.tokens, 0);
  const f = Math.max(0, want - base) / Math.max(1, have);
  const sized = grown.map((b) => ({ ...b, tokens: Math.max(300, Math.round(b.tokens * f)) }));

  const over = base + sized.reduce((n, b) => n + b.tokens, 0) - Math.round(limit * 0.96);
  if (over > 0) {
    const g = 1 - over / sized.reduce((n, b) => n + b.tokens, 0);
    sized.forEach((b) => (b.tokens = Math.max(1, Math.floor(b.tokens * g))));
  }
  return { limit, blocks: [...fixed, ...sized] };
};

const Spin = () => <Spinner className={"ui-ao-spin w-3.5 h-3.5"} />;

const StatusGlyph = ({ status }: { status: AoStatus }) => {
  if (status === "running") return <Spin />;
  if (status === "done") return <Icon icon={Tick02Icon} size={11} stroke={2.4} />;
  if (status === "failed") return <Icon icon={Alert02Icon} size={11} stroke={2.2} />;
  if (status === "waiting") return <Icon icon={Clock01Icon} size={11} stroke={2.2} />;
  if (status === "stopped")
    return (
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="6" y="6" width="12" height="12" rx="2.5" stroke="currentColor" strokeWidth="2.4" />
      </svg>
    );
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle
        cx="12"
        cy="12"
        r="8"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeDasharray="3 3.3"
      />
    </svg>
  );
};

const StatusChip = ({ status }: { status: AoStatus }) => (
  <span
    className={
      "ui-ao-chip inline-flex flex-none items-center gap-1 h-5 text-[11px] font-medium leading-4 whitespace-nowrap"
    }
    data-status={status}
  >
    <StatusGlyph status={status} />
    {STATUS[status]}
  </span>
);

const Progress = ({ value }: { value: number }) => {
  const r = 2;
  const c = 2 * Math.PI * r;
  return (
    <svg className="ui-ao-progress" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <circle cx="7" cy="7" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle
        cx="7"
        cy="7"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth={r * 2}
        strokeDasharray={`${c * clamp(value, 0, 1)} ${c}`}
        transform="rotate(-90 7 7)"
      />
    </svg>
  );
};

function ModelMark({ agent }: { agent: AoAgent }) {
  const gid = "ui-ao-g" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  if (agent.mark) return <>{agent.mark}</>;
  if (agent.maker === "anthropic")
    return (
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <g stroke="#D97757" strokeWidth="1.9" strokeLinecap="round">
          {Array.from({ length: 8 }, (_, i) => {
            const t = (i * Math.PI) / 4 + 0.2;
            const l = i % 2 ? 5.6 : 6.6;
            return (
              <path
                key={i}
                d={`M${8 + Math.cos(t) * 1.6} ${8 + Math.sin(t) * 1.6}L${8 + Math.cos(t) * l} ${8 + Math.sin(t) * l}`}
              />
            );
          })}
        </g>
      </svg>
    );
  if (agent.maker === "openai")
    return (
      <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={"ui-ao-mark-ink"}>
        {[0, 60, 120, 180, 240, 300].map((r) => (
          <rect
            key={r}
            x="6.1"
            y="1.7"
            width="3.8"
            height="7.2"
            rx="1.9"
            stroke="currentColor"
            strokeWidth="1.15"
            transform={`rotate(${r} 8 8)`}
          />
        ))}
      </svg>
    );
  if (agent.maker === "google")
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="0" y1="24" x2="24" y2="0" gradientUnits="userSpaceOnUse">
            <stop stopColor="#1C7DFF" />
            <stop offset="0.52" stopColor="#1C69FF" />
            <stop offset="1" stopColor="#B04DFF" />
          </linearGradient>
        </defs>
        <path
          fill={`url(#${gid})`}
          d="M12 0q0 2.49.96 4.68.93 2.19 2.55 3.81a12.3 12.3 0 0 0 3.81 2.58Q21.51 12 24 12q-2.49 0-4.68.96-2.19.93-3.81 2.55t-2.55 3.81Q12 21.51 12 24q0-2.49-.93-4.68a12.3 12.3 0 0 0-2.58-3.81 12.3 12.3 0 0 0-3.81-2.55Q2.49 12 0 12q2.49 0 4.68-.93a12.3 12.3 0 0 0 3.81-2.58 12.3 12.3 0 0 0 2.58-3.81Q12 2.49 12 0"
        />
      </svg>
    );
  return (
    <span className={"ui-ao-mark-text text-[10px] font-medium"}>
      {firstGrapheme(agent.name) || "A"}
    </span>
  );
}

export type AoRunState = "running" | "paused" | "stopped";
export type AoRunTab = "Trace" | "Tokens & cost" | "Events";

export type OrchestrationCanvasScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  workspace?: string;

  project?: string;

  runId?: string;

  agents?: AoAgent[];

  tools?: AoTool[];

  spans?: AoSpan[];

  events?: AoEvent[];

  elapsed?: number;

  live?: boolean;

  defaultTab?: AoRunTab;

  onSelect?: (agent: AoAgent | null) => void;

  onResolve?: (agent: AoAgent, answer: "approve" | "reject") => void;

  onRunControl?: (action: "start" | "pause" | "resume" | "stop" | "restart") => void;

  labels?: { start?: string; pause?: string; resume?: string; stop?: string; restart?: string };

  loading?: boolean;

  empty?: boolean;
};

type Gesture =
  | { type: "pan"; sx: number; sy: number; view: View; moved: boolean; card?: string }
  | { type: "pinch"; d: number; mx: number; my: number; view: View };

export function OrchestrationCanvasScreen({
  workspace = refundBatch.workspace,
  project = "Refund review",
  runId = refundBatch.id,
  agents: agentList = sampleAgents,
  tools = sampleTools,
  spans: spanList,
  events = sampleEvents,
  elapsed = sampleElapsed,
  live = true,
  defaultTab = "Trace",
  onSelect,
  onResolve,
  onRunControl,
  labels = {},
  loading = false,
  empty: emptyProp = false,
  ...props
}: OrchestrationCanvasScreenProps) {
  const empty = emptyProp && !loading;
  const [started, setStarted] = useState(false);
  const blank = empty && !started;
  const [agents, setAgents] = useState(() => (blank ? [] : agentList));
  const [now, setNow] = useState(() => (blank ? 0 : elapsed));
  const [state, setState] = useState<AoRunState>(live ? "running" : "paused");
  const [extraEvents, setExtraEvents] = useState<AoEvent[]>([]);
  const [view, setView] = useState<View>({ x: 80, y: 80, k: 1 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const [size, setSize] = useState({ w: 0, h: 0, root: 0 });
  const [narrow, setNarrow] = useState(false);
  const [panning, setPanning] = useState(false);
  const [follow, setFollow] = useState(false);
  const [focused, setFocused] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [runH, setRunH] = useState(256);
  const [folded, setFolded] = useState(false);
  const [resizing, setResizing] = useState(false);
  const [tab, setTab] = useState<AoRunTab>(defaultTab);
  const [toast, showToast] = useToast();

  const root = useRef<HTMLDivElement>(null);
  const vp = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const engaged = useRef(false);
  const fitted = useRef("");
  const narrowNow = useRef(false);
  const focusPanel = useRef(false);

  const origin = useRef<HTMLElement | null>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const refocusControls = useRef(false);

  const [wasEmpty, setWasEmpty] = useState(empty);
  if (wasEmpty !== empty) {
    setWasEmpty(empty);
    setStarted(false);
    setAgents(empty ? [] : agentList);
    setExtraEvents([]);
    setNow(empty ? 0 : elapsed);
    setState(live ? "running" : "paused");
    setOpenId(null);
    setFocused(null);
  }

  useEffect(() => {
    if (state !== "running" || loading || blank) return;
    const t = window.setInterval(() => setNow((n) => n + 1000), 1000);
    return () => window.clearInterval(t);
  }, [state, loading, blank]);

  const wasLoading = useRef(loading);
  useEffect(() => {
    if (wasLoading.current && !loading) {
      setAgents(blank ? [] : agentList);
      setExtraEvents([]);
      setNow(blank ? 0 : elapsed);
    }
    wasLoading.current = loading;
  }, [loading, agentList, elapsed, blank]);

  const shape = loading && !agents.length ? sampleAgents : agents;
  const { pos, links, w: treeW, h: treeH } = useMemo(() => layout(shape), [shape]);
  const byId = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const kidsOf = (id: string) => agents.filter((a) => a.parent === id);
  const branchOf = (id: string): AoAgent[] =>
    [byId.get(id)!, ...kidsOf(id).flatMap((k) => branchOf(k.id))].filter(Boolean);
  const lives = useMemo(
    () => new Map(agents.map((a) => [a.id, liveOf(a, now, elapsed)])),
    [agents, now, elapsed],
  );
  const branchCost = (id: string) =>
    branchOf(id).reduce((n, a) => n + (lives.get(a.id)?.cost ?? 0), 0);
  const spans = useMemo(
    () => (blank ? [] : (spanList ?? agents.flatMap((a) => spansOf(a, tools, elapsed)))),
    [blank, spanList, agents, tools, elapsed],
  );
  const shownEvents = useMemo(
    () =>
      [...(blank ? [] : events), ...extraEvents]
        .filter((e) => e.at <= now)
        .sort((a, b) => b.at - a.at),
    [blank, events, extraEvents, now],
  );
  const order = useMemo(() => {
    const out: AoAgent[] = [];
    const ids = new Set(shape.map((a) => a.id));
    const visit = (a: AoAgent) => {
      out.push(a);
      shape.filter((b) => b.parent === a.id).forEach(visit);
    };
    shape.filter((a) => !a.parent || !ids.has(a.parent)).forEach(visit);
    return out;
  }, [shape]);
  const done = agents.filter((a) => a.status === "done").length;
  const totals = useMemo(() => {
    let tIn = 0;
    let tOut = 0;
    let tCached = 0;
    let cost = 0;
    lives.forEach((l) => {
      tIn += l.tokensIn;
      tOut += l.tokensOut;
      tCached += l.tokensCached;
      cost += l.cost;
    });
    return { tIn, tOut, tCached, cost };
  }, [lives]);

  useLayoutEffect(() => {
    const el = root.current;
    const canvas = vp.current;
    if (!el || !canvas) return;
    const measure = () => {
      const isNarrow = el.offsetWidth < 640;
      if (isNarrow !== narrowNow.current) {
        narrowNow.current = isNarrow;
        setNarrow(isNarrow);
        if (isNarrow) setRunH((h) => Math.min(h, 232));
      }
      setSize({ w: canvas.offsetWidth, h: canvas.offsetHeight, root: el.offsetHeight });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  const scaleOf = () => {
    const el = vp.current;
    return el ? el.getBoundingClientRect().width / el.offsetWidth || 1 : 1;
  };
  const local = (cx: number, cy: number) => {
    const r = vp.current?.getBoundingClientRect();
    const s = scaleOf();
    return r ? { x: (cx - r.left) / s, y: (cy - r.top) / s } : { x: 0, y: 0 };
  };
  const focusCard = (id: string) =>
    requestAnimationFrame(() =>
      root.current
        ?.querySelector<HTMLElement>(`[data-agent="${id}"]`)
        ?.focus({ preventScroll: true }),
    );

  const PANEL_W = 388;

  const fit = (first = false, withPanel = !!openId) => {
    const w = vp.current?.offsetWidth ?? size.w;
    const h = vp.current?.offsetHeight ?? size.h;
    if (!w || !h || !treeW) return;
    const left = 16;
    const right = !narrow && withPanel ? PANEL_W + 20 : 16;
    const top = 64;
    const bottom = 64;
    const aw = Math.max(80, w - left - right - 32);
    const ah = Math.max(80, h - top - bottom);
    const bw = treeW;
    const bh = treeH + TAG_H;
    const k = clamp(
      Math.min(aw / bw, ah / bh),
      first ? (narrow ? 0.6 : 0.7) : narrow ? 0.4 : 0.25,
      1,
    );
    const wide = bw * k > aw;
    const tall = bh * k > ah;
    setView({
      x: wide ? left + 16 + aw / 2 - (bw / 2) * k : left + 16 + (aw - bw * k) / 2,
      y: (tall ? top : top + (ah - bh * k) / 2) + TAG_H * k,
      k,
    });
  };
  useLayoutEffect(() => {
    if (!size.w || !treeW) return;

    const key = `${treeW}x${treeH}`;
    if (fitted.current === key) return;
    fitted.current = key;
    fit(true);
  });

  const zoomAt = (p: { x: number; y: number }, factor: number) =>
    setView((v) => {
      const k = clamp(v.k * factor, 0.25, 2);
      return { k, x: p.x - (p.x - v.x) * (k / v.k), y: p.y - (p.y - v.y) * (k / v.k) };
    });
  const zoomBy = (factor: number) => zoomAt({ x: size.w / 2, y: size.h / 2 }, factor);

  useCanvasWheel(vp, engaged, zoomAt, setView);

  const reveal = (id: string, withPanel = !!openId, glide = false) => {
    const p = pos.get(id);
    if (!p) return;
    const v = viewRef.current;
    const sx = p.x * v.k + v.x;
    const sy = (p.y - TAG_H) * v.k + v.y;
    const right = size.w - (!narrow && withPanel ? PANEL_W + 28 : 20);
    let x = v.x;
    let y = v.y;
    if (sx < 20) x += 20 - sx;
    else if (sx + CARD_W * v.k > right) x -= sx + CARD_W * v.k - right;
    if (sy < 60) y += 60 - sy;
    else if (sy + (CARD_H + TAG_H) * v.k > size.h - 64)
      y -= sy + (CARD_H + TAG_H) * v.k - (size.h - 64);
    if (x === v.x && y === v.y) return;
    if (glide) {
      setFollow(true);
      window.setTimeout(() => setFollow(false), 650);
    }
    setView({ ...v, x, y });
  };

  const open = (id: string, withFocus = false) => {
    const from = getActiveElement();
    if (from instanceof HTMLElement && from !== document.body && !panelRef.current?.contains(from))
      origin.current = from;
    setOpenId(id);
    setFocused(id);

    focusPanel.current = withFocus || narrow;
    onSelect?.(byId.get(id) ?? null);
    reveal(id, true, true);
  };
  const close = () => {
    const id = openId;
    const inside = !!panelRef.current?.contains(getActiveElement());
    const back = origin.current;
    origin.current = null;
    setOpenId(null);
    onSelect?.(null);
    if (!id || !(inside || narrow)) return;
    if (back?.isConnected && !back.closest("[data-agent]"))
      requestAnimationFrame(() => back.focus({ preventScroll: true }));
    else focusCard(id);
  };
  useEffect(() => {
    if (openId && focusPanel.current) panelRef.current?.focus({ preventScroll: true });
    focusPanel.current = false;
  }, [openId]);

  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (
        e.key !== "Escape" ||
        e.defaultPrevented ||
        document.querySelector(".ui-as-cmd, .ui-as-popover")
      )
        return;
      if (openId) {
        e.preventDefault();
        close();
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  });

  useEffect(() => {
    if (refocusControls.current) controlsRef.current?.querySelector<HTMLElement>("button")?.focus();
    refocusControls.current = false;
  }, [state]);
  const control = (action: "start" | "pause" | "resume" | "stop" | "restart") => {
    refocusControls.current = !!controlsRef.current?.contains(getActiveElement());
    onRunControl?.(action);
    if (action === "start") {
      setStarted(true);
      setAgents(agentList);
      setExtraEvents([]);
      setNow(elapsed);
      setState("running");
      showToast(`Run started – ${runId}`);
    } else if (action === "pause") {
      setState("paused");
      showToast("Run paused – agents finish their current call, then wait");
    } else if (action === "resume") {
      setState("running");
      showToast("Run resumed");
    } else if (action === "stop") {
      setState("stopped");
      setAgents((list) =>
        list.map((a) =>
          isLive(a.status)
            ? { ...a, status: "stopped", end: now }
            : a.status === "queued"
              ? { ...a, status: "stopped" }
              : a,
        ),
      );
      setExtraEvents((list) => [
        ...list,
        {
          id: `x${Date.now()}`,
          at: now,
          agent: order[0]?.id ?? "",
          type: "error",
          text: "Run stopped by you",
        },
      ]);
      showToast("Run stopped");
    } else {
      setAgents(agentList);
      setExtraEvents([]);
      setNow(elapsed);
      setState("running");
      showToast(`Run again – ${runId}`);
    }
  };
  const resolve = (a: AoAgent, answer: "approve" | "reject") => {
    onResolve?.(a, answer);
    setAgents((list) =>
      list.map((x) =>
        x.id !== a.id
          ? x
          : answer === "approve"
            ? {
                ...x,
                status: "running",
                ask: undefined,
                rate: x.rate ?? { tokens: 80, cost: 0.0012 },
              }
            : { ...x, status: "stopped", end: now, ask: undefined },
      ),
    );
    setExtraEvents((list) => [
      ...list,
      {
        id: `x${Date.now()}`,
        at: now,
        agent: a.id,
        type: "approval",
        text:
          answer === "approve"
            ? "Approved by you – both reports may be quoted"
            : "Rejected by you – the branch stops",
      },
    ]);
    showToast(answer === "approve" ? `${a.name} goes on` : `${a.name} stopped`);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    engaged.current = true;
    const target = e.target as HTMLElement;
    if (target.closest("button, input, textarea")) return;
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

    const card = target.closest<HTMLElement>("[data-agent]")?.dataset.agent;
    gesture.current = {
      type: "pan",
      sx: e.clientX,
      sy: e.clientY,
      view: viewRef.current,
      moved: false,
      card,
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
      const k = clamp((g.view.k * Math.hypot(a.x - b.x, a.y - b.y)) / g.d, 0.25, 2);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      setView({
        k,
        x: mx - (g.mx - g.view.x) * (k / g.view.k),
        y: my - (g.my - g.view.y) * (k / g.view.k),
      });
      return;
    }
    const s = scaleOf();
    const dx = (e.clientX - g.sx) / s;
    const dy = (e.clientY - g.sy) / s;
    if (!g.moved && Math.hypot(dx, dy) < 4) return;
    g.moved = true;
    setPanning(true);
    setView({ ...g.view, x: g.view.x + dx, y: g.view.y + dy });
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    gesture.current = null;
    setPanning(false);
    if (g?.type === "pinch") {
      const rest = [...pointers.current.entries()][0];
      if (rest) pointers.current.delete(rest[0]);
      return;
    }
    if (!g || g.moved || e.type === "pointercancel") return;
    if (g.card) open(g.card);
    else if (openId) close();
  };

  const tabCard = focused && byId.has(focused) ? focused : order[0]?.id;

  const neighbour = (id: string, key: string) => {
    if (key === "Home") return order[0]?.id;
    if (key === "End") return order[order.length - 1]?.id;
    const a = byId.get(id);
    if (!a) return;
    const parent = a.parent && byId.has(a.parent) ? a.parent : undefined;
    if (key === "ArrowUp") return parent;
    if (key === "ArrowDown") return kidsOf(id)[0]?.id ?? nearest(id, key);
    const sibs = parent ? kidsOf(parent) : order.filter((x) => !x.parent || !byId.has(x.parent));
    const next = sibs[sibs.findIndex((x) => x.id === id) + (key === "ArrowLeft" ? -1 : 1)];
    return next?.id ?? nearest(id, key);
  };

  const nearest = (id: string, key: string) => {
    const p = pos.get(id);
    if (!p) return;
    const dir = { ArrowDown: [0, 1], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowLeft: [-1, 0] }[
      key
    ];
    if (!dir) return;
    let best: { id: string; score: number } | null = null;
    for (const [other, q] of pos) {
      if (other === id) continue;
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const along = dx * dir[0] + dy * dir[1];
      const across = Math.abs(dx * dir[1] + dy * dir[0]);
      if (along <= 4) continue;
      const score = along + across * 2.2;
      if (!best || score < best.score) best = { id: other, score };
    }
    return best?.id;
  };
  const onCardKey = (e: KeyboardEvent<HTMLElement>, a: AoAgent) => {
    if (e.target !== e.currentTarget || e.altKey) return;
    const k = e.key;
    if (k === "Enter" || k === " ") {
      e.preventDefault();
      open(a.id, true);
    } else if (k.startsWith("Arrow") || k === "Home" || k === "End") {
      e.preventDefault();
      const next = neighbour(a.id, k);
      if (next) {
        setFocused(next);
        focusCard(next);
        if (openId) open(next);
      }
    }
  };
  const shortcuts = (e: KeyboardEvent<HTMLElement>) => {
    if (typing(e.target) || e.metaKey || e.ctrlKey) return;
    if (!vp.current?.contains(e.target as Node)) return;
    const k = e.key;

    const pan = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[k];
    if (e.altKey) {
      if (!pan) return;
      e.preventDefault();
      const d = e.shiftKey ? 240 : 80;
      setView((v) => ({ ...v, x: v.x + pan[0] * d, y: v.y + pan[1] * d }));
      return;
    }
    if (k === "+" || k === "=") zoomBy(1.2);
    else if (k === "-") zoomBy(1 / 1.2);
    else if (k === "!" || (k === "1" && e.shiftKey)) fit();
    else return;
    e.preventDefault();
  };

  const locate = () => {
    if (loading) return;
    const running = order.filter((a) => a.status === "running" || a.status === "waiting");
    if (!running.length) return showToast("Nothing is running");
    const at = running.findIndex((a) => a.id === focused);
    const next = running[(at + 1) % running.length];
    setFocused(next.id);
    reveal(next.id, !!openId, true);
    focusCard(next.id);
  };

  const opened = openId ? byId.get(openId) : undefined;

  const kept = opened ? new Set(branchOf(opened.id).map((a) => a.id)) : null;
  const sheet = narrow && !!opened;
  const paused = state !== "running";
  const runSpace = folded ? 44 : runH;

  return (
    <WorkspaceShellScreen
      active="Orchestrations"
      nav={nav}
      groups={groups}
      workspace={workspace}
      workspaceMeta="Team · 12 members"
      sideCards={false}
      {...props}
    >
      <div
        ref={root}
        className={"ui-ao relative flex flex-col h-full min-h-0 overflow-hidden"}
        data-narrow={narrow || undefined}
        data-resizing={resizing || undefined}
        data-paused={paused || undefined}
        style={{ "--run-h": `${runSpace}px` } as CSSProperties}
        onKeyDown={shortcuts}
      >
        <div
          className={"ui-ao__area relative flex-1 min-h-0 overflow-hidden"}
          data-panel={(opened && !narrow) || undefined}
        >
          <div
            className={
              "ui-ao-top absolute top-2.5 left-2.5 right-2.5 z-8 flex items-center justify-between gap-2 pointer-events-none"
            }
          >
            <PathBar project={project} run={runId} state={state} idle={blank} onPick={showToast} />
            <div
              ref={controlsRef}
              className={"ui-ao-controls flex gap-2 min-w-0"}
              role="group"
              aria-label="Run controls"
            >
              {blank ? (
                <button
                  type="button"
                  className={
                    "ui-ao-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease] ui-ao-btn--start"
                  }
                  aria-label={labels.start ?? "Start run"}
                  title={labels.start ?? "Start run"}
                  onClick={() => control("start")}
                >
                  <Icon icon={PlayIcon} size={14} />
                  <span>{labels.start ?? "Start run"}</span>
                </button>
              ) : state === "stopped" ? (
                <button
                  type="button"
                  className={
                    "ui-ao-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease] ui-ao-btn--start"
                  }
                  aria-label={labels.restart ?? "Run again"}
                  title={labels.restart ?? "Run again"}
                  onClick={() => control("restart")}
                >
                  <Icon icon={RepeatIcon} size={14} />
                  <span>{labels.restart ?? "Run again"}</span>
                </button>
              ) : (
                <>
                  {state === "paused" ? (
                    <button
                      type="button"
                      className={
                        "ui-ao-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease] ui-ao-btn--start"
                      }
                      aria-label={labels.resume ?? "Resume"}
                      title={labels.resume ?? "Resume"}
                      onClick={() => control("resume")}
                    >
                      <Icon icon={PlayIcon} size={14} />
                      <span>{labels.resume ?? "Resume"}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={
                        "ui-ao-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease]"
                      }
                      aria-label={labels.pause ?? "Pause run"}
                      title={labels.pause ?? "Pause run"}
                      onClick={() => control("pause")}
                    >
                      <Icon icon={PauseIcon} size={14} />
                      <span>{labels.pause ?? "Pause run"}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className={
                      "ui-ao-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease]"
                    }
                    aria-label={labels.stop ?? "Stop"}
                    title={labels.stop ?? "Stop"}
                    onClick={() => control("stop")}
                  >
                    <Icon icon={StopIcon} size={14} />
                    <span>{labels.stop ?? "Stop"}</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div
            ref={vp}
            className={"ui-ao-vp absolute inset-0 overflow-hidden outline-none select-none"}
            tabIndex={-1}
            role="group"
            aria-label="Agent tree"
            aria-roledescription="canvas"
            data-panning={panning || undefined}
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
              className={"ui-ao-world absolute top-0 left-0 w-0 h-0"}
              style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}
            >
              {loading ? (
                <>
                  <LinkLayer links={links} agents={byId} kept={null} paused part="lines" still />
                  <Loading label="Loading the run" className="ui-ao-cards">
                    {order.map((a, i) => {
                      const p = pos.get(a.id);
                      return p ? <SkeletonCard key={a.id} x={p.x} y={p.y} seed={i} /> : null;
                    })}
                  </Loading>
                  <LinkLayer links={links} agents={byId} kept={null} paused part="dots" still />
                </>
              ) : (
                <>
                  <LinkLayer links={links} agents={byId} kept={kept} paused={paused} part="lines" />
                  <div role="tree" aria-label="Agents" className="ui-ao-cards">
                    {order.map((a) => {
                      const p = pos.get(a.id);
                      if (!p) return null;
                      const kids = kidsOf(a.id);
                      const sibs =
                        a.parent && byId.has(a.parent)
                          ? kidsOf(a.parent)
                          : order.filter((x) => !x.parent || !byId.has(x.parent));
                      return (
                        <AgentCard
                          key={a.id}
                          agent={a}
                          setSize={sibs.length}
                          posInSet={sibs.indexOf(a) + 1}
                          parentOf={kids.length > 0}
                          x={p.x}
                          y={p.y}
                          depth={p.depth}
                          tools={tools}
                          live={lives.get(a.id)!}
                          branch={kids.length ? branchCost(a.id) : undefined}
                          parent={a.parent ? byId.get(a.parent)?.name : undefined}
                          selected={openId === a.id}
                          faded={!!kept && !kept.has(a.id)}
                          tabStop={tabCard === a.id}
                          onKeyDown={(e) => onCardKey(e, a)}
                          onFocus={(visible) => {
                            setFocused(a.id);
                            if (visible) reveal(a.id);
                          }}
                        />
                      );
                    })}
                  </div>
                  <LinkLayer links={links} agents={byId} kept={kept} paused={paused} part="dots" />
                </>
              )}
            </div>
            {!loading && agents.length === 0 && (
              <div className={"ui-ao-empty absolute inset-0 grid place-items-center p-6"}>
                {blank ? (
                  <EmptyState
                    bare
                    icon={PlayCircleIcon}
                    title="Start the run"
                    text="The orchestrator and every agent it starts show up here as the run goes."
                    action={
                      <button
                        type="button"
                        className={
                          "ui-ao-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease] ui-ao-btn--start"
                        }
                        onClick={() => control("start")}
                      >
                        <Icon icon={PlayIcon} size={14} />
                        {labels.start ?? "Start run"}
                      </button>
                    }
                  />
                ) : (
                  <EmptyState
                    bare
                    title="No agents yet"
                    text="The run starts with its orchestrator – the agents it starts show up here."
                  />
                )}
              </div>
            )}
          </div>

          <CanvasToolbar
            zoom={view.k}
            onLocate={locate}
            onFit={() => fit()}
            onZoom={zoomBy}
            onZoomReset={() => zoomAt({ x: size.w / 2, y: size.h / 2 }, 1 / view.k)}
          />
          {toast}
        </div>

        <RunPanel
          height={runH}
          folded={folded}
          maxHeight={Math.max(180, size.root - 220)}
          tab={tab}
          narrow={narrow}
          order={order}
          agents={byId}
          lives={lives}
          spans={spans}
          events={shownEvents}
          now={now}
          paused={paused}
          totals={totals}
          done={done}
          picked={kept}
          openId={openId}
          loading={loading}
          onTab={(t) => {
            setTab(t);
            setFolded(false);
          }}
          onFold={() => setFolded((f) => !f)}
          onResize={setRunH}
          onResizing={setResizing}
          onPick={(id) => open(id)}
        />

        {sheet && (
          <div className={"ui-ao-scrim absolute inset-0 z-6"} aria-hidden="true" onClick={close} />
        )}
        {opened && (
          <AgentPanel
            key={opened.id}
            panelRef={panelRef}
            agent={opened}
            live={lives.get(opened.id)!}
            branch={kidsOf(opened.id).length ? branchCost(opened.id) : undefined}
            parent={opened.parent ? byId.get(opened.parent) : undefined}
            kids={kidsOf(opened.id)}
            retry={agents.find((a) => a.retryOf === opened.id)}
            retryOf={opened.retryOf ? byId.get(opened.retryOf) : undefined}
            tools={tools}
            sheet={narrow}
            onPick={(id) => open(id, true)}
            onResolve={(answer) => resolve(opened, answer)}
            onClose={close}
          />
        )}
      </div>
    </WorkspaceShellScreen>
  );
}

function PathBar({
  project,
  run,
  state,
  idle,
  onPick,
}: {
  project: string;
  run: string;
  state: AoRunState;
  idle?: boolean;
  onPick: (text: string) => void;
}) {
  const [proj, setProj] = useState(project);
  const crumb =
    (label: ReactNode, title: string, name: string, badge?: ReactNode) =>
    ({ open, toggle }: { open: boolean; toggle: () => void }) => (
      <button
        type="button"
        className={
          "ui-ao-crumb inline-flex items-center gap-1.5 min-w-0 max-w-[260px] h-7 text-[13px] font-medium"
        }
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={name}
        title={title}
        onClick={toggle}
      >
        {label}
        {badge}
        <Icon icon={ArrowDown01Icon} size={12} />
      </button>
    );
  const projects = [project, "Support triage", "Code review"];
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
  const live = idle
    ? "Not started"
    : state === "running"
      ? "Live"
      : state === "paused"
        ? "Paused"
        : "Stopped";
  const runItems: MenuItem[] = [
    {
      label: run,
      description: idle ? "Not started yet" : `${live} · started 09:41`,
      icon: PlayCircleIcon,
      checked: true,
    },
    {
      label: "run_7d10e4",
      description: "Yesterday · Done in 4m 12s",
      icon: PlayCircleIcon,
      onSelect: () => onPick("Open run_7d10e4 here"),
    },
    {
      label: "run_6b92a1",
      description: "Nov 3 · Failed",
      icon: PlayCircleIcon,
      onSelect: () => onPick("Open run_6b92a1 here"),
    },
    {
      label: "Compare runs",
      icon: GitCompareIcon,
      divider: true,
      onSelect: () => onPick("Compare two runs here"),
    },
    { label: "Copy run ID", icon: Copy01Icon, onSelect: () => onPick(`${run} copied`) },
    {
      label: "Download trace",
      icon: Download01Icon,
      onSelect: () => onPick("trace.json downloaded"),
    },
  ];
  return (
    <nav className={"ui-ao-path flex items-center gap-0 min-w-0 h-7"} aria-label="Run path">
      <Dropdown
        items={projectItems}
        trigger={crumb(
          <span
            className={"ui-ao-crumb__text min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"}
            dir="auto"
          >
            {proj}
          </span>,
          proj,
          `Project ${proj}`,
        )}
      />
      <i aria-hidden="true">/</i>
      <Dropdown
        items={runItems}
        trigger={crumb(
          <span
            className={
              "ui-ao-crumb__text min-w-0 overflow-hidden whitespace-nowrap text-ellipsis ui-ao-crumb__mono [font-family:var(--mono)] text-[12px] font-normal"
            }
          >
            {run}
          </span>,
          run,
          `Run ${run}, ${live}`,
          <span className="ui-ao-env">{live}</span>,
        )}
      />
    </nav>
  );
}

function AgentCard({
  agent: a,
  setSize,
  posInSet,
  parentOf,
  x,
  y,
  depth,
  tools,
  live,
  branch,
  parent,
  selected,
  faded,
  tabStop,
  onKeyDown,
  onFocus,
}: {
  agent: AoAgent;

  setSize: number;
  posInSet: number;

  parentOf: boolean;
  x: number;
  y: number;
  depth: number;
  tools: AoTool[];
  live: Live;

  branch?: number;
  parent?: string;
  selected?: boolean;
  faded?: boolean;

  tabStop?: boolean;
  onKeyDown?: (e: KeyboardEvent<HTMLElement>) => void;
  onFocus?: (visible: boolean) => void;
}) {
  const list = (a.tools ?? [])
    .map((id) => tools.find((t) => t.id === id))
    .filter((t): t is AoTool => !!t);
  const shown = list.length > 4 ? list.slice(0, 3) : list;
  const cost = branch ?? live.cost;
  return (
    <div
      className={"ui-ao-card absolute flex flex-col gap-2 w-[240px] h-[110px] cursor-pointer"}
      data-agent={a.id}
      data-status={a.status}
      data-selected={selected || undefined}
      data-faded={faded || undefined}
      style={{ left: x, top: y }}
      tabIndex={tabStop ? 0 : -1}
      role="treeitem"
      aria-level={depth + 1}
      aria-setsize={setSize}
      aria-posinset={posInSet}
      aria-expanded={parentOf || undefined}
      aria-selected={!!selected}
      aria-label={`${a.name}, ${a.role}, ${STATUS[a.status]}${parent ? `, started by ${parent}` : ""}`}
      aria-keyshortcuts="Enter ArrowUp ArrowDown ArrowLeft ArrowRight Home End Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight"
      onKeyDown={onKeyDown}
      onFocus={(e) =>
        e.target === e.currentTarget && onFocus?.(e.currentTarget.matches(":focus-visible"))
      }
    >
      <span
        className={
          "ui-ao-card__role absolute [bottom:calc(100%_+_6px)] left-0 max-w-full overflow-hidden text-ellipsis py-0.5 px-1.5 [border-radius:var(--ui-radius-sm,_5px)] [background:var(--ui-shell-chip)] text-[10px] font-medium leading-4 [letter-spacing:0.5px] uppercase [color:var(--ui-shell-muted)] whitespace-nowrap"
        }
        aria-hidden="true"
        title={a.retryOf ? `${a.role} · retry` : a.role}
        dir="auto"
      >
        {a.retryOf ? `${a.role} · retry` : a.role}
      </span>
      <span className={"ui-ao-card__head flex items-center gap-2 min-w-0 h-6"}>
        <span
          className={
            "ui-ao-mark grid flex-none place-items-center w-6 h-6 rounded-[7px] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-text)]"
          }
          aria-hidden="true"
        >
          <ModelMark agent={a} />
        </span>
        <b title={a.name} dir="auto">
          {a.name}
        </b>
        <StatusChip status={a.status} />
      </span>
      <span
        className={
          "ui-ao-card__task flex-none overflow-hidden h-[18px] text-[12.5px] leading-[18px] whitespace-nowrap text-ellipsis [color:var(--ui-shell-text)]"
        }
        title={a.task}
        dir="auto"
      >
        {a.task}
      </span>
      <span className={"ui-ao-card__well flex flex-none items-center gap-2 min-w-0 h-9"}>
        {shown.length > 0 && (
          <span
            className={"ui-ao-tools inline-flex flex-none m-[-3px] p-[3px]"}
            title={list.map((t) => t.label).join(", ")}
          >
            {shown.map((t) => (
              <span
                key={t.id}
                className={
                  "ui-ao-tool grid flex-none place-items-center w-5 h-5 rounded-[5px] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-text)]"
                }
              >
                <Icon icon={t.icon} size={11} />
              </span>
            ))}
            {list.length > 4 && (
              <span
                className={
                  "ui-ao-tool grid flex-none place-items-center w-5 h-5 rounded-[5px] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-text)] ui-ao-tool--more"
                }
              >
                +{list.length - 3}
              </span>
            )}
          </span>
        )}
        <span
          className={
            "ui-ao-card__model flex-1 min-w-0 overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis [color:var(--ui-shell-muted)]"
          }
          title={`Model: ${a.model}`}
        >
          {a.model}
        </span>
        <span
          className={
            "ui-ao-card__cost flex-none text-[12px] font-medium leading-4 whitespace-nowrap"
          }
          title={branch !== undefined ? "This branch, with its sub-agents" : undefined}
        >
          <span className={"ui-ao-num tabular-nums"}>
            {a.status === "queued" || (branch === undefined && !live.priced) ? "–" : dollars(cost)}
          </span>
          {live.ms !== undefined && (
            <span className={"ui-ao-card__time font-normal"}> · {took(live.ms)}</span>
          )}
        </span>
      </span>
    </div>
  );
}

const SKEL_NAME = [112, 88, 128, 96, 104, 80, 120, 92];
const SKEL_TASK = [176, 148, 192, 160, 132, 184, 156, 168];
const SKEL_ROLE = [72, 56, 84, 64, 60, 76, 68, 52];

function SkeletonCard({ x, y, seed }: { x: number; y: number; seed: number }) {
  const n = seed % 8;
  return (
    <div
      className={"ui-ao-card absolute flex flex-col gap-2 w-[240px] h-[110px] cursor-pointer"}
      data-skel=""
      style={{ left: x, top: y }}
    >
      <span
        className={
          "ui-ao-card__role absolute [bottom:calc(100%_+_6px)] left-0 max-w-full overflow-hidden text-ellipsis py-0.5 px-1.5 [border-radius:var(--ui-radius-sm,_5px)] [background:var(--ui-shell-chip)] text-[10px] font-medium leading-4 [letter-spacing:0.5px] uppercase [color:var(--ui-shell-muted)] whitespace-nowrap ui-ao-skel-role p-0 bg-transparent"
        }
      >
        <Skeleton width={SKEL_ROLE[n]} height={20} radius="var(--ui-radius-sm, 5px)" />
      </span>
      <span className={"ui-ao-card__head flex items-center gap-2 min-w-0 h-6"}>
        <Skeleton width={24} height={24} radius={7} />
        <b className={"ui-ao-skel-line flex items-center"}>
          <Skeleton width={SKEL_NAME[n]} height={10} />
        </b>
        <Skeleton width={58} height={20} radius="var(--ui-radius-sm, 5px)" />
      </span>
      <span
        className={
          "ui-ao-card__task flex-none overflow-hidden h-[18px] text-[12.5px] leading-[18px] whitespace-nowrap text-ellipsis [color:var(--ui-shell-text)] ui-ao-skel-line flex items-center"
        }
      >
        <Skeleton width={SKEL_TASK[n]} height={8} />
      </span>
      <span className={"ui-ao-card__well flex flex-none items-center gap-2 min-w-0 h-9"}>
        <Skeleton width={20} height={20} radius={5} />
        <span
          className={
            "ui-ao-card__model flex-1 min-w-0 overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis [color:var(--ui-shell-muted)] ui-ao-skel-line flex items-center"
          }
        >
          <Skeleton width={[64, 80, 72][n % 3]} height={8} />
        </span>
        <Skeleton width={[60, 44, 52][n % 3]} height={8} />
      </span>
    </div>
  );
}

function LinkLayer({
  links,
  agents,
  kept,
  paused,
  part,
  still,
}: {
  links: Link[];
  agents: Map<string, AoAgent>;
  kept: Set<string> | null;
  paused: boolean;
  part: "lines" | "dots";
  still?: boolean;
}) {
  const isMuted = (a?: AoAgent) => still || isMutedAgent(a);
  const dots = new Map<string, { at: [number, number]; muted: boolean; faded: boolean }>();
  for (const l of links) {
    const to = agents.get(l.to);
    const muted = isMuted(to);
    const key = l.dot.join(",");
    const prev = dots.get(key);
    const faded = !!kept && !kept.has(l.from);
    dots.set(key, {
      at: l.dot,
      muted: prev ? prev.muted && muted : muted,
      faded: prev ? prev.faded && faded : faded,
    });
  }

  const sorted = [...links].sort(
    (a, b) => Number(isMuted(agents.get(b.to))) - Number(isMuted(agents.get(a.to))),
  );

  if (part === "dots")
    return (
      <svg
        className={
          "ui-ao-links absolute top-0 left-0 w-px h-px overflow-visible pointer-events-none ui-ao-links--dots"
        }
        aria-hidden="true"
      >
        {[...dots.values()].map((d) => (
          <circle
            key={d.at.join(",")}
            className={"ui-ao-dot"}
            cx={d.at[0]}
            cy={d.at[1]}
            r={3.5}
            data-muted={d.muted || undefined}
            data-faded={d.faded || undefined}
          />
        ))}
      </svg>
    );
  return (
    <svg
      className={"ui-ao-links absolute top-0 left-0 w-px h-px overflow-visible pointer-events-none"}
      aria-hidden="true"
    >
      {sorted.map((l) => {
        const to = agents.get(l.to);
        const faded = !!kept && !kept.has(l.to);
        return (
          <g key={l.id} data-muted={isMuted(to) || undefined} data-faded={faded || undefined}>
            <path className={"ui-ao-link fill-none"} d={l.d} />
            {!still && to?.status === "running" && !paused && (
              <FlowTrail d={l.d} seed={l.id.length} />
            )}
          </g>
        );
      })}
    </svg>
  );
}
const isMutedAgent = (a?: AoAgent) => !a || a.status === "queued" || a.status === "stopped";

const FLOW_MS = 1500;
const FLOW_REST = 650;
function FlowTrail({ d, seed }: { d: string; seed: number }) {
  const path = useRef<SVGPathElement>(null);
  const grad = useRef<SVGLinearGradientElement>(null);
  const id = "ui-ao-flow" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  useEffect(() => {
    const el = path.current;
    const g = grad.current;
    if (!el || !g || reducedMotion()) return;
    const total = el.getTotalLength();
    if (!total) return;
    const trail = Math.min(160, total * 0.55);
    const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

    const start = performance.now() - ((seed * 137) % (FLOW_MS + FLOW_REST));
    let frame = 0;
    const tick = (now: number) => {
      const phase = (now - start) % (FLOW_MS + FLOW_REST);
      const raw = Math.min(phase / FLOW_MS, 1);
      const head = ease(raw) * (total + trail);
      const tail = Math.max(0, head - trail);
      const h = Math.min(head, total);
      if (raw >= 1 || tail >= total) el.setAttribute("stroke-dasharray", `0 ${total}`);
      else {
        el.setAttribute("stroke-dasharray", `0 ${tail} ${Math.max(0, h - tail)} ${total}`);
        const a = el.getPointAtLength(tail);
        const b = el.getPointAtLength(h);
        g.setAttribute("x1", `${a.x}`);
        g.setAttribute("y1", `${a.y}`);
        g.setAttribute("x2", `${b.x + 0.01}`);
        g.setAttribute("y2", `${b.y + 0.01}`);
      }
      frame = requestAnimationFrame(tick);
    };
    el.setAttribute("stroke-dasharray", `0 ${total}`);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [d, seed]);
  return (
    <g className="ui-ao-flow">
      <defs>
        <linearGradient ref={grad} id={id} gradientUnits="userSpaceOnUse">
          <stop offset="0%" className={"ui-ao-flow__stop"} stopOpacity={0} />
          <stop offset="100%" className={"ui-ao-flow__stop"} stopOpacity={1} />
        </linearGradient>
      </defs>
      <path ref={path} className={"ui-ao-flow__line fill-none"} d={d} stroke={`url(#${id})`} />
    </g>
  );
}

function CanvasToolbar({
  zoom,
  onLocate,
  onFit,
  onZoom,
  onZoomReset,
}: {
  zoom: number;
  onLocate: () => void;
  onFit: () => void;
  onZoom: (factor: number) => void;
  onZoomReset: () => void;
}) {
  const btn = (label: string, icon: IconSvgElement, onClick: () => void, key?: string) => (
    <button
      type="button"
      className={"ui-ao-tb__btn relative grid place-items-center w-7 h-7"}
      aria-label={label}
      aria-keyshortcuts={key}
      data-tip={key ? `${label}  ${key}` : label}
      onClick={onClick}
    >
      <Icon icon={icon} size={16} />
    </button>
  );
  return (
    <div
      className={"ui-ao-tb absolute bottom-3.5 left-[50%] z-5 flex items-center gap-0.5 p-1"}
      role="toolbar"
      aria-label="Canvas"
      onKeyDown={(e) => {
        const list = [...e.currentTarget.querySelectorAll<HTMLElement>("button")].filter(
          (b) => b.offsetParent !== null,
        );
        const at = list.indexOf(getActiveElement() as HTMLElement);
        const next =
          e.key === "ArrowRight"
            ? list[(at + 1) % list.length]
            : e.key === "ArrowLeft"
              ? list[(at - 1 + list.length) % list.length]
              : e.key === "Home"
                ? list[0]
                : e.key === "End"
                  ? list[list.length - 1]
                  : undefined;
        if (!next || at < 0) return;
        e.preventDefault();
        next.focus();
      }}
    >
      {btn("Go to the next running agent", Location01Icon, onLocate)}
      <span className={"ui-ao-tb__sep w-[0.5px] h-4"} aria-hidden="true" />
      {btn("Fit to view", FitToScreenIcon, onFit, "⇧1")}
      {btn("Zoom out", MinusSignIcon, () => onZoom(1 / 1.2), "-")}
      <button
        type="button"
        className={"ui-ao-tb__zoom relative w-11 h-7 text-[12px] tabular-nums"}
        aria-label={`Zoom ${Math.round(zoom * 100)}%, reset to 100%`}
        data-tip="Reset to 100%"
        onClick={onZoomReset}
      >
        {Math.round(zoom * 100)}%
      </button>
      {btn("Zoom in", PlusSignIcon, () => onZoom(1.2), "+")}
    </div>
  );
}

const runTabs: AoRunTab[] = ["Trace", "Tokens & cost", "Events"];
const tabIcons: Record<AoRunTab, IconSvgElement> = {
  Trace: Layers01Icon,
  "Tokens & cost": Coins01Icon,
  Events: CheckListIcon,
};
const tabIds: Record<AoRunTab, string> = {
  Trace: "trace",
  "Tokens & cost": "tokens",
  Events: "events",
};

function RunPanel({
  height,
  folded,
  maxHeight,
  tab,
  narrow,
  order,
  agents,
  lives,
  spans,
  events,
  now,
  paused,
  totals,
  done,
  picked,
  openId,
  loading,
  onTab,
  onFold,
  onResize,
  onResizing,
  onPick,
}: {
  height: number;
  folded: boolean;
  maxHeight: number;
  tab: AoRunTab;
  narrow: boolean;
  order: AoAgent[];
  agents: Map<string, AoAgent>;
  lives: Map<string, Live>;
  spans: AoSpan[];
  events: AoEvent[];
  now: number;
  paused: boolean;
  totals: { tIn: number; tOut: number; tCached: number; cost: number };
  done: number;

  picked: Set<string> | null;
  openId: string | null;

  loading?: boolean;
  onTab: (tab: AoRunTab) => void;
  onFold: () => void;
  onResize: (height: number) => void;
  onResizing: (on: boolean) => void;
  onPick: (id: string) => void;
}) {
  const drag = useRef<{ y: number; h: number; s: number } | null>(null);
  const min = 160;
  const max = Math.max(min, maxHeight);
  const total = agents.size;
  const errors = loading ? 0 : events.filter((e) => e.type === "error").length;
  return (
    <section
      className={"ui-ao-run relative flex overflow-hidden"}
      data-folded={folded || undefined}
      aria-label="Run"
    >
      {!folded && (
        <div
          className={"ui-ao-run__grip absolute top-0 left-0 right-0 z-2 h-1.5"}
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
          onDoubleClick={() => onResize(256)}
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
      )}
      <header className={"ui-ao-run__head flex flex-none items-center gap-2 h-11"}>
        <div
          className={"ui-ao-tabs flex gap-0.5 min-w-0 overflow-x-auto"}
          role="tablist"
          aria-label="Run details"
          onKeyDown={(e) => rove(e, runTabs, tab, onTab)}
        >
          {runTabs.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              id={`ui-ao-tab-${tabIds[t]}`}
              aria-selected={!folded && tab === t}
              aria-controls={folded ? undefined : "ui-ao-run-body"}
              aria-label={
                t === "Events" && errors > 0
                  ? `${t}, ${errors} ${errors === 1 ? "error" : "errors"}`
                  : narrow
                    ? t
                    : undefined
              }
              tabIndex={tab === t ? 0 : -1}
              onClick={() => onTab(t)}
            >
              <Icon icon={tabIcons[t]} size={14} />
              <span>{t}</span>
              {t === "Events" && errors > 0 && (
                <span className={"ui-ao-tabs__count min-w-4 text-[11px] leading-4 text-center"}>
                  {number0.format(errors)}
                </span>
              )}
            </button>
          ))}
        </div>
        {loading ? (
          <Loading
            label="Loading the run summary"
            className={
              "ui-ao-sum flex flex-1 items-center justify-end gap-4 min-w-0 text-[12px] leading-4"
            }
          >
            <div data-skel="">
              <span className={"ui-ao-skel-dd flex items-center gap-1.5 h-4"}>
                <Skeleton width={14} height={14} radius="50%" />
                <Skeleton width={28} height={8} />
              </span>
            </div>
            <div className="ui-ao-sum__time" data-skel="">
              <span className={"ui-ao-skel-dd flex items-center gap-1.5 h-4"}>
                <Icon icon={Clock01Icon} size={13} />
                <Skeleton width={38} height={8} />
              </span>
            </div>
            <div className="ui-ao-sum__tokens" data-skel="">
              <span className={"ui-ao-skel-dd flex items-center gap-1.5 h-4"}>
                <Icon icon={SparklesIcon} size={13} />
                <Skeleton width={40} height={8} />
              </span>
            </div>
            <div data-skel="">
              <span className={"ui-ao-skel-dd flex items-center gap-1.5 h-4"}>
                <Skeleton width={40} height={8} />
              </span>
            </div>
          </Loading>
        ) : (
          <dl
            className={
              "ui-ao-sum flex flex-1 items-center justify-end gap-4 min-w-0 text-[12px] leading-4"
            }
            aria-label="Run summary"
          >
            <div title={`${done}/${total} agents done`}>
              <dt
                className={
                  "ui-ao-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
                }
              >
                Agents done
              </dt>
              <dd>
                <Progress value={total ? done / total : 0} />
                <span className={"ui-ao-num tabular-nums"}>
                  {done}/{total}
                </span>
              </dd>
            </div>
            <div className="ui-ao-sum__time" title={paused ? "Paused" : "Elapsed"}>
              <dt
                className={
                  "ui-ao-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
                }
              >
                Elapsed
              </dt>
              <dd>
                <Icon icon={Clock01Icon} size={13} />
                <span className={"ui-ao-num tabular-nums"}>{clock(now)}</span>
              </dd>
            </div>
            <div
              className="ui-ao-sum__tokens"
              title={`${number0.format(totals.tIn)} in · ${number0.format(totals.tOut)} out · ${number0.format(totals.tCached)} cached`}
            >
              <dt
                className={
                  "ui-ao-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
                }
              >
                Tokens
              </dt>
              <dd>
                <Icon icon={SparklesIcon} size={13} />
                <span className={"ui-ao-num tabular-nums"}>{tokens(totals.tIn + totals.tOut)}</span>
              </dd>
            </div>
            <div title="Cost so far">
              <dt
                className={
                  "ui-ao-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
                }
              >
                Cost
              </dt>
              <dd>
                <span
                  className={
                    "ui-ao-num tabular-nums ui-ao-sum__cost min-w-10 text-right font-medium [color:var(--ui-shell-ink)]"
                  }
                >
                  {dollars(totals.cost)}
                </span>
              </dd>
            </div>
          </dl>
        )}
        <button
          type="button"
          className={
            "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-ao-run__fold"
          }
          aria-label={folded ? "Show run panel" : "Fold run panel"}
          aria-expanded={!folded}
          onClick={onFold}
        >
          <Icon icon={ArrowDown01Icon} size={15} />
        </button>
      </header>
      {!folded && (
        <div
          className={
            "ui-ao-run__body relative flex-1 min-h-0 overflow-auto [overscroll-behavior:contain] [scroll-padding:32px_0_8px]"
          }
          id="ui-ao-run-body"
          role="tabpanel"
          aria-labelledby={`ui-ao-tab-${tabIds[tab]}`}
          data-picking={picked ? "" : undefined}
        >
          {loading ? (
            <RunSkeleton tab={tab} order={order} />
          ) : !order.length && tab !== "Events" ? (
            <EmptyState
              bare
              title="No agents yet"
              text={
                tab === "Trace"
                  ? "Every LLM and tool call shows up here as a bar once the run starts."
                  : "Tokens and cost per agent show up here once the run starts."
              }
            />
          ) : tab === "Trace" ? (
            <TraceView
              order={order}
              spans={spans}
              now={now}
              picked={picked}
              openId={openId}
              narrow={narrow}
              onPick={onPick}
            />
          ) : tab === "Tokens & cost" ? (
            <TokensView
              order={order}
              lives={lives}
              agents={agents}
              totals={totals}
              picked={picked}
              onPick={onPick}
            />
          ) : (
            <EventsView events={events} agents={agents} picked={picked} onPick={onPick} />
          )}
        </div>
      )}
    </section>
  );
}

const SKEL_ROW = [128, 96, 112, 84, 140, 104, 92, 120];
const SKEL_SPAN: [number, number][] = [
  [0, 96],
  [2, 34],
  [4, 52],
  [10, 28],
  [18, 46],
  [24, 30],
  [36, 42],
  [48, 24],
];
const SKEL_TEXT = [260, 200, 236, 180, 248, 212, 192, 224];

function RunSkeleton({ tab, order }: { tab: AoRunTab; order: AoAgent[] }) {
  const depth = new Map<string, number>();
  order.forEach((a) => depth.set(a.id, a.parent ? (depth.get(a.parent) ?? 0) + 1 : 0));
  const level = (a: AoAgent) => ({ "--level": Math.min(depth.get(a.id) ?? 0, 6) }) as CSSProperties;
  if (tab === "Events")
    return (
      <Loading label="Loading events" className={"ui-ao-events m-0 list-none"}>
        {SKEL_TEXT.map((w, i) => (
          <div
            key={i}
            className={"ui-ao-event grid items-center gap-x-2.5 w-full h-8 text-[13px] text-left"}
            data-skel=""
          >
            <Skeleton width={36} height={8} />
            <Skeleton width={14} height={14} radius={4} />
            <Skeleton width={SKEL_ROW[i] - 24} height={10} className="ui-ao-skel-who" />
            <Skeleton width={w} height={10} />
            <Skeleton
              width={[52, 40, 60, 44][i % 4]}
              height={16}
              radius="calc(var(--ui-radius-sm, 5px) - 1px)"
              className="ui-ao-skel-tag"
            />
          </div>
        ))}
      </Loading>
    );
  if (tab === "Tokens & cost")
    return (
      <table
        className={"ui-ao-cost w-full min-w-0 text-[13px]"}
        aria-label="Tokens and cost per agent"
        aria-busy="true"
      >
        <thead>
          <tr>
            <th scope="col">Agent</th>
            <th scope="col" className="ui-ao-cost__model">
              Model
            </th>
            <th scope="col" data-num>
              Input
            </th>
            <th scope="col" data-num>
              Output
            </th>
            <th scope="col" data-num className="ui-ao-cost__cached">
              Cached
            </th>
            <th scope="col" data-num>
              Cost
            </th>
            <th scope="col" className="ui-ao-cost__share">
              <span
                className={
                  "ui-ao-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
                }
              >
                Share of the cost
              </span>
            </th>
            <th scope="col" data-num className="ui-ao-cost__branch">
              Branch
            </th>
          </tr>
        </thead>
        <tbody>
          {order.map((a, i) => {
            const n = i % 8;
            const num = (w: number) => (
              <span className={"ui-ao-skel-cell flex items-center h-[18px]"} data-num="">
                <Skeleton width={w} height={10} />
              </span>
            );
            return (
              <tr key={a.id} data-skel="">
                <th scope="row">
                  <span
                    className={"ui-ao-cost__agent flex items-center gap-2 min-w-0"}
                    style={level(a)}
                  >
                    <Skeleton width={20} height={20} radius={6} />
                    <Skeleton width={SKEL_ROW[n]} height={10} />
                  </span>
                </th>
                <td className="ui-ao-cost__model">
                  <span className={"ui-ao-skel-cell flex items-center h-[18px]"}>
                    <Skeleton width={[64, 80, 72][n % 3]} height={10} />
                  </span>
                </td>
                <td data-num>{num(36)}</td>
                <td data-num>{num(32)}</td>
                <td data-num className="ui-ao-cost__cached">
                  {num(36)}
                </td>
                <td data-num>{num(40)}</td>
                <td className="ui-ao-cost__share">
                  <Skeleton
                    width={`${[64, 28, 44, 16, 52, 36, 22, 40][n]}%`}
                    height={6}
                    radius={3}
                  />
                </td>
                <td data-num className="ui-ao-cost__branch" />
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  return (
    <div
      className={"ui-ao-trace relative min-w-0 pb-2"}
      style={{ "--range": 100 } as CSSProperties}
    >
      <div
        className={
          "ui-ao-trace__axis sticky top-0 z-2 h-7 text-[10px] font-medium leading-4 uppercase"
        }
        aria-hidden="true"
      >
        <span>Agent · call</span>
        <span className={"ui-ao-trace__ticks relative self-stretch"} />
        <span />
      </div>
      <Loading label="Loading the trace" className={"ui-ao-trace__rows relative pt-1 outline-none"}>
        {order.map((a, i) => {
          const n = i % 8;
          const [start, width] = SKEL_SPAN[n];
          return (
            <div
              key={a.id}
              className={"ui-ao-trace__row relative text-[13px] cursor-pointer outline-none"}
              data-skel=""
              style={level(a)}
            >
              <span className={"ui-ao-trace__name flex items-center gap-1.5 min-w-0"}>
                <span
                  className={"ui-ao-trace__chev grid flex-none place-items-center w-4 h-[18px]"}
                />
                <Skeleton width={20} height={20} radius={6} className="ui-ao-skel-mark" />
                <Skeleton width={SKEL_ROW[n]} height={10} />
              </span>
              <span className={"ui-ao-trace__track relative self-stretch min-w-0"}>
                <span
                  className={"ui-ao-skel-bar absolute"}
                  style={{ left: `${start}%`, width: `${width}%` }}
                >
                  <Skeleton height={10} radius={4} />
                </span>
              </span>
              <span
                className={
                  "ui-ao-trace__len text-[12px] text-right [color:var(--ui-shell-muted)] whitespace-nowrap ui-ao-skel-len flex items-center justify-end h-[18px]"
                }
              >
                <Skeleton width={[32, 24, 28][n % 3]} height={8} />
              </span>
            </div>
          );
        })}
      </Loading>
    </div>
  );
}

const HOUR = 3600;

const RANGES = [
  10,
  15,
  20,
  30,
  45,
  60,
  90,
  120,
  180,
  300,
  450,
  600,
  900,
  1200,
  1800,
  HOUR,
  2 * HOUR,
  3 * HOUR,
  4 * HOUR,
  6 * HOUR,
  8 * HOUR,
  12 * HOUR,
  18 * HOUR,
  24 * HOUR,
  36 * HOUR,
  48 * HOUR,
  72 * HOUR,
  168 * HOUR,
].map((s) => s * 1000);
const STEPS = [
  2,
  3,
  5,
  10,
  15,
  20,
  30,
  60,
  120,
  300,
  600,
  900,
  1800,
  HOUR,
  2 * HOUR,
  3 * HOUR,
  6 * HOUR,
  12 * HOUR,
  24 * HOUR,
].map((s) => s * 1000);

const rangeFor = (ms: number) =>
  RANGES.find((r) => r >= ms * 1.06) ??
  Math.ceil((ms * 1.06) / (24 * HOUR * 1000)) * 24 * HOUR * 1000;
const tickLabel = (v: number) => {
  const s = Math.round(v / 1000);
  if (s < 60) return `${s}s`;
  if (s < HOUR) return s % 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s / 60}m`;
  const m = Math.round(s / 60) % 60;
  return m ? `${Math.floor(s / HOUR)}h ${m}m` : `${s / HOUR}h`;
};

function TraceView({
  order,
  spans,
  now,
  picked,
  openId,
  narrow,
  onPick,
}: {
  order: AoAgent[];
  spans: AoSpan[];
  now: number;
  picked: Set<string> | null;
  openId: string | null;
  narrow: boolean;
  onPick: (id: string) => void;
}) {
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const [active, setActive] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const axis = useRef<HTMLSpanElement>(null);
  const [axisW, setAxisW] = useState(0);

  useLayoutEffect(() => {
    const el = axis.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setAxisW(el.offsetWidth));
    ro.observe(el);
    setAxisW(el.offsetWidth);
    return () => ro.disconnect();
  }, []);
  const most = narrow ? 4 : axisW ? clamp(Math.floor(axisW / 88), 2, 8) : 8;
  const range = rangeFor(now);
  const step =
    STEPS.find((s) => range / s <= most) ??
    Math.ceil(range / most / (24 * HOUR * 1000)) * 24 * HOUR * 1000;
  const ticks = Array.from({ length: Math.floor(range / step) + 1 }, (_, i) => i * step);
  const isOpen = (a: AoAgent) => toggled[a.id] ?? a.id === openId;
  const byAgent = useMemo(() => {
    const m = new Map<string, AoSpan[]>();
    spans.forEach((s) => m.set(s.agent, [...(m.get(s.agent) ?? []), s]));
    return m;
  }, [spans]);
  const depth = useMemo(() => {
    const d = new Map<string, number>();
    order.forEach((a) => d.set(a.id, a.parent ? (d.get(a.parent) ?? 0) + 1 : 0));
    return d;
  }, [order]);
  type Row = { key: string; agent: AoAgent; span?: AoSpan; own?: AoSpan; level: number };
  const rows: Row[] = [];
  order.forEach((a) => {
    const all = byAgent.get(a.id) ?? [];
    const own = all.find((s) => s.kind === "agent");
    rows.push({ key: a.id, agent: a, own, level: depth.get(a.id) ?? 0 });
    if (isOpen(a))
      all
        .filter((s) => s.kind !== "agent")
        .forEach((s) =>
          rows.push({ key: s.id, agent: a, span: s, level: (depth.get(a.id) ?? 0) + 1 }),
        );
  });
  const current = active && rows.some((r) => r.key === active) ? active : rows[0]?.key;

  useEffect(() => {
    if (!openId) return;
    const body = list.current?.closest<HTMLElement>(".ui-ao-run__body");
    const row = list.current?.querySelector<HTMLElement>(`[data-row="${openId}"]`);
    if (!body || !row) return;
    const top = row.offsetTop - 34;
    if (top < body.scrollTop || top + 80 > body.scrollTop + body.clientHeight)
      body.scrollTo({ top: Math.max(0, top - 8), behavior: reducedMotion() ? "auto" : "smooth" });
  }, [openId]);

  const bar = (s: AoSpan | undefined, calls?: AoSpan[]) => {
    if (!s) return null;
    const end = s.end ?? now;
    const d = Math.max(1, end - s.start);
    return (
      <span
        className={"ui-ao-bar absolute h-3.5 overflow-hidden rounded-[4px]"}
        data-kind={s.kind}
        data-status={s.status}
        style={{ "--s": Math.max(0, s.start), "--d": Math.max(0, end - s.start) } as CSSProperties}
      >
        {calls?.map((c) => (
          <i
            key={c.id}
            className={"ui-ao-bar__call absolute top-0.5 bottom-0.5 min-w-0.5 rounded-[2px]"}
            data-kind={c.kind}
            data-status={c.status}
            style={{
              left: `${((c.start - s.start) / d) * 100}%`,
              width: `${(Math.max(0, Math.min(c.end ?? now, end) - c.start) / d) * 100}%`,
            }}
          />
        ))}
      </span>
    );
  };
  const len = (s?: AoSpan) => (s ? took((s.end ?? now) - s.start) : "");

  return (
    <div
      className={"ui-ao-trace relative min-w-0 pb-2"}
      style={{ "--range": range } as CSSProperties}
    >
      <div
        className={
          "ui-ao-trace__axis sticky top-0 z-2 h-7 text-[10px] font-medium leading-4 uppercase"
        }
        aria-hidden="true"
      >
        <span>Agent · call</span>
        <span ref={axis} className={"ui-ao-trace__ticks relative self-stretch"}>
          {ticks
            .filter((t) => t < range || ticks.length < 3)
            .map((t) => (
              <span key={t} style={{ "--v": t } as CSSProperties}>
                {tickLabel(t)}
              </span>
            ))}
        </span>
        <span />
      </div>
      <div
        ref={list}
        className={"ui-ao-trace__rows relative pt-1 outline-none"}
        role="tree"
        aria-label="Trace"
        onKeyDown={(e) => {
          const row = (getActiveElement() as HTMLElement | null)?.closest<HTMLElement>(
            "[data-row]",
          );
          const r = rows.find((x) => x.key === row?.dataset.row);
          const go = (key?: string) =>
            key &&
            list.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(key)}"]`)?.focus();
          if (r && !r.span && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
            e.preventDefault();
            const calls = (byAgent.get(r.agent.id)?.length ?? 1) - 1;
            const opened = isOpen(r.agent) && calls > 0;
            if (e.key === "ArrowRight") {
              if (opened) go(rows[rows.indexOf(r) + 1]?.key);
              else if (calls) setToggled((t) => ({ ...t, [r.agent.id]: true }));
            } else if (opened) setToggled((t) => ({ ...t, [r.agent.id]: false }));
            else go(r.agent.parent);
            return;
          }
          if (r?.span && e.key === "ArrowLeft") {
            e.preventDefault();
            go(r.agent.id);
            return;
          }
          if (r && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            onPick(r.agent.id);
            return;
          }
          roveRows(e, "[data-row]");
        }}
      >
        <span
          className={"ui-ao-trace__grid absolute top-0 bottom-0 pointer-events-none"}
          aria-hidden="true"
        >
          {ticks.map((t) => (
            <i key={t} style={{ "--v": t } as CSSProperties} />
          ))}
          <b
            className={"ui-ao-trace__now absolute top-0 bottom-0 w-px"}
            style={{ "--v": now } as CSSProperties}
          />
        </span>
        {rows.map((r) => {
          const kept = !picked || picked.has(r.agent.id);
          const s = r.span ?? r.own;
          const open = !r.span && isOpen(r.agent);
          const calls = (byAgent.get(r.agent.id)?.length ?? 1) - 1;
          return (
            <div
              key={r.key}
              className={"ui-ao-trace__row relative text-[13px] cursor-pointer outline-none"}
              data-row={r.key}
              data-span={r.span ? "" : undefined}
              data-faded={!kept || undefined}
              data-open={r.agent.id === openId || undefined}
              role="treeitem"
              aria-level={r.level + 1}
              aria-expanded={r.span || !calls ? undefined : open}
              aria-selected={r.span ? undefined : r.agent.id === openId}
              aria-label={
                r.span
                  ? `${r.span.name}, ${r.span.kind === "llm" ? "LLM call" : "tool call"}, ${r.span.status === "running" ? "running" : len(r.span)}${r.span.detail ? `, ${r.span.detail}` : ""}`
                  : `${r.agent.name}, ${STATUS[r.agent.status]}${s ? `, ${len(s)}` : ""}`
              }
              tabIndex={current === r.key ? 0 : -1}
              style={{ "--level": Math.min(r.level, 6) } as CSSProperties}
              onFocus={() => setActive(r.key)}
              onClick={() => onPick(r.agent.id)}
            >
              <span className={"ui-ao-trace__name flex items-center gap-1.5 min-w-0"}>
                {!r.span &&
                  (calls > 0 ? (
                    <button
                      type="button"
                      className={"ui-ao-trace__chev grid flex-none place-items-center w-4 h-[18px]"}
                      tabIndex={-1}
                      aria-hidden="true"
                      data-open={open || undefined}
                      onClick={(e) => {
                        e.stopPropagation();
                        setToggled((t) => ({ ...t, [r.agent.id]: !open }));
                      }}
                    >
                      <Icon icon={ArrowRight01Icon} size={11} stroke={2.2} />
                    </button>
                  ) : (
                    <span
                      className={"ui-ao-trace__chev grid flex-none place-items-center w-4 h-[18px]"}
                      aria-hidden="true"
                    />
                  ))}
                {r.span ? (
                  <span
                    className={"ui-ao-swatch flex-none w-2 h-2 rounded-[2px]"}
                    data-kind={r.span.kind}
                    data-status={r.span.status}
                    aria-hidden="true"
                  />
                ) : (
                  <span
                    className={
                      "ui-ao-mark grid flex-none place-items-center w-6 h-6 rounded-[7px] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-text)] ui-ao-mark--small"
                    }
                    aria-hidden="true"
                  >
                    <ModelMark agent={r.agent} />
                  </span>
                )}
                <span
                  className={
                    "ui-ao-trace__title min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                  }
                  dir="auto"
                  title={r.span ? r.span.name : r.agent.name}
                >
                  {r.span ? r.span.name : r.agent.name}
                </span>
                {r.span?.detail && (
                  <span
                    className={
                      "ui-ao-trace__detail min-w-0 overflow-hidden text-[12px] whitespace-nowrap text-ellipsis"
                    }
                    title={r.span.detail}
                    dir="auto"
                  >
                    {r.span.detail}
                  </span>
                )}
                {!r.span && r.agent.status !== "done" && (
                  <span
                    className={"ui-ao-trace__state grid flex-none place-items-center w-3.5 ml-auto"}
                    data-status={r.agent.status}
                    title={STATUS[r.agent.status]}
                  >
                    <StatusGlyph status={r.agent.status} />
                  </span>
                )}
              </span>
              <span className={"ui-ao-trace__track relative self-stretch min-w-0"}>
                {bar(s, !r.span && !open ? byAgent.get(r.agent.id)?.slice(1) : undefined)}
              </span>
              <span
                className={
                  "ui-ao-trace__len text-[12px] text-right [color:var(--ui-shell-muted)] whitespace-nowrap ui-ao-num tabular-nums"
                }
              >
                {r.agent.status === "queued" ? "Queued" : len(s)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TokensView({
  order,
  lives,
  agents,
  totals,
  picked,
  onPick,
}: {
  order: AoAgent[];
  lives: Map<string, Live>;
  agents: Map<string, AoAgent>;
  totals: { tIn: number; tOut: number; tCached: number; cost: number };
  picked: Set<string> | null;
  onPick: (id: string) => void;
}) {
  const [active, setActive] = useState<string | null>(null);
  const depth = new Map<string, number>();
  order.forEach((a) => depth.set(a.id, a.parent ? (depth.get(a.parent) ?? 0) + 1 : 0));
  const branch = (id: string): number =>
    (lives.get(id)?.cost ?? 0) +
    order.filter((a) => a.parent === id).reduce((n, a) => n + branch(a.id), 0);
  const top = Math.max(0.0001, ...order.map((a) => lives.get(a.id)?.cost ?? 0));
  const current = active && agents.has(active) ? active : order[0]?.id;
  return (
    <table
      className={"ui-ao-cost w-full min-w-0 text-[13px]"}
      aria-label="Tokens and cost per agent"
    >
      <thead>
        <tr>
          <th scope="col">Agent</th>
          <th scope="col" className="ui-ao-cost__model">
            Model
          </th>
          <th scope="col" data-num>
            Input
          </th>
          <th scope="col" data-num>
            Output
          </th>
          <th scope="col" data-num className="ui-ao-cost__cached">
            Cached
          </th>
          <th scope="col" data-num>
            Cost
          </th>
          <th scope="col" className="ui-ao-cost__share">
            <span
              className={
                "ui-ao-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
              }
            >
              Share of the cost
            </span>
          </th>
          <th scope="col" data-num className="ui-ao-cost__branch">
            Branch
          </th>
        </tr>
      </thead>
      <tbody
        onKeyDown={(e) =>
          e.key === "Enter" || e.key === " " ? undefined : roveRows(e, "tr[tabindex]")
        }
      >
        {order.map((a) => {
          const l = lives.get(a.id)!;
          const kids = order.some((b) => b.parent === a.id);
          return (
            <tr
              key={a.id}
              data-faded={(picked && !picked.has(a.id)) || undefined}
              tabIndex={current === a.id ? 0 : -1}
              aria-label={`${a.name}: ${number0.format(l.tokensIn)} input, ${number0.format(l.tokensOut)} output, ${number0.format(l.tokensCached)} cached tokens, ${dollars(l.cost)}${kids ? `, branch ${dollars(branch(a.id))}` : ""}`}
              onFocus={() => setActive(a.id)}
              onClick={() => onPick(a.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onPick(a.id);
                }
              }}
            >
              <th scope="row">
                <span
                  className={"ui-ao-cost__agent flex items-center gap-2 min-w-0"}
                  style={{ "--level": Math.min(depth.get(a.id) ?? 0, 6) } as CSSProperties}
                >
                  <span
                    className={
                      "ui-ao-mark grid flex-none place-items-center w-6 h-6 rounded-[7px] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-text)] ui-ao-mark--small"
                    }
                    aria-hidden="true"
                  >
                    <ModelMark agent={a} />
                  </span>
                  <span
                    className={"ui-ao-cost__name min-w-0 overflow-hidden text-ellipsis"}
                    dir="auto"
                    title={a.name}
                  >
                    {a.name}
                  </span>
                </span>
              </th>
              <td className="ui-ao-cost__model" title={a.model}>
                {a.model}
              </td>
              <td data-num>{a.status === "queued" || !l.counted ? "–" : tokens(l.tokensIn)}</td>
              <td data-num>{a.status === "queued" || !l.counted ? "–" : tokens(l.tokensOut)}</td>
              <td data-num className="ui-ao-cost__cached">
                {a.status === "queued" || !l.counted ? "–" : tokens(l.tokensCached)}
              </td>
              <td data-num data-strong>
                {a.status === "queued" || !l.priced ? "–" : dollars(l.cost)}
              </td>
              <td className="ui-ao-cost__share" aria-hidden="true">
                <span className={"ui-ao-cost__bar block h-1.5 rounded-[3px]"}>
                  <i style={{ width: `${(l.cost / top) * 100}%` }} />
                </span>
              </td>
              <td data-num className="ui-ao-cost__branch">
                {kids ? dollars(branch(a.id)) : ""}
              </td>
            </tr>
          );
        })}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">Run</th>
          <td className="ui-ao-cost__model" />
          <td data-num>{tokens(totals.tIn)}</td>
          <td data-num>{tokens(totals.tOut)}</td>
          <td data-num className="ui-ao-cost__cached">
            {tokens(totals.tCached)}
          </td>
          <td data-num data-strong>
            {dollars(totals.cost)}
          </td>
          <td className="ui-ao-cost__share" />
          <td data-num className="ui-ao-cost__branch" />
        </tr>
      </tfoot>
    </table>
  );
}

const eventIcons: Record<AoEventType, IconSvgElement> = {
  start: PlayIcon,
  handoff: WorkflowSquare01Icon,
  tool: Task01Icon,
  approval: Clock01Icon,
  error: Alert02Icon,
  retry: RepeatIcon,
  done: Tick02Icon,
};
const eventLabels: Record<AoEventType, string> = {
  start: "Start",
  handoff: "Handoff",
  tool: "Tool call",
  approval: "Approval",
  error: "Error",
  retry: "Retry",
  done: "Done",
};

function EventsView({
  events,
  agents,
  picked,
  onPick,
}: {
  events: AoEvent[];
  agents: Map<string, AoAgent>;
  picked: Set<string> | null;
  onPick: (id: string) => void;
}) {
  const [active, setActive] = useState<string | null>(null);
  if (!events.length)
    return (
      <EmptyState
        bare
        title="Nothing yet"
        text="Handoffs, tool calls and errors show up here as the run goes."
      />
    );
  const current = active && events.some((e) => e.id === active) ? active : events[0].id;
  return (
    <ol
      className={"ui-ao-events m-0 list-none"}
      aria-label="Events, newest first"
      onKeyDown={(e) => roveRows(e, "button[data-event]")}
    >
      {events.map((ev) => {
        const a = agents.get(ev.agent);
        return (
          <li key={ev.id} data-faded={(picked && !picked.has(ev.agent)) || undefined}>
            <button
              type="button"
              data-event={ev.id}
              className={"ui-ao-event grid items-center gap-x-2.5 w-full h-8 text-[13px] text-left"}
              data-type={ev.type}
              aria-label={`${clock(ev.at)}, ${a?.name ?? "Run"}, ${eventLabels[ev.type]}: ${ev.text}`}
              tabIndex={current === ev.id ? 0 : -1}
              onFocus={() => setActive(ev.id)}
              onClick={() => a && onPick(a.id)}
            >
              <span
                className={
                  "ui-ao-event__at text-[12px] [color:var(--ui-shell-muted)] ui-ao-num tabular-nums"
                }
              >
                {clock(ev.at)}
              </span>
              <Icon icon={eventIcons[ev.type]} size={14} />
              <span
                className={
                  "ui-ao-event__who min-w-0 overflow-hidden font-medium whitespace-nowrap text-ellipsis"
                }
                dir="auto"
                title={a?.name}
              >
                {a?.name ?? "Run"}
              </span>
              <span
                className={
                  "ui-ao-event__text min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                }
                dir="auto"
                title={ev.text}
              >
                {ev.text}
              </span>
              <span
                className={"ui-ao-tag flex-none text-[11px] leading-4 whitespace-nowrap"}
                data-type={ev.type}
              >
                {eventLabels[ev.type]}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

type PanelTab = "Overview" | "Tasks" | "Context";
const panelTabs: PanelTab[] = ["Overview", "Tasks", "Context"];

function AgentPanel({
  agent: a,
  live,
  branch,
  parent,
  kids,
  retry,
  retryOf,
  tools,
  sheet,
  panelRef,
  onPick,
  onResolve,
  onClose,
}: {
  agent: AoAgent;
  live: Live;
  branch?: number;
  parent?: AoAgent;
  kids: AoAgent[];

  retry?: AoAgent;
  retryOf?: AoAgent;
  tools: AoTool[];
  sheet: boolean;
  panelRef: RefObject<HTMLElement | null>;
  onPick: (id: string) => void;
  onResolve: (answer: "approve" | "reject") => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<PanelTab>("Overview");
  const rows = a.tasks ?? [];

  const used = [...new Set([...(a.tools ?? []), ...rows.flatMap((r) => (r.tool ? [r.tool] : []))])]
    .map((id) => ({
      tool: tools.find((t) => t.id === id),
      id,
      calls: rows.filter((r) => r.tool === id).length,
    }))
    .sort((x, y) => y.calls - x.calls);
  const ctx = useMemo(() => contextOf(a, tools), [a, tools]);

  const answer = (x: "approve" | "reject") => {
    onResolve(x);
    requestAnimationFrame(() =>
      panelRef.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus(),
    );
  };
  const agentRow = (x: AoAgent, label?: string) => (
    <li key={x.id}>
      <button
        type="button"
        className={"ui-ao-row flex items-center gap-2.5 w-full h-9 text-[13px] text-left"}
        aria-label={`${x.name}, ${label ?? x.model}, ${STATUS[x.status]}`}
        onClick={() => onPick(x.id)}
      >
        <span
          className={
            "ui-ao-mark grid flex-none place-items-center w-6 h-6 rounded-[7px] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-text)] ui-ao-mark--small"
          }
          aria-hidden="true"
        >
          <ModelMark agent={x} />
        </span>
        <span
          className={
            "ui-ao-row__name flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
          }
          dir="auto"
          title={x.name}
        >
          {x.name}
        </span>
        <span
          className={
            "ui-ao-row__meta flex-none max-w-[40%] overflow-hidden text-[12px] whitespace-nowrap text-ellipsis [color:var(--ui-shell-muted)]"
          }
        >
          {label ?? x.model}
        </span>
        <StatusChip status={x.status} />
      </button>
    </li>
  );
  return (
    <aside
      ref={panelRef}
      className={"ui-ao-panel absolute top-2.5 right-2.5 z-7 flex flex-col outline-none"}
      data-sheet={sheet || undefined}
      tabIndex={-1}
      aria-labelledby="ui-ao-panel-title"
      role={sheet ? "dialog" : "region"}
      aria-modal={sheet || undefined}
      onKeyDown={sheet ? trapTab : undefined}
    >
      <header className={"ui-ao-panel__head flex flex-none items-center gap-2.5 h-14"}>
        <span
          className={
            "ui-ao-mark grid flex-none place-items-center w-6 h-6 rounded-[7px] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-text)] ui-ao-mark--big"
          }
          aria-hidden="true"
        >
          <ModelMark agent={a} />
        </span>
        <span className={"ui-ao-panel__title grid flex-1 min-w-0"}>
          <b id="ui-ao-panel-title" title={a.name} dir="auto">
            {a.name}
          </b>
          <small title={[a.model, a.role].filter(Boolean).join(" · ")}>
            {[a.model, a.role].filter(Boolean).join(" · ")}
          </small>
        </span>
        <StatusChip status={a.status} />
        <button
          type="button"
          className={
            "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
          }
          aria-label="Close agent panel"
          aria-keyshortcuts="Escape"
          onClick={onClose}
        >
          <Icon icon={Cancel01Icon} size={15} />
        </button>
      </header>
      <div
        className={"ui-ao-panel__tabs flex flex-none gap-0.5"}
        role="tablist"
        aria-label={`${a.name} details`}
        onKeyDown={(e) => rove(e, panelTabs, tab, setTab)}
      >
        {panelTabs.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`ui-ao-ptab-${t}`}
            aria-selected={tab === t}
            aria-controls="ui-ao-panel-body"
            tabIndex={tab === t ? 0 : -1}
            onClick={() => setTab(t)}
          >
            {t}
            {t === "Tasks" && rows.length > 0 && (
              <span className={"ui-ao-panel__count text-[12px] tabular-nums"}>{rows.length}</span>
            )}
          </button>
        ))}
      </div>
      <div
        className={"ui-ao-panel__body flex gap-4 min-h-0 overflow-y-auto"}
        id="ui-ao-panel-body"
        role="tabpanel"
        tabIndex={0}
        aria-labelledby={`ui-ao-ptab-${tab}`}
        data-tab={tab}
      >
        {tab === "Overview" && (
          <>
            <p className={"ui-ao-panel__task m-0 text-[13px] leading-5"} dir="auto">
              {a.task}
            </p>
            {a.status === "waiting" && a.ask && (
              <div
                className={"ui-ao-note grid gap-2.5"}
                role="group"
                aria-label="Waiting for your answer"
              >
                <span className={"ui-ao-note__text flex gap-2 text-[13px] leading-5"}>
                  <Icon icon={Clock01Icon} size={14} />
                  <span dir="auto">{a.ask}</span>
                </span>
                <span className={"ui-ao-note__actions flex justify-end gap-1.5"}>
                  <button
                    type="button"
                    className={
                      "ui-ao-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease]"
                    }
                    onClick={() => answer("reject")}
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    className={
                      "ui-ao-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease] ui-ao-btn--primary"
                    }
                    onClick={() => answer("approve")}
                  >
                    <Icon icon={Tick02Icon} size={14} />
                    Approve
                  </button>
                </span>
              </div>
            )}
            {a.error && (
              <div className={"ui-ao-note grid gap-2.5"} data-tone="error">
                <span className={"ui-ao-note__text flex gap-2 text-[13px] leading-5"}>
                  <Icon icon={Alert02Icon} size={14} />
                  <span dir="auto">{a.error}</span>
                </span>
                {retry && (
                  <button
                    type="button"
                    className={
                      "ui-ao-link-btn inline-flex items-center gap-1 h-6 ml-3.5 text-[12px] font-medium"
                    }
                    onClick={() => onPick(retry.id)}
                  >
                    Retried as {retry.name}
                    <Icon icon={ArrowRight01Icon} size={12} />
                  </button>
                )}
              </div>
            )}
            <dl className={"ui-ao-stats grid grid-cols-2 m-0"}>
              <div>
                <dt>Time</dt>
                <dd className={"ui-ao-num tabular-nums"}>
                  {live.ms === undefined ? "–" : took(live.ms)}
                </dd>
              </div>
              <div
                title={`${number0.format(live.tokensIn)} in · ${number0.format(live.tokensOut)} out · ${number0.format(live.tokensCached)} cached`}
              >
                <dt>Tokens</dt>
                <dd className={"ui-ao-num tabular-nums"}>
                  {a.status === "queued" || !live.counted
                    ? "–"
                    : tokens(live.tokensIn + live.tokensOut)}
                </dd>
              </div>
              <div>
                <dt>Cost</dt>
                <dd className={"ui-ao-num tabular-nums"}>
                  {a.status === "queued" || !live.priced ? "–" : dollars(live.cost)}
                </dd>
              </div>
              {branch !== undefined ? (
                <div title="The agent and everything it started">
                  <dt>Branch</dt>
                  <dd className={"ui-ao-num tabular-nums"}>{dollars(branch)}</dd>
                </div>
              ) : (
                <div>
                  <dt>Cached</dt>
                  <dd className={"ui-ao-num tabular-nums"}>
                    {a.status === "queued" || !live.counted ? "–" : tokens(live.tokensCached)}
                  </dd>
                </div>
              )}
            </dl>
            {used.length > 0 && (
              <section className={"ui-ao-section grid gap-1.5"}>
                <h3
                  className={
                    "ui-ao-label flex gap-1.5 m-0 text-[10px] font-medium leading-4 uppercase"
                  }
                >
                  Tools
                </h3>
                <ul className={"ui-ao-list grid gap-0.5 p-0 list-none"}>
                  {used.map((u) => (
                    <li
                      key={u.id}
                      className={
                        "ui-ao-row flex items-center gap-2.5 w-full h-9 text-[13px] text-left"
                      }
                      data-static
                    >
                      <span
                        className={
                          "ui-ao-tool grid flex-none place-items-center w-5 h-5 rounded-[5px] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-text)] ui-ao-tool--row"
                        }
                        aria-hidden="true"
                      >
                        {u.tool ? <Icon icon={u.tool.icon} size={12} /> : null}
                      </span>
                      <span
                        className={
                          "ui-ao-row__name flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                        }
                      >
                        {u.tool?.label ?? u.id}
                      </span>
                      <span
                        className={
                          "ui-ao-row__meta flex-none max-w-[40%] overflow-hidden text-[12px] whitespace-nowrap text-ellipsis [color:var(--ui-shell-muted)] ui-ao-num tabular-nums"
                        }
                      >
                        {u.calls === 0 ? "Not used" : u.calls === 1 ? "1 call" : `${u.calls} calls`}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {kids.length > 0 && (
              <section className={"ui-ao-section grid gap-1.5"}>
                <h3
                  className={
                    "ui-ao-label flex gap-1.5 m-0 text-[10px] font-medium leading-4 uppercase"
                  }
                >
                  Sub-agents{" "}
                  <span className={"ui-ao-num tabular-nums"}>
                    {kids.filter((k) => k.status === "done").length}/{kids.length}
                  </span>
                </h3>
                <ul className={"ui-ao-list grid gap-0.5 p-0 list-none"}>
                  {kids.map((k) => agentRow(k))}
                </ul>
              </section>
            )}
            {(parent || retryOf) && (
              <section className={"ui-ao-section grid gap-1.5"}>
                <h3
                  className={
                    "ui-ao-label flex gap-1.5 m-0 text-[10px] font-medium leading-4 uppercase"
                  }
                >
                  {retryOf ? "Retries" : "Started by"}
                </h3>
                <ul className={"ui-ao-list grid gap-0.5 p-0 list-none"}>
                  {retryOf ? agentRow(retryOf, "Attempt 1") : parent && agentRow(parent)}
                </ul>
              </section>
            )}
          </>
        )}
        {tab === "Tasks" &&
          (rows.length ? (
            <TaskList rows={rows} tools={tools} name={a.name} />
          ) : (
            <EmptyState
              bare
              title="No tasks yet"
              text={
                a.status === "queued"
                  ? "It starts once the agent before it is done."
                  : "Completed tasks show up here."
              }
            />
          ))}
        {tab === "Context" && (
          <ContextMap
            blocks={ctx.blocks}
            limit={ctx.limit}
            model={a.model}
            modelIcon={<ModelMark agent={a} />}
          />
        )}
      </div>
    </aside>
  );
}

function TaskList({ rows, tools, name }: { rows: AoTaskRow[]; tools: AoTool[]; name: string }) {
  const done = rows.filter((r) => (r.status ?? "done") === "done").length;
  return (
    <section className={"ui-ao-section grid gap-1.5"}>
      <h3 className={"ui-ao-label flex gap-1.5 m-0 text-[10px] font-medium leading-4 uppercase"}>
        Tasks{" "}
        <span className={"ui-ao-num tabular-nums"}>
          {done}/{rows.length}
        </span>
      </h3>
      <ul className={"ui-ao-todo grid m-0 p-0 list-none"} aria-label={`Tasks of ${name}`}>
        {rows.map((r, i) => {
          const st = r.status ?? "done";
          const tool = tools.find((t) => t.id === r.tool);
          return (
            <li key={i} className={"ui-ao-todo__item grid gap-2.5"} data-status={st}>
              <span
                className={"ui-ao-todo__check grid place-items-center w-4 h-4 mt-0.5 rounded-[50%]"}
                role="img"
                aria-label={st === "done" ? "Done" : st === "running" ? "In progress" : "Failed"}
              >
                {st === "running" ? (
                  <Spin />
                ) : (
                  <Icon icon={st === "failed" ? Alert02Icon : Tick02Icon} size={10} stroke={2.6} />
                )}
              </span>
              <span className={"ui-ao-todo__body grid gap-0.5 min-w-0"}>
                <span
                  className={
                    "ui-ao-todo__task overflow-hidden text-[13px] leading-5 whitespace-nowrap text-ellipsis"
                  }
                  title={r.task}
                  dir="auto"
                >
                  {r.task}
                </span>
                <span
                  className={
                    "ui-ao-todo__meta flex items-center gap-1 min-w-0 text-[12px] leading-4 whitespace-nowrap"
                  }
                >
                  {tool && (
                    <>
                      <Icon icon={tool.icon} size={12} />
                      <span className={"ui-ao-todo__tool flex-none"}>{tool.label}</span>
                      <i aria-hidden="true">·</i>
                    </>
                  )}
                  <span
                    className={"ui-ao-todo__result overflow-hidden text-ellipsis"}
                    title={st === "running" ? undefined : r.result || undefined}
                    dir="auto"
                  >
                    {st === "running" ? "Working on it…" : r.result || "–"}
                  </span>
                </span>
              </span>
              <span
                className={
                  "ui-ao-todo__nums grid [justify-items:end] [align-content:start] text-[12px] leading-5 [color:var(--ui-shell-muted)] ui-ao-num tabular-nums"
                }
              >
                <span>{tokens(r.tokens)}</span>
                <span>{st === "running" ? "…" : r.ms ? took(r.ms) : "–"}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
