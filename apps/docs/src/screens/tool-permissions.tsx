"use client";

import { useAnnouncement } from "./internal/accessibility";
import "./tool-permissions.css";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Analytics01Icon from "@hugeicons/core-free-icons/Analytics01Icon";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import BalanceScaleIcon from "@hugeicons/core-free-icons/BalanceScaleIcon";
import Brain02Icon from "@hugeicons/core-free-icons/Brain02Icon";
import Calendar03Icon from "@hugeicons/core-free-icons/Calendar03Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import CheckListIcon from "@hugeicons/core-free-icons/CheckListIcon";
import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon";
import CodeIcon from "@hugeicons/core-free-icons/CodeIcon";
import CursorTextIcon from "@hugeicons/core-free-icons/CursorTextIcon";
import Delete02Icon from "@hugeicons/core-free-icons/Delete02Icon";
import FlashIcon from "@hugeicons/core-free-icons/FlashIcon";
import EyeIcon from "@hugeicons/core-free-icons/EyeIcon";
import FileAddIcon from "@hugeicons/core-free-icons/FileAddIcon";
import GitMergeIcon from "@hugeicons/core-free-icons/GitMergeIcon";
import GitPullRequestIcon from "@hugeicons/core-free-icons/GitPullRequestIcon";
import Globe02Icon from "@hugeicons/core-free-icons/Globe02Icon";
import InboxIcon from "@hugeicons/core-free-icons/InboxIcon";
import LockIcon from "@hugeicons/core-free-icons/LockIcon";
import MailSend01Icon from "@hugeicons/core-free-icons/MailSend01Icon";
import Megaphone01Icon from "@hugeicons/core-free-icons/Megaphone01Icon";
import Message01Icon from "@hugeicons/core-free-icons/Message01Icon";
import MessageQuestionIcon from "@hugeicons/core-free-icons/MessageQuestionIcon";
import Plug01Icon from "@hugeicons/core-free-icons/Plug01Icon";
import MoneyReceive02Icon from "@hugeicons/core-free-icons/MoneyReceive02Icon";
import PencilEdit02Icon from "@hugeicons/core-free-icons/PencilEdit02Icon";
import Rocket01Icon from "@hugeicons/core-free-icons/Rocket01Icon";
import SecurityCheckIcon from "@hugeicons/core-free-icons/SecurityCheckIcon";
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon";
import Share08Icon from "@hugeicons/core-free-icons/Share08Icon";
import Shield01Icon from "@hugeicons/core-free-icons/Shield01Icon";
import ShoppingCart01Icon from "@hugeicons/core-free-icons/ShoppingCart01Icon";
import Tag01Icon from "@hugeicons/core-free-icons/Tag01Icon";
import Task01Icon from "@hugeicons/core-free-icons/Task01Icon";
import UserMultiple02Icon from "@hugeicons/core-free-icons/UserMultiple02Icon";
import type { IconSvgElement } from "@hugeicons/react";
import { Button } from "@voidmix/ui/components/button";
import {
  WorkspaceShellScreen,
  Dropdown,
  EmptyState,
  Icon,
  Loading,
  Skeleton,
  useWorkArea,
  type WorkspaceShellScreenProps,
  type MenuItem,
  type ShellGroup,
  type ShellNavItem,
} from "./workspace-shell";
import {
  SlackLogo,
  CalendarLogo,
  DriveLogo,
  GmailLogo,
} from "../../../../packages/ui/src/internal/integration-logos";

export type PermissionLevel = "allow" | "ask" | "never";

export type PermissionKind = "read" | "write" | "risky";
export type PermissionApp = {
  id: string;
  name: string;

  account?: string;

  logo?: ReactNode;

  tile?: string;

  icon?: IconSvgElement;
};
export type PermissionEvent = {
  what: string;

  outcome: "done" | "approved" | "declined" | "blocked";
  at: number;
};
export type PermissionRule = {
  id: string;

  app: string;

  action: string;

  detail?: string;
  icon?: IconSvgElement;
  level: PermissionLevel;

  defaultLevel?: PermissionLevel;

  kind?: PermissionKind;

  locked?: boolean;

  limit?: { value: number; unit: string };

  week?: { done?: number; asked?: number; blocked?: number };

  recent?: PermissionEvent[];
};
export type PermissionPreset = "cautious" | "balanced" | "handsoff";

const mark = (d: string, color: string) => (
  <svg viewBox="0 0 24 24" fill={color} aria-hidden="true">
    <path d={d} />
  </svg>
);

const minutesAgo = (m: number) => Date.now() - m * 60_000;
const H = 60;
const D = 24 * 60;

