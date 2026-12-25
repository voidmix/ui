"use client";

import { useWindowKeyDown, useAnnouncement } from "./internal/accessibility";
import "./automation-schedules.css";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Switch as UiSwitch } from "@voidmix/ui/components/switch";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "@voidmix/ui/lib/use-isomorphic-layout-effect";
import Analytics01Icon from "@hugeicons/core-free-icons/Analytics01Icon";
import ArrowTurnBackwardIcon from "@hugeicons/core-free-icons/ArrowTurnBackwardIcon";
import Brain02Icon from "@hugeicons/core-free-icons/Brain02Icon";
import Calendar03Icon from "@hugeicons/core-free-icons/Calendar03Icon";
import CheckListIcon from "@hugeicons/core-free-icons/CheckListIcon";
import InboxIcon from "@hugeicons/core-free-icons/InboxIcon";
import Message01Icon from "@hugeicons/core-free-icons/Message01Icon";
import PauseIcon from "@hugeicons/core-free-icons/PauseIcon";
import PlayIcon from "@hugeicons/core-free-icons/PlayIcon";
import RepeatIcon from "@hugeicons/core-free-icons/RepeatIcon";
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon";
import Shield01Icon from "@hugeicons/core-free-icons/Shield01Icon";
import Task01Icon from "@hugeicons/core-free-icons/Task01Icon";
import {
  WorkspaceShellScreen,
  EmptyState,
  Icon,
  Loading,
  Skeleton,
  useWorkArea,
  type WorkspaceShellScreenProps,
  type ShellGroup,
  type ShellNavItem,
} from "./workspace-shell";
import { isTyping } from "./internal/is-typing";

export type RunOutcome = "done" | "needs" | "failed";
export type Schedule = {
  id: string;
  name: string;

  project?: string;

  tone?: string;

  prompt?: string;

  cadence: string;

  runs: number[];

  duration?: number;
  paused?: boolean;

  history?: { at: number; outcome: RunOutcome; summary: string; cost?: number }[];

  cost?: number;
};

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

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const atClock = (h: number, m: number, dayOffset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(h, m, 0, 0);
  return d.getTime();
};

const daily = (
  h: number,
  m: number,
  ok: (day: number) => boolean = () => true,
  back = 1,
  ahead = 4,
) => {
  const out: number[] = [];
  for (let d = -7; d <= 14 && out.filter((t) => t > Date.now()).length < ahead; d++) {
    const t = atClock(h, m, d);
    if (ok(new Date(t).getDay())) out.push(t);
  }
  const past = out.filter((t) => t <= Date.now()).slice(-back);
  return [...past, ...out.filter((t) => t > Date.now())];
};
const weekdays = (day: number) => day >= 1 && day <= 5;
const clockHM = new Intl.DateTimeFormat("en", {
  hour: "numeric",
  minute: "2-digit",
  hour12: false,
});
const dayName = new Intl.DateTimeFormat("en", { weekday: "long" });

export const makeSampleSchedules = (): Schedule[] => {
  const now = Date.now();

  const scanAt = now + 6_000;

  const triage: number[] = [];
  for (let d = 0; d <= 1; d++) for (let h = 8; h <= 20; h += 2) triage.push(atClock(h, 0, d));
  const firstOfMonth = (() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1, 1);
    d.setHours(9, 0, 0, 0);
    return d.getTime();
  })();
  const nextFriday = daily(16, 0, (day) => day === 5, 1, 2);
  const lastRun = (runs: number[]) => runs.filter((t) => t <= now).pop() ?? now - 7 * DAY;
  const numbers = daily(7, 45, weekdays);
  const standup = daily(16, 30, weekdays);
  const evals = daily(2, 0);
  return [
    {
      id: "scan",
      name: "Competitor scan",
      project: "Northwind",
      tone: "orange",
      prompt:
        "Check the nine makers' sites and shops for new prices, models and campaigns – and tell me what changed since last week.",
      cadence: `Every ${dayName.format(scanAt)} at ${clockHM.format(scanAt)}`,
      runs: [scanAt - 7 * DAY, scanAt, scanAt + 7 * DAY],
      duration: 9_000,
      cost: 3.1,
      history: [
        {
          at: scanAt - 7 * DAY,
          outcome: "done",
          summary: "2 makers cut prices, 1 new model",
          cost: 3.42,
        },
        { at: scanAt - 14 * DAY, outcome: "done", summary: "Nothing changed", cost: 2.8 },
        {
          at: scanAt - 21 * DAY,
          outcome: "failed",
          summary: "Three shops blocked the browser",
          cost: 1.2,
        },
      ],
    },
    {
      id: "triage",
      name: "Inbox triage",
      project: "Platform",
      tone: "purple",
      prompt:
        "Sort new support emails: answer the easy ones, label the rest and put anything urgent in my Inbox.",
      cadence: "Every 2 hours, 8:00 – 20:00",
      runs: triage,
      duration: 2 * MIN,
      cost: 0.18,
      history: [
        { at: lastRun(triage), outcome: "done", summary: "Answered 6, labeled 11", cost: 0.21 },
        {
          at: lastRun(triage) - 2 * HOUR,
          outcome: "needs",
          summary: "1 refund over 50 € waits for you",
          cost: 0.16,
        },
      ],
    },
    {
      id: "numbers",
      name: "Northwind numbers",
      project: "Northwind",
      tone: "orange",
      prompt: "Refresh the client dashboard so it's ready before their team opens it at 8:30.",
      cadence: "Every weekday at 7:45",
      runs: numbers,
      duration: 4 * MIN,
      cost: 0.42,
      history: [
        {
          at: lastRun(numbers),
          outcome: "done",
          summary: "Dashboard ready 4 minutes later",
          cost: 0.4,
        },
      ],
    },
    {
      id: "standup",
      name: "Standup notes",
      project: "Platform",
      tone: "purple",
      prompt:
        "Collect what moved since yesterday from GitHub and Slack and post a short note in #platform.",
      cadence: "Every weekday at 16:30",
      runs: standup,
      duration: 3 * MIN,
      cost: 0.26,
      history: [
        { at: lastRun(standup), outcome: "done", summary: "Posted in #platform", cost: 0.24 },
      ],
    },
    {
      id: "weekly",
      name: "Weekly update",
      project: "Northwind",
      tone: "orange",
      prompt:
        "Draft the weekly update for Priya – what shipped, what needs her answer – and ask me before sending it.",
      cadence: "Every Friday at 16:00",
      runs: nextFriday,
      cost: 0.55,
      history: [
        {
          at: lastRun(nextFriday),
          outcome: "needs",
          summary: "Draft waits for your OK",
          cost: 0.51,
        },
      ],
    },
    {
      id: "evals",
      name: "Nightly evals",
      project: "Evalkit",
      tone: "teal",
      prompt: "Run the benchmark suite on the latest build and post the scores.",
      cadence: "Every night at 2:00",
      runs: evals,
      paused: true,
      cost: 4.8,
      history: [
        { at: lastRun(evals), outcome: "done", summary: "Scores up 1.2 on average", cost: 5.1 },
      ],
    },
    {
      id: "invoices",
      name: "Invoice reminders",
      project: "Internal",
      tone: "gray",
      prompt: "Remind clients whose invoices are more than 14 days late – politely, once.",
      cadence: "On the 1st of every month",
      runs: [firstOfMonth],
      cost: 0.3,
      history: [
        {
          at: firstOfMonth - 31 * DAY,
          outcome: "failed",
          summary: "Stripe didn't answer – try again",
          cost: 0.02,
        },
      ],
    },
  ];
};
export const sampleSchedules = makeSampleSchedules();

