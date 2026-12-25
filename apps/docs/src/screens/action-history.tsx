"use client";

import { useWindowKeyDown, useAnnouncement } from "./internal/accessibility";
import { agoLong, fill } from "./internal/format";
import "./action-history.css";
import { refundBatch, refundRequests, readyRefundTotal } from "./internal/refund-review";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Activity01Icon from "@hugeicons/core-free-icons/Activity01Icon";
import Analytics01Icon from "@hugeicons/core-free-icons/Analytics01Icon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import ArrowTurnBackwardIcon from "@hugeicons/core-free-icons/ArrowTurnBackwardIcon";
import Brain02Icon from "@hugeicons/core-free-icons/Brain02Icon";
import Calendar03Icon from "@hugeicons/core-free-icons/Calendar03Icon";
import CheckListIcon from "@hugeicons/core-free-icons/CheckListIcon";
import Globe02Icon from "@hugeicons/core-free-icons/Globe02Icon";
import InboxIcon from "@hugeicons/core-free-icons/InboxIcon";
import LockIcon from "@hugeicons/core-free-icons/LockIcon";
import Message01Icon from "@hugeicons/core-free-icons/Message01Icon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon";
import Shield01Icon from "@hugeicons/core-free-icons/Shield01Icon";
import Task01Icon from "@hugeicons/core-free-icons/Task01Icon";
import type { IconSvgElement } from "@hugeicons/react";
import {
  WorkspaceShellScreen,
  EmptyState,
  Icon,
  Loading,
  rove,
  Skeleton,
  useWorkArea,
  type WorkspaceShellScreenProps,
  type ShellGroup,
  type ShellNavItem,
} from "./workspace-shell";
import { isTyping } from "./internal/is-typing";
import {
  SlackLogo,
  CalendarLogo,
  DriveLogo,
  GmailLogo,
} from "../../../../packages/ui/src/internal/integration-logos";

export type ActivityApp = {
  id: string;
  name: string;
  account?: string;

  logo?: ReactNode;

  tile?: string;

  icon?: IconSvgElement;
};

export type ActivityItem = {
  id: string;
  at: number;

  app: string;

  text: string;

  task?: string;

  by: "auto" | "approved";

  rule?: string;

  approvedAt?: number;

  details?: { label: string; value: string }[];

  preview?: string;

  undo?: { until: number; how: string };

  final?: string;
  undone?: boolean;

  cost?: number;
};
export type ActivityFilter = "all" | "auto" | "approved" | "undone";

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

const mark = (d: string, color: string) => (
  <svg viewBox="0 0 24 24" fill={color} aria-hidden="true">
    <path d={d} />
  </svg>
);

export const sampleApps: ActivityApp[] = [
  { id: "gmail", name: "Gmail", account: "returns@harborline.example", logo: <GmailLogo /> },
  { id: "slack", name: "Slack", account: "Harborline operations", logo: <SlackLogo /> },
  {
    id: "github",
    name: "GitHub",
    account: "harborline-ops",
    logo: mark(
      "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12",
      "#ffffff",
    ),
    tile: "#171717",
  },
  { id: "drive", name: "Google Drive", account: "Operations drive · Returns", logo: <DriveLogo /> },
  {
    id: "stripe",
    name: "Stripe",
    account: "Harborline test account",
    logo: mark(
      "M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z",
      "#ffffff",
    ),
    tile: "#635BFF",
  },
  {
    id: "calendar",
    name: "Google Calendar",
    account: "returns@harborline.example",
    logo: <CalendarLogo />,
  },
  { id: "web", name: "Web", account: "Browser", icon: Globe02Icon },
];