const nav: ShellNavItem[] = [
  { label: "Thread", icon: Message01Icon },
  { label: "Inbox", icon: InboxIcon, count: 5 },
  { label: "Tasks", icon: CheckListIcon },
  { label: "Memory", icon: Brain02Icon },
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

export const sampleApps: PermissionApp[] = [
  { id: "gmail", name: "Gmail", account: "alex@fieldwork.co", logo: <GmailLogo /> },
  { id: "slack", name: "Slack", account: "Fieldwork workspace", logo: <SlackLogo /> },
  {
    id: "github",
    name: "GitHub",
    account: "fieldwork-labs",
    logo: mark(
      "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12",
      "#ffffff",
    ),
    tile: "#171717",
  },
  { id: "drive", name: "Google Drive", account: "Shared drive · Clients", logo: <DriveLogo /> },
  {
    id: "stripe",
    name: "Stripe",
    account: "Fieldwork GmbH",
    logo: mark(
      "M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z",
      "#ffffff",
    ),
    tile: "#635BFF",
  },
  { id: "calendar", name: "Google Calendar", account: "alex@fieldwork.co", logo: <CalendarLogo /> },
  { id: "web", name: "Web", account: "Browser", icon: Globe02Icon },
];

export const sampleRules: PermissionRule[] = [
  {
    id: "mail-read",
    app: "gmail",
    action: "Read email",
    icon: EyeIcon,
    kind: "read",
    level: "allow",
    week: { done: 128 },
  },
  {
    id: "mail-draft",
    app: "gmail",
    action: "Draft replies",
    icon: PencilEdit02Icon,
    level: "allow",
    week: { done: 34 },
  },
  {
    id: "mail-team",
    app: "gmail",
    action: "Send email to your team",
    detail: "Anyone at Fieldwork",
    icon: MailSend01Icon,
    level: "allow",
    week: { done: 12 },
  },
  {
    id: "mail-clients",
    app: "gmail",
    action: "Send email to clients",
    detail: "Anyone outside Fieldwork",
    icon: MailSend01Icon,
    kind: "risky",
    level: "ask",
    week: { asked: 6 },
    recent: [
      { what: "Weekly update to Priya Shah at Northwind", outcome: "approved", at: minutesAgo(42) },
      { what: "Invoice reminder to Hannah Kim", outcome: "approved", at: minutesAgo(5 * H) },
      {
        what: "Launch date to the Evalkit list – 312 people",
        outcome: "declined",
        at: minutesAgo(2 * D),
      },
    ],
  },
  {
    id: "mail-delete",
    app: "gmail",
    action: "Delete email",
    icon: Delete02Icon,
    kind: "risky",
    locked: true,
    level: "never",
    week: { blocked: 1 },
    recent: [
      { what: "Delete 48 newsletters from last year", outcome: "blocked", at: minutesAgo(3 * D) },
    ],
  },

  {
    id: "slack-read",
    app: "slack",
    action: "Read channels",
    icon: EyeIcon,
    kind: "read",
    level: "allow",
    week: { done: 211 },
  },
  {
    id: "slack-post",
    app: "slack",
    action: "Post in project channels",
    detail: "#northwind, #platform, #evalkit",
    icon: Message01Icon,
    level: "allow",
    week: { done: 18 },
  },
  {
    id: "slack-dm",
    app: "slack",
    action: "Send direct messages",
    icon: UserMultiple02Icon,
    level: "ask",
    defaultLevel: "allow",
    week: { asked: 4 },
    recent: [
      { what: "Ask Tom Becker for the staging keys", outcome: "approved", at: minutesAgo(3 * H) },
    ],
  },
  {
    id: "slack-general",
    app: "slack",
    action: "Post in #general",
    detail: "1,284 members",
    icon: Megaphone01Icon,
    kind: "risky",
    locked: true,
    level: "never",
  },

  {
    id: "gh-read",
    app: "github",
    action: "Read code",
    icon: CodeIcon,
    kind: "read",
    level: "allow",
    week: { done: 64 },
  },
  {
    id: "gh-pr",
    app: "github",
    action: "Open pull requests",
    icon: GitPullRequestIcon,
    level: "allow",
    week: { done: 9 },
  },
  {
    id: "gh-merge",
    app: "github",
    action: "Merge to main",
    icon: GitMergeIcon,
    kind: "risky",
    locked: true,
    level: "ask",
    week: { asked: 2 },
    recent: [
      {
        what: "Merge #482 – Retry failed billing webhooks",
        outcome: "approved",
        at: minutesAgo(6 * H),
      },
      { what: "Merge #479 – Drop the v1 API", outcome: "declined", at: minutesAgo(2 * D + 4 * H) },
    ],
  },
  {
    id: "gh-deploy",
    app: "github",
    action: "Deploy to production",
    icon: Rocket01Icon,
    kind: "risky",
    locked: true,
    level: "never",
  },

  {
    id: "drive-read",
    app: "drive",
    action: "Read files",
    icon: EyeIcon,
    kind: "read",
    level: "allow",
    week: { done: 47 },
  },
  {
    id: "drive-create",
    app: "drive",
    action: "Create documents",
    icon: FileAddIcon,
    level: "allow",
    week: { done: 6 },
  },
  {
    id: "drive-share",
    app: "drive",
    action: "Share outside Fieldwork",
    icon: Share08Icon,
    kind: "risky",
    level: "ask",
    week: { asked: 1 },
    recent: [
      {
        what: "Share the Q3 report with northwind.com",
        outcome: "approved",
        at: minutesAgo(D + 2 * H),
      },
    ],
  },
  {
    id: "drive-delete",
    app: "drive",
    action: "Delete files",
    icon: Delete02Icon,
    kind: "risky",
    locked: true,
    level: "never",
  },

  {
    id: "stripe-read",
    app: "stripe",
    action: "Read payments",
    icon: EyeIcon,
    kind: "read",
    level: "allow",
    week: { done: 22 },
  },
  {
    id: "stripe-refund",
    app: "stripe",
    action: "Issue refunds",
    icon: MoneyReceive02Icon,
    kind: "risky",
    level: "allow",
    defaultLevel: "ask",
    limit: { value: 50, unit: "€" },
    week: { done: 3, asked: 1 },
    recent: [
      { what: "Refund 38 € to Hannah Kim – charged twice", outcome: "done", at: minutesAgo(90) },
      { what: "Refund 240 € to Lumen Studio", outcome: "approved", at: minutesAgo(D + 5 * H) },
      { what: "Refund 12 € to Jo Park", outcome: "done", at: minutesAgo(3 * D) },
    ],
  },
  {
    id: "stripe-prices",
    app: "stripe",
    action: "Change prices",
    icon: Tag01Icon,
    kind: "risky",
    locked: true,
    level: "never",
  },

  {
    id: "cal-read",
    app: "calendar",
    action: "See your calendar",
    icon: EyeIcon,
    kind: "read",
    level: "allow",
    week: { done: 40 },
  },
  {
    id: "cal-accept",
    app: "calendar",
    action: "Accept invites",
    icon: Calendar03Icon,
    level: "allow",
    week: { done: 3 },
  },
  {
    id: "cal-book",
    app: "calendar",
    action: "Book meetings with clients",
    icon: UserMultiple02Icon,
    kind: "risky",
    level: "ask",
    week: { asked: 2 },
  },

  {
    id: "web-browse",
    app: "web",
    action: "Browse the web",
    icon: Globe02Icon,
    kind: "read",
    level: "allow",
    week: { done: 96 },
  },
  {
    id: "web-forms",
    app: "web",
    action: "Fill in forms",
    icon: CursorTextIcon,
    kind: "risky",
    level: "ask",
    week: { asked: 1 },
  },
  {
    id: "web-buy",
    app: "web",
    action: "Buy things",
    detail: "With a saved card",
    icon: ShoppingCart01Icon,
    kind: "risky",
    locked: true,
    level: "never",
    week: { blocked: 1 },
    recent: [{ what: "Buy a 49 € stock photo licence", outcome: "blocked", at: minutesAgo(4 * D) }],
  },
];

const defaultLabels = {
  permissions: "Permissions",
  intro: "What your agent – and every agent it starts – may do without asking you first",
  autonomy: "How much it does on its own",
  apps: "Apps",
  redLines: "Red lines",
  redLinesText: "These always ask – or never happen – whatever you pick above",
  cautious: "Careful",
  cautiousText: "Reads on its own, asks before it changes anything",
  balanced: "Balanced",
  balancedText: "Works on its own, asks before anything that needs care",
  handsoff: "Hands-off",
  handsoffText: "Does everything on its own – except the red lines",
  allowLong: "On its own",
  askLong: "Asks first",
  neverLong: "Never",
  allowText: "Does it without asking – you see it in the activity",
  askText: "Waits for your OK in the Inbox",
  neverText: "Won't do it, and tells you it can't",
  mixed: "Mixed",
  locked: "A red line – it can't do this on its own",
  reads: "Reads",
  changes: "Changes",
  care: "Needs care",
  upTo: "On its own up to",
  above: "asks above",
  lately: "Lately",
  nothingToDecide: "Nothing to decide yet – connect an app first",
  noActions: "The agent doesn't use this app for anything yet",
  nothingYet: "Nothing happened here this week",
  noApp: "Nothing open",
  noAppText: "Pick an app to see what the agent may do in it.",
  empty: "No apps connected",
  emptyText: "Connect an app and what the agent may do in it shows up here.",
  connect: "Connect app",
  approved: "Approved",
  declined: "Declined",
  outcomeDone: "Done",
  outcomeBlocked: "Stopped",
};
export type PermissionLabels = Partial<typeof defaultLabels>;
type Labels = typeof defaultLabels;
const NO_LABELS: PermissionLabels = {};

const LEVELS = ["allow", "ask", "never"] as const;
const PRESETS = ["cautious", "balanced", "handsoff"] as const;
const presetIcon = {
  cautious: SecurityCheckIcon,
  balanced: BalanceScaleIcon,
  handsoff: FlashIcon,
} as const;
const KINDS = ["read", "write", "risky"] as const;
const number0 = new Intl.NumberFormat("en");
const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const monthDay = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });
const monthDayYear = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const agoLong = (at: number, now: number) => {
  const m = Math.max(0, Math.round((now - at) / 60_000));
  if (m < 1) return "just now";
  if (m < 60) return rtf.format(-m, "minute");
  const h = Math.round(m / 60);
  if (h < 24) return rtf.format(-h, "hour");
  const d = Math.round(h / 24);
  if (d < 28) return rtf.format(-d, "day");
  return new Date(at).getFullYear() === new Date(now).getFullYear()
    ? monthDay.format(at)
    : monthDayYear.format(at);
};
const levelLong = (l: PermissionLevel, labels: Labels) =>
  l === "allow" ? labels.allowLong : l === "ask" ? labels.askLong : labels.neverLong;