const defaultLabels = {
  schedules: "Schedules",
  aroundNow: "Around now",
  now: "Now",
  runningNow: "Running now",
  next: "Next",
  nothingNext: "Nothing else in the next 8 hours",
  more: "Show all",
  less: "Show less",
  activity: "Agent activity",
  perTen: "actions / 10 min",
  perTenOne: "action / 10 min",
  paused: "Paused",
  pause: "Pause",
  resume: "Resume",
  runNow: "Run now",
  skip: "Skip",
  skipped: "Skipped",
  restore: "Restore",
  nextRuns: "Next runs",
  lastRuns: "Last runs",
  perRun: "per run",
  what: "What it does",
  done: "Done",
  needs: "Needs you",
  failed: "Failed",
  noRuns: "No runs yet",
  noSchedule: "Nothing open",
  noScheduleText: "Pick a schedule to see its next runs and how the last ones went.",
  empty: "No schedules yet",
  emptyText:
    "Ask your agent in the Thread to do something every day, week or month – it shows up here.",
  emptyAction: "Ask in Thread",
};
export type ScheduleLabels = Partial<typeof defaultLabels>;
type Labels = typeof defaultLabels;
const NO_LABELS: ScheduleLabels = {};

const TONES: Record<string, string> = {
  purple: "var(--ags-c-purple)",
  orange: "var(--ags-c-orange)",
  teal: "var(--ags-c-teal)",
  blue: "var(--ags-c-blue)",
  amber: "var(--ags-c-amber)",
  pink: "var(--ags-c-pink)",
  green: "var(--ags-c-green)",
  gray: "var(--ags-c-gray)",
};
const toneOf = (t?: string) => (t ? (TONES[t] ?? t) : TONES.gray);
const clock = new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit", hour12: false });
const weekday = new Intl.DateTimeFormat("en", { weekday: "short" });
const monthDay = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });
const money = new Intl.NumberFormat("en", { style: "currency", currency: "EUR" });

const moneyShort = new Intl.NumberFormat("en", {
  style: "currency",
  currency: "EUR",
  notation: "compact",
  maximumFractionDigits: 1,
});
const startOf = (t: number) => new Date(t).setHours(0, 0, 0, 0);

const whenText = (t: number, now: number) => {
  const days = Math.round((startOf(t) - startOf(now)) / DAY);
  const day =
    days === 0
      ? "Today"
      : days === 1
        ? "Tomorrow"
        : days === -1
          ? "Yesterday"
          : Math.abs(days) < 7
            ? weekday.format(t)
            : monthDay.format(t);
  return `${day} ${clock.format(t)}`;
};

const relText = (t: number, now: number) => {
  const m = Math.round((t - now) / MIN);
  const a = Math.abs(m);
  const s =
    a < 1
      ? "now"
      : a < 60
        ? `${a} min`
        : a < 48 * 60
          ? `${Math.round(a / 60)} h`
          : `${Math.round(a / 1440)} days`;

  if (a < 1) return t > now ? "in a moment" : "just now";
  return m > 0 ? `in ${s}` : `${s} ago`;
};

export type AutomationSchedulesScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  workspace?: string;

  schedules?: Schedule[];

  defaultSelected?: string | null;

  onPause?: (id: string, paused: boolean) => void;

  onRunNow?: (id: string) => void;

  onSkip?: (id: string, at: number, skipped: boolean) => void;
  onSelect?: (id: string) => void;
  labels?: ScheduleLabels;

  loading?: boolean;

  empty?: boolean;
};

const NO_SCHEDULES: Schedule[] = [];

