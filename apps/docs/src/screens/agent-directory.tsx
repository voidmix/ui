"use client";

import { useWindowKeyDown } from "./internal/accessibility";
import "./agent-directory.css";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import { createPortal } from "react-dom";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactElement,
} from "react";
import AiMagicIcon from "@hugeicons/core-free-icons/AiMagicIcon";
import Analytics01Icon from "@hugeicons/core-free-icons/Analytics01Icon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import GlobalSearchIcon from "@hugeicons/core-free-icons/GlobalSearchIcon";
import Brain02Icon from "@hugeicons/core-free-icons/Brain02Icon";
import Calendar03Icon from "@hugeicons/core-free-icons/Calendar03Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import CheckListIcon from "@hugeicons/core-free-icons/CheckListIcon";
import InboxIcon from "@hugeicons/core-free-icons/InboxIcon";
import LeftToRightListBulletIcon from "@hugeicons/core-free-icons/LeftToRightListBulletIcon";
import Message01Icon from "@hugeicons/core-free-icons/Message01Icon";
import GridViewIcon from "@hugeicons/core-free-icons/GridViewIcon";
import PauseIcon from "@hugeicons/core-free-icons/PauseIcon";
import PlayIcon from "@hugeicons/core-free-icons/PlayIcon";
import PlusSignIcon from "@hugeicons/core-free-icons/PlusSignIcon";
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon";
import Shield01Icon from "@hugeicons/core-free-icons/Shield01Icon";
import Task01Icon from "@hugeicons/core-free-icons/Task01Icon";
import UserMultiple02Icon from "@hugeicons/core-free-icons/UserMultiple02Icon";
import {
  WorkspaceShellScreen,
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
import { isTyping } from "./internal/is-typing";
import {
  ClaudeLogo,
  OpenAILogo,
  GeminiLogo,
} from "../../../../packages/ui/src/internal/model-logos";
import {
  SlackLogo,
  DriveLogo,
  StripeLogo,
  HubSpotLogo,
  GmailLogo,
  LinearLogo,
} from "../../../../packages/ui/src/internal/integration-logos";

export type AgentStatus = "working" | "idle" | "paused";
export type TeamAgent = {
  id: string;
  name: string;

  role: string;

  color: string;
  model: string;
  status: AgentStatus;

  doing?: string;

  lastRun?: number;

  runs: number;

  cost: number;

  daily?: number[];

  owner?: string;
  instructions?: string;
  skills?: string[];
  apps?: string[];
  recent?: { title: string; state: "done" | "failed" | "running"; at: number }[];
};
type Scope = "all" | AgentStatus;
type View = "grid" | "list";

const nav: ShellNavItem[] = [
  { label: "Thread", icon: Message01Icon },
  { label: "Inbox", icon: InboxIcon, count: 2 },
  { label: "Agents", icon: UserMultiple02Icon },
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

const MIN = 60_000;
const HOUR = 60 * MIN;
export const makeSampleAgents = (now = Date.now()): TeamAgent[] => [
  {
    id: "builder",
    name: "Billing reviewer",
    role: "Prepares refund drafts",
    color: "#0190fe",
    model: "Opus 5.5",
    status: "working",
    doing: "Reconciling charges for batch RB-2417",
    runs: 38,
    cost: 46.2,
    owner: "Alex Morgan",
    instructions:
      "Match every refund request to its captured charge. Send requests above the review threshold to Finance, then prepare a draft for a person to approve.",
    skills: ["Payment reconciliation", "Refund policy"],
    apps: ["GitHub", "Linear", "Slack"],
    recent: [
      { title: "Refund batch RB-2417", state: "running", at: now - 6 * MIN },
      { title: "Compare two receipts for RF-6138", state: "done", at: now - 3 * HOUR },
      { title: "Check the previous refund batch", state: "done", at: now - 26 * HOUR },
    ],
  },
  {
    id: "reviewer",
    name: "Inventory reconciler",
    role: "Verifies warehouse counts",
    color: "#a651f0",
    model: "Sonnet 5.5",
    status: "working",
    doing: "Reviewing three east aisle variances",
    runs: 64,
    cost: 21.8,
    owner: "Alex Morgan",
    instructions:
      "Compare handheld counts with the ledger. Attach a location to every variance and request a recount before changing stock totals.",
    skills: ["Inventory comparison"],
    apps: ["GitHub", "Slack"],
    recent: [
      { title: "Reconcile east aisle inventory", state: "running", at: now - 4 * MIN },
      { title: "Check late inbound stock", state: "done", at: now - 2 * HOUR },
      { title: "Verify the annex count", state: "done", at: now - 5 * HOUR },
    ],
  },
  {
    id: "writer",
    name: "Handover coordinator",
    role: "Prepares shift handovers",
    color: "#ee3e9e",
    model: "Sonnet 5.5",
    status: "working",
    doing: "Summarizing unassigned dispatch work",
    runs: 27,
    cost: 12.4,
    owner: "Priya Shah",
    instructions:
      "Put blocked work first. Each line needs an owner and an expected next step. Ask the supervisor to review the handover before posting it.",
    skills: ["Shift summaries", "Task assignment"],
    apps: ["Google Drive", "Slack", "Gmail"],
    recent: [
      { title: "Prepare the dispatch handover", state: "running", at: now - 2 * MIN },
      { title: "Archive the morning handover", state: "done", at: now - 20 * MIN },
      { title: "Send the revised loading instructions", state: "done", at: now - HOUR },
    ],
  },
  {
    id: "ops",
    name: "Dispatch lead",
    role: "Coordinates dock reservations",
    color: "#13b3a0",
    model: "GPT-6 mini",
    status: "idle",
    lastRun: now - 7 * MIN,
    runs: 112,
    cost: 8.6,
    owner: "Jonas Weber",
    instructions:
      "Reserve an unloading slot after the carrier confirms their arrival. If the requested bay is unavailable, present alternatives with their transfer costs.",
    skills: ["Arrival estimates", "Dock reservations"],
    apps: ["HubSpot", "Stripe", "GitHub"],
    recent: [
      { title: "Reserve a slot at Dock 4", state: "failed", at: now - 7 * MIN },
      { title: "Confirm the relief truck’s arrival", state: "done", at: now - 9 * HOUR },
    ],
  },
  {
    id: "researcher",
    name: "Researcher",
    role: "Checks carrier service terms",
    color: "#f28a2e",
    model: "Gemini 3.8 Pro",
    status: "idle",
    lastRun: now - 2 * HOUR,
    runs: 9,
    cost: 31.5,
    owner: "Priya Shah",
    instructions:
      "Quote the applicable clause and record when the carrier last revised it. Flag conflicting documents for the dispatch team.",
    skills: ["Deep research", "Competitor watch"],
    apps: ["Web", "Google Drive"],
    recent: [{ title: "Verify the annex transfer terms", state: "done", at: now - 2 * HOUR }],
  },
  {
    id: "support",
    name: "Support",
    role: "Triage damaged-delivery reports",
    color: "#e8b000",
    model: "Grok 5",
    status: "paused",
    lastRun: now - 3 * 24 * HOUR,
    runs: 0,
    cost: 0,
    owner: "Jonas Weber",
    instructions:
      "Match photos to parcel labels and request the missing evidence. Route payment disputes to the billing queue.",
    skills: ["Brand voice"],
    apps: ["Gmail", "Slack"],
    recent: [{ title: "Triage 14 damage reports", state: "done", at: now - 3 * 24 * HOUR }],
  },
];

const STATUS: Record<AgentStatus, string> = { working: "Working", idle: "Idle", paused: "Paused" };
const euro = new Intl.NumberFormat("en-IE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
const euro2 = new Intl.NumberFormat("en-IE", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const number0 = new Intl.NumberFormat("en");

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const euroCompact = new Intl.NumberFormat("en-IE", {
  style: "currency",
  currency: "EUR",
  notation: "compact",
  maximumFractionDigits: 1,
});
const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const ago = (at: number, now: number) => {
  const m = Math.max(0, Math.round((now - at) / MIN));
  if (m < 1) return "just now";
  if (m < 60) return rtf.format(-m, "minute");
  const h = Math.round(m / 60);
  if (h < 24) return rtf.format(-h, "hour");
  return rtf.format(-Math.round(h / 24), "day");
};

const COLORS = ["#0190fe", "#a651f0", "#13b3a0", "#ee3e9e", "#f28a2e", "#e8b000"];
const MODELS = [
  "Opus 5.5",
  "Sonnet 5.5",
  "Haiku 5.5",
  "GPT-6",
  "GPT-6 mini",
  "Gemini 3.8 Pro",
  "Gemini 3.8 Flash",
  "Grok 5",
];

function dailyOf(a: TeamAgent) {
  if (a.daily?.length) return a.daily.slice(-14);
  let seed = [...a.id].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) >>> 0;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  return Array.from({ length: 14 }, (_, i) =>
    a.runs ? Math.max(0, Math.round((a.runs / 7) * (i < 7 ? 0.8 : 1) * (0.35 + rnd() * 1.3))) : 0,
  );
}

const mono = (d: string) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d={d} />
  </svg>
);
const LOGOS: Record<string, () => ReactElement> = {
  GitHub: () =>
    mono(
      "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12",
    ),
  Notion: () =>
    mono(
      "M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z",
    ),
  Linear: LinearLogo,
  Slack: SlackLogo,
  Gmail: GmailLogo,
  "Google Drive": DriveLogo,
  HubSpot: HubSpotLogo,
  Stripe: StripeLogo,
};

const XaiLogo = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M3.005 8.858 11.788 21.4h3.904L6.908 8.858zM6.905 15.825 3 21.402h3.907l1.951-2.788zM16.585 2l-6.75 9.64 1.953 2.79L20.492 2zM17.292 21.402h3.205V6.16l-3.205 4.58z" />
  </svg>
);

const ModelLogo = ({ model }: { model: string }) => {
  const m = model.toLowerCase();
  const L = /gpt|o\d|openai/.test(m)
    ? OpenAILogo
    : m.includes("gemini")
      ? GeminiLogo
      : m.includes("grok")
        ? XaiLogo
        : /opus|sonnet|haiku|claude/.test(m)
          ? ClaudeLogo
          : null;
  return L ? (
    <span
      className={"ui-agn-model-logo grid flex-none place-items-center w-3 h-3"}
      aria-hidden="true"
    >
      <L />
    </span>
  ) : null;
};

const ModelName = ({ model }: { model: string }) => (
  <span className={"ui-agn-model inline-flex items-center gap-[5px] min-w-0"}>
    <ModelLogo model={model} />
    <span>{model}</span>
  </span>
);

const AppLogo = ({ name }: { name: string }) => {
  const L = LOGOS[name];
  return L ? (
    <L />
  ) : name === "Web" ? (
    <Icon icon={GlobalSearchIcon} size={10} />
  ) : (
    <b>{name.slice(0, 1)}</b>
  );
};

function AppTiles({ apps }: { apps: string[] }) {
  const shown = apps.length > 4 ? apps.slice(0, 3) : apps;
  return (
    <span
      className={"ui-agn-apps flex items-center gap-2 min-w-0 h-5 text-[12.5px]"}
      title={apps.join(", ")}
    >
      <span className={"ui-agn-apps__tiles inline-flex flex-none p-px"} aria-hidden="true">
        {shown.map((a) => (
          <span
            key={a}
            className={
              "ui-agn-apps__tile grid flex-none place-items-center w-[18px] h-[18px] rounded-[5px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_0.5px_var(--agn-edge),_0_1px_1.5px_rgba(0,_0,_0,_0.06)] [color:var(--ui-shell-ink)]"
            }
          >
            <AppLogo name={a} />
          </span>
        ))}
        {apps.length > 4 && (
          <span
            className={
              "ui-agn-apps__tile grid flex-none place-items-center w-[18px] h-[18px] rounded-[5px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_0.5px_var(--agn-edge),_0_1px_1.5px_rgba(0,_0,_0,_0.06)] [color:var(--ui-shell-ink)] ui-agn-apps__tile--more"
            }
          >
            +{apps.length - 3}
          </span>
        )}
      </span>
      <span className={"ui-agn-apps__text min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"}>
        {apps.length
          ? `Access to ${apps.length} ${apps.length === 1 ? "app" : "apps"}`
          : "No app access yet"}
      </span>
    </span>
  );
}

const StatusTag = ({ status }: { status: AgentStatus }) => (
  <span
    className={
      "ui-agn-status inline-flex flex-none items-center h-5 rounded-[6px] text-[11.5px] font-medium whitespace-nowrap"
    }
    data-status={status}
  >
    {STATUS[status]}
  </span>
);

function AgentMark({
  id,
  color,
  busy,
  size,
}: {
  id: string;
  color?: string;
  busy?: boolean;
  size?: "lg";
}) {
  return (
    <span
      className={"ui-agn-mark grid flex-none gap-[1.5px] w-4 h-4"}
      data-busy={busy || undefined}
      data-size={size}
      style={color ? ({ "--agn-mark": color } as CSSProperties) : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id || "agent").map((on, i) => (
        <i key={i} data-on={on ? "" : undefined} style={{ animationDelay: `${WAVE[i]}ms` }} />
      ))}
    </span>
  );
}

