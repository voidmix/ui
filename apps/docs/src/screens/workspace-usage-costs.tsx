"use client";

import { fill } from "./internal/format";
import "./workspace-usage-costs.css";
import {
  Fragment,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "@voidmix/ui/lib/use-isomorphic-layout-effect";
import Add01Icon from "@hugeicons/core-free-icons/Add01Icon";
import Alert02Icon from "@hugeicons/core-free-icons/Alert02Icon";
import Analytics01Icon from "@hugeicons/core-free-icons/Analytics01Icon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Brain02Icon from "@hugeicons/core-free-icons/Brain02Icon";
import Calendar03Icon from "@hugeicons/core-free-icons/Calendar03Icon";
import CheckListIcon from "@hugeicons/core-free-icons/CheckListIcon";
import CpuIcon from "@hugeicons/core-free-icons/CpuIcon";
import Folder01Icon from "@hugeicons/core-free-icons/Folder01Icon";
import InboxIcon from "@hugeicons/core-free-icons/InboxIcon";
import Message01Icon from "@hugeicons/core-free-icons/Message01Icon";
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon";
import Shield01Icon from "@hugeicons/core-free-icons/Shield01Icon";
import Task01Icon from "@hugeicons/core-free-icons/Task01Icon";
import TrendingUpIcon from "@hugeicons/core-free-icons/TrendingUpIcon";
import type { IconSvgElement } from "@hugeicons/react";
import {
  WorkspaceShellScreen,
  EmptyState,
  Icon,
  Loading,
  Skeleton,
  rove,
  useWorkArea,
  type WorkspaceShellScreenProps,
  type ShellGroup,
  type ShellNavItem,
} from "./workspace-shell";

export type UsageGroup = {
  id: string;
  name: string;

  amount: number;

  last?: number;

  tone?: string;

  days?: number[];

  tasks?: { title: string; runs: number; cost: number }[];
};

export type UsageNote = {
  id: string;
  kind: "spike" | "jump" | "budget";

  text: string;

  detail?: string;

  badge?: string;
};

export type UsageRun = { id: string; task: string; cost: number };
export type UsageView = "projects" | "models";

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

const spread = (amount: number, count: number, seed: number, spike?: number) => {
  const raw = Array.from(
    { length: count },
    (_, i) =>
      1 +
      0.45 * Math.sin(i * 1.7 + seed) +
      0.25 * Math.cos(i * 0.6 + seed * 2) +
      (i === spike ? 2.4 : 0) -
      (i % 7 === 5 || i % 7 === 6 ? 0.55 : 0),
  );
  const sum = raw.reduce((a, b) => a + b, 0);
  return raw.map((v) => Math.round(((v * amount) / sum) * 100) / 100);
};
const TODAY = 19;
const sampleWork = [
  {
    project: "field-publication",
    model: "sonnet",
    title: "Draft radio notices",
    runs: 38,
    tokens: 430_000,
    cost: 15.4,
    previous: 13.6,
  },
  {
    project: "field-publication",
    model: "haiku",
    title: "Check the radio size limit",
    runs: 146,
    tokens: 287_000,
    cost: 1.3,
    previous: 1.5,
  },
  {
    project: "field-publication",
    model: "opus",
    title: "Verify the alternate route",
    runs: 22,
    tokens: 608_000,
    cost: 20.1,
    previous: 12.3,
  },
  {
    project: "telemetry-recovery",
    model: "sonnet",
    title: "Compare primary and spare gauges",
    runs: 64,
    tokens: 821_000,
    cost: 26.8,
    previous: 22.3,
  },
  {
    project: "telemetry-recovery",
    model: "opus",
    title: "Reconstruct buoy T-09 intervals",
    runs: 9,
    tokens: 591_000,
    cost: 37.9,
    previous: 16.4,
  },
  {
    project: "telemetry-recovery",
    model: "embed",
    title: "Index calibration logs",
    runs: 116,
    tokens: 1_355_000,
    cost: 3.1,
    previous: 1.8,
  },
  {
    project: "access-planning",
    model: "sonnet",
    title: "Calculate staffed access windows",
    runs: 28,
    tokens: 382_000,
    cost: 9.8,
    previous: 12.9,
  },
  {
    project: "access-planning",
    model: "haiku",
    title: "Check launch window conflicts",
    runs: 81,
    tokens: 203_000,
    cost: 2.4,
    previous: 2.9,
  },
  {
    project: "access-planning",
    model: "opus",
    title: "Review temporary closures",
    runs: 12,
    tokens: 532_000,
    cost: 13.7,
    previous: 15.1,
  },
  {
    project: "crew-dispatch",
    model: "haiku",
    title: "Sort station observations",
    runs: 228,
    tokens: 311_000,
    cost: 3.7,
    previous: 3.0,
  },
  {
    project: "crew-dispatch",
    model: "sonnet",
    title: "Summarize the evening shift",
    runs: 33,
    tokens: 515_000,
    cost: 12.2,
    previous: 11.0,
  },
  {
    project: "crew-dispatch",
    model: "embed",
    title: "Update the radio handbook index",
    runs: 51,
    tokens: 779_000,
    cost: 1.7,
    previous: 1.5,
  },
] as const;

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

function sampleGroup(
  key: "project" | "model",
  id: string,
  name: string,
  tone: string,
  seed: number,
  spike?: number,
): UsageGroup {
  const items = sampleWork.filter((entry) => entry[key] === id);
  const amount = roundMoney(items.reduce((sum, entry) => sum + entry.cost, 0));
  const days = spread(amount, TODAY, seed, spike);
  days[days.length - 1] = roundMoney(amount - days.slice(0, -1).reduce((sum, day) => sum + day, 0));
  return {
    id,
    name,
    tone,
    amount,
    last: roundMoney(items.reduce((sum, entry) => sum + entry.previous, 0)),
    days,
    tasks: items.map(({ title, runs, cost }) => ({ title, runs, cost })),
  };
}

export const sampleProjects: UsageGroup[] = [
  sampleGroup("project", "telemetry-recovery", "Telemetry Recovery", "teal", 2, 17),
  sampleGroup("project", "field-publication", "Field Publication", "orange", 1),
  sampleGroup("project", "access-planning", "Access Planning", "purple", 3),
  sampleGroup("project", "crew-dispatch", "Crew Dispatch", "gray", 4),
];

export const sampleModels: UsageGroup[] = [
  sampleGroup("model", "opus", "Opus · field checks", "purple", 5, 17),
  sampleGroup("model", "sonnet", "Sonnet · station tasks", "blue", 6),
  sampleGroup("model", "haiku", "Haiku · routine checks", "teal", 7),
  sampleGroup("model", "embed", "Embeddings · station logs", "amber", 8),
];

export const sampleDays = Array.from({ length: TODAY }, (_, index) =>
  roundMoney(sampleProjects.reduce((sum, group) => sum + (group.days?.[index] ?? 0), 0)),
);

const recovery = sampleProjects[0];
const recoveryChange = Math.round(
  ((recovery.amount - (recovery.last ?? 0)) / (recovery.last ?? 1)) * 100,
);
const usedPercent = Math.round((recovery.amount / 75) * 100);
export const sampleNotes: UsageNote[] = [
  {
    id: "archive-spike",
    kind: "spike",
    text: "Buoy T-09 reconstruction drove a late cost spike",
    detail: "The run compared archive readings after the relay lost three observation intervals.",
  },
  {
    id: "recovery-change",
    kind: "jump",
    text: `Telemetry Recovery is up ${recoveryChange}% from the previous period`,
    detail: "Recovery runs needed paired gauges and an archive read for each affected interval.",
    badge: `+${recoveryChange}%`,
  },
  {
    id: "recovery-limit",
    kind: "budget",
    text: `Telemetry Recovery has used ${usedPercent}% of its €75 budget`,
    detail: "The duty lead can lower the replay frequency until the relay is verified.",
    badge: `${usedPercent}%`,
  },
];

const sampleStats = {
  tasks: sampleWork.length,
  runs: sampleWork.reduce((sum, entry) => sum + entry.runs, 0),
  tokens: sampleWork.reduce((sum, entry) => sum + entry.tokens, 0),
};

const defaultLabels = {
  usage: "Usage",
  month: "November",
  monthShort: "Nov",
  spent: "Spent in",
  of: "of",
  budget: "budget",
  onTrack: "On track for {amount} by {date}",
  over: "Passes the {budget} budget around {date}",
  overNow: "{amount} over the budget",
  tasks: "Tasks",
  runs: "Runs",
  perTask: "Per task",
  tokens: "Tokens",
  whereItWent: "Where it went",
  projects: "Projects",
  models: "Models",
  worthALook: "Worth a look",
  open: "Open",
  share: "of {month}",
  vsLast: "vs last month",
  dayByDay: "Day by day",
  biggest: "What cost the most",
  runsN: "{n} runs",
  runOne: "1 run",
  noGroup: "Nothing open",
  noGroupText: "Pick a project or a model to see its month day by day.",
  nothing: "Nothing spent yet",
  nothingText: "What your agent spends shows up here as soon as it runs.",
  nothingAction: "Start a task",
  chart: "Spend this month, day by day",
};
export type UsageLabels = Partial<typeof defaultLabels>;
type Labels = typeof defaultLabels;
const NO_LABELS: UsageLabels = {};

const TONES: Record<string, string> = {
  purple: "var(--agu-c-purple)",
  orange: "var(--agu-c-orange)",
  teal: "var(--agu-c-teal)",
  blue: "var(--agu-c-blue)",
  amber: "var(--agu-c-amber)",
  pink: "var(--agu-c-pink)",
  green: "var(--agu-c-green)",
  gray: "var(--agu-c-gray)",
};
const toneOf = (t?: string) => (t ? (TONES[t] ?? t) : TONES.gray);

const number0 = new Intl.NumberFormat("en");
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const factor = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 0 });
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