export function AutomationSchedulesScreen({
  workspace = "Fieldwork",
  schedules: list = sampleSchedules,
  defaultSelected = "scan",
  onPause,
  onRunNow,
  onSkip,
  onSelect,
  labels: labelProp = NO_LABELS,
  loading,
  empty = false,
  onNavigate,
  ...props
}: AutomationSchedulesScreenProps) {
  const labels = useMemo(() => ({ ...defaultLabels, ...labelProp }), [labelProp]);

  const source = empty && !loading ? NO_SCHEDULES : list;
  const [items, setItems] = useState(source);
  useEffect(() => setItems(source), [source]);
  const [selected, setSelected] = useState<string | null>(defaultSelected);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [said, announce] = useAnnouncement();
  const root = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const busy =
    !loading &&
    items.some(
      (s) => !s.paused && s.runs.some((t) => t > now - (s.duration ?? 0) && t < now + 30_000),
    );
  useEffect(() => {
    if (loading) return;
    if (!busy) {
      const t = window.setInterval(() => setNow(Date.now()), 20_000);
      return () => window.clearInterval(t);
    }
    let raf = 0;
    let last = 0;
    const tick = (ts: number) => {
      if (ts - last > 50) {
        last = ts;
        setNow(Date.now());
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [busy, loading]);

  const skipKey = (id: string, t: number) => `${id}@${t}`;
  const nextOf = (s: Schedule) =>
    s.paused
      ? undefined
      : s.runs
          .filter((t) => t > now && !skipped.includes(skipKey(s.id, t)))
          .sort((a, b) => a - b)[0];
  const sorted = [...items].sort((a, b) => (nextOf(a) ?? Infinity) - (nextOf(b) ?? Infinity));
  const schedule = items.find((s) => s.id === selected) ?? null;

  const setPaused = (id: string, paused: boolean) => {
    const s = items.find((x) => x.id === id);
    if (!s) return;
    setItems((l) => l.map((x) => (x.id === id ? { ...x, paused } : x)));
    announce(`${s.name}: ${paused ? labels.paused : labels.resume}`);
    onPause?.(id, paused);
  };
  const runNow = (id: string) => {
    const s = items.find((x) => x.id === id);
    if (!s) return;
    const t = Date.now();
    setItems((l) =>
      l.map((x) =>
        x.id === id ? { ...x, runs: [...x.runs, t], duration: x.duration ?? 8_000 } : x,
      ),
    );
    setNow(t);
    announce(`${s.name}: ${labels.runningNow}`);
    onRunNow?.(id);
  };
  const toggleSkip = (id: string, t: number) => {
    const k = skipKey(id, t);
    const was = skipped.includes(k);
    setSkipped((l) => (was ? l.filter((x) => x !== k) : [...l, k]));
    onSkip?.(id, t, !was);
  };

  const ws = useWorkArea({
    tabs: [
      {
        id: "schedule",
        title: (!loading && schedule?.name) || labels.schedules,
        icon: RepeatIcon,
        content: loading ? (
          <SchedulePanelSkeleton labels={labels} />
        ) : schedule ? (
          <SchedulePanel
            key={schedule.id}
            schedule={schedule}
            now={now}
            skipped={skipped}
            skipKey={skipKey}
            labels={labels}
            onPause={(p) => setPaused(schedule.id, p)}
            onRunNow={() => runNow(schedule.id)}
            onSkip={(t) => toggleSkip(schedule.id, t)}
          />
        ) : (
          <div
            className={
              "ui-ags-panel flex flex-col gap-[22px] [padding:4px_4px_16px] ui-ags-panel--empty"
            }
          >
            <EmptyState bare title={labels.noSchedule} text={labels.noScheduleText} />
          </div>
        ),
      },
    ],
    defaultTabs: ["schedule"],
    newTab: false,
  });
  const open = (id: string) => {
    setSelected(id);
    ws.show("schedule");
    onSelect?.(id);
  };

  const rows = () => [
    ...(listRef.current?.querySelectorAll<HTMLElement>(".ui-ags-row__main") ?? []),
  ];
  const step = (dir: number) => {
    const l = rows();
    if (!l.length) return;
    const i = l.indexOf(getActiveElement() as HTMLElement);
    (i < 0
      ? (l.find((r) => r.dataset.id === selected) ?? l[0])
      : l[Math.min(l.length - 1, Math.max(0, i + dir))]
    )?.focus();
  };
  const onKey = (e: globalThis.KeyboardEvent) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const t = getActiveElement();
    if (t && t !== document.body && !root.current?.contains(t)) return;
    if (isTyping(t)) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === "j" || k === "k") {
      e.preventDefault();
      step(k === "j" ? 1 : -1);
    }
  };
  useWindowKeyDown(onKey);
  const onListKey = (e: KeyboardEvent<HTMLUListElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      step(e.key === "ArrowDown" ? 1 : -1);
    }
  };

  const active = items.filter((s) => !s.paused).length;

  return (
    <WorkspaceShellScreen
      active="Schedules"
      nav={nav}
      groups={groups}
      workspace={workspace}
      workspaceMeta="Pro · Personal"
      sideCards={false}
      workArea={ws}
      panelTitle="Schedule"
      panelWidth={{ default: 380, min: 300, max: 520 }}
      onNavigate={onNavigate}
      {...props}
    >
      <div ref={root} className={"ui-ags relative flex flex-col h-full min-h-0 overflow-hidden"}>
        <header className={"ui-ags-head flex flex-none items-center gap-2.5 text-[13px]"}>
          <h1 className={"ui-ags-title m-0 text-[13px] font-medium leading-5"}>
            {labels.schedules}
          </h1>
          {!loading && (
            <span className={"ui-ags-num tabular-nums ui-ags-faint [color:var(--ui-shell-faint)]"}>
              {active} / {items.length}
            </span>
          )}
        </header>
        <div className={"ui-ags-scroll flex-1 min-h-0 overflow-y-auto"}>
          <div className={"ui-ags-page grid gap-7 max-w-[760px]"}>
            {loading ? (
              <SchedulesSkeleton labels={labels} />
            ) : items.length === 0 ? (
              <EmptyState
                icon={Calendar03Icon}
                title={labels.empty}
                text={labels.emptyText}
                action={
                  <button
                    type="button"
                    className={
                      "ui-ags-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 [padding:0_10px_0_8px] [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--ags-card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease]"
                    }
                    onClick={() => onNavigate?.("Thread")}
                  >
                    <Icon icon={Message01Icon} size={14} />
                    {labels.emptyAction}
                  </button>
                }
              />
            ) : (
              <>
                <Timeline
                  schedules={items}
                  now={now}
                  skipped={skipped}
                  skipKey={skipKey}
                  labels={labels}
                  onOpen={open}
                />
                <section className={"ui-ags-section grid gap-2"} aria-labelledby="ui-ags-list-h">
                  <h2
                    id="ui-ags-list-h"
                    className={"ui-ags-label m-0 text-[12px] font-medium leading-4"}
                  >
                    {labels.schedules}
                  </h2>
                  <ul
                    ref={listRef}
                    className={"ui-ags-rows grid gap-0.5 p-0 list-none"}
                    onKeyDown={onListKey}
                  >
                    {sorted.map((s) => (
                      <ScheduleRow
                        key={s.id}
                        schedule={s}
                        next={nextOf(s)}
                        now={now}
                        labels={labels}
                        selected={s.id === selected}
                        onOpen={() => open(s.id)}
                        onPause={(p) => setPaused(s.id, p)}
                      />
                    ))}
                  </ul>
                </section>
              </>
            )}
          </div>
        </div>
        <p
          className={"ui-ags-sr absolute w-px h-px m-[-1px] overflow-hidden whitespace-nowrap"}
          role="status"
          aria-live="polite"
        >
          {said}
        </p>
      </div>
    </WorkspaceShellScreen>
  );
}