export type AgentDirectoryScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  workspace?: string;

  agents?: TeamAgent[];
  defaultView?: View;

  defaultOpen?: string | null;

  onPause?: (agent: TeamAgent, paused: boolean) => void;

  onMessage?: (agent: TeamAgent) => void;

  onCreate?: (agent: TeamAgent) => void;

  loading?: boolean;

  empty?: boolean;
};

export function AgentDirectoryScreen({
  workspace = "Harborline",
  agents: agentsProp,
  defaultView = "grid",
  defaultOpen = "builder",
  onPause,
  onMessage,
  onCreate,
  loading,
  empty: emptyProp,
  onNavigate,
  ...props
}: AgentDirectoryScreenProps) {
  const empty = !!emptyProp && !loading;

  const [sample] = useState(() => makeSampleAgents());
  const list = agentsProp ?? sample;
  const [items, setItems] = useState(() => (empty ? [] : list));
  useEffect(() => setItems(empty ? [] : list), [list, empty]);
  const [view, setView] = useState<View>(defaultView);
  const [scope, setScope] = useState<Scope>("all");
  const [opened, setOpened] = useState<string | null>(defaultOpen);
  const [creating, setCreating] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [toast, showToast] = useToast();
  const root = useRef<HTMLDivElement>(null);
  const newBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => {
    if (!fresh) return;
    const t = window.setTimeout(() => setFresh(null), 1400);
    return () => window.clearTimeout(t);
  }, [fresh]);

  const shown = items.filter((a) => scope === "all" || a.status === scope);
  const count = (s: Scope) =>
    s === "all" ? items.length : items.filter((a) => a.status === s).length;
  const agent = loading ? undefined : items.find((a) => a.id === opened);

  const pause = (a: TeamAgent) => {
    const paused = a.status !== "paused";
    setItems((l) =>
      l.map((x) =>
        x.id === a.id
          ? {
              ...x,
              status: paused ? "paused" : "idle",
              doing: undefined,
              lastRun: x.lastRun ?? Date.now(),
            }
          : x,
      ),
    );
    showToast(paused ? `${a.name} paused` : `${a.name} is back`);
    onPause?.(a, paused);
  };
  const message = (a: TeamAgent) => (onMessage ? onMessage(a) : onNavigate?.("Thread"));
  const create = (a: TeamAgent) => {
    setItems((l) => [...l, a]);
    setCreating(false);
    setScope("all");
    setFresh(a.id);
    setOpened(a.id);
    ws.show("agent");
    showToast(`${a.name} joined the team`);
    onCreate?.(a);
  };

  const ws = useWorkArea({
    tabs: [
      {
        id: "agent",
        title: loading ? "Loading" : agent ? agent.name : "Agent",
        icon: UserMultiple02Icon,
        content: loading ? (
          <PanelSkeleton />
        ) : agent ? (
          <AgentPanel
            key={agent.id}
            agent={agent}
            now={now}
            onPause={() => pause(agent)}
            onMessage={() => message(agent)}
            onPermissions={() => onNavigate?.("Permissions")}
            onSkills={() => onNavigate?.("Skills")}
          />
        ) : (
          <div className="ui-agn-panel ui-agn-panel--empty">
            <EmptyState
              bare
              title="Nothing open"
              text="Pick an agent to see what it does, what it can use and what it worked on."
            />
          </div>
        ),
      },
    ],
    defaultTabs: ["agent"],
    newTab: false,
  });
  const show = (id: string) => {
    setOpened(id);
    ws.show("agent");
  };

  const targets = () => [...(root.current?.querySelectorAll<HTMLElement>("[data-agent]") ?? [])];
  const step = (dir: number) => {
    const l = targets();
    if (!l.length) return;
    const i = l.indexOf(getActiveElement() as HTMLElement);
    (i < 0 ? l[0] : l[Math.min(l.length - 1, Math.max(0, i + dir))])?.focus();
  };
  useWindowKeyDown((e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const t = getActiveElement();
    if (
      (t && t !== document.body && !root.current?.contains(t)) ||
      isTyping(t) ||
      document.querySelector(".ui-agn-modal, .ui-as-popover")
    )
      return;
    const k = e.key.toLowerCase();
    if (k === "j" || k === "k") {
      e.preventDefault();
      step(k === "j" ? 1 : -1);
    }
  });
  const onGridKey = (e: KeyboardEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).dataset.agent === undefined) return;
    if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    step(e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1);
  };
  const arrowPick = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const l = [...e.currentTarget.querySelectorAll<HTMLElement>("button")];
    const i = l.indexOf(getActiveElement() as HTMLElement);
    const next = l[(i + (e.key === "ArrowRight" ? 1 : l.length - 1)) % l.length];
    e.preventDefault();
    next?.focus();
    next?.click();
  };

  return (
    <WorkspaceShellScreen
      active="Agents"
      nav={nav}
      groups={groups}
      workspace={workspace}
      workspaceMeta="Pro · Personal"
      sideCards={false}
      workArea={ws}
      panelTitle="Agent"
      panelWidth={{ default: 360, min: 300, max: 520 }}
      onNavigate={onNavigate}
      {...props}
    >
      <div ref={root} className={"ui-agn relative flex flex-col h-full min-h-0"} data-view={view}>
        <div
          className={"ui-agn__toolbar flex flex-none items-center justify-between gap-3 box-border"}
        >
          <span
            className={"ui-agn__scopes flex gap-1 min-w-0 overflow-x-auto m-[-2px] p-0.5"}
            role="tablist"
            aria-label="Agents"
            onKeyDown={arrowPick}
          >
            {(["all", "working", "idle", "paused"] as const).map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={scope === id}
                tabIndex={scope === id ? 0 : -1}
                onClick={() => setScope(id)}
              >
                {id === "all" ? "All agents" : STATUS[id]}
                {!loading && <span className={"ui-agn-num tabular-nums"}>{count(id)}</span>}
              </button>
            ))}
          </span>
          <span className={"ui-agn__tools flex flex-none items-center gap-1"}>
            <span
              className={"ui-agn__views inline-flex gap-0.5 mr-1"}
              role="radiogroup"
              aria-label="View"
              onKeyDown={arrowPick}
            >
              {(["grid", "list"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={view === v}
                  aria-label={v === "grid" ? "Grid" : "List"}
                  data-tip={v === "grid" ? "Grid" : "List"}
                  tabIndex={view === v ? 0 : -1}
                  onClick={() => setView(v)}
                >
                  <Icon icon={v === "grid" ? GridViewIcon : LeftToRightListBulletIcon} size={15} />
                </button>
              ))}
            </span>
            <button
              ref={newBtn}
              type="button"
              className={
                "ui-agn__new inline-flex flex-none items-center gap-1.5 h-7 text-[13px] font-medium whitespace-nowrap"
              }
              aria-haspopup="dialog"
              onClick={() => setCreating(true)}
            >
              <Icon icon={PlusSignIcon} size={14} />
              <span>New agent</span>
            </button>
          </span>
        </div>

        <div className={"ui-agn__scroll flex-1 min-h-0 overflow-auto"}>
          {loading ? (
            <Loading
              label="Loading agents"
              className={
                view === "grid" ? "ui-agn-grid grid gap-2.5" : "ui-agn-rows flex flex-col gap-0.5"
              }
            >
              {[0, 1, 2, 3, 4, 5].map((i) =>
                view === "grid" ? (
                  <div
                    key={i}
                    className={
                      "ui-agn-card relative min-w-0 rounded-[12px] [background:var(--ui-shell-card)] [box-shadow:inset_0_0_0_0.5px_var(--agn-edge)] [transition:box-shadow_160ms_ease,_background-color_160ms_ease]"
                    }
                    data-skel=""
                  >
                    <div className={"ui-agn-card__main grid gap-3 w-full p-3.5 text-left"}>
                      <span className={"ui-agn-card__top flex items-center gap-2.5 min-w-0"}>
                        <Skeleton width={22} height={22} radius={6} />
                        <span className="ui-agn-card__titles">
                          <span className={"ui-agn-skel flex items-center h-5"}>
                            <Skeleton width={[90, 70, 84][i % 3]} height={10} />
                          </span>
                          <span className={"ui-agn-skel flex items-center h-5 ui-agn-skel--sm"}>
                            <Skeleton width={[130, 110, 150][i % 3]} height={8} />
                          </span>
                        </span>
                      </span>
                      <span className={"ui-agn-skel flex items-center h-5"}>
                        <Skeleton width="76%" height={9} />
                      </span>
                      <span
                        className={
                          "ui-agn-card__foot flex items-center justify-between gap-2 min-w-0"
                        }
                      >
                        <Skeleton width={64} height={16} radius={5} />
                        <Skeleton width={70} height={8} />
                      </span>
                    </div>
                  </div>
                ) : (
                  <div
                    key={i}
                    className={"ui-agn-row rounded-[10px] [transition:background-color_120ms_ease]"}
                    data-skel=""
                  >
                    <div
                      className={
                        "ui-agn-row__main flex items-center gap-3 w-full h-[42px] text-[13px] text-left"
                      }
                    >
                      <Skeleton width={16} height={16} radius={4} />
                      <Skeleton width={[90, 70, 84][i % 3]} height={10} />
                      <span className="ui-agn-row__doing">
                        <Skeleton width="60%" height={9} />
                      </span>
                    </div>
                  </div>
                ),
              )}
            </Loading>
          ) : items.length === 0 ? (
            <div className={"ui-agn__none flex min-h-full flex-col justify-center"}>
              <EmptyState
                icon={UserMultiple02Icon}
                title="No agents yet"
                text="An agent works for you in the background – give it a job, the apps it may use, and it reports back here."
                action={
                  <button
                    type="button"
                    className={
                      "ui-agn-btn inline-flex items-center gap-1.5 h-7 [padding:0_12px_0_10px] [border-radius:calc(var(--ui-radius,_7px)_+_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[12.5px] font-medium [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease,_opacity_140ms_ease]"
                    }
                    onClick={() => setCreating(true)}
                  >
                    <Icon icon={PlusSignIcon} size={14} />
                    New agent
                  </button>
                }
              />
            </div>
          ) : shown.length === 0 ? (
            <p className={"ui-agn__nothing text-[13px]"}>
              No {STATUS[scope as AgentStatus].toLowerCase()} agents right now.
            </p>
          ) : view === "grid" ? (
            <ul className={"ui-agn-grid grid gap-2.5"} onKeyDown={onGridKey}>
              {shown.map((a, i) => (
                <li
                  key={a.id}
                  className={
                    "ui-agn-card relative min-w-0 rounded-[12px] [background:var(--ui-shell-card)] [box-shadow:inset_0_0_0_0.5px_var(--agn-edge)] [transition:box-shadow_160ms_ease,_background-color_160ms_ease] ui-as-rise"
                  }
                  style={{ "--i": i } as CSSProperties}
                  data-status={a.status}
                  data-fresh={fresh === a.id || undefined}
                >
                  <button
                    type="button"
                    className={"ui-agn-card__main grid gap-3 w-full p-3.5 text-left"}
                    data-agent={a.id}
                    aria-current={opened === a.id || undefined}
                    aria-label={`${a.name}, ${a.role}. ${a.status === "working" ? (a.doing ?? "Working") : STATUS[a.status]}`}
                    onClick={() => show(a.id)}
                  >
                    <span className={"ui-agn-card__top flex items-center gap-2.5 min-w-0"}>
                      <span
                        className="ui-agn-card__tile"
                        style={{ "--agn-mark": a.color } as CSSProperties}
                      >
                        <AgentMark id={a.id} color={a.color} busy={a.status === "working"} />
                      </span>
                      <span className="ui-agn-card__titles">
                        <span
                          className={
                            "ui-agn-card__name overflow-hidden text-[13px] font-medium leading-5 whitespace-nowrap text-ellipsis"
                          }
                          dir="auto"
                          title={a.name}
                        >
                          {a.name}
                        </span>
                        <span
                          className={
                            "ui-agn-card__role overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
                          }
                          dir="auto"
                          title={a.role}
                        >
                          {a.role}
                        </span>
                      </span>
                      <StatusTag status={a.status} />
                    </span>
                    <AppTiles apps={a.apps ?? []} />
                    <span
                      className={
                        "ui-agn-card__foot flex items-center justify-between gap-2 min-w-0"
                      }
                    >
                      <span
                        className={
                          "ui-agn-chip inline-flex items-center min-w-0 max-w-[60%] overflow-hidden rounded-[5px] text-[11.5px] leading-[18px] whitespace-nowrap text-ellipsis"
                        }
                      >
                        <ModelName model={a.model} />
                      </span>
                      <span
                        className={
                          "ui-agn-card__stats inline-flex flex-none gap-0 text-[12px] [color:var(--ui-shell-faint)] ui-agn-num tabular-nums"
                        }
                      >
                        <span title={`${number0.format(a.runs)} runs this week`}>
                          {compact.format(a.runs)} runs
                        </span>
                        <span title={`${euro2.format(a.cost)} this week`}>
                          {a.cost >= 10_000 ? euroCompact.format(a.cost) : euro.format(a.cost)}
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <ul className={"ui-agn-rows flex flex-col gap-0.5"} onKeyDown={onGridKey}>
              {shown.map((a, i) => (
                <li
                  key={a.id}
                  className={
                    "ui-agn-row rounded-[10px] [transition:background-color_120ms_ease] ui-as-rise"
                  }
                  style={{ "--i": i } as CSSProperties}
                  data-status={a.status}
                  data-fresh={fresh === a.id || undefined}
                >
                  <button
                    type="button"
                    className={
                      "ui-agn-row__main flex items-center gap-3 w-full h-[42px] text-[13px] text-left"
                    }
                    data-agent={a.id}
                    aria-current={opened === a.id || undefined}
                    aria-label={`${a.name}, ${a.role}. ${a.status === "working" ? (a.doing ?? "Working") : STATUS[a.status]}`}
                    onClick={() => show(a.id)}
                  >
                    <AgentMark id={a.id} color={a.color} busy={a.status === "working"} />
                    <b
                      className={
                        "ui-agn-row__name flex-none w-24 overflow-hidden font-medium whitespace-nowrap text-ellipsis"
                      }
                      dir="auto"
                    >
                      {a.name}
                    </b>
                    <span
                      className={
                        "ui-agn-row__role min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                      }
                      dir="auto"
                    >
                      {a.role}
                    </span>
                    <span className={"ui-agn-row__apps flex flex-none w-[72px] min-w-0"}>
                      <AppTiles apps={a.apps ?? []} />
                    </span>
                    <span className={"ui-agn-row__tag flex-none w-[74px]"}>
                      <StatusTag status={a.status} />
                    </span>
                    <span
                      className={"ui-agn-row__model flex flex-none w-[104px] min-w-0 text-[12px]"}
                    >
                      <ModelName model={a.model} />
                    </span>
                    <span
                      className={
                        "ui-agn-row__num flex-none w-11 text-[12px] text-right [color:var(--ui-shell-faint)] ui-agn-num tabular-nums"
                      }
                    >
                      {compact.format(a.runs)}
                    </span>
                    <span
                      className={
                        "ui-agn-row__num flex-none w-11 text-[12px] text-right [color:var(--ui-shell-faint)] ui-agn-num tabular-nums"
                      }
                    >
                      {a.cost >= 10_000 ? euroCompact.format(a.cost) : euro.format(a.cost)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <span
          className={"ui-agn-sr absolute w-px h-px overflow-hidden whitespace-nowrap"}
          aria-live="polite"
        >
          {loading
            ? ""
            : `${count("working")} working, ${count("idle")} idle, ${count("paused")} paused`}
        </span>
      </div>
      {creating &&
        root.current?.closest(".ui-as-app") &&
        createPortal(
          <NewAgent
            taken={items.map((a) => a.id)}
            onCreate={create}
            onClose={() => {
              setCreating(false);
              newBtn.current?.focus();
            }}
          />,
          root.current.closest(".ui-as-app") as Element,
        )}
      {toast}
    </WorkspaceShellScreen>
  );
}

function RunsChart({ agent: a }: { agent: TeamAgent }) {
  const values = dailyOf(a);
  if (!values.some(Boolean)) return null;
  const raw = Math.max(1, ...values) / 2;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const stepV = Math.max(1, [1, 2, 5, 10].map((m) => m * pow).find((x) => x >= raw) ?? raw);
  const top = stepV * 2;
  return (
    <section className={"ui-agn-panel__section grid gap-2.5"} aria-label="Runs">
      <h3
        className={
          "ui-agn-panel__label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4 [color:var(--ui-shell-muted)] ui-agn-panel__label--split"
        }
      >
        Runs
        <span className={"ui-agn-num tabular-nums"}>
          {number0.format(a.runs)} this week · {euro2.format(a.cost)}
        </span>
      </h3>
      <div
        className={"ui-agn-chart grid gap-x-2.5 gap-y-1.5 mt-2"}
        style={{ "--agn-tone": a.color } as CSSProperties}
        data-off={a.status === "paused" || undefined}
        aria-hidden="true"
      >
        <div
          className={
            "ui-agn-chart__y flex flex-col justify-between h-[84px] [margin:-6px_0] text-[11px] leading-3 [color:var(--ui-shell-faint)] text-right ui-agn-num tabular-nums"
          }
        >
          {[top, stepV, 0].map((v) => (
            <span key={v}>{number0.format(v)}</span>
          ))}
        </div>
        <div className={"ui-agn-chart__plot relative h-[72px]"}>
          <i />
          <i />
          <i />
          <div className={"ui-agn-bars absolute inset-0 flex items-end justify-between"}>
            {values.map((v, i) => (
              <span
                key={i}
                data-now={i >= values.length - 7 || undefined}
                style={{
                  height: v ? `${Math.max(4, (v / top) * 100)}%` : "2px",
                  animationDelay: `${i * 24}ms`,
                }}
              />
            ))}
          </div>
        </div>
        <span />
        <div className={"ui-agn-chart__x flex justify-between text-[11px]"}>
          <span>2 weeks ago</span>
          <span>Today</span>
        </div>
      </div>
    </section>
  );
}

function AgentPanel({
  agent: a,
  now,
  onPause,
  onMessage,
  onPermissions,
  onSkills,
}: {
  agent: TeamAgent;
  now: number;
  onPause: () => void;
  onMessage: () => void;
  onPermissions: () => void;
  onSkills: () => void;
}) {
  const [more, setMore] = useState(false);
  const paused = a.status === "paused";
  return (
    <div className="ui-agn-panel" aria-label={a.name}>
      <div className={"ui-agn-panel__head flex items-center gap-2.5 min-w-0"}>
        <span className="ui-agn-panel__tile" style={{ "--agn-mark": a.color } as CSSProperties}>
          <AgentMark id={a.id} color={a.color} busy={a.status === "working"} />
        </span>
        <span className="ui-agn-panel__titles">
          <h2
            className={
              "ui-agn-panel__name m-0 overflow-hidden text-[13px] font-medium leading-5 whitespace-nowrap text-ellipsis"
            }
            dir="auto"
            title={a.name}
          >
            {a.name}
          </h2>
          <span
            className={
              "ui-agn-panel__role overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
            }
            dir="auto"
            title={a.role}
          >
            {a.role}
          </span>
        </span>
        <span className={"ui-agn-panel__acts flex flex-none gap-1.5"}>
          <button
            type="button"
            className={
              "ui-agn-btn inline-flex items-center gap-1.5 h-7 [padding:0_12px_0_10px] [border-radius:calc(var(--ui-radius,_7px)_+_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[12.5px] font-medium [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease,_opacity_140ms_ease] ui-agn-btn--primary"
            }
            aria-label="Message"
            onClick={onMessage}
          >
            <Icon icon={Message01Icon} size={14} />
            <span className="ui-agn-btn__label">Message</span>
          </button>
          <button
            type="button"
            className={
              "ui-agn-btn inline-flex items-center gap-1.5 h-7 [padding:0_12px_0_10px] [border-radius:calc(var(--ui-radius,_7px)_+_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[12.5px] font-medium [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease,_opacity_140ms_ease] ui-agn-btn--icon"
            }
            aria-label={paused ? "Resume" : "Pause"}
            data-tip={paused ? "Resume" : "Pause"}
            onClick={onPause}
          >
            <Icon icon={paused ? PlayIcon : PauseIcon} size={14} />
          </button>
        </span>
      </div>

      <dl
        className={
          "ui-agn-props grid [grid-template-columns:84px_minmax(0,_1fr)] items-center gap-y-1 m-0 text-[13px]"
        }
      >
        <dt>Status</dt>
        <dd>
          <span
            className={"ui-agn-dot flex-none w-[7px] h-[7px] rounded-[50%]"}
            data-status={a.status}
            aria-hidden="true"
          />
          <span dir="auto">
            {a.status === "working" ? (a.doing ?? "Working") : STATUS[a.status]}
          </span>
        </dd>
        <dt>Model</dt>
        <dd>
          <ModelName model={a.model} />
        </dd>
        {a.owner && (
          <>
            <dt>Reports to</dt>
            <dd>
              <span
                className={
                  "ui-agn-avatar grid leading-none flex-none place-items-center w-5 h-5 rounded-[50%] text-[9.5px] font-medium"
                }
                aria-hidden="true"
              >
                {a.owner
                  .split(" ")
                  .map((w) => w[0])
                  .slice(0, 2)
                  .join("")}
              </span>
              <span dir="auto">{a.owner}</span>
            </dd>
          </>
        )}
        {a.status !== "working" && a.lastRun && (
          <>
            <dt>Last ran</dt>
            <dd>{ago(a.lastRun, now)}</dd>
          </>
        )}
      </dl>

      <RunsChart agent={a} />

      {a.instructions && (
        <section className={"ui-agn-panel__section grid gap-2.5"} aria-label="Instructions">
          <h3
            className={
              "ui-agn-panel__label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4 [color:var(--ui-shell-muted)]"
            }
          >
            Instructions
          </h3>
          <div
            className={
              "ui-agn-well grid [justify-items:start] gap-1.5 py-3 px-3.5 rounded-[10px] [background:var(--agn-well)]"
            }
          >
            <p
              className={"ui-agn-instructions m-0 text-[13px] leading-5"}
              data-more={more || undefined}
              dir="auto"
            >
              {a.instructions}
            </p>
            {a.instructions.length > 140 && (
              <button
                type="button"
                className={
                  "ui-agn-link inline-flex items-center gap-0.5 h-[22px] rounded-[6px] text-[12px] font-normal"
                }
                aria-expanded={more}
                onClick={() => setMore((m) => !m)}
              >
                {more ? "Show less" : "Show all"}
              </button>
            )}
          </div>
        </section>
      )}

      {a.skills?.length || a.apps?.length ? (
        <section className={"ui-agn-panel__section grid gap-2.5"} aria-label="Skills and apps">
          {a.skills?.length ? (
            <>
              <h3
                className={
                  "ui-agn-panel__label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4 [color:var(--ui-shell-muted)] ui-agn-panel__label--split"
                }
              >
                Skills
                <button
                  type="button"
                  className={
                    "ui-agn-link inline-flex items-center gap-0.5 h-[22px] rounded-[6px] text-[12px] font-normal"
                  }
                  onClick={onSkills}
                >
                  Skills
                  <Icon icon={ArrowRight01Icon} size={12} />
                </button>
              </h3>
              <div className={"ui-agn-tags flex flex-wrap gap-1.5"}>
                {a.skills.map((s) => (
                  <span
                    key={s}
                    className={
                      "ui-agn-tag inline-flex items-center gap-1.5 max-w-full rounded-[8px] text-[12.5px] leading-[18px] wrap-anywhere"
                    }
                    dir="auto"
                  >
                    <Icon icon={AiMagicIcon} size={12} />
                    {s}
                  </span>
                ))}
              </div>
            </>
          ) : null}
          {a.apps?.length ? (
            <>
              <h3
                className={
                  "ui-agn-panel__label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4 [color:var(--ui-shell-muted)] ui-agn-panel__label--split ui-agn-panel__label--gap"
                }
              >
                Can use
                <button
                  type="button"
                  className={
                    "ui-agn-link inline-flex items-center gap-0.5 h-[22px] rounded-[6px] text-[12px] font-normal"
                  }
                  onClick={onPermissions}
                >
                  Permissions
                  <Icon icon={ArrowRight01Icon} size={12} />
                </button>
              </h3>
              <div className={"ui-agn-tags flex flex-wrap gap-1.5"}>
                {a.apps.map((s) => (
                  <span
                    key={s}
                    className={
                      "ui-agn-tag inline-flex items-center gap-1.5 max-w-full rounded-[8px] text-[12.5px] leading-[18px] wrap-anywhere"
                    }
                    dir="auto"
                  >
                    <span
                      className={
                        "ui-agn-apps__tile grid flex-none place-items-center w-[18px] h-[18px] rounded-[5px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_0.5px_var(--agn-edge),_0_1px_1.5px_rgba(0,_0,_0,_0.06)] [color:var(--ui-shell-ink)]"
                      }
                      aria-hidden="true"
                    >
                      <AppLogo name={s} />
                    </span>
                    {s}
                  </span>
                ))}
              </div>
            </>
          ) : null}
        </section>
      ) : null}

      <section className={"ui-agn-panel__section grid gap-2.5"} aria-label="Recent tasks">
        <h3
          className={
            "ui-agn-panel__label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4 [color:var(--ui-shell-muted)]"
          }
        >
          Recent tasks
        </h3>
        {a.recent?.length ? (
          <ul className={"ui-agn-recent grid gap-2"}>
            {a.recent.map((r, i) => (
              <li key={r.title + i}>
                <span
                  className={"ui-agn-state flex-none w-2 h-2 rounded-[50%]"}
                  data-state={r.state}
                  aria-hidden="true"
                />
                <span
                  className={
                    "ui-agn-recent__title flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                  }
                  dir="auto"
                  title={r.title}
                >
                  {r.title}
                </span>
                <span className={"ui-agn-faint"}>
                  {r.state === "running" ? "now" : ago(r.at, now)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={"ui-agn-faint"}>Nothing yet – give it a first task in the Thread.</p>
        )}
      </section>
    </div>
  );
}

function PanelSkeleton() {
  return (
    <Loading label="Loading the agent" className="ui-agn-panel ui-agn-panel--skel">
      <div className={"ui-agn-panel__head flex items-center gap-2.5 min-w-0"}>
        <Skeleton width={22} height={22} radius={6} />
        <span className="ui-agn-panel__titles">
          <span className={"ui-agn-skel flex items-center h-5"}>
            <Skeleton width={80} height={10} />
          </span>
          <span className={"ui-agn-skel flex items-center h-5 ui-agn-skel--sm"}>
            <Skeleton width={120} height={8} />
          </span>
        </span>
        <span className={"ui-agn-panel__acts flex flex-none gap-1.5"}>
          <Skeleton width={88} height={28} radius={8} />
          <Skeleton width={28} height={28} radius={8} />
        </span>
      </div>
      <div
        className={
          "ui-agn-props grid [grid-template-columns:84px_minmax(0,_1fr)] items-center gap-y-1 m-0 text-[13px] ui-agn-props--skel"
        }
      >
        {[120, 72, 96].map((w, i) => (
          <span key={i} className={"ui-agn-props__skel contents"}>
            <Skeleton width={52} height={9} />
            <Skeleton width={w} height={9} />
          </span>
        ))}
      </div>
      <div className={"ui-agn-panel__section grid gap-2.5"}>
        <Skeleton width={60} height={8} />
        <Skeleton width="100%" height={72} radius={8} />
      </div>
      <div className={"ui-agn-panel__section grid gap-2.5"}>
        <Skeleton width={80} height={8} />
        <div
          className={
            "ui-agn-well grid [justify-items:start] gap-1.5 py-3 px-3.5 rounded-[10px] [background:var(--agn-well)] ui-agn-well--skel"
          }
        >
          {[92, 84, 60].map((w, i) => (
            <span key={i} className={"ui-agn-skel flex items-center h-5"}>
              <Skeleton width={`${w}%`} height={9} />
            </span>
          ))}
        </div>
      </div>
    </Loading>
  );
}

function NewAgent({
  taken,
  onCreate,
  onClose,
}: {
  taken: string[];
  onCreate: (a: TeamAgent) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [model, setModel] = useState(MODELS[1]);
  const [color, setColor] = useState(COLORS[0]);
  const slug =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "agent";
  let id = slug;
  for (let n = 2; taken.includes(id); n++) id = `${slug}-${n}`;
  const ready = name.trim() && role.trim();
  const submit = () =>
    ready &&
    onCreate({
      id,
      name: name.trim(),
      role: role.trim(),
      color,
      model,
      status: "idle",
      runs: 0,
      cost: 0,
      lastRun: undefined,
      instructions: `You are ${name.trim()}. ${role.trim()}.`,
      skills: [],
      apps: [],
      recent: [],
    });
  return (
    <div
      className={
        "ui-agn-modal absolute inset-0 z-70 flex items-center justify-center py-6 px-4 [background:rgba(0,_0,_0,_0.16)] [animation:ui-agn-fade_180ms_ease_both]"
      }
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className={"ui-agn-modal__box flex flex-col w-full max-w-[460px] max-h-full overflow-auto"}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ui-agn-new-title"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            return onClose();
          }
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            return submit();
          }
          if (e.key !== "Tab") return;
          const l = [
            ...e.currentTarget.querySelectorAll<HTMLElement>(
              "button:not(:disabled), input, textarea",
            ),
          ];
          if (e.shiftKey && getActiveElement() === l[0])
            (e.preventDefault(), l[l.length - 1]?.focus());
          else if (!e.shiftKey && getActiveElement() === l[l.length - 1])
            (e.preventDefault(), l[0]?.focus());
        }}
      >
        <header className={"ui-agn-modal__head flex items-center gap-3"}>
          <span
            className={"ui-agn-panel__tile ui-agn-modal__preview w-9 h-9"}
            style={{ "--agn-mark": color } as CSSProperties}
          >
            <AgentMark key={id} id={id} color={color} size="lg" />
          </span>
          <span className={"ui-agn-modal__heading grid flex-1 min-w-0"}>
            <b id="ui-agn-new-title">New agent</b>
            <small>Give it a job – then the apps it may use</small>
          </span>
          <button
            type="button"
            className={
              "ui-agn-modal__close grid flex-none place-items-center self-start w-7 h-7 rounded-[7px]"
            }
            aria-label="Close"
            onClick={onClose}
          >
            <Icon icon={Cancel01Icon} size={15} />
          </button>
        </header>
        <div className={"ui-agn-modal__body grid gap-4"}>
          <label className={"ui-agn-field grid gap-1.5"}>
            <span>Name</span>
            <input
              autoFocus
              value={name}
              maxLength={40}
              placeholder="e.g. Scout"
              dir="auto"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className={"ui-agn-field grid gap-1.5"}>
            <span>What does it do?</span>
            <textarea
              rows={2}
              value={role}
              maxLength={120}
              placeholder="e.g. Finds leads that look like our best customers"
              dir="auto"
              onChange={(e) => setRole(e.target.value)}
            />
          </label>
          <div className={"ui-agn-field grid gap-1.5"}>
            <span id="ui-agn-new-model">Model</span>
            <div className="ui-agn-pick" role="radiogroup" aria-labelledby="ui-agn-new-model">
              {MODELS.map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={model === m}
                  onClick={() => setModel(m)}
                >
                  <ModelName model={m} />
                </button>
              ))}
            </div>
          </div>
          <div className={"ui-agn-field grid gap-1.5"}>
            <span id="ui-agn-new-color">Color</span>
            <div
              className={"ui-agn-swatches flex gap-2"}
              role="radiogroup"
              aria-labelledby="ui-agn-new-color"
            >
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={color === c}
                  aria-label={c}
                  style={{ "--agn-swatch": c } as CSSProperties}
                  onClick={() => setColor(c)}
                />
              ))}
            </div>
          </div>
        </div>
        <footer className={"ui-agn-modal__foot flex justify-end gap-2"}>
          <button
            type="button"
            className={"ui-agn-modal__cancel h-8 rounded-[8px] text-[13px]"}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className={
              "ui-agn__new inline-flex flex-none items-center gap-1.5 h-7 text-[13px] font-medium whitespace-nowrap"
            }
            disabled={!ready}
            onClick={submit}
          >
            Create agent
          </button>
        </footer>
      </div>
    </div>
  );
}