const changeText = (amount: number, last: number) => {
  const change = Math.round(((amount - last) / last) * 100);
  if (Math.abs(change) >= 1000) return `↑${factor.format(Math.round(amount / last))}×`;
  return `${change > 0 ? "↑" : change < 0 ? "↓" : ""}${Math.abs(change)}%`;
};

export type WorkspaceUsageCostsScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  workspace?: string;

  days?: number[];

  daysInMonth?: number;

  budget?: number | null;

  currency?: string;

  projects?: UsageGroup[];

  models?: UsageGroup[];

  notes?: UsageNote[];

  stats?: { tasks?: number; runs?: number; tokens?: number };

  latest?: UsageRun | null;
  defaultView?: UsageView;

  defaultSelected?: string | null;
  onOpenNote?: (note: UsageNote) => void;
  onSelect?: (view: UsageView, id: string) => void;
  labels?: UsageLabels;

  loading?: boolean;

  empty?: boolean;
};

const NO_DAYS: number[] = [];
const NO_GROUPS: UsageGroup[] = [];
const NO_NOTES: UsageNote[] = [];

export function WorkspaceUsageCostsScreen({
  workspace = "Tideglass Observatory",
  days: dayList = sampleDays,
  daysInMonth = 30,
  budget = 200,
  currency = "EUR",
  projects: projectList = sampleProjects,
  models: modelList = sampleModels,
  notes: noteList = sampleNotes,
  stats = sampleStats,
  latest: latestRun = null,
  defaultView = "projects",
  defaultSelected = "telemetry-recovery",
  onOpenNote,
  onSelect,
  labels: labelProp = NO_LABELS,
  loading,
  empty = false,
  onNavigate,
  ...props
}: WorkspaceUsageCostsScreenProps) {
  const labels = useMemo(() => ({ ...defaultLabels, ...labelProp }), [labelProp]);

  const none = empty && !loading;
  const days = none ? NO_DAYS : dayList;
  const projects = none ? NO_GROUPS : projectList;
  const models = none ? NO_GROUPS : modelList;
  const notes = none ? NO_NOTES : noteList;
  const latest = none ? null : latestRun;

  const money = useMemo(
    () => new Intl.NumberFormat("en", { style: "currency", currency }),
    [currency],
  );
  const moneyRound = useMemo(
    () => new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 0 }),
    [currency],
  );
  const [view, setView] = useState<UsageView>(defaultView);
  const [selected, setSelected] = useState<string | null>(defaultSelected);

  const list = view === "projects" ? projects : models;
  const group = [...projects, ...models].find((g) => g.id === selected) ?? null;
  const total = sum(days);

  const ws = useWorkArea({
    tabs: [
      {
        id: "group",
        title: group && !loading ? group.name : labels.whereItWent,
        icon: models.some((m) => m.id === group?.id) ? CpuIcon : Folder01Icon,
        content:
          loading && selected ? (
            <PanelSkeleton labels={labels} />
          ) : group ? (
            <GroupPanel
              key={group.id}
              group={group}
              total={total}
              daysInMonth={daysInMonth}
              money={money}
              labels={labels}
            />
          ) : (
            <div
              className={
                "ui-agu-panel flex flex-col gap-[22px] [padding:4px_4px_16px] ui-agu-panel--empty"
              }
            >
              <EmptyState bare title={labels.noGroup} text={labels.noGroupText} />
            </div>
          ),
      },
    ],
    defaultTabs: ["group"],
    newTab: false,
  });
  const open = (id: string) => {
    setSelected(id);
    ws.show("group");
    onSelect?.(view, id);
  };

  return (
    <WorkspaceShellScreen
      active="Usage"
      nav={nav}
      groups={groups}
      workspace={workspace}
      workspaceMeta="Pro · Personal"
      sideCards={false}
      workArea={ws}
      panelTitle="Details"
      panelWidth={{ default: 380, min: 300, max: 520 }}
      onNavigate={onNavigate}
      {...props}
    >
      <div className={"ui-agu relative flex flex-col h-full min-h-0 overflow-hidden"}>
        <header className={"ui-agu-head flex flex-none items-center gap-2.5"}>
          <h1 className={"ui-agu-title m-0 text-[13px] font-medium leading-5"}>{labels.usage}</h1>
          <span className={"ui-agu-head__month text-[13px]"}>{labels.month}</span>
        </header>
        <div className={"ui-agu-scroll flex-1 min-h-0 overflow-y-auto"}>
          <div className={"ui-agu-page grid gap-7 max-w-[720px]"}>
            {loading ? (
              <SpendSkeleton labels={labels} />
            ) : days.length === 0 ? (
              <EmptyState
                icon={Analytics01Icon}
                title={labels.nothing}
                text={labels.nothingText}
                action={
                  <button
                    type="button"
                    className={
                      "ui-agu-btn inline-flex flex-none items-center h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--agu-card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease] ui-agu-btn--icon"
                    }
                    onClick={() => onNavigate?.("Tasks")}
                  >
                    <Icon icon={Add01Icon} size={14} />
                    {labels.nothingAction}
                  </button>
                }
              />
            ) : (
              <SpendCard
                days={days}
                daysInMonth={daysInMonth}
                budget={budget}
                stats={stats}
                latest={latest}
                money={money}
                moneyRound={moneyRound}
                labels={labels}
              />
            )}
            {(loading || list.length > 0) && (
              <Breakdown
                view={view}
                list={list}
                selected={selected}
                money={money}
                labels={labels}
                loading={loading}
                onView={setView}
                onOpen={open}
              />
            )}
            {(loading || notes.length > 0) && (
              <WorthALook
                notes={notes}
                labels={labels}
                loading={loading}
                onOpen={(n) => (onOpenNote ? onOpenNote(n) : onNavigate?.("Runs"))}
              />
            )}
          </div>
        </div>
      </div>
    </WorkspaceShellScreen>
  );
}