const SKEL_NAMES = [124, 96, 140, 112, 104, 120, 132];
const SKEL_CADENCE = [132, 176, 148, 160, 120, 104, 188];
const SKEL_NEXT = [112, 128, 104, 120, 136, 116, 100];

function SkelLine({
  h,
  w,
  small,
  className,
}: {
  h?: number;
  w: number | string;
  small?: boolean;
  className?: string;
}) {
  return (
    <span
      className={
        className
          ? `ui-ags-skel-line flex items-center min-w-0 ${className}`
          : "ui-ags-skel-line flex items-center min-w-0"
      }
      style={h ? { height: h } : undefined}
    >
      <Skeleton width={w} height={small ? 8 : 10} />
    </span>
  );
}

function SchedulesSkeleton({ labels }: { labels: Labels }) {
  return (
    <>
      <section className={"ui-ags-section grid gap-2"} aria-labelledby="ui-ags-now-h">
        <h2 id="ui-ags-now-h" className={"ui-ags-label m-0 text-[12px] font-medium leading-4"}>
          {labels.aroundNow}
        </h2>
        <Loading
          label={labels.aroundNow}
          className={
            "ui-ags-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--ags-card-shadow)] ui-ags-line grid gap-2.5 [padding:14px_16px_14px]"
          }
        >
          <div
            className={
              "ui-ags-line__top flex items-baseline justify-between gap-3 text-[12px] [color:var(--ui-shell-muted)] ui-ags-skel-top items-center"
            }
          >
            <span>{labels.activity}</span>
            <SkelLine className={"ui-ags-skel-lh"} w={88} small />
          </div>
          <div
            className={
              "ui-ags-chart relative [contain:inline-size] ui-ags-skel-chart h-[136px] [padding:10px_0_22px]"
            }
            data-skel=""
          >
            <Skeleton width="100%" height="100%" />
          </div>
          <SkelLine h={20} w={220} />
        </Loading>
      </section>
      <section className={"ui-ags-section grid gap-2"} aria-labelledby="ui-ags-list-h">
        <h2 id="ui-ags-list-h" className={"ui-ags-label m-0 text-[12px] font-medium leading-4"}>
          {labels.schedules}
        </h2>
        <Loading label={labels.schedules} className={"ui-ags-rows grid gap-0.5 p-0 list-none"}>
          {SKEL_NAMES.map((w, i) => (
            <div key={i} className={"ui-ags-row flex items-center gap-2 pr-2.5"} data-skel="">
              <div
                className={
                  "ui-ags-row__main flex flex-1 items-center gap-3 min-w-0 min-h-[42px] [padding:0_0_0_12px] [border-radius:calc(var(--ui-radius-sm,_5px)_+_5px)] text-left"
                }
              >
                <Skeleton width={8} height={8} radius={2} />
                <span
                  className={
                    "ui-ags-row__text flex flex-1 items-baseline gap-2.5 min-w-0 ui-ags-skel-text"
                  }
                >
                  <SkelLine h={20} w={w} />
                  <SkelLine className={"ui-ags-skel-cadence h-5"} w={SKEL_CADENCE[i]} />
                  <span
                    className={
                      "ui-ags-row__nextline hidden text-[12px] leading-4 [color:var(--ui-shell-ink)]"
                    }
                  >
                    <SkelLine h={16} w={SKEL_NEXT[i]} small />
                  </span>
                </span>
                <span
                  className={
                    "ui-ags-row__next flex flex-none items-baseline justify-end gap-1.5 w-[190px] text-[13px] leading-5 [color:var(--ui-shell-ink)] whitespace-nowrap ui-ags-skel-end justify-end"
                  }
                >
                  <SkelLine h={20} w={SKEL_NEXT[i]} />
                </span>
                <span className={"ui-ags-row__last flex flex-none justify-end w-[78px]"}>
                  <Skeleton width={40} height={18} radius={4} />
                </span>
                <span
                  className={
                    "ui-ags-row__cost flex-none w-[60px] whitespace-nowrap text-[12px] [color:var(--ui-shell-muted)] text-right"
                  }
                >
                  <SkelLine className={"ui-ags-skel-end justify-end"} h={20} w={32} small />
                </span>
              </div>
              <Skeleton width={30} height={18} radius={9} />
            </div>
          ))}
        </Loading>
      </section>
    </>
  );
}