export const sampleActivity: ActivityItem[] = [
  {
    id: "a1",
    at: minutesAgo(12),
    app: "slack",
    text: "Sent the held refund record to Finance",
    task: refundBatch.id,
    by: "approved",
    rule: "Share order evidence with Finance",
    approvedAt: minutesAgo(14),
    details: [
      { label: "Record", value: refundRequests[2].id },
      { label: "Amount", value: "$" + refundRequests[2].amount },
    ],
    preview:
      "The damage report and captured charge match. The refund exceeds the review threshold.",
    undo: {
      until: minutesAgo(12) + 30 * 60_000,
      how: "Removes the handoff from the Finance channel",
    },
    cost: 0.04,
  },
  {
    id: "a2",
    at: minutesAgo(38),
    app: "stripe",
    text: "Checked payment records for the refund draft",
    task: refundBatch.id,
    by: "auto",
    rule: "Read payment records",
    details: [
      { label: "Records", value: refundRequests.map((request) => request.id).join(", ") },
      { label: "Draft total", value: "$" + readyRefundTotal },
    ],
    final: "Read-only operation. No payments were made.",
    cost: 0.02,
  },
  {
    id: "a3",
    at: minutesAgo(64),
    app: "drive",
    text: "Prepared the afternoon exception list",
    task: "Dock handover",
    by: "auto",
    rule: "Create internal documents",
    preview: "Three consignments need a second scan. The list is filed under Dock handover.",
    undo: {
      until: minutesAgo(64) + D * 60_000,
      how: "Moves the exception list to the drive trash",
    },
    cost: 0.01,
  },
  {
    id: "a4",
    at: minutesAgo(95),
    app: "github",
    text: "Opened a correction for duplicate manifest rows",
    task: "Manifest reconciliation",
    by: "auto",
    rule: "Open pull requests",
    details: [
      { label: "Repository", value: "harborline-ops/manifests" },
      { label: "Check", value: "Repeated container IDs are flagged for review" },
    ],
    undo: { until: minutesAgo(95) + 7 * D * 60_000, how: "Closes the draft pull request" },
    cost: 0.07,
  },
  {
    id: "a5",
    at: minutesAgo(3 * H),
    app: "calendar",
    text: "Booked a loading slot for the relief truck",
    task: "Dispatch recovery",
    by: "approved",
    rule: "Reserve shared loading slots",
    approvedAt: minutesAgo(3 * H + 6),
    undo: { until: minutesAgo(3 * H) + 2 * D * 60_000, how: "Releases the loading slot" },
    cost: 0.01,
  },
  {
    id: "b1",
    at: minutesAgo(D + 2 * H),
    app: "gmail",
    text: "Withdrew the incomplete carrier notice",
    task: "Dispatch recovery",
    by: "approved",
    rule: "Send a message to a carrier",
    approvedAt: minutesAgo(D + 2 * H + 20),
    undone: true,
    final: "Recalled before the carrier opened it. A revised notice replaced it.",
    cost: 0.03,
  },
  {
    id: "b2",
    at: minutesAgo(D + 5 * H),
    app: "slack",
    text: "Published the previous shift’s handover",
    task: "Dock handover",
    by: "approved",
    rule: "Publish shift summaries",
    approvedAt: minutesAgo(D + 5 * H + 3),
    final: "The previous shift acknowledged this handover.",
    cost: 0.02,
  },
];

const defaultLabels = {
  activity: "Activity",
  all: "All",
  auto: "On its own",
  approved: "You approved",
  undoneTab: "Undone",
  search: "Search activity",
  undo: "Undo",
  undone: "Undone",
  final: "Final",
  today: "Today",
  yesterday: "Yesterday",
  what: "What happened",
  why: "Why it could",
  undoTitle: "Taking it back",
  task: "Task",
  app: "App",
  when: "When",
  cost: "Cost",
  approvedAt: "You approved it {when}",
  approvedPlain: "It asked first, and you approved it",
  more: "Show all",
  less: "Show less",
  onItsOwn: "It did this on its own – the rule allows it",
  rule: "Rule",
  openPermissions: "Permissions",
  openTask: "Open task",
  undoFor: "Possible for {left}",
  undoneNow: "Taken back just now",
  noItem: "Nothing open",
  noItemText: "Pick a step on the left to see what happened and why it could.",
  empty: "Nothing yet",
  emptyText: "What your agent does in your apps shows up here, step by step.",
  emptyAction: "Set permissions",
  noMatch: "Nothing matches",
  noMatchText: "Try other words – or show everything.",
  showAll: "Show all",
};
export type ActivityLabels = Partial<typeof defaultLabels>;
type Labels = typeof defaultLabels;
const NO_LABELS: ActivityLabels = {};

const time = new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit", hour12: false });
const weekday = new Intl.DateTimeFormat("en", { weekday: "long", month: "short", day: "numeric" });

const money = new Intl.NumberFormat("en", { style: "currency", currency: "EUR" });

const dayKey = (at: number) => new Date(at).toDateString();
const dayName = (at: number, now: number, l: Labels) => {
  const start = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  const days = Math.round((start(now) - start(at)) / 86_400_000);
  return days <= 0 ? l.today : days === 1 ? l.yesterday : weekday.format(at);
};