function RollChar({ c, dir }: { c: string; dir: "up" | "down" }) {
  const [s, setS] = useState({ now: c, was: null as string | null, turn: 0, dir });

  if (s.now !== c) setS({ now: c, was: s.now, turn: s.turn + 1, dir });
  if (!/\d/.test(c) && !/\d/.test(s.was ?? ""))
    return <span className="ui-agu-roll__sep">{c}</span>;
  return (
    <span className={"ui-agu-roll__c relative inline-block overflow-hidden"} data-dir={s.dir}>
      <span
        key={`in${s.turn}`}
        className={"ui-agu-roll__n inline-block"}
        data-in={s.turn > 0 || undefined}
      >
        {s.now}
      </span>
      {s.was !== null && (
        <span key={`out${s.turn}`} className={"ui-agu-roll__n inline-block ui-agu-roll__n--out"}>
          {s.was}
        </span>
      )}
    </span>
  );
}

export function Roll({ text, n }: { text: string; n: number }) {
  const last = useRef(n);
  const dir: "up" | "down" = n >= last.current ? "up" : "down";
  useEffect(() => {
    last.current = n;
  }, [n]);
  const chars = Array.from(text);
  return (
    <span className={"ui-agu-roll relative inline-block whitespace-nowrap"}>
      <span className={"ui-agu-roll__sr absolute w-px h-px overflow-hidden whitespace-nowrap"}>
        {text}
      </span>
      <span className={"ui-agu-roll__track inline-flex"} aria-hidden="true">
        {chars.map((c, i) => (
          <RollChar key={chars.length - i} c={c} dir={dir} />
        ))}
      </span>
    </span>
  );
}

const fillNode = (template: string, vars: Record<string, ReactNode>) =>
  template.split(/(\{\w+\})/).map((part, i) => {
    const key = /^\{(\w+)\}$/.exec(part)?.[1];
    return <Fragment key={i}>{key && key in vars ? vars[key] : part}</Fragment>;
  });