function SchedulePanelSkeleton({ labels }: { labels: Labels }) {
  return (
    <Loading
      label={labels.schedules}
      className={"ui-ags-panel flex flex-col gap-[22px] [padding:4px_4px_16px]"}
    >
      <div className={"ui-ags-panel__head flex items-start gap-2.5"} data-skel="">
        <Skeleton className={"ui-ags-skel-mark mt-[7px]"} width={8} height={8} radius={2} />
        <span className={"ui-ags-panel__titles grid gap-0.5 min-w-0"}>
          <span className={"ui-ags-skel-line flex items-center min-w-0"} style={{ height: 22 }}>
            <Skeleton width={136} height={12} />
          </span>
          <SkelLine h={16} w={184} small />
        </span>
      </div>
      <div
        className={"ui-ags-panel__acts flex flex-wrap items-center gap-2 mt-[-8px]"}
        data-skel=""
      >
        <Skeleton width={92} height={28} radius={6} />
        <Skeleton width={72} height={28} radius={6} />
      </div>
      <section className={"ui-ags-section grid gap-2"} data-skel="">
        <h3 className={"ui-ags-label m-0 text-[12px] font-medium leading-4"}>{labels.what}</h3>
        <span className={"ui-ags-skel-prompt grid pl-2.5"}>
          <SkelLine h={20} w="96%" />
          <SkelLine h={20} w="72%" />
        </span>
      </section>
      <section className={"ui-ags-section grid gap-2"} data-skel="">
        <h3 className={"ui-ags-label m-0 text-[12px] font-medium leading-4"}>{labels.nextRuns}</h3>
        <div
          className={
            "ui-ags-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--ags-card-shadow)] ui-ags-list py-0.5 px-3"
          }
        >
          {[120, 104].map((w, i) => (
            <div key={i} className={"ui-ags-skel-run flex items-center gap-2.5 min-h-10"}>
              <Skeleton width={w} height={10} />
              <Skeleton width={56} height={8} />
            </div>
          ))}
        </div>
      </section>
      <section className={"ui-ags-section grid gap-2"} data-skel="">
        <h3 className={"ui-ags-label m-0 text-[12px] font-medium leading-4"}>{labels.lastRuns}</h3>
        <div
          className={
            "ui-ags-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--ags-card-shadow)] ui-ags-history py-0.5 px-3"
          }
        >
          {[188, 120, 168].map((w, i) => (
            <div
              key={i}
              className={"ui-ags-skel-run flex items-center gap-2.5 min-h-10 ui-ags-skel-run--last"}
            >
              <span className={"ui-ags-history__text grid flex-1 min-w-0 text-[12px] leading-4"}>
                <SkelLine h={20} w={w} />
                <SkelLine h={16} w={[112, 96, 104][i]} small />
              </span>
              <Skeleton width={40} height={18} radius={4} />
            </div>
          ))}
        </div>
      </section>
    </Loading>
  );
}

const BEHIND = 4 * HOUR;
const AHEAD = 8 * HOUR;
const BUCKET = 10 * MIN;

const activityAt = (t: number, schedules: Schedule[]) => {
  const k = t / BUCKET;
  let v =
    1.3 + 0.45 * Math.sin(k * 0.7) + 0.25 * Math.sin(k * 1.9 + 1) + 0.12 * Math.sin(k * 4.3 + 2);
  for (const s of schedules)
    for (const r of s.runs) {
      const span = Math.max(s.duration ?? 0, 25 * MIN);
      if (t >= r && t <= r + span)
        v += (3 + Math.min(6, (s.cost ?? 0.3) * 1.6)) * Math.sin((Math.PI * (t - r)) / span);
    }
  return Math.max(0.2, v);
};