const levelIcon = {
  allow: CheckmarkCircle02Icon,
  ask: MessageQuestionIcon,
  never: Cancel01Icon,
} as const;
const kindOf = (r: PermissionRule): PermissionKind => r.kind ?? "write";
const kindLabel = (k: PermissionKind, labels: Labels) =>
  k === "read" ? labels.reads : k === "write" ? labels.changes : labels.care;

const presetLevel = (preset: PermissionPreset, r: PermissionRule): PermissionLevel => {
  if (r.locked) return r.level;
  const kind = kindOf(r);
  return preset === "cautious"
    ? kind === "read"
      ? "allow"
      : kind === "write"
        ? "ask"
        : "never"
    : preset === "balanced"
      ? kind === "risky"
        ? "ask"
        : "allow"
      : "allow";
};
const countsOf = (rules: PermissionRule[]) => {
  const c = { allow: 0, ask: 0, never: 0 };
  for (const r of rules) c[r.level]++;
  return c;
};

const summaryOf = (rules: PermissionRule[]) => {
  const c = countsOf(rules);
  const parts = [
    c.allow ? `${c.allow} on its own` : "",
    c.ask ? `asks before ${c.ask}` : "",
    c.never ? `never ${c.never}` : "",
  ].filter(Boolean);
  return parts.join(" · ") || "Nothing yet";
};

const TONES = ["orange", "purple", "teal", "green", "blue", "amber", "pink"] as const;

export type ToolPermissionsScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  workspace?: string;

  apps?: PermissionApp[];

  rules?: PermissionRule[];

  defaultApp?: string | null;

  onChange?: (rule: PermissionRule) => void;

  onPreset?: (preset: PermissionPreset) => void;

  onSelect?: (appId: string) => void;

  labels?: PermissionLabels;

  loading?: boolean;

  empty?: boolean;

  onConnect?: () => void;
};

const NO_APPS: PermissionApp[] = [];
const NO_RULES: PermissionRule[] = [];