const leftText = (until: number, now: number) => {
  const m = Math.max(1, Math.round((until - now) / 60_000));
  if (m < 60) return m === 1 ? "1 more minute" : `${m} more minutes`;
  const h = Math.round(m / 60);
  if (h < 48) return h === 1 ? "1 more hour" : `${h} more hours`;
  return `${Math.round(h / 24)} more days`;
};
const canUndo = (a: ActivityItem, now: number) => !a.undone && !!a.undo && a.undo.until > now;

export type ActionHistoryScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  workspace?: string;

  apps?: ActivityApp[];

  items?: ActivityItem[];

  defaultSelected?: string | null;

  onUndo?: (item: ActivityItem) => void;

  onOpenTask?: (task: string) => void;
  onSelect?: (id: string) => void;
  labels?: ActivityLabels;

  loading?: boolean;

  empty?: boolean;
};

const NO_ITEMS: ActivityItem[] = [];

const SKEL_DAYS = [6, 3];
const SKEL_TEXT = [236, 188, 272, 164, 220, 200, 252, 176, 212];
const SKEL_META = [128, 104, 148, 92, 120, 136, 112, 140, 96];
const SKEL_END = [52, 44, 52, 52, 44, 44, 40, 52, 40];

export function ActionHistoryScreen({
  workspace = refundBatch.workspace,
  apps = sampleApps,
  items: itemList = sampleActivity,
  defaultSelected = "a1",
  onUndo,
  onOpenTask,
  onSelect,
  labels: labelProp = NO_LABELS,
  loading,
  empty = false,
  onNavigate,
  ...props
}: ActionHistoryScreenProps) {
  const labels = useMemo(() => ({ ...defaultLabels, ...labelProp }), [labelProp]);

  const source = empty && !loading ? NO_ITEMS : itemList;
  const [items, setItems] = useState(source);
  useEffect(() => setItems(source), [source]);
  const [filter, setFilter] = useState<ActivityFilter>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(defaultSelected);
  const [struck, setStruck] = useState<string[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [said, announce] = useAnnouncement();
  const root = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const q = query.trim().toLowerCase();
  const sorted = [...items].sort((a, b) => b.at - a.at);
  const counts = {
    all: items.length,
    auto: items.filter((a) => a.by === "auto").length,
    approved: items.filter((a) => a.by === "approved").length,
    undone: items.filter((a) => a.undone).length,
  };
  const shown = sorted.filter(
    (a) =>
      (filter === "all" || (filter === "undone" ? a.undone : a.by === filter)) &&
      (!q ||
        `${a.text} ${a.task ?? ""} ${apps.find((p) => p.id === a.app)?.name ?? ""}`
          .toLowerCase()
          .includes(q)),
  );
  const days: { key: string; name: string; items: ActivityItem[] }[] = [];
  for (const a of shown) {
    const k = dayKey(a.at);
    const last = days[days.length - 1];
    if (last?.key === k) last.items.push(a);
    else days.push({ key: k, name: dayName(a.at, now, labels), items: [a] });
  }
  const item = items.find((a) => a.id === selected) ?? null;
  const appOf = (id: string) => apps.find((p) => p.id === id);

  const undo = (id: string) => {
    const a = items.find((x) => x.id === id);
    if (!a || !canUndo(a, Date.now())) return;
    const n: ActivityItem = { ...a, undone: true };
    setItems((l) => l.map((x) => (x.id === id ? n : x)));
    setStruck((s) => [...s, id]);
    window.setTimeout(() => setStruck((s) => s.filter((x) => x !== id)), 1200);
    announce(`${labels.undone}: ${a.text}`);
    onUndo?.(n);
  };

  const ws = useWorkArea({
    tabs: [
      {
        id: "item",
        title: (!loading && item?.text) || labels.activity,
        icon: Task01Icon,
        content: loading ? (
          <Loading className={"ui-aga-panel flex flex-col gap-[22px] [padding:4px_4px_16px]"}>
            <div className={"ui-aga-panel__head flex items-start gap-3"}>
              <Skeleton width={36} height={36} radius={7} />
              <span
                className={"ui-aga-panel__titles grid gap-0.5 min-w-0 ui-aga-skel-titles flex-1"}
              >
                <span
                  className={"ui-aga-skel-line flex items-center min-w-0 h-5"}
                  style={{ height: 22 }}
                >
                  <Skeleton width={220} height={12} />
                </span>
                <span
                  className={"ui-aga-skel-line flex items-center min-w-0 h-5"}
                  style={{ height: 16 }}
                >
                  <Skeleton width={132} height={8} />
                </span>
              </span>
            </div>
            <div className={"ui-aga-props grid gap-0.5 m-0"}>
              {[148, 112, 64].map((w, i) => (
                <div key={i}>
                  <Skeleton width={36} height={8} />
                  <Skeleton width={w} height={10} />
                </div>
              ))}
            </div>
            {[3, 2].map((lines, si) => (
              <div key={si} className={"ui-aga-section grid gap-2"}>
                <span
                  className={"ui-aga-skel-line flex items-center min-w-0 h-5"}
                  style={{ height: 16 }}
                >
                  <Skeleton width={si ? 72 : 96} height={8} />
                </span>
                <div
                  className={
                    "ui-aga-card [margin:0_-8px] [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--aga-card-shadow)] ui-aga-what grid gap-2.5 py-2.5 px-3"
                  }
                >
                  {Array.from({ length: lines }, (_, i) => (
                    <span key={i} className={"ui-aga-skel-line flex items-center min-w-0 h-5"}>
                      <Skeleton width={[`88%`, `72%`, `56%`][i]} height={10} />
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </Loading>
        ) : item ? (
          <ActivityPanel
            key={item.id}
            item={item}
            app={appOf(item.app)}
            now={now}
            labels={labels}
            onUndo={() => undo(item.id)}
            onPermissions={() => onNavigate?.("Permissions")}
            onOpenTask={
              item.task
                ? () => (onOpenTask ? onOpenTask(item.task!) : onNavigate?.("Tasks"))
                : undefined
            }
          />
        ) : (
          <div
            className={
              "ui-aga-panel flex flex-col gap-[22px] [padding:4px_4px_16px] ui-aga-panel--empty"
            }
          >
            <EmptyState bare title={labels.noItem} text={labels.noItemText} />
          </div>
        ),
      },
    ],
    defaultTabs: ["item"],
    newTab: false,
  });
  const open = (id: string) => {
    setSelected(id);
    ws.show("item");
    onSelect?.(id);
  };

  const rows = () => [
    ...(listRef.current?.querySelectorAll<HTMLElement>(".ui-aga-row__main") ?? []),
  ];
  const step = (dir: number) => {
    const list = rows();
    if (!list.length) return;
    const at = list.indexOf(getActiveElement() as HTMLElement);
    const next =
      at < 0
        ? selected
          ? (list.find((r) => r.dataset.id === selected) ?? list[0])
          : list[0]
        : list[Math.min(list.length - 1, Math.max(0, at + dir))];
    next?.focus();
  };
  const onKey = (e: globalThis.KeyboardEvent) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const t = getActiveElement();

    if (loading && e.key !== "/") return;
    if (t && t !== document.body && !root.current?.contains(t)) return;
    if (isTyping(t)) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === "/") {
      e.preventDefault();
      return searchRef.current?.focus();
    }
    if (k === "j" || k === "k") {
      e.preventDefault();
      return step(k === "j" ? 1 : -1);
    }
    if (k === "u") {
      const id =
        (t as HTMLElement | null)?.closest<HTMLElement>("[data-id]")?.dataset.id ?? selected;
      if (id) {
        e.preventDefault();
        undo(id);
      }
    }
  };
  useWindowKeyDown(onKey);
  const onListKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      step(e.key === "ArrowDown" ? 1 : -1);
    }
  };

  const filters = ["all", "auto", "approved", "undone"] as const;
  const filterName = (f: ActivityFilter) =>
    f === "all"
      ? labels.all
      : f === "auto"
        ? labels.auto
        : f === "approved"
          ? labels.approved
          : labels.undoneTab;

  return (
    <WorkspaceShellScreen
      active="Activity"
      nav={nav}
      groups={groups}
      workspace={workspace}
      workspaceMeta="Pro · Personal"
      sideCards={false}
      workArea={ws}
      panelTitle="Step"
      panelWidth={{ default: 400, min: 320, max: 540 }}
      onNavigate={onNavigate}
      {...props}
    >
      <div ref={root} className={"ui-aga relative flex flex-col h-full min-h-0 overflow-hidden"}>
        <header className={"ui-aga-head flex flex-none items-center gap-3"}>
          <h1 className={"ui-aga-title flex-none m-0 text-[13px] font-medium leading-5"}>
            {labels.activity}
          </h1>
          <div
            className={"ui-aga-seg flex flex-none gap-0.5"}
            role="tablist"
            aria-label="Show"
            onKeyDown={(e) => rove(e, filters, filter, setFilter)}
          >
            {filters.map((f) => (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={filter === f}
                aria-controls="ui-aga-list"
                tabIndex={filter === f ? 0 : -1}
                onClick={() => setFilter(f)}
              >
                <span className="ui-aga-seg__name">{filterName(f)}</span>
                {!loading && (
                  <span className={"ui-aga-seg__n text-[12px] tabular-nums"}>{counts[f]}</span>
                )}
              </button>
            ))}
          </div>
          <label
            className={"ui-aga-search flex items-center gap-1.5 min-w-0 h-7 ml-auto cursor-text"}
          >
            <Icon icon={Search01Icon} size={14} />
            <input
              ref={searchRef}
              type="search"
              value={query}
              placeholder={labels.search}
              aria-label={labels.search}
              aria-keyshortcuts="/"
              aria-controls="ui-aga-list"
              dir="auto"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  if (query) setQuery("");
                  else e.currentTarget.blur();
                } else if (e.key === "ArrowDown") {
                  e.preventDefault();
                  rows()[0]?.focus();
                }
              }}
            />
          </label>
        </header>

        <div className={"ui-aga-scroll flex-1 min-h-0 overflow-y-auto"}>
          {loading ? (
            <Loading className={"ui-aga-list grid gap-4 [padding:10px_8px_40px]"}>
              {SKEL_DAYS.map((rows, di) => (
                <div key={di} className={"ui-aga-day grid gap-1"}>
                  <div
                    className={
                      "ui-aga-dhead flex items-center gap-2 h-8 m-0 text-[12.5px] font-medium"
                    }
                    data-skel=""
                  >
                    <Skeleton width={di ? 64 : 40} height={8} />
                  </div>
                  <ul className={"ui-aga-rows grid gap-0.5 m-0 p-0 list-none"}>
                    {Array.from({ length: rows }, (_, ri) => {
                      const n = SKEL_DAYS.slice(0, di).reduce((a, b) => a + b, 0) + ri;
                      return (
                        <li
                          key={ri}
                          className={"ui-aga-row relative flex items-center gap-2 min-h-14 pr-2.5"}
                          data-skel=""
                        >
                          <span
                            className={
                              "ui-aga-row__main flex flex-1 items-center gap-3 min-w-0 min-h-14 [padding:8px_0_8px_12px] [border-radius:calc(var(--ui-radius-sm,_5px)_+_3px)] text-left"
                            }
                          >
                            <span
                              className={
                                "ui-aga-row__time flex-none w-[38px] text-[12px] [color:var(--ui-shell-faint)] ui-aga-skel-line flex items-center min-w-0 h-5"
                              }
                            >
                              <Skeleton width={30} height={8} />
                            </span>
                            <Skeleton width={26} height={26} radius={7} />
                            <span className={"ui-aga-row__text grid flex-1 min-w-0"}>
                              <span className={"ui-aga-skel-line flex items-center min-w-0 h-5"}>
                                <Skeleton width={SKEL_TEXT[n % SKEL_TEXT.length]} height={10} />
                              </span>
                              <span
                                className={"ui-aga-skel-line flex items-center min-w-0 h-5"}
                                style={{ height: 16 }}
                              >
                                <Skeleton width={SKEL_META[n % SKEL_META.length]} height={8} />
                              </span>
                            </span>
                          </span>
                          <span className={"ui-aga-row__end flex flex-none justify-end w-[84px]"}>
                            <Skeleton width={SKEL_END[n % SKEL_END.length]} height={8} />
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </Loading>
          ) : days.length === 0 ? (
            <div id="ui-aga-list" className={"ui-aga-center grid min-h-full place-items-center"}>
              <EmptyState
                bare
                icon={items.length ? Search01Icon : Activity01Icon}
                title={items.length ? labels.noMatch : labels.empty}
                text={items.length ? labels.noMatchText : labels.emptyText}
                action={
                  items.length ? (
                    <button
                      type="button"
                      className={
                        "ui-aga-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--aga-card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_filter_140ms_ease]"
                      }
                      onClick={() => {
                        setQuery("");
                        setFilter("all");
                      }}
                    >
                      {labels.showAll}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={
                        "ui-aga-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--aga-card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_filter_140ms_ease]"
                      }
                      onClick={() => onNavigate?.("Permissions")}
                    >
                      <Icon icon={Shield01Icon} size={14} />
                      {labels.emptyAction}
                    </button>
                  )
                }
              />
            </div>
          ) : (
            <div
              ref={listRef}
              id="ui-aga-list"
              className={"ui-aga-list grid gap-4 [padding:10px_8px_40px]"}
              onKeyDown={onListKey}
            >
              {days.map((d) => (
                <section key={d.key} className={"ui-aga-day grid gap-1"} aria-label={d.name}>
                  <DayHead name={d.name} count={d.items.length} />
                  <ul className={"ui-aga-rows grid gap-0.5 m-0 p-0 list-none"}>
                    {d.items.map((a) => (
                      <ActivityRow
                        key={a.id}
                        item={a}
                        app={appOf(a.app)}
                        now={now}
                        labels={labels}
                        selected={a.id === selected}
                        struck={struck.includes(a.id)}
                        onOpen={() => open(a.id)}
                        onUndo={() => undo(a.id)}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
        <p
          className={"ui-aga-sr absolute w-px h-px m-[-1px] overflow-hidden whitespace-nowrap"}
          role="status"
          aria-live="polite"
        >
          {said}
        </p>
      </div>
    </WorkspaceShellScreen>
  );
}

function DayHead({ name, count }: { name: string; count: number }) {
  return (
    <h2 className={"ui-aga-dhead flex items-center gap-2 h-8 m-0 text-[12.5px] font-medium"}>
      <span>{name}</span>
      <span
        className={"ui-aga-dhead__n min-w-5 text-[11.5px] font-normal leading-[18px] text-center"}
      >
        {count}
      </span>
    </h2>
  );
}

function ActivityRow({
  item: a,
  app,
  now,
  labels,
  selected,
  struck,
  onOpen,
  onUndo,
}: {
  item: ActivityItem;
  app?: ActivityApp;
  now: number;
  labels: Labels;
  selected: boolean;
  struck: boolean;
  onOpen: () => void;
  onUndo: () => void;
}) {
  const undoable = canUndo(a, now);
  const who = a.by === "auto" ? labels.auto : labels.approved;
  const main = useRef<HTMLButtonElement>(null);
  return (
    <li
      className={"ui-aga-row relative flex items-center gap-2 min-h-14 pr-2.5"}
      data-id={a.id}
      data-selected={selected || undefined}
      data-undone={a.undone || undefined}
      data-struck={struck || undefined}
    >
      <button
        ref={main}
        type="button"
        className={
          "ui-aga-row__main flex flex-1 items-center gap-3 min-w-0 min-h-14 [padding:8px_0_8px_12px] [border-radius:calc(var(--ui-radius-sm,_5px)_+_3px)] text-left"
        }
        data-id={a.id}
        aria-current={selected || undefined}
        aria-label={`${time.format(a.at)}, ${a.text}${app ? `, in ${app.name}` : ""}${a.task ? `, for ${a.task}` : ""}, ${who}${a.undone ? `, ${labels.undone}` : ""}`}
        onClick={onOpen}
      >
        <span
          className={
            "ui-aga-num tabular-nums ui-aga-row__time flex-none w-[38px] text-[12px] [color:var(--ui-shell-faint)]"
          }
        >
          {time.format(a.at)}
        </span>
        <AppMark app={app ?? { id: a.app, name: a.app }} size={26} />
        <span className={"ui-aga-row__text grid flex-1 min-w-0"}>
          <span
            className={
              "ui-aga-row__line overflow-hidden text-[13px] leading-5 whitespace-nowrap text-ellipsis text-left"
            }
            dir="auto"
            title={a.text}
          >
            <span
              className={
                "ui-aga-row__sentence relative [background-image:linear-gradient(currentColor,_currentColor)] bg-no-repeat"
              }
            >
              {a.text}
            </span>
          </span>
          <span
            className={
              "ui-aga-row__meta flex items-center gap-[5px] min-w-0 text-[12px] leading-4 whitespace-nowrap"
            }
          >
            <span
              className={"ui-aga-who inline-flex flex-none items-center gap-1.5"}
              data-by={a.by}
            >
              <span className={"ui-aga-dot w-1.5 h-1.5 rounded-[50%]"} aria-hidden="true" />
              {who}
            </span>
            {a.task && (
              <span
                className={"ui-aga-row__task min-w-0 overflow-hidden text-ellipsis"}
                dir="auto"
                title={a.task}
              >
                · {a.task}
              </span>
            )}
          </span>
        </span>
      </button>
      <span className={"ui-aga-row__end flex flex-none justify-end w-[84px]"}>
        {a.undone ? (
          <span className={"ui-aga-tag text-[11px] font-medium leading-[18px]"}>
            {labels.undone}
          </span>
        ) : undoable ? (
          <button
            type="button"
            className={
              "ui-aga-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--aga-card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_filter_140ms_ease] ui-aga-btn--sm"
            }
            aria-keyshortcuts="U"
            aria-label={`${labels.undo}: ${a.text}`}
            title={a.undo?.how}
            onClick={() => {
              onUndo();

              window.requestAnimationFrame(() => main.current?.focus());
            }}
          >
            <Icon icon={ArrowTurnBackwardIcon} size={13} />
            <span>{labels.undo}</span>
          </button>
        ) : (
          <span
            className={"ui-aga-final inline-flex items-center gap-1 text-[12px]"}
            title={a.final}
          >
            <Icon icon={LockIcon} size={12} />
            {labels.final}
          </span>
        )}
      </span>
    </li>
  );
}

export function AppMark({ app, size = 26 }: { app: ActivityApp; size?: number }) {
  const glyph = Math.round(size * 0.56);
  return (
    <span
      className={"ui-aga-mark grid flex-none place-items-center rounded-[7px]"}
      data-logo={app.logo ? "" : undefined}
      data-tile={app.tile ? "" : undefined}
      style={{
        width: size,
        height: size,
        ["--aga-glyph" as string]: `${glyph}px`,
        ...(app.tile ? { background: app.tile } : null),
      }}
      aria-hidden="true"
    >
      {app.logo ?? <Icon icon={app.icon ?? Globe02Icon} size={glyph} />}
    </span>
  );
}

function ActivityPanel({
  item: a,
  app,
  now,
  labels,
  onUndo,
  onPermissions,
  onOpenTask,
}: {
  item: ActivityItem;
  app?: ActivityApp;
  now: number;
  labels: Labels;
  onUndo: () => void;
  onPermissions: () => void;
  onOpenTask?: () => void;
}) {
  const undoable = canUndo(a, now);
  return (
    <div
      className={"ui-aga-panel flex flex-col gap-[22px] [padding:4px_4px_16px]"}
      aria-label={a.text}
    >
      <div className={"ui-aga-panel__head flex items-start gap-3"}>
        {app && <AppMark app={app} size={36} />}
        <span className={"ui-aga-panel__titles grid gap-0.5 min-w-0"}>
          <h2
            className={
              "ui-aga-panel__title m-0 text-[15px] font-medium leading-[22px] wrap-anywhere"
            }
            dir="auto"
            data-undone={a.undone || undefined}
          >
            {a.text}
          </h2>
          <span
            className={
              "ui-aga-panel__sub overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
            }
            title={[app?.name, app?.account].filter(Boolean).join(" · ")}
          >
            {app?.name}
            {app?.account ? ` · ${app.account}` : ""}
          </span>
        </span>
      </div>

      <dl className={"ui-aga-props grid gap-0.5 m-0"}>
        <div>
          <dt>{labels.when}</dt>
          <dd>
            {dayName(a.at, now, labels)} {time.format(a.at)}{" "}
            <span className={"ui-aga-faint"}>· {agoLong(a.at, now)}</span>
          </dd>
        </div>
        {a.task && (
          <div>
            <dt>{labels.task}</dt>
            <dd>
              <span dir="auto" title={a.task}>
                {a.task}
              </span>
              {onOpenTask && (
                <button
                  type="button"
                  className={
                    "ui-aga-link inline-grid flex-none place-items-center w-6 h-6 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] [color:var(--ui-shell-faint)] [transition:background-color_140ms_ease,_color_140ms_ease]"
                  }
                  onClick={onOpenTask}
                  aria-label={`${labels.openTask}: ${a.task}`}
                >
                  <Icon icon={ArrowRight01Icon} size={12} />
                </button>
              )}
            </dd>
          </div>
        )}
        {a.cost != null && (
          <div>
            <dt>{labels.cost}</dt>
            <dd className={"ui-aga-num tabular-nums"}>{money.format(a.cost)}</dd>
          </div>
        )}
      </dl>

      {(a.details?.length || a.preview) && (
        <section className={"ui-aga-section grid gap-2"} aria-label={labels.what}>
          <h3 className={"ui-aga-label m-0 text-[12px] font-medium leading-4"}>{labels.what}</h3>
          <div
            className={
              "ui-aga-card [margin:0_-8px] [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--aga-card-shadow)] ui-aga-what grid gap-2.5 py-2.5 px-3"
            }
          >
            {a.details?.length ? (
              <dl className={"ui-aga-details grid gap-1 m-0"}>
                {a.details.map((d) => (
                  <div key={d.label}>
                    <dt>{d.label}</dt>
                    <dd dir="auto">{d.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {a.preview && <Preview text={a.preview} labels={labels} />}
          </div>
        </section>
      )}

      <section className={"ui-aga-section grid gap-2"} aria-label={labels.why}>
        <h3 className={"ui-aga-label m-0 text-[12px] font-medium leading-4"}>{labels.why}</h3>
        <div
          className={
            "ui-aga-card [margin:0_-8px] [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--aga-card-shadow)] ui-aga-why grid gap-1.5 py-2.5 px-3 text-[13px]"
          }
        >
          <span className={"ui-aga-who inline-flex flex-none items-center gap-1.5"} data-by={a.by}>
            <span className={"ui-aga-dot w-1.5 h-1.5 rounded-[50%]"} aria-hidden="true" />
            {a.by === "auto" ? labels.auto : labels.approved}
          </span>
          <p className={"ui-aga-why__text m-0 leading-5"}>
            {a.by === "auto"
              ? labels.onItsOwn
              : a.approvedAt
                ? fill(labels.approvedAt, { when: agoLong(a.approvedAt, now) })
                : labels.approvedPlain}
          </p>
          {a.rule && (
            <p className={"ui-aga-why__rule flex items-center gap-1.5 min-w-0 pt-2 text-[12.5px]"}>
              <Icon icon={Shield01Icon} size={13} />
              <span dir="auto">{a.rule}</span>
              <button
                type="button"
                className={
                  "ui-aga-link inline-grid flex-none place-items-center w-6 h-6 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] [color:var(--ui-shell-faint)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-aga-link--text"
                }
                onClick={onPermissions}
              >
                {labels.openPermissions}
                <Icon icon={ArrowRight01Icon} size={12} />
              </button>
            </p>
          )}
        </div>
      </section>

      <section className={"ui-aga-section grid gap-2"} aria-label={labels.undoTitle}>
        <h3 className={"ui-aga-label m-0 text-[12px] font-medium leading-4"}>{labels.undoTitle}</h3>
        {a.undone ? (
          <p className={"ui-aga-note flex items-start gap-2 m-0 text-[13px] leading-5"}>
            <Icon icon={ArrowTurnBackwardIcon} size={14} />
            <span>{a.final ?? labels.undoneNow}</span>
          </p>
        ) : undoable && a.undo ? (
          <div
            className={
              "ui-aga-card [margin:0_-8px] [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--aga-card-shadow)] ui-aga-undo flex items-center gap-3 [padding:10px_10px_10px_12px]"
            }
          >
            <span className={"ui-aga-undo__text grid flex-1 min-w-0 text-[12px] leading-4"}>
              <span className={"ui-aga-undo__how text-[13px] leading-5"}>{a.undo.how}</span>
              <span className={"ui-aga-faint"}>
                {fill(labels.undoFor, { left: leftText(a.undo.until, now) })}
              </span>
            </span>
            <button
              type="button"
              className={
                "ui-aga-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--aga-card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_filter_140ms_ease] ui-aga-btn--dark"
              }
              aria-keyshortcuts="U"
              onClick={onUndo}
            >
              <Icon icon={ArrowTurnBackwardIcon} size={14} />
              <span>{labels.undo}</span>
            </button>
          </div>
        ) : (
          <p className={"ui-aga-note flex items-start gap-2 m-0 text-[13px] leading-5"}>
            <Icon icon={LockIcon} size={14} />
            <span>{a.final ?? labels.final}</span>
          </p>
        )}
      </section>
    </div>
  );
}

function Preview({ text, labels }: { text: string; labels: Labels }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLQuoteElement>(null);
  const [long, setLong] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (el) setLong(el.scrollHeight > el.clientHeight + 1);
  }, [text]);
  return (
    <div className={"ui-aga-preview-wrap grid gap-1"}>
      <blockquote
        ref={ref}
        className={"ui-aga-preview m-0 pl-2.5 text-[13px] leading-5 wrap-anywhere"}
        data-open={open || undefined}
        dir="auto"
      >
        {text}
      </blockquote>
      {(long || open) && (
        <button
          type="button"
          className={
            "ui-aga-link inline-grid flex-none place-items-center w-6 h-6 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] [color:var(--ui-shell-faint)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-aga-link--text ui-aga-preview__more"
          }
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? labels.less : labels.more}
        </button>
      )}
    </div>
  );
}