const smooth = (pts: [number, number][]) =>
  pts
    .map(([x, y], i) => {
      if (i === 0) return `M${x.toFixed(1)},${y.toFixed(1)}`;
      const [x0, y0] = pts[Math.max(0, i - 2)];
      const [x1, y1] = pts[i - 1];
      const [x3, y3] = pts[Math.min(pts.length - 1, i + 1)];
      const c1x = x1 + (x - x0) / 6;
      const c1y = y1 + (y - y0) / 6;
      const c2x = x - (x3 - x1) / 6;
      const c2y = y - (y3 - y1) / 6;
      return `C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join("");

export function Timeline({
  schedules,
  now,
  skipped,
  skipKey,
  labels,
  onOpen,
}: {
  schedules: Schedule[];
  now: number;
  skipped: string[];
  skipKey: (id: string, t: number) => string;
  labels: Labels;
  onOpen: (id: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const fadeId = `ui-ags-fade-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [w, setW] = useState(600);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 136;

  const capY = 32;
  const base = H - 22;
  const gridTop = 10;
  const from = now - BEHIND;
  const to = now + AHEAD;
  const x = (t: number) => ((t - from) / (to - from)) * w;

  const marks = schedules
    .flatMap((s) =>
      s.runs
        .filter(
          (t) =>
            t >= from && t <= to && !skipped.includes(skipKey(s.id, t)) && !(s.paused && t > now),
        )
        .map((t) => {
          const d = s.duration ?? 0;
          const state = t > now ? "next" : now - t < d ? "running" : "ran";
          const failed = s.history?.some((h) => Math.abs(h.at - t) < MIN && h.outcome === "failed");
          return {
            s,
            t,
            state,
            failed,
            progress: state === "running" ? (now - t) / d : state === "ran" ? 1 : 0,
          };
        }),
    )
    .sort((a, b) => a.t - b.t);
  const running = marks.filter((m) => m.state === "running");
  const next = marks.find((m) => m.state === "next");

  const steps: number[] = [];

  const step = w < 520 ? BUCKET * 2 : BUCKET;
  for (let t = Math.ceil(from / step) * step; t < now; t += step) steps.push(t);
  const lift = running.reduce(
    (v, m) =>
      v + 5 * Math.min(1, (now - m.t) / 1500) * (1 - Math.max(0, (m.progress - 0.85) / 0.15)),
    0,
  );
  const values = [...steps.map((t) => activityAt(t, schedules)), activityAt(now, schedules) + lift];
  const max = Math.max(8, ...values) * 1.15;
  const y = (v: number) => base - (v / max) * (base - capY - 6);

  const grid = [0.25, 0.5, 0.75].map((f) => base - f * (base - gridTop));
  const pts: [number, number][] = [...steps, now].map((t, i) => [x(t), y(values[i])]);
  const line = smooth(pts);
  const head = pts[pts.length - 1];
  const area = `${line}L${head[0].toFixed(1)},${base}L${pts[0][0].toFixed(1)},${base}Z`;
  const rate = Math.round(values[values.length - 1]);

  const ticks: number[] = [];
  const every = w < 420 ? 4 : 2;
  const first = new Date(from);
  first.setMinutes(0, 0, 0);
  for (let t = first.getTime() + HOUR; t < to; t += HOUR)
    if (new Date(t).getHours() % every === 0) ticks.push(t);

  const chipFlip = head[0] + 190 > w && head[0] > w / 2;
  const chipRoom = Math.max(80, Math.min(220, chipFlip ? head[0] - 14 : w - head[0] - 14));

  return (
    <section className={"ui-ags-section grid gap-2"} aria-labelledby="ui-ags-now-h">
      <h2 id="ui-ags-now-h" className={"ui-ags-label m-0 text-[12px] font-medium leading-4"}>
        {labels.aroundNow}
      </h2>
      <div
        className={
          "ui-ags-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--ags-card-shadow)] ui-ags-line grid gap-2.5 [padding:14px_16px_14px]"
        }
      >
        <div
          className={
            "ui-ags-line__top flex items-baseline justify-between gap-3 text-[12px] [color:var(--ui-shell-muted)]"
          }
        >
          <span>{labels.activity}</span>
          <span className={"ui-ags-num tabular-nums"}>
            <b>{rate}</b> {rate === 1 ? labels.perTenOne : labels.perTen}
          </span>
        </div>
        <div ref={box} className={"ui-ags-chart relative [contain:inline-size]"}>
          <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} aria-hidden="true">
            <defs>
              <linearGradient id={fadeId} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="var(--ags-blue)" stopOpacity="0.14" />
                <stop offset="1" stopColor="var(--ags-blue)" stopOpacity="0" />
              </linearGradient>
            </defs>
            {grid.map((gy) => (
              <line key={gy} className={"ui-ags-chart__grid"} x1="0" x2={w} y1={gy} y2={gy} />
            ))}
            <line className={"ui-ags-chart__base"} x1="0" x2={w} y1={base} y2={base} />
            {marks.map((m) => (
              <g
                key={`${m.s.id}@${m.t}`}
                className="ui-ags-marker"
                data-state={m.state}
                data-failed={m.failed || undefined}
                style={{ ["--ags-tone" as string]: toneOf(m.s.tone) }}
              >
                <line x1={x(m.t)} x2={x(m.t)} y1={capY} y2={base} />
                {m.state === "next" ? (
                  <circle cx={x(m.t)} cy={capY} r="3" />
                ) : (
                  <rect x={x(m.t) - 2.5} y={capY - 2.5} width="5" height="5" rx="1" />
                )}
              </g>
            ))}
            <path className="ui-ags-chart__area" fill={`url(#${fadeId})`} d={area} />
            <path className={"ui-ags-chart__line fill-none"} d={line} />
            <circle className={"ui-ags-chart__glow"} cx={head[0]} cy={head[1]} r="9" />
            <circle className={"ui-ags-chart__head"} cx={head[0]} cy={head[1]} r="3.5" />
            {ticks.map((t) => (
              <text key={t} className={"ui-ags-tick"} x={x(t)} y={H - 4} textAnchor="middle">
                {clock.format(t)}
              </text>
            ))}
          </svg>
          {marks.map((m) => (
            <button
              key={`b${m.s.id}@${m.t}`}
              type="button"
              className={"ui-ags-mark absolute w-5 h-5"}
              style={{ left: x(m.t), top: capY }}
              aria-label={`${m.s.name}, ${clock.format(m.t)}, ${m.state === "running" ? `${labels.runningNow}, ${Math.round(m.progress * 100)}%` : m.state === "ran" ? (m.failed ? labels.failed : labels.done) : relText(m.t, now)}`}
              title={`${m.s.name} · ${clock.format(m.t)}`}
              onClick={() => onOpen(m.s.id)}
            />
          ))}
          {running.length > 0 && (
            <span
              className={
                "ui-ags-chip absolute inline-flex items-center gap-1.5 max-w-[220px] text-[12px] leading-[18px] whitespace-nowrap pointer-events-none"
              }
              data-flip={chipFlip || undefined}
              style={{ left: head[0], top: Math.max(4, head[1] - 46), maxWidth: chipRoom }}
              aria-hidden="true"
            >
              <span className={"ui-ags-live flex-none w-[7px] h-[7px] rounded-[50%]"} />
              <span
                className={"ui-ags-chip__name min-w-0 overflow-hidden text-ellipsis font-medium"}
              >
                {running[0].s.name}
              </span>
              <span
                className={"ui-ags-num tabular-nums ui-ags-faint [color:var(--ui-shell-faint)]"}
              >
                {Math.round(running[0].progress * 100)}%
              </span>
            </span>
          )}
        </div>
        <p
          className={
            "ui-ags-line__say flex items-center gap-1.5 min-w-0 m-0 text-[13px] leading-5 whitespace-nowrap"
          }
          role="status"
        >
          {running.length ? (
            <>
              <span
                className={"ui-ags-live flex-none w-[7px] h-[7px] rounded-[50%]"}
                aria-hidden="true"
              />
              <b>{labels.runningNow}:</b>
              <span className={"ui-ags-line__name min-w-0 overflow-hidden text-ellipsis"}>
                {running.map((m) => m.s.name).join(", ")}
              </span>
              <span
                className={"ui-ags-num tabular-nums ui-ags-faint [color:var(--ui-shell-faint)]"}
              >
                · {Math.round(running[0].progress * 100)}%
              </span>
            </>
          ) : next ? (
            <>
              <b>{labels.next}:</b>
              <span className={"ui-ags-line__name min-w-0 overflow-hidden text-ellipsis"}>
                {next.s.name}
              </span>
              <span
                className={"ui-ags-num tabular-nums ui-ags-faint [color:var(--ui-shell-faint)]"}
              >
                · {clock.format(next.t)}, {relText(next.t, now)}
              </span>
            </>
          ) : (
            <span className={"ui-ags-faint [color:var(--ui-shell-faint)]"}>
              {labels.nothingNext}
            </span>
          )}
        </p>
      </div>
    </section>
  );
}