export function SpendCard({
  days,
  daysInMonth,
  budget,
  stats,
  latest,
  money,
  moneyRound,
  labels,
}: {
  days: number[];
  daysInMonth: number;
  budget?: number | null;
  stats: { tasks?: number; runs?: number; tokens?: number };
  latest: UsageRun | null;
  money: Intl.NumberFormat;
  moneyRound: Intl.NumberFormat;
  labels: Labels;
}) {
  const total = sum(days);
  const today = days.length || 1;
  const pace = total / today;
  const projected = total + pace * (daysInMonth - today);
  const overDay =
    budget && projected > budget ? Math.min(daysInMonth, Math.ceil(budget / pace)) : null;
  const share = budget ? Math.round((total / budget) * 100) : null;

  const [flash, setFlash] = useState<UsageRun | null>(null);
  const seen = useRef(latest?.id);
  useEffect(() => {
    if (!latest || latest.id === seen.current) return;
    seen.current = latest.id;
    setFlash(latest);
    const t = window.setTimeout(() => setFlash(null), 2600);
    return () => window.clearTimeout(t);
  }, [latest]);

  const line =
    budget && total > budget
      ? fillNode(labels.overNow, {
          amount: <Roll text={moneyRound.format(total - budget)} n={total - budget} />,
        })
      : overDay
        ? fillNode(labels.over, {
            budget: moneyRound.format(budget ?? 0),
            date: `${labels.monthShort} ${overDay}`,
          })
        : fillNode(labels.onTrack, {
            amount: <Roll text={moneyRound.format(projected)} n={projected} />,
            date: `${labels.monthShort} ${daysInMonth}`,
          });
  const warn = !!overDay || (!!budget && total > budget);

  return (
    <section
      className={
        "ui-agu-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--agu-card-shadow)] ui-agu-spend grid [grid-template-columns:minmax(0,_1fr)] gap-3.5 [padding:16px_16px_0] overflow-hidden"
      }
      aria-labelledby="ui-agu-spent"
    >
      <div className="ui-agu-spend__top">
        <div className={"ui-agu-spend__sum grid gap-1 min-w-0"}>
          <h2
            id="ui-agu-spent"
            className={
              "ui-agu-label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"
            }
          >
            {labels.spent} {labels.month}
          </h2>
          <p
            className={
              "ui-agu-spend__amount flex flex-wrap items-baseline [gap:4px_10px] [margin:2px_0_0]"
            }
          >
            <span
              className={
                "ui-agu-num tabular-nums ui-agu-spend__value text-[28px] font-medium leading-[34px] [letter-spacing:-0.4px] [color:var(--ui-shell-ink)]"
              }
            >
              <Roll text={money.format(total)} n={total} />
            </span>
            {budget ? (
              <span className={"ui-agu-spend__budget text-[13px]"}>
                {labels.of} {moneyRound.format(budget)}{" "}
                <span
                  className={"ui-agu-faint [color:var(--ui-shell-faint)] ui-agu-num tabular-nums"}
                >
                  · <Roll text={`${share}%`} n={share ?? 0} />
                </span>
              </span>
            ) : null}
            {flash && (
              <span
                key={flash.id}
                className={
                  "ui-agu-flash inline-flex items-baseline gap-[5px] min-w-0 max-w-full text-[12px] font-medium"
                }
                role="status"
              >
                <span className={"ui-agu-num tabular-nums"}>+{money.format(flash.cost)}</span>
                <span
                  className={
                    "ui-agu-flash__task min-w-0 overflow-hidden font-normal whitespace-nowrap text-ellipsis"
                  }
                >
                  · {flash.task}
                </span>
              </span>
            )}
          </p>
          <p
            className={"ui-agu-spend__line flex items-center gap-1.5 m-0 text-[13px] leading-5"}
            data-warn={warn || undefined}
          >
            {warn && <Icon icon={Alert02Icon} size={13} />}
            <span>{line}</span>
          </p>
        </div>
      </div>

      <SpendChart
        days={days}
        daysInMonth={daysInMonth}
        budget={budget}
        projected={projected}
        money={money}
        moneyRound={moneyRound}
        labels={labels}
      />

      <dl className={"ui-agu-stats grid grid-cols-4"}>
        {stats.tasks != null && (
          <div>
            <dt>{labels.tasks}</dt>
            <dd className={"ui-agu-num tabular-nums"}>
              <Roll text={number0.format(stats.tasks)} n={stats.tasks} />
            </dd>
          </div>
        )}
        {stats.runs != null && (
          <div>
            <dt>{labels.runs}</dt>
            <dd className={"ui-agu-num tabular-nums"}>
              <Roll text={number0.format(stats.runs)} n={stats.runs} />
            </dd>
          </div>
        )}
        {stats.tasks ? (
          <div>
            <dt>{labels.perTask}</dt>
            <dd className={"ui-agu-num tabular-nums"}>
              <Roll text={money.format(total / stats.tasks)} n={total / stats.tasks} />
            </dd>
          </div>
        ) : null}
        {stats.tokens != null && (
          <div>
            <dt>{labels.tokens}</dt>
            <dd className={"ui-agu-num tabular-nums"}>
              <Roll text={compact.format(stats.tokens)} n={stats.tokens} />
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}

export function SpendChart({
  days,
  daysInMonth,
  budget,
  projected,
  money,
  moneyRound,
  labels,
}: {
  days: number[];
  daysInMonth: number;
  budget?: number | null;
  projected: number;
  money: Intl.NumberFormat;
  moneyRound: Intl.NumberFormat;
  labels: Labels;
}) {
  const box = useRef<HTMLDivElement>(null);
  const fillId = `ui-agu-fill-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [w, setW] = useState(600);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [at, setAt] = useState<number | null>(null);

  const H = 168;
  const top = 18;
  const bottom = 22;
  const cum = days.reduce<number[]>((acc, d) => [...acc, (acc[acc.length - 1] ?? 0) + d], []);
  const max = Math.max(budget ?? 0, projected, cum[cum.length - 1] ?? 0) * 1.08 || 1;
  const x = (i: number) => (daysInMonth <= 1 ? 0 : (i / (daysInMonth - 1)) * (w - 2) + 1);
  const y = (v: number) => top + (1 - v / max) * (H - top - bottom);
  const last = cum.length - 1;
  const line = cum.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const area = `${line}L${x(last).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z`;
  const forecast = `M${x(last).toFixed(1)},${y(cum[last]).toFixed(1)}L${x(daysInMonth - 1).toFixed(1)},${y(projected).toFixed(1)}`;

  const ticks =
    w < 420
      ? [1, Math.round(daysInMonth / 2), daysInMonth]
      : [
          1,
          Math.round(daysInMonth / 4),
          Math.round(daysInMonth / 2),
          Math.round((daysInMonth * 3) / 4),
          daysInMonth,
        ];

  const pick = (e: PointerEvent<SVGRectElement>) => {
    const r = (e.currentTarget as SVGRectElement).getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left) / r.width) * (daysInMonth - 1));
    setAt(Math.max(0, Math.min(last, i)));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step) {
      e.preventDefault();
      setAt((a) => Math.max(0, Math.min(last, (a ?? last) + step)));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setAt(e.key === "Home" ? 0 : last);
    } else if (e.key === "Escape") setAt(null);
  };

  const tipFlip = at != null && x(at) > w - 170;
  const tipLeft = at == null ? 0 : x(at) + (tipFlip ? -12 : 12);
  const tipTop = at == null ? 0 : Math.min(Math.max(y(cum[at]), 34), H - bottom - 34);

  return (
    <div
      ref={box}
      className={
        "ui-agu-chart relative min-w-0 [margin:0_-2px] rounded-[6px] [contain:inline-size]"
      }
      role="img"
      tabIndex={0}
      aria-label={`${labels.chart}: ${money.format(cum[last] ?? 0)} by ${labels.monthShort} ${days.length}${budget ? `, budget ${moneyRound.format(budget)}` : ""}, ${moneyRound.format(projected)} by ${labels.monthShort} ${daysInMonth} at this pace`}
      onKeyDown={onKey}
      onBlur={() => setAt(null)}
    >
      <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} aria-hidden="true">
        <defs>
          <linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--agu-line)" stopOpacity="0.16" />
            <stop offset="1" stopColor="var(--agu-line)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line className={"ui-agu-chart__base"} x1="0" x2={w} y1={y(0)} y2={y(0)} />
        {budget ? (
          <g className="ui-agu-chart__budget">
            <line x1="0" x2={w} y1={y(budget)} y2={y(budget)} />
            <text x={w - 2} y={y(budget) - 6} textAnchor="end">
              {labels.budget[0].toUpperCase() + labels.budget.slice(1)} {moneyRound.format(budget)}
            </text>
          </g>
        ) : null}
        <path className={"ui-agu-chart__area"} fill={`url(#${fillId})`} d={area} />
        <path className={"ui-agu-chart__forecast fill-none"} d={forecast} />
        <path className={"ui-agu-chart__line fill-none"} d={line} pathLength={1} />
        <circle className={"ui-agu-chart__pulse"} cx={x(last)} cy={y(cum[last])} r="4" />
        <circle className={"ui-agu-chart__today"} cx={x(last)} cy={y(cum[last])} r="3.5" />
        {ticks.map((d) => (
          <text
            key={d}
            className="ui-agu-chart__tick"
            x={x(d - 1)}
            y={H - 4}
            textAnchor={d === 1 ? "start" : d === daysInMonth ? "end" : "middle"}
          >
            {labels.monthShort} {d}
          </text>
        ))}
        {at != null && (
          <g className="ui-agu-chart__cursor">
            <line x1={x(at)} x2={x(at)} y1={top - 6} y2={y(0)} />
            <circle cx={x(at)} cy={y(cum[at])} r="3.5" />
          </g>
        )}
        <rect
          x="0"
          y="0"
          width={w}
          height={H - bottom}
          fill="transparent"
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={() => setAt(null)}
        />
      </svg>
      {at != null && (
        <div
          className={
            "ui-agu-tip absolute z-2 grid gap-px rounded-[8px] text-[12px] leading-4 whitespace-nowrap pointer-events-none"
          }
          data-flip={tipFlip || undefined}
          style={{ left: tipLeft, top: tipTop }}
          role="status"
        >
          <b>
            {labels.monthShort} {at + 1}
          </b>
          <span className={"ui-agu-num tabular-nums"}>{money.format(days[at])} that day</span>
          <span className={"ui-agu-num tabular-nums ui-agu-faint [color:var(--ui-shell-faint)]"}>
            {money.format(cum[at])} so far
          </span>
        </div>
      )}
    </div>
  );
}

function Breakdown({
  view,
  list,
  selected,
  money,
  labels,
  loading,
  onView,
  onOpen,
}: {
  view: UsageView;
  list: UsageGroup[];
  selected: string | null;
  money: Intl.NumberFormat;
  labels: Labels;

  loading?: boolean;
  onView: (v: UsageView) => void;
  onOpen: (id: string) => void;
}) {
  const total = sum(list.map((g) => g.amount)) || 1;
  const top = Math.max(...list.map((g) => g.amount)) || 1;

  const short = new Intl.NumberFormat("en", {
    style: "currency",
    currency: money.resolvedOptions().currency,
    notation: "compact",
    maximumFractionDigits: 2,
  });
  const fmt = (v: number) => (v >= 100_000 ? short.format(v) : money.format(v));
  const views = ["projects", "models"] as const;
  const sorted = [...list].sort((a, b) => b.amount - a.amount);
  return (
    <section className={"ui-agu-section grid gap-2"} aria-labelledby="ui-agu-where">
      <div className={"ui-agu-section__head flex items-center justify-between gap-3"}>
        <h2
          id="ui-agu-where"
          className={"ui-agu-label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"}
        >
          {labels.whereItWent}
        </h2>
        <div
          className={"ui-agu-seg flex gap-0.5 p-0.5"}
          role="tablist"
          aria-label={labels.whereItWent}
          onKeyDown={(e) => rove(e, views, view, onView)}
        >
          {views.map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              tabIndex={view === v ? 0 : -1}
              onClick={() => onView(v)}
            >
              {v === "projects" ? labels.projects : labels.models}
            </button>
          ))}
        </div>
      </div>
      {loading ? (
        <Loading label={labels.whereItWent}>
          <ul
            className={
              "ui-agu-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--agu-card-shadow)] ui-agu-groups p-1"
            }
          >
            {[96, 72, 84, 64].map((w, i) => (
              <li key={i}>
                <div
                  className={
                    "ui-agu-group flex items-center gap-3 w-full min-h-11 text-left text-[13px]"
                  }
                  data-skel=""
                >
                  <Skeleton width={8} height={8} radius={2} />
                  <span
                    className={
                      "ui-agu-group__name min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                    }
                  >
                    <Skeleton width={w} height={10} />
                  </span>
                  <span
                    className={
                      "ui-agu-group__bar flex-1 min-w-10 h-1.5 rounded-[3px] overflow-hidden"
                    }
                  />
                  <span
                    className={
                      "ui-agu-group__amount flex-none w-[84px] whitespace-nowrap [color:var(--ui-shell-ink)] text-right ui-agu-skel-end flex items-center justify-end"
                    }
                  >
                    <Skeleton width={[60, 52, 56, 48][i]} height={10} />
                  </span>
                  <span
                    className={
                      "ui-agu-group__share flex-none w-[34px] text-[12px] [color:var(--ui-shell-faint)] text-right ui-agu-skel-end flex items-center justify-end"
                    }
                  >
                    <Skeleton width={24} height={8} />
                  </span>
                  <span
                    className={
                      "ui-agu-group__change flex-none w-[52px] whitespace-nowrap text-[12px] [color:var(--ui-shell-muted)] text-right ui-agu-skel-end flex items-center justify-end"
                    }
                  >
                    <Skeleton width={32} height={8} />
                  </span>
                  <span className={"ui-agu-group__chev grid flex-none place-items-center"}>
                    <Icon icon={ArrowRight01Icon} size={12} />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </Loading>
      ) : (
        <ul
          className={
            "ui-agu-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--agu-card-shadow)] ui-agu-groups p-1"
          }
          role="tabpanel"
        >
          {sorted.map((g) => {
            const change = g.last ? Math.round(((g.amount - g.last) / g.last) * 100) : null;
            const share = Math.round((g.amount / total) * 100);
            return (
              <li key={g.id}>
                <button
                  type="button"
                  className={
                    "ui-agu-group flex items-center gap-3 w-full min-h-11 text-left text-[13px]"
                  }
                  aria-current={g.id === selected || undefined}
                  aria-label={`${g.name}: ${money.format(g.amount)}, ${share}%${change != null ? `, ${change >= 0 ? "up" : "down"} ${Math.abs(change)}% ${labels.vsLast}` : ""}`}
                  style={{ ["--agu-tone" as string]: toneOf(g.tone) }}
                  onClick={() => onOpen(g.id)}
                >
                  <span
                    className={"ui-agu-group__mark flex-none w-2 h-2 rounded-[2px]"}
                    aria-hidden="true"
                  />
                  <span
                    className={
                      "ui-agu-group__name min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                    }
                    dir="auto"
                    title={g.name}
                  >
                    {g.name}
                  </span>
                  <span
                    className={
                      "ui-agu-group__bar flex-1 min-w-10 h-1.5 rounded-[3px] overflow-hidden"
                    }
                    aria-hidden="true"
                  >
                    <span style={{ width: `${(g.amount / top) * 100}%` }} />
                  </span>
                  <span
                    className={
                      "ui-agu-num tabular-nums ui-agu-group__amount flex-none w-[84px] whitespace-nowrap [color:var(--ui-shell-ink)] text-right"
                    }
                    title={money.format(g.amount)}
                  >
                    <Roll text={fmt(g.amount)} n={g.amount} />
                  </span>
                  <span
                    className={
                      "ui-agu-num tabular-nums ui-agu-group__share flex-none w-[34px] text-[12px] [color:var(--ui-shell-faint)] text-right"
                    }
                    aria-hidden="true"
                  >
                    {share}%
                  </span>
                  <span
                    className={
                      "ui-agu-num tabular-nums ui-agu-group__change flex-none w-[52px] whitespace-nowrap text-[12px] [color:var(--ui-shell-muted)] text-right"
                    }
                    data-up={change != null && change > 0 ? "" : undefined}
                    aria-hidden="true"
                  >
                    {change == null || !g.last ? "" : changeText(g.amount, g.last)}
                  </span>
                  <span
                    className={"ui-agu-group__chev grid flex-none place-items-center"}
                    aria-hidden="true"
                  >
                    <Icon icon={ArrowRight01Icon} size={12} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const noteIcon: Record<UsageNote["kind"], IconSvgElement> = {
  spike: Alert02Icon,
  jump: TrendingUpIcon,
  budget: Analytics01Icon,
};

function WorthALook({
  notes,
  labels,
  loading,
  onOpen,
}: {
  notes: UsageNote[];
  labels: Labels;
  loading?: boolean;
  onOpen: (n: UsageNote) => void;
}) {
  return (
    <section className={"ui-agu-section grid gap-2"} aria-labelledby="ui-agu-look">
      <h2
        id="ui-agu-look"
        className={"ui-agu-label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"}
      >
        {labels.worthALook}
      </h2>
      {loading ? (
        <Loading label={labels.worthALook}>
          <ul
            className={
              "ui-agu-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--agu-card-shadow)] ui-agu-notes py-0.5 px-3"
            }
          >
            {[
              [216, 280],
              [188, 236],
              [232, 220],
            ].map(([a, b], i) => (
              <li key={i} className={"ui-agu-note flex items-center gap-3 min-h-14"} data-skel="">
                <Skeleton width={28} height={28} radius={7} />
                <span className={"ui-agu-note__text grid flex-1 min-w-0"}>
                  <span className={"ui-agu-skel-line flex items-center h-5"}>
                    <Skeleton width={a} height={10} />
                  </span>
                  <span className={"ui-agu-skel-meta flex items-center h-4"}>
                    <Skeleton width={b} height={8} />
                  </span>
                </span>
                <Skeleton className="ui-agu-skel-badge" width={32} height={18} radius={4} />
                <Skeleton className="ui-agu-skel-btn" width={52} height={28} radius={6} />
              </li>
            ))}
          </ul>
        </Loading>
      ) : (
        <ul
          className={
            "ui-agu-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--agu-card-shadow)] ui-agu-notes py-0.5 px-3"
          }
        >
          {notes.map((n) => (
            <li key={n.id} className={"ui-agu-note flex items-center gap-3 min-h-14"}>
              <span
                className={
                  "ui-agu-note__icon grid flex-none place-items-center w-7 h-7 rounded-[7px]"
                }
                data-kind={n.kind}
                aria-hidden="true"
              >
                <Icon icon={noteIcon[n.kind]} size={14} />
              </span>
              <span className={"ui-agu-note__text grid flex-1 min-w-0"}>
                <span
                  className={
                    "ui-agu-note__line overflow-hidden text-[13px] leading-5 whitespace-nowrap text-ellipsis"
                  }
                  dir="auto"
                  title={n.text}
                >
                  {n.text}
                </span>
                {n.detail && (
                  <span
                    className={
                      "ui-agu-note__detail overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
                    }
                    dir="auto"
                    title={n.detail}
                  >
                    {n.detail}
                  </span>
                )}
              </span>
              {n.badge && (
                <span
                  className={
                    "ui-agu-badge flex-none py-0 px-1.5 [border-radius:calc(var(--ui-radius-sm,_5px)_-_1px)] [background:var(--ui-shell-chip)] text-[11px] font-medium leading-[18px] [color:var(--ui-shell-muted)] whitespace-nowrap ui-agu-num tabular-nums"
                  }
                  data-kind={n.kind}
                >
                  {n.badge}
                </span>
              )}
              <button
                type="button"
                className={
                  "ui-agu-btn inline-flex flex-none items-center h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--agu-card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease]"
                }
                aria-label={`${labels.open}: ${n.text}`}
                onClick={() => onOpen(n)}
              >
                {labels.open}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SpendSkeleton({ labels }: { labels: Labels }) {
  return (
    <Loading
      label={`${labels.spent} ${labels.month}`}
      className={
        "ui-agu-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--agu-card-shadow)] ui-agu-spend grid [grid-template-columns:minmax(0,_1fr)] gap-3.5 [padding:16px_16px_0] overflow-hidden"
      }
    >
      <div className="ui-agu-spend__top">
        <div className={"ui-agu-spend__sum grid gap-1 min-w-0"}>
          <h2
            className={
              "ui-agu-label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"
            }
          >
            {labels.spent} {labels.month}
          </h2>
          <p
            className={
              "ui-agu-spend__amount flex flex-wrap items-baseline [gap:4px_10px] [margin:2px_0_0] ui-agu-skel-amount items-center h-[34px]"
            }
            data-skel=""
          >
            <Skeleton width={136} height={18} />
            <Skeleton width={88} height={10} />
          </p>
          <p
            className={"ui-agu-spend__line flex items-center gap-1.5 m-0 text-[13px] leading-5"}
            data-skel=""
          >
            <Skeleton width={196} height={10} />
          </p>
        </div>
      </div>
      <div
        className={
          "ui-agu-chart relative min-w-0 [margin:0_-2px] rounded-[6px] [contain:inline-size] ui-agu-skel-chart grid [grid-template-rows:18px_128px_22px]"
        }
        data-skel=""
      >
        <Skeleton height={128} />
        <span className={"ui-agu-skel-ticks flex items-center justify-between"}>
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} width={34} height={6} />
          ))}
        </span>
      </div>
      <dl className={"ui-agu-stats grid grid-cols-4"} data-skel="">
        {[
          [labels.tasks, 32],
          [labels.runs, 44],
          [labels.perTask, 40],
          [labels.tokens, 48],
        ].map(([label, w]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={"ui-agu-skel-stat flex items-center h-[22px]"}>
              <Skeleton width={w} height={12} />
            </dd>
          </div>
        ))}
      </dl>
    </Loading>
  );
}

function PanelSkeleton({ labels }: { labels: Labels }) {
  return (
    <Loading
      label={labels.whereItWent}
      className={"ui-agu-panel flex flex-col gap-[22px] [padding:4px_4px_16px]"}
    >
      <div className={"ui-agu-panel__head flex items-center gap-2.5 min-w-0"} data-skel="">
        <Skeleton width={8} height={8} radius={2} />
        <span className={"ui-agu-skel-title flex items-center h-[22px]"}>
          <Skeleton width={112} height={12} />
        </span>
      </div>
      <div
        className={
          "ui-agu-panel__sum flex flex-wrap items-baseline [gap:4px_10px] mt-[-14px] text-[13px] ui-agu-skel-sum items-center h-7"
        }
        data-skel=""
      >
        <Skeleton width={88} height={16} />
        <Skeleton width={96} height={8} />
      </div>
      <section className={"ui-agu-section grid gap-2"} aria-label={labels.dayByDay}>
        <h3
          className={"ui-agu-label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"}
        >
          {labels.dayByDay}
        </h3>
        <div className={"ui-agu-bars flex items-end gap-0.5 h-[72px]"} data-skel="">
          {Array.from({ length: 30 }, (_, i) => (
            <span key={i} className={"ui-agu-bars__day flex flex-1 items-end h-full"}>
              <Skeleton
                width="100%"
                height={
                  i < 19
                    ? `${[42, 58, 36, 64, 50, 28, 24, 46, 70, 54, 38, 60, 30, 26, 48, 66, 40, 92, 56][i]}%`
                    : 3
                }
                radius={2}
              />
            </span>
          ))}
        </div>
        <p
          className={
            "ui-agu-bars__read m-0 text-[12px] [color:var(--ui-shell-muted)] ui-agu-skel-read flex items-center [height:1lh]"
          }
          data-skel=""
        >
          <Skeleton width={144} height={8} />
        </p>
      </section>
      <section className={"ui-agu-section grid gap-2"} aria-label={labels.biggest}>
        <h3
          className={"ui-agu-label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"}
        >
          {labels.biggest}
        </h3>
        <ul
          className={
            "ui-agu-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--agu-card-shadow)] ui-agu-tasks py-0.5 px-3"
          }
        >
          {[
            [112, 44],
            [96, 40],
            [124, 48],
            [84, 36],
          ].map(([a, b], i) => (
            <li key={i} data-skel="">
              <span className={"ui-agu-tasks__text grid flex-1 min-w-0"}>
                <span className={"ui-agu-skel-line flex items-center h-5"}>
                  <Skeleton width={a} height={10} />
                </span>
                <span className={"ui-agu-skel-meta flex items-center h-4"}>
                  <Skeleton width={b} height={8} />
                </span>
              </span>
              <Skeleton width={48} height={10} />
            </li>
          ))}
        </ul>
      </section>
    </Loading>
  );
}

function GroupPanel({
  group: g,
  total,
  daysInMonth,
  money,
  labels,
}: {
  group: UsageGroup;
  total: number;
  daysInMonth: number;
  money: Intl.NumberFormat;
  labels: Labels;
}) {
  const change = g.last ? Math.round(((g.amount - g.last) / g.last) * 100) : null;
  const days = g.days ?? [];
  const max = Math.max(...days, 0) || 1;
  const tasks = [...(g.tasks ?? [])].sort((a, b) => b.cost - a.cost).slice(0, 5);
  const [at, setAt] = useState<number | null>(null);
  return (
    <div
      className={"ui-agu-panel flex flex-col gap-[22px] [padding:4px_4px_16px]"}
      style={{ ["--agu-tone" as string]: toneOf(g.tone) }}
      aria-label={g.name}
    >
      <div className={"ui-agu-panel__head flex items-center gap-2.5 min-w-0"}>
        <span className={"ui-agu-group__mark flex-none w-2 h-2 rounded-[2px]"} aria-hidden="true" />
        <h2
          className={
            "ui-agu-panel__title m-0 overflow-hidden text-[15px] font-medium leading-[22px] whitespace-nowrap text-ellipsis"
          }
          dir="auto"
          title={g.name}
        >
          {g.name}
        </h2>
      </div>
      <div
        className={
          "ui-agu-panel__sum flex flex-wrap items-baseline [gap:4px_10px] mt-[-14px] text-[13px]"
        }
      >
        <span
          className={
            "ui-agu-num tabular-nums ui-agu-panel__amount text-[22px] font-medium leading-7 [color:var(--ui-shell-ink)]"
          }
        >
          <Roll text={money.format(g.amount)} n={g.amount} />
        </span>
        <span className={"ui-agu-faint [color:var(--ui-shell-faint)]"}>
          {Math.round((g.amount / (total || 1)) * 100)}%{" "}
          {fill(labels.share, { month: labels.month })}
        </span>
        {change != null && (
          <span
            className={
              "ui-agu-change text-[12px] [color:var(--ui-shell-muted)] ui-agu-num tabular-nums"
            }
            data-up={change > 0 ? "" : undefined}
          >
            {changeText(g.amount, g.last ?? 1)} {labels.vsLast}
          </span>
        )}
      </div>

      {days.length > 0 && (
        <section className={"ui-agu-section grid gap-2"} aria-label={labels.dayByDay}>
          <h3
            className={
              "ui-agu-label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"
            }
          >
            {labels.dayByDay}
          </h3>
          <div
            className={"ui-agu-bars flex items-end gap-0.5 h-[72px]"}
            aria-hidden="true"
            onPointerLeave={() => setAt(null)}
          >
            {Array.from({ length: daysInMonth }, (_, i) => (
              <span
                key={i}
                className={"ui-agu-bars__day flex flex-1 items-end h-full"}
                data-future={i >= days.length || undefined}
                data-at={at === i || undefined}
                onPointerEnter={() => i < days.length && setAt(i)}
              >
                <span
                  style={{
                    height: i < days.length ? `${Math.max(3, (days[i] / max) * 100)}%` : "3px",
                  }}
                />
              </span>
            ))}
          </div>
          <p
            className={
              "ui-agu-bars__read m-0 text-[12px] [color:var(--ui-shell-muted)] ui-agu-num tabular-nums"
            }
          >
            {at != null
              ? `${labels.monthShort} ${at + 1} · ${money.format(days[at])}`
              : `${labels.monthShort} 1 – ${labels.monthShort} ${days.length} · ${money.format(sum(days))}`}
          </p>
        </section>
      )}

      {tasks.length > 0 && (
        <section className={"ui-agu-section grid gap-2"} aria-label={labels.biggest}>
          <h3
            className={
              "ui-agu-label flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"
            }
          >
            {labels.biggest}
          </h3>
          <ul
            className={
              "ui-agu-card m-0 p-0 list-none [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--agu-card-shadow)] ui-agu-tasks py-0.5 px-3"
            }
          >
            {tasks.map((t) => (
              <li key={t.title}>
                <span className={"ui-agu-tasks__text grid flex-1 min-w-0"}>
                  <span
                    className={
                      "ui-agu-tasks__title overflow-hidden text-[13px] leading-5 whitespace-nowrap text-ellipsis"
                    }
                    dir="auto"
                    title={t.title}
                  >
                    {t.title}
                  </span>
                  <span className={"ui-agu-tasks__runs text-[12px] leading-4"}>
                    {t.runs === 1
                      ? labels.runOne
                      : fill(labels.runsN, { n: number0.format(t.runs) })}
                  </span>
                </span>
                <span
                  className={
                    "ui-agu-num tabular-nums ui-agu-tasks__cost flex-none text-[13px] [color:var(--ui-shell-ink)]"
                  }
                >
                  {money.format(t.cost)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