export function ToolPermissionsScreen({
  workspace = "Fieldwork",
  apps: appList = sampleApps,
  rules: ruleList = sampleRules,
  defaultApp = "stripe",
  onChange,
  onPreset,
  onSelect,
  labels: labelProp = NO_LABELS,
  loading,
  empty = false,
  onConnect,
  onNavigate,
  ...props
}: ToolPermissionsScreenProps) {
  const labels = useMemo(() => ({ ...defaultLabels, ...labelProp }), [labelProp]);

  const none = empty && !loading;
  const apps = none ? NO_APPS : appList;
  const source = none ? NO_RULES : ruleList;
  const [rules, setRules] = useState(source);
  useEffect(() => setRules(source), [source]);
  const [selected, setSelected] = useState<string | null>(defaultApp);
  const [now] = useState(() => Date.now());
  const [said, announce] = useAnnouncement();

  const counts = countsOf(rules);

  const fit = PRESETS.map((p) => ({
    p,
    off: rules.filter((r) => r.level !== presetLevel(p, r)).length,
  })).sort((a, b) => a.off - b.off || (a.p === "balanced" ? -1 : 0))[0];
  const preset = fit?.p ?? null;
  const app = apps.find((a) => a.id === selected) ?? null;
  const toneOf = (id: string) =>
    `var(--apm-c-${
      TONES[
        Math.max(
          0,
          apps.findIndex((a) => a.id === id),
        ) % TONES.length
      ]
    })`;

  const setMany = (pick: (r: PermissionRule) => PermissionLevel | null) => {
    const moved: PermissionRule[] = [];
    const next = rules.map((r) => {
      const l = pick(r);
      if (!l || l === r.level || (r.locked && l === "allow")) return r;
      const n = { ...r, level: l };
      moved.push(n);
      return n;
    });
    if (!moved.length) return next;
    setRules(next);
    moved.forEach((r) => onChange?.(r));
    return next;
  };
  const applyPreset = (p: PermissionPreset) => {
    const next = setMany((r) => presetLevel(p, r));
    onPreset?.(p);
    const c = countsOf(next);
    announce(`${labels[p]}: ${c.allow} on its own, asks before ${c.ask}, never ${c.never}`);
  };
  const setLevel = (id: string, level: PermissionLevel) => {
    const r = rules.find((x) => x.id === id);
    if (!r) return;
    setMany((x) => (x.id === id ? level : null));
    announce(`${r.action}: ${levelLong(level, labels)}`);
  };
  const setLimit = (r: PermissionRule, value: number) => {
    if (!r.limit || value === r.limit.value) return;
    const n = { ...r, limit: { ...r.limit, value } };
    setRules((l) => l.map((x) => (x.id === r.id ? n : x)));
    onChange?.(n);
  };

  const ws = useWorkArea({
    tabs: [
      {
        id: "app",
        title: (!loading && app?.name) || labels.apps,
        ...(!loading && app?.logo
          ? {
              label: (
                <span className={"ui-apm-tablabel inline-flex items-center gap-1.5 min-w-0"}>
                  <AppMark app={app} tone={toneOf(app.id)} size={16} />
                  <span>{app.name}</span>
                </span>
              ),
            }
          : { icon: (!loading && app?.icon) || Shield01Icon }),
        content: loading ? (
          <AppPanelSkeleton labels={labels} />
        ) : app ? (
          <AppPanel
            key={app.id}
            app={app}
            tone={toneOf(app.id)}
            rules={rules.filter((r) => r.app === app.id)}
            now={now}
            labels={labels}
            onLevel={setLevel}
            onGroup={(kind, level) => {
              setMany((r) => (r.app === app.id && kindOf(r) === kind ? level : null));
              announce(`${app.name}, ${kindLabel(kind, labels)}: ${levelLong(level, labels)}`);
            }}
            onLimit={setLimit}
          />
        ) : (
          <div
            className={
              "ui-apm-panel flex flex-col gap-[22px] [padding:4px_4px_16px] ui-apm-panel--empty"
            }
          >
            <EmptyState bare title={labels.noApp} text={labels.noAppText} />
          </div>
        ),
      },
    ],
    defaultTabs: ["app"],
    newTab: false,
  });
  const openApp = (id: string) => {
    setSelected(id);
    ws.show("app");
    onSelect?.(id);
  };
  const red = rules.filter((r) => r.locked);

  return (
    <WorkspaceShellScreen
      active="Permissions"
      nav={nav}
      groups={groups}
      workspace={workspace}
      workspaceMeta="Pro · Personal"
      sideCards={false}
      workArea={ws}
      panelTitle="App"
      panelWidth={{ default: 400, min: 320, max: 540 }}
      onNavigate={onNavigate}
      {...props}
    >
      <div className={"ui-apm relative flex flex-col h-full min-h-0 overflow-hidden"}>
        <header className={"ui-apm-head flex flex-none items-center"}>
          <h1 className={"ui-apm-title m-0 text-[13px] font-medium leading-5"}>
            {labels.permissions}
          </h1>
        </header>
        <div className={"ui-apm-scroll flex-1 min-h-0 overflow-y-auto"}>
          <div className={"ui-apm-page grid gap-7 max-w-[680px]"}>
            <p className={"ui-apm-intro text-[13px] leading-5"}>{labels.intro}</p>

            <AutonomyCard
              preset={preset}
              counts={counts}
              labels={labels}
              onPick={applyPreset}
              loading={loading}
            />

            <section className={"ui-apm-section grid gap-2"} aria-labelledby="ui-apm-apps">
              <h2
                id="ui-apm-apps"
                className={
                  "ui-apm-label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"
                }
              >
                {labels.apps}{" "}
                {!loading && (
                  <span
                    className={"ui-apm-num tabular-nums ui-apm-faint [color:var(--ui-shell-faint)]"}
                  >
                    {apps.length}
                  </span>
                )}
              </h2>
              {loading ? (
                <Loading
                  label={labels.apps}
                  className={
                    "ui-apm-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--apm-card-shadow)] ui-apm-apps p-1"
                  }
                >
                  {SKEL_APPS.map((w, i) => (
                    <div
                      key={i}
                      className={"ui-apm-app flex items-center gap-3 w-full min-h-[52px] text-left"}
                      data-skel=""
                    >
                      <Skeleton width={28} height={28} radius={7} />
                      <span className={"ui-apm-app__text grid min-w-0"}>
                        <SkelLine h={20} w={w} />
                        <SkelLine h={16} w={SKEL_ACCOUNTS[i % SKEL_ACCOUNTS.length]} small />
                      </span>
                      <span
                        className={
                          "ui-apm-app__summary flex flex-1 items-center justify-end gap-2.5 min-w-0"
                        }
                      >
                        <Skeleton width={36} height={4} radius={2} />
                        <Skeleton
                          className="ui-apm-skel-words"
                          width={SKEL_WORDS[i % SKEL_WORDS.length]}
                          height={8}
                        />
                      </span>
                      <span
                        className={
                          "ui-apm-app__chev grid flex-none place-items-center [color:var(--ui-shell-faint)] ui-apm-skel-chev w-3"
                        }
                      />
                    </div>
                  ))}
                </Loading>
              ) : apps.length ? (
                <ul
                  className={
                    "ui-apm-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--apm-card-shadow)] ui-apm-apps p-1"
                  }
                >
                  {apps.map((a) => (
                    <AppRow
                      key={a.id}
                      app={a}
                      tone={toneOf(a.id)}
                      rules={rules.filter((r) => r.app === a.id)}
                      selected={a.id === selected}
                      onOpen={() => openApp(a.id)}
                    />
                  ))}
                </ul>
              ) : (
                <EmptyState
                  icon={Plug01Icon}
                  title={labels.empty}
                  text={labels.emptyText}
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<Icon icon={Plug01Icon} size={15} />}
                      onClick={() => (onConnect ? onConnect() : onNavigate?.("Integrations"))}
                    >
                      {labels.connect}
                    </Button>
                  }
                />
              )}
            </section>

            {loading ? (
              <RedLinesSkeleton labels={labels} />
            ) : (
              red.length > 0 && (
                <RedLines
                  rules={red}
                  apps={apps}
                  toneOf={toneOf}
                  labels={labels}
                  onLevel={setLevel}
                />
              )
            )}
          </div>
        </div>
        <p
          className={
            "ui-apm-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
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

export function AutonomyCard({
  preset,
  counts,
  labels,
  onPick,
  loading,
}: {
  preset: PermissionPreset | null;
  counts: Record<PermissionLevel, number>;
  labels: Labels;
  onPick: (p: PermissionPreset) => void;
  loading?: boolean;
}) {
  const total = counts.allow + counts.ask + counts.never || 1;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const at = preset ? PRESETS.indexOf(preset) : step > 0 ? -1 : PRESETS.length;
    const next = PRESETS[(at + step + PRESETS.length) % PRESETS.length];
    onPick(next);
    refs.current[PRESETS.indexOf(next)]?.focus();
  };
  return (
    <section className={"ui-apm-section grid gap-2"} aria-labelledby="ui-apm-autonomy">
      <h2
        id="ui-apm-autonomy"
        className={"ui-apm-label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"}
      >
        {labels.autonomy}
      </h2>
      <div
        className={
          "ui-apm-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--apm-card-shadow)] ui-apm-auto p-1.5"
        }
      >
        <div
          className={"ui-apm-tiles relative grid grid-cols-3 gap-0.5 p-[3px] isolate"}
          role="radiogroup"
          aria-labelledby="ui-apm-autonomy"
          onKeyDown={onKey}
          style={{ ["--apm-at" as string]: preset ? PRESETS.indexOf(preset) : 1 }}
        >
          <span
            className={"ui-apm-tiles__thumb absolute top-[3px] bottom-[3px] left-[3px]"}
            aria-hidden="true"
          />
          {PRESETS.map((p, i) => (
            <button
              key={p}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              className={"ui-apm-tile grid gap-1 min-w-0 text-left"}
              aria-checked={preset === p}
              tabIndex={preset === p || (!preset && i === 1) ? 0 : -1}
              onClick={() => onPick(p)}
            >
              <span className={"ui-apm-tile__head flex items-center gap-2"}>
                <span
                  className={"ui-apm-tile__icon grid flex-none place-items-center w-4"}
                  aria-hidden="true"
                >
                  <Icon icon={presetIcon[p]} size={15} />
                </span>
                <span className={"ui-apm-tile__name text-[13px] font-medium leading-5"}>
                  {labels[p]}
                </span>
              </span>
              <span className={"ui-apm-tile__text pl-6 text-[12px] leading-4"}>
                {labels[`${p}Text` as const]}
              </span>
            </button>
          ))}
        </div>
        {loading ? (
          <Loading label={labels.autonomy} className={"ui-apm-means grid gap-2.5 mt-1.5"}>
            <SkelLine h={20} w={312} />
            <Skeleton width="100%" height={4} radius={2} />
          </Loading>
        ) : (
          <div className={"ui-apm-means grid gap-2.5 mt-1.5"}>
            {counts.allow + counts.ask + counts.never === 0 ? (
              <p className={"ui-apm-means__line m-0 text-[13px] leading-5"}>
                {labels.nothingToDecide}
              </p>
            ) : (
              <p className={"ui-apm-means__line m-0 text-[13px] leading-5"}>
                Does <b className={"ui-apm-num tabular-nums"}>{number0.format(counts.allow)}</b>{" "}
                {counts.allow === 1 ? "thing" : "things"} on its own
                <span className={"ui-apm-faint [color:var(--ui-shell-faint)]"}> · </span>asks before{" "}
                <b className={"ui-apm-num tabular-nums"}>{number0.format(counts.ask)}</b>
                <span className={"ui-apm-faint [color:var(--ui-shell-faint)]"}> · </span>never does{" "}
                <b className={"ui-apm-num tabular-nums"}>{number0.format(counts.never)}</b>
              </p>
            )}
            <div className={"ui-apm-bar flex gap-0.5 h-1"} aria-hidden="true">
              {LEVELS.map((l) => (
                <span
                  key={l}
                  className={"ui-apm-bar__seg min-w-0 rounded-[2px]"}
                  data-level={l}
                  style={{ flexGrow: counts[l] / total }}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

const SKEL_APPS = [64, 52, 58, 104, 48, 120, 40];
const SKEL_ACCOUNTS = [112, 132, 92, 140, 100];
const SKEL_WORDS = [148, 120, 168, 104, 136];
const SKEL_ACTIONS = [128, 104, 152, 96, 140, 116, 88];
const SKEL_DETAILS = [56, 72, 64, 48, 80];

function SkelLine({ h, w, small }: { h: number; w: number | string; small?: boolean }) {
  return (
    <span className={"ui-apm-skel-line flex items-center min-w-0"} style={{ height: h }}>
      <Skeleton width={w} height={small ? 8 : 10} />
    </span>
  );
}

function RedLinesSkeleton({ labels }: { labels: Labels }) {
  return (
    <section className={"ui-apm-section grid gap-2"} aria-labelledby="ui-apm-red">
      <h2
        id="ui-apm-red"
        className={"ui-apm-label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"}
      >
        <Icon icon={LockIcon} size={12} />
        {labels.redLines}
      </h2>
      <p className={"ui-apm-note text-[12px] leading-4"}>{labels.redLinesText}</p>
      <Loading
        label={labels.redLines}
        className={
          "ui-apm-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--apm-card-shadow)] ui-apm-actions py-0.5 px-1"
        }
      >
        {SKEL_ACTIONS.map((w, i) => (
          <div key={i} className={"ui-apm-action flex items-center gap-2.5 min-h-12"} data-skel="">
            <Skeleton width={22} height={22} radius={7} />
            <span className={"ui-apm-action__text grid flex-1 min-w-0"}>
              <SkelLine h={20} w={w} />
              <SkelLine h={16} w={SKEL_DETAILS[i % SKEL_DETAILS.length]} small />
            </span>
            <span className={"ui-apm-skel-choice flex flex-none items-center h-7"}>
              <Skeleton width={56} height={10} />
            </span>
          </div>
        ))}
      </Loading>
    </section>
  );
}

function AppPanelSkeleton({ labels }: { labels: Labels }) {
  return (
    <Loading className={"ui-apm-panel flex flex-col gap-[22px] [padding:4px_4px_16px]"}>
      <div className={"ui-apm-panel__head flex items-center gap-3"} data-skel="">
        <Skeleton width={36} height={36} radius={7} />
        <span className={"ui-apm-panel__titles grid min-w-0"}>
          <span className={"ui-apm-skel-line flex items-center min-w-0"} style={{ height: 22 }}>
            <Skeleton width={72} height={12} />
          </span>
          <SkelLine h={16} w={96} small />
        </span>
      </div>
      {[1, 2].map((rows, g) => (
        <div key={g} className={"ui-apm-group grid gap-2"} data-skel="">
          <div
            className={
              "ui-apm-group__head flex items-center justify-between gap-2 min-h-7 mr-[-4px]"
            }
          >
            <SkelLine h={16} w={[40, 72][g]} small />
          </div>
          <div
            className={
              "ui-apm-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--apm-card-shadow)] ui-apm-actions py-0.5 px-1"
            }
          >
            {Array.from({ length: rows }, (_, i) => (
              <div
                key={i}
                className={"ui-apm-action flex items-center gap-2.5 min-h-12"}
                data-limit={(g === 1 && i === 0) || undefined}
              >
                <Skeleton width={16} height={16} radius={4} />
                <span className={"ui-apm-action__text grid flex-1 min-w-0"}>
                  <SkelLine h={20} w={SKEL_ACTIONS[g * 2 + i]} />
                </span>
                <span className={"ui-apm-skel-choice flex flex-none items-center h-7"}>
                  <Skeleton width={56} height={10} />
                </span>
                {g === 1 && i === 0 && (
                  <span
                    className={
                      "ui-apm-limit flex flex-wrap items-center gap-1.5 w-full text-[12px]"
                    }
                  >
                    <SkelLine h={24} w={176} small />
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
      <div className={"ui-apm-group grid gap-2"} data-skel="">
        <h3
          className={"ui-apm-label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"}
        >
          {labels.lately}
        </h3>
        <div
          className={
            "ui-apm-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--apm-card-shadow)] ui-apm-events py-0.5 px-3"
          }
        >
          {[200, 152, 176].map((w, i) => (
            <div key={i} className={"ui-apm-skel-event flex items-center gap-2.5"}>
              <span className={"ui-apm-events__text grid flex-1 min-w-0"}>
                <SkelLine h={20} w={w} />
                <SkelLine h={16} w={[120, 136, 104][i]} small />
              </span>
              <Skeleton width={44} height={18} radius={4} />
            </div>
          ))}
        </div>
      </div>
    </Loading>
  );
}

function AppRow({
  app,
  tone,
  rules,
  selected,
  onOpen,
}: {
  app: PermissionApp;
  tone: string;
  rules: PermissionRule[];
  selected: boolean;
  onOpen: () => void;
}) {
  const summary = summaryOf(rules);
  return (
    <li>
      <button
        type="button"
        className={"ui-apm-app flex items-center gap-3 w-full min-h-[52px] text-left"}
        aria-current={selected || undefined}
        aria-label={`${app.name}${app.account ? `, ${app.account}` : ""}: ${summary}`}
        onClick={onOpen}
      >
        <AppMark app={app} tone={tone} />
        <span className={"ui-apm-app__text grid min-w-0"}>
          <span
            className={
              "ui-apm-app__name overflow-hidden text-[13px] font-medium leading-5 whitespace-nowrap text-ellipsis"
            }
            dir="auto"
            title={app.name}
          >
            {app.name}
          </span>
          {app.account && (
            <span
              className={
                "ui-apm-app__account overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
              }
              dir="auto"
              title={app.account}
            >
              {app.account}
            </span>
          )}
        </span>
        <span
          className={"ui-apm-app__summary flex flex-1 items-center justify-end gap-2.5 min-w-0"}
        >
          <LevelDots rules={rules} />
          <span
            className={
              "ui-apm-app__words min-w-0 overflow-hidden text-[12px] whitespace-nowrap text-ellipsis"
            }
          >
            {summary}
          </span>
        </span>
        <span
          className={
            "ui-apm-app__chev grid flex-none place-items-center [color:var(--ui-shell-faint)]"
          }
          aria-hidden="true"
        >
          <Icon icon={ArrowRight01Icon} size={12} />
        </span>
      </button>
    </li>
  );
}

function AppMark({ app, tone, size = 28 }: { app: PermissionApp; tone: string; size?: number }) {
  const glyph = Math.round(size * 0.56);
  if (app.logo)
    return (
      <span
        className={"ui-apm-mark grid flex-none place-items-center rounded-[7px]"}
        data-logo=""
        data-tile={app.tile ? "" : undefined}
        style={{
          width: size,
          height: size,
          ["--apm-glyph" as string]: `${glyph}px`,
          ...(app.tile ? { background: app.tile } : null),
        }}
        aria-hidden="true"
      >
        {app.logo}
      </span>
    );
  return (
    <span
      className={"ui-apm-mark grid flex-none place-items-center rounded-[7px]"}
      style={{ ["--apm-tone" as string]: tone, width: size, height: size }}
      aria-hidden="true"
    >
      {app.icon ? (
        <Icon icon={app.icon} size={glyph} />
      ) : (
        <b
          className={"ui-apm-mark__letter font-medium leading-[1]"}
          style={{ fontSize: Math.round(size * 0.46) }}
        >
          {initial(app.name)}
        </b>
      )}
    </span>
  );
}

const initial = (name: string) => {
  const text = name.trim();
  const first =
    typeof Intl.Segmenter === "function"
      ? new Intl.Segmenter().segment(text)[Symbol.iterator]().next().value?.segment
      : Array.from(text)[0];
  return (first ?? "?").toUpperCase();
};

function LevelDots({ rules }: { rules: PermissionRule[] }) {
  const c = countsOf(rules);
  const total = rules.length;
  if (!total) return null;
  return (
    <span className={"ui-apm-mini flex flex-none gap-0.5 w-9 h-1"} aria-hidden="true">
      {LEVELS.map((l) =>
        c[l] ? (
          <span
            key={l}
            className={"ui-apm-mini__seg min-w-[3px] rounded-[2px]"}
            data-level={l}
            style={{ flexGrow: c[l] / total }}
          />
        ) : null,
      )}
    </span>
  );
}

function RedLines({
  rules,
  apps,
  toneOf,
  labels,
  onLevel,
}: {
  rules: PermissionRule[];
  apps: PermissionApp[];
  toneOf: (id: string) => string;
  labels: Labels;
  onLevel: (id: string, l: PermissionLevel) => void;
}) {
  return (
    <section className={"ui-apm-section grid gap-2"} aria-labelledby="ui-apm-red">
      <h2
        id="ui-apm-red"
        className={"ui-apm-label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"}
      >
        <Icon icon={LockIcon} size={12} />
        {labels.redLines}
      </h2>
      <p className={"ui-apm-note text-[12px] leading-4"}>{labels.redLinesText}</p>
      <ul
        className={
          "ui-apm-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--apm-card-shadow)] ui-apm-actions py-0.5 px-1"
        }
      >
        {rules.map((r) => {
          const app = apps.find((a) => a.id === r.app);
          return (
            <li key={r.id} className={"ui-apm-action flex items-center gap-2.5 min-h-12"}>
              {app ? <AppMark app={app} tone={toneOf(app.id)} size={22} /> : null}
              <span className={"ui-apm-action__text grid flex-1 min-w-0"}>
                <span
                  className={
                    "ui-apm-action__name overflow-hidden text-[13px] leading-5 whitespace-nowrap text-ellipsis"
                  }
                  dir="auto"
                  title={r.action}
                >
                  {r.action}
                </span>
                <span
                  className={
                    "ui-apm-action__detail overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
                  }
                  dir="auto"
                >
                  {app?.name}
                  {r.detail ? ` · ${r.detail}` : ""}
                </span>
              </span>
              <LevelMenu rule={r} labels={labels} onPick={(l) => onLevel(r.id, l)} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function LevelMenu({
  rule,
  labels,
  onPick,
  mixed,
}: {
  rule: Pick<PermissionRule, "level" | "locked" | "action">;
  labels: Labels;
  onPick: (l: PermissionLevel) => void;
  mixed?: boolean;
}) {
  const items: MenuItem[] = LEVELS.filter((l) => !(rule.locked && l === "allow")).map((l) => ({
    label: levelLong(l, labels),
    description: l === "allow" ? labels.allowText : l === "ask" ? labels.askText : labels.neverText,
    icon: levelIcon[l],
    checked: !mixed && rule.level === l,
    onSelect: () => onPick(l),
  }));
  const shown = mixed ? labels.mixed : levelLong(rule.level, labels);
  return (
    <Dropdown
      align="end"
      title={rule.locked ? labels.locked : undefined}
      className={"ui-apm-level flex-none"}
      trigger={({ open, toggle }) => (
        <button
          type="button"
          className={
            "ui-apm-choice inline-flex items-center gap-1.5 h-7 text-[12.5px] whitespace-nowrap"
          }
          data-level={mixed ? "mixed" : rule.level}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`${rule.action}: ${shown}`}
          onClick={toggle}
        >
          {rule.locked ? (
            <Icon icon={LockIcon} size={11} />
          ) : (
            <span
              className={"ui-apm-dot block flex-none w-1.5 h-1.5 rounded-[50%]"}
              data-level={mixed ? "mixed" : rule.level}
            />
          )}
          <span>{shown}</span>
          <Icon icon={ArrowDown01Icon} size={12} />
        </button>
      )}
      items={items}
    />
  );
}

function AppPanel({
  app,
  tone,
  rules,
  now,
  labels,
  onLevel,
  onGroup,
  onLimit,
}: {
  app: PermissionApp;
  tone: string;
  rules: PermissionRule[];
  now: number;
  labels: Labels;
  onLevel: (id: string, l: PermissionLevel) => void;
  onGroup: (kind: PermissionKind, l: PermissionLevel) => void;
  onLimit: (r: PermissionRule, value: number) => void;
}) {
  const events = rules
    .flatMap((r) => (r.recent ?? []).map((ev) => ({ ...ev, rule: r })))
    .sort((a, b) => b.at - a.at)
    .slice(0, 5);
  const outcome = {
    done: labels.outcomeDone,
    approved: labels.approved,
    declined: labels.declined,
    blocked: labels.outcomeBlocked,
  };
  return (
    <div
      className={"ui-apm-panel flex flex-col gap-[22px] [padding:4px_4px_16px]"}
      aria-label={app.name}
    >
      <div className={"ui-apm-panel__head flex items-center gap-3"}>
        <AppMark app={app} tone={tone} size={36} />
        <span className={"ui-apm-panel__titles grid min-w-0"}>
          <h2
            className={
              "ui-apm-panel__title m-0 overflow-hidden text-[15px] font-medium leading-[22px] whitespace-nowrap text-ellipsis"
            }
            dir="auto"
            title={app.name}
          >
            {app.name}
          </h2>
          {app.account && (
            <span
              className={
                "ui-apm-panel__account overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
              }
              dir="auto"
            >
              {app.account}
            </span>
          )}
        </span>
      </div>

      {rules.length === 0 && (
        <p className={"ui-apm-note text-[12px] leading-4"}>{labels.noActions}</p>
      )}

      {KINDS.map((kind) => {
        const list = rules.filter((r) => kindOf(r) === kind);
        if (!list.length) return null;
        const levels = new Set(list.map((r) => r.level));
        const same = levels.size === 1 ? list[0].level : null;
        const allLocked = list.every((r) => r.locked);
        return (
          <section
            key={kind}
            className={"ui-apm-group grid gap-2"}
            aria-label={kindLabel(kind, labels)}
          >
            <div
              className={
                "ui-apm-group__head flex items-center justify-between gap-2 min-h-7 mr-[-4px]"
              }
            >
              <h3
                className={
                  "ui-apm-label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"
                }
              >
                {kindLabel(kind, labels)}{" "}
                <span
                  className={"ui-apm-num tabular-nums ui-apm-faint [color:var(--ui-shell-faint)]"}
                >
                  {list.length}
                </span>
              </h3>
              {list.length > 1 && (
                <LevelMenu
                  rule={{
                    level: same ?? "ask",
                    locked: allLocked,
                    action: `All ${kindLabel(kind, labels).toLowerCase()}`,
                  }}
                  mixed={!same}
                  labels={labels}
                  onPick={(l) => onGroup(kind, l)}
                />
              )}
            </div>
            <ul
              className={
                "ui-apm-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--apm-card-shadow)] ui-apm-actions py-0.5 px-1"
              }
            >
              {list.map((r) => (
                <li
                  key={r.id}
                  className={"ui-apm-action flex items-center gap-2.5 min-h-12"}
                  data-limit={(r.limit && r.level === "allow") || undefined}
                >
                  <span
                    className={"ui-apm-action__icon grid flex-none place-items-center w-4"}
                    aria-hidden="true"
                  >
                    <Icon icon={r.icon ?? Globe02Icon} size={15} />
                  </span>
                  <span className={"ui-apm-action__text grid flex-1 min-w-0"}>
                    <span
                      className={
                        "ui-apm-action__name overflow-hidden text-[13px] leading-5 whitespace-nowrap text-ellipsis"
                      }
                      dir="auto"
                      title={r.action}
                    >
                      {r.action}
                    </span>
                    {r.detail && (
                      <span
                        className={
                          "ui-apm-action__detail overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
                        }
                        dir="auto"
                        title={r.detail}
                      >
                        {r.detail}
                      </span>
                    )}
                  </span>
                  <LevelMenu rule={r} labels={labels} onPick={(l) => onLevel(r.id, l)} />
                  {r.limit && r.level === "allow" && (
                    <LimitField rule={r} labels={labels} onLimit={(v) => onLimit(r, v)} />
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <section className={"ui-apm-group grid gap-2"} aria-label={labels.lately}>
        <h3
          className={"ui-apm-label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"}
        >
          {labels.lately}
        </h3>
        {events.length ? (
          <ul
            className={
              "ui-apm-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--apm-card-shadow)] ui-apm-events py-0.5 px-3"
            }
          >
            {events.map((ev) => (
              <li key={ev.what + ev.at}>
                <span className={"ui-apm-events__text grid flex-1 min-w-0"}>
                  <span
                    className={
                      "ui-apm-events__what overflow-hidden text-[13px] leading-5 whitespace-nowrap text-ellipsis"
                    }
                    dir="auto"
                    title={ev.what}
                  >
                    {ev.what}
                  </span>
                  <span
                    className={
                      "ui-apm-events__when overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
                    }
                    dir="auto"
                  >
                    {ev.rule.action} · {agoLong(ev.at, now)}
                  </span>
                </span>
                <span
                  className={
                    "ui-apm-badge flex-none text-[11px] font-medium leading-[18px] whitespace-nowrap"
                  }
                  data-outcome={ev.outcome}
                >
                  {outcome[ev.outcome]}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={"ui-apm-note text-[12px] leading-4"}>{labels.nothingYet}</p>
        )}
      </section>
    </div>
  );
}

function LimitField({
  rule,
  labels,
  onLimit,
}: {
  rule: PermissionRule;
  labels: Labels;
  onLimit: (v: number) => void;
}) {
  const limit = rule.limit!;
  const [value, setValue] = useState(String(limit.value));
  useEffect(() => setValue(String(limit.value)), [limit.value]);
  const commit = () => {
    const v = Math.round(Number(value.replace(/[^\d.]/g, "")));
    if (value.trim() === "" || !Number.isFinite(v)) return setValue(String(limit.value));
    onLimit(Math.max(0, v));
    setValue(String(Math.max(0, v)));
  };
  return (
    <span className={"ui-apm-limit flex flex-wrap items-center gap-1.5 w-full text-[12px]"}>
      {labels.upTo}
      <span className={"ui-apm-limit__field inline-flex items-center gap-[3px] h-6"}>
        <input
          inputMode="numeric"
          value={value}
          style={{ width: `${Math.min(12, Math.max(3, value.length)) + 0.5}ch` }}
          aria-label={`${rule.action}: ${labels.upTo} (${limit.unit})`}
          onChange={(e) => setValue(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") setValue(String(limit.value));
          }}
        />
        <span aria-hidden="true">{limit.unit}</span>
      </span>
      {labels.above}
    </span>
  );
}