function ScheduleRow({
  schedule: s,
  next,
  now,
  labels,
  selected,
  onOpen,
  onPause,
}: {
  schedule: Schedule;
  next?: number;
  now: number;
  labels: Labels;
  selected: boolean;
  onOpen: () => void;
  onPause: (paused: boolean) => void;
}) {
  const last = s.history?.[0];
  const outcome = last
    ? last.outcome === "done"
      ? labels.done
      : last.outcome === "needs"
        ? labels.needs
        : labels.failed
    : null;
  return (
    <li
      className={"ui-ags-row flex items-center gap-2 pr-2.5"}
      data-selected={selected || undefined}
      data-paused={s.paused || undefined}
      style={{ ["--ags-tone" as string]: toneOf(s.tone) }}
    >
      <button
        type="button"
        className={
          "ui-ags-row__main flex flex-1 items-center gap-3 min-w-0 min-h-[42px] [padding:0_0_0_12px] [border-radius:calc(var(--ui-radius-sm,_5px)_+_5px)] text-left"
        }
        data-id={s.id}
        aria-current={selected || undefined}
        aria-label={`${s.name}, ${s.cadence}, ${s.paused ? labels.paused : next ? `next ${whenText(next, now)}` : ""}${outcome ? `, last run ${outcome}` : ""}`}
        onClick={onOpen}
      >
        <span className={"ui-ags-row__mark flex-none w-2 h-2 rounded-[2px]"} aria-hidden="true" />
        <span className={"ui-ags-row__text flex flex-1 items-baseline gap-2.5 min-w-0"}>
          <span
            className={
              "ui-ags-row__name min-w-0 overflow-hidden text-[13px] font-medium leading-5 whitespace-nowrap text-ellipsis"
            }
            dir="auto"
            title={s.name}
          >
            {s.name}
          </span>
          <span
            className={
              "ui-ags-row__cadence min-w-0 overflow-hidden text-[13px] leading-5 whitespace-nowrap text-ellipsis"
            }
            dir="auto"
            title={s.cadence}
          >
            {s.cadence}
          </span>
          <span
            className={
              "ui-ags-row__nextline hidden text-[12px] leading-4 [color:var(--ui-shell-ink)] ui-ags-num tabular-nums"
            }
            aria-hidden="true"
          >
            {s.paused
              ? labels.paused
              : next
                ? `${whenText(next, now)} · ${relText(next, now)}`
                : ""}
          </span>
        </span>
        <span
          className={
            "ui-ags-row__next flex flex-none items-baseline justify-end gap-1.5 w-[190px] text-[13px] leading-5 [color:var(--ui-shell-ink)] whitespace-nowrap ui-ags-num tabular-nums"
          }
        >
          {s.paused ? (
            <span className={"ui-ags-faint [color:var(--ui-shell-faint)]"}>{labels.paused}</span>
          ) : next ? (
            <>
              <span>{whenText(next, now)}</span>
              <span
                className={"ui-ags-faint [color:var(--ui-shell-faint)] ui-ags-row__rel text-[12px]"}
              >
                {relText(next, now)}
              </span>
            </>
          ) : null}
        </span>
        <span className={"ui-ags-row__last flex flex-none justify-end w-[78px]"}>
          {outcome && (
            <span
              className={
                "ui-ags-badge flex-none text-[11px] font-medium leading-[18px] whitespace-nowrap"
              }
              data-outcome={last!.outcome}
            >
              {outcome}
            </span>
          )}
        </span>
        <span
          className={
            "ui-ags-row__cost flex-none w-[60px] whitespace-nowrap text-[12px] [color:var(--ui-shell-muted)] text-right ui-ags-num tabular-nums"
          }
          title={s.cost != null ? money.format(s.cost) : undefined}
        >
          {s.cost == null ? "" : s.cost >= 1000 ? moneyShort.format(s.cost) : money.format(s.cost)}
        </span>
      </button>
      <Switch
        on={!s.paused}
        label={`${s.name}: ${s.paused ? labels.resume : labels.pause}`}
        onChange={(on) => onPause(!on)}
      />
    </li>
  );
}

export function Switch({
  on,
  label,
  onChange,
}: {
  on: boolean;
  label: string;
  onChange: (on: boolean) => void;
}) {
  return (
    <UiSwitch
      size="sm"
      checked={on}
      aria-label={label}
      className="flex-none"
      onChange={(event) => onChange(event.target.checked)}
    />
  );
}

function SchedulePanel({
  schedule: s,
  now,
  skipped,
  skipKey,
  labels,
  onPause,
  onRunNow,
  onSkip,
}: {
  schedule: Schedule;
  now: number;
  skipped: string[];
  skipKey: (id: string, t: number) => string;
  labels: Labels;
  onPause: (paused: boolean) => void;
  onRunNow: () => void;
  onSkip: (t: number) => void;
}) {
  const coming = s.runs
    .filter((t) => t > now)
    .sort((a, b) => a - b)
    .slice(0, 5);
  const history = (s.history ?? []).slice(0, 5);
  const running = s.runs.some((t) => t <= now && now - t < (s.duration ?? 0));
  return (
    <div
      className={"ui-ags-panel flex flex-col gap-[22px] [padding:4px_4px_16px]"}
      style={{ ["--ags-tone" as string]: toneOf(s.tone) }}
      aria-label={s.name}
    >
      <div className={"ui-ags-panel__head flex items-start gap-2.5"}>
        <span className={"ui-ags-row__mark flex-none w-2 h-2 rounded-[2px]"} aria-hidden="true" />
        <span className={"ui-ags-panel__titles grid gap-0.5 min-w-0"}>
          <h2
            className={
              "ui-ags-panel__title m-0 text-[15px] font-medium leading-[22px] wrap-anywhere"
            }
            dir="auto"
          >
            {s.name}
          </h2>
          <span
            className={
              "ui-ags-panel__sub flex items-center gap-[5px] min-w-0 text-[12px] leading-4"
            }
            dir="auto"
          >
            <Icon icon={RepeatIcon} size={12} />
            {s.cadence}
            {s.project ? ` · ${s.project}` : ""}
          </span>
        </span>
      </div>

      <div className={"ui-ags-panel__acts flex flex-wrap items-center gap-2 mt-[-8px]"}>
        <button
          type="button"
          className={
            "ui-ags-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 [padding:0_10px_0_8px] [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--ags-card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease] ui-ags-btn--dark"
          }
          disabled={running}
          onClick={onRunNow}
        >
          <Icon icon={PlayIcon} size={14} />
          <span>{running ? labels.runningNow : labels.runNow}</span>
        </button>
        <button
          type="button"
          className={
            "ui-ags-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 [padding:0_10px_0_8px] [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--ags-card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease]"
          }
          onClick={() => onPause(!s.paused)}
        >
          <Icon icon={s.paused ? PlayIcon : PauseIcon} size={14} />
          <span>{s.paused ? labels.resume : labels.pause}</span>
        </button>
        {s.cost != null && (
          <span
            className={
              "ui-ags-faint [color:var(--ui-shell-faint)] ui-ags-num tabular-nums ui-ags-panel__cost ml-auto text-[12px]"
            }
          >
            {money.format(s.cost)} {labels.perRun}
          </span>
        )}
      </div>

      {s.prompt && (
        <section className={"ui-ags-section grid gap-2"} aria-label={labels.what}>
          <h3 className={"ui-ags-label m-0 text-[12px] font-medium leading-4"}>{labels.what}</h3>
          <Prompt text={s.prompt} labels={labels} />
        </section>
      )}

      <section className={"ui-ags-section grid gap-2"} aria-label={labels.nextRuns}>
        <h3 className={"ui-ags-label m-0 text-[12px] font-medium leading-4"}>{labels.nextRuns}</h3>
        {s.paused ? (
          <p className={"ui-ags-note m-0 text-[13px]"}>{labels.paused}</p>
        ) : coming.length ? (
          <ul
            className={
              "ui-ags-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--ags-card-shadow)] ui-ags-list py-0.5 px-3"
            }
          >
            {coming.map((t) => {
              const off = skipped.includes(skipKey(s.id, t));
              return (
                <li key={t} data-skipped={off || undefined}>
                  <span
                    className={
                      "ui-ags-list__when [color:var(--ui-shell-ink)] ui-ags-num tabular-nums"
                    }
                  >
                    {whenText(t, now)}
                  </span>
                  <span
                    className={"ui-ags-faint [color:var(--ui-shell-faint)] ui-ags-num tabular-nums"}
                  >
                    {off ? labels.skipped : relText(t, now)}
                  </span>
                  <button
                    type="button"
                    className={
                      "ui-ags-link inline-flex flex-none items-center gap-1 h-[26px] text-[12px]"
                    }
                    aria-label={`${off ? labels.restore : labels.skip}: ${whenText(t, now)}`}
                    onClick={() => onSkip(t)}
                  >
                    {off ? (
                      <>
                        <Icon icon={ArrowTurnBackwardIcon} size={12} />
                        {labels.restore}
                      </>
                    ) : (
                      labels.skip
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className={"ui-ags-note m-0 text-[13px]"}>{labels.noRuns}</p>
        )}
      </section>

      <section className={"ui-ags-section grid gap-2"} aria-label={labels.lastRuns}>
        <h3 className={"ui-ags-label m-0 text-[12px] font-medium leading-4"}>{labels.lastRuns}</h3>
        {history.length ? (
          <ul
            className={
              "ui-ags-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--ags-card-shadow)] ui-ags-history py-0.5 px-3"
            }
          >
            {history.map((h) => (
              <li key={h.at}>
                <span className={"ui-ags-history__text grid flex-1 min-w-0 text-[12px] leading-4"}>
                  <span
                    className={
                      "ui-ags-history__summary overflow-hidden text-[13px] leading-5 whitespace-nowrap text-ellipsis"
                    }
                    dir="auto"
                    title={h.summary}
                  >
                    {h.summary}
                  </span>
                  <span
                    className={"ui-ags-faint [color:var(--ui-shell-faint)] ui-ags-num tabular-nums"}
                  >
                    {whenText(h.at, now)}
                    {h.cost != null ? ` · ${money.format(h.cost)}` : ""}
                  </span>
                </span>
                <span
                  className={
                    "ui-ags-badge flex-none text-[11px] font-medium leading-[18px] whitespace-nowrap"
                  }
                  data-outcome={h.outcome}
                >
                  {h.outcome === "done"
                    ? labels.done
                    : h.outcome === "needs"
                      ? labels.needs
                      : labels.failed}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={"ui-ags-note m-0 text-[13px]"}>{labels.noRuns}</p>
        )}
      </section>
    </div>
  );
}

function Prompt({ text, labels }: { text: string; labels: Labels }) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const ref = useRef<HTMLQuoteElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) setLong(el.scrollHeight > el.clientHeight + 1);
  }, [text]);
  return (
    <div className={"ui-ags-prompt-wrap grid gap-1"}>
      <blockquote
        ref={ref}
        className={"ui-ags-prompt m-0 pl-2.5 text-[13px] leading-5 wrap-anywhere"}
        data-open={open || undefined}
        dir="auto"
      >
        {text}
      </blockquote>
      {(long || open) && (
        <button
          type="button"
          className={"ui-ags-link inline-flex flex-none items-center gap-1 h-[26px] text-[12px]"}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? labels.less : labels.more}
        </button>
      )}
    </div>
  );
}
