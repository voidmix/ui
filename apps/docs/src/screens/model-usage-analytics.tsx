"use client";

import "./model-usage-analytics.css";
import { AnimateIcon } from "@animate-ui/react/icons";
import { Settings02 } from "@voidmix/ui/icons/settings-02";
import { ControlButton } from "@voidmix/ui/ui/control-button";

/*
 * Agents / Model Usage – how a project's agents use AI models, in a single file.
 * The page head names the project, with a switch to the others, and its tabs (Overview, Agents, Models, Runs, Tools).
 * Under the period (7, 14 or 30 days) and Export: four numbers in one strip – agent runs, success rate, tokens and the
 * most used model, each with what changed. Then the tokens by model as the library's Trend Chart, a line per model in its
 * maker's color with the total above it and a legend to show or hide each. Under it every model as a row: its maker's
 * logo, runs and tokens with a bar for their share, cost, success rate and when it last ran. Point at a row and its line
 * stands out; click it and the chart shows just that model.
 * Mock data – replace it with your own. Sits in the shared App Shell; icons from the Hugeicons free set, the makers'
 * marks drawn inline.
 */

import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import AiBrain01Icon from "@hugeicons/core-free-icons/AiBrain01Icon";
import Analytics01Icon from "@hugeicons/core-free-icons/Analytics01Icon";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowUpRight01Icon from "@hugeicons/core-free-icons/ArrowUpRight01Icon";
import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon";
import Coins01Icon from "@hugeicons/core-free-icons/Coins01Icon";
import DashboardSquare01Icon from "@hugeicons/core-free-icons/DashboardSquare01Icon";
import Download04Icon from "@hugeicons/core-free-icons/Download04Icon";
import PlayCircleIcon from "@hugeicons/core-free-icons/PlayCircleIcon";
import PlusSignIcon from "@hugeicons/core-free-icons/PlusSignIcon";
import RepeatIcon from "@hugeicons/core-free-icons/RepeatIcon";
import ToolsIcon from "@hugeicons/core-free-icons/ToolsIcon";
import UserMultiple02Icon from "@hugeicons/core-free-icons/UserMultiple02Icon";
import { TrendChart, type TrendSeries } from "@voidmix/ui/components/trend-chart";
import {
  WorkspaceShellScreen,
  Dropdown,
  EmptyState,
  Icon,
  Loading,
  Skeleton,
  rove,
  useToast,
  type WorkspaceShellScreenProps,
  type ShellNavItem,
} from "./workspace-shell";
import {
  DeepSeekLogo,
  ClaudeMark as ClaudeLogo,
  GeminiLogo,
} from "../../../../packages/ui/src/internal/model-logos";

/* ---------- Types ---------- */

export type AanRange = "7d" | "14d" | "30d" | "custom";
/** One model the project's agents use, over the period */
export type AanModel = {
  id: string;
  name: string;
  /** Who makes it, e.g. "Anthropic" */
  maker: string;
  /** The maker's mark – any node, drawn at 16px */
  logo?: ReactNode;
  /** Its line's color – a hex like #0190fe (it also tints the fill under the line) */
  color: string;
  runs: number;
  /** Tokens in and out */
  tokens: number;
  /** In dollars */
  cost: number;
  /** Share of runs that finished, 0–1 */
  success: number;
  /** Change since the period before – runs and tokens */
  change: { runs: number; tokens: number };
  /** e.g. "2 mins ago" */
  lastUsed: string;
  /** Tokens per day, oldest first – one per label */
  daily: number[];
};

/* ---------- Sample content – replace with your own data ---------- */

const nav: ShellNavItem[] = [
  { label: "Overview", icon: DashboardSquare01Icon },
  { label: "Agents", icon: UserMultiple02Icon },
  { label: "Model usage", icon: Analytics01Icon },
  { label: "Runs", icon: PlayCircleIcon },
  { label: "Tools", icon: ToolsIcon },
];
const TABS = ["Overview", "Agents", "Models", "Runs", "Tools"] as const;
const RANGES: { id: AanRange; label: string; days: number }[] = [
  { id: "7d", label: "Last 7d", days: 7 },
  { id: "14d", label: "Last 14d", days: 14 },
  { id: "30d", label: "Last 30d", days: 30 },
  { id: "custom", label: "Custom", days: 21 },
];
const PROJECTS = [
  { name: "Field Publication", sub: "3 agents · Morning shift" },
  { name: "Telemetry Recovery", sub: "4 agents · Incident response" },
  { name: "Access Planning", sub: "3 agents · Field operations" },
];

const OpenAILogo = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={"ui-aan-ink"} aria-hidden="true">
    <path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z" />
  </svg>
);

/** A steady wavy line around `base` – the same model always draws the same line */
const wave = (seed: string, days: number, base: number, swing: number) => {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const rnd = () => (h = (h * 1103515245 + 12345) >>> 0) / 2 ** 32;
  let v = base;
  return Array.from({ length: days }, (_, i) => {
    // Pulls back toward its base, so the line wanders but stays in its lane
    v = Math.max(
      base * 0.25,
      v + (rnd() - 0.5) * swing * 2.4 + (base - v) * 0.35 + Math.sin(i / 1.6 + base) * swing * 0.6,
    );
    return Math.round(v);
  });
};
/** The sample models for a period – runs, tokens and cost scale with its length */
const sampleModels = (days: number, projectIndex: number): AanModel[] => {
  const traffic = [
    [1, 0.3, 0.18, 0.25, 1.5, 0.07],
    [0.75, 1.6, 0.45, 0.62, 0.24, 0.3],
    [0.38, 0.68, 1.12, 0.92, 0.75, 0.14],
  ][projectIndex] ?? [1, 1, 1, 1, 1, 1];
  const m = (
    id: string,
    name: string,
    maker: string,
    logo: ReactNode,
    color: string,
    runs: number,
    tokensM: number,
    cost: number,
    success: number,
    dr: number,
    dt: number,
    last: string,
    base: number,
    swing: number,
  ): AanModel => {
    const order = ["sonnet", "opus", "gpt", "gemini", "haiku", "deepseek"];
    const projectScale = traffic[order.indexOf(id)] ?? 1;
    const f = (days / 7) * projectScale;
    const tokens = Math.round(tokensM * 1e6 * f);
    const daily = wave(id + projectIndex, days, base * projectScale, swing * projectScale);
    const weight = daily.reduce((sum, value) => sum + value, 0);
    let cumulative = 0;
    let previous = 0;
    const distributed = daily.map((value) => {
      cumulative += value;
      const count = Math.round((cumulative / weight) * tokens);
      const dayTokens = count - previous;
      previous = count;
      return dayTokens;
    });
    return {
      id,
      name,
      maker,
      logo,
      color,
      runs: Math.round(runs * f),
      tokens,
      cost: cost * f,
      success,
      change: { runs: Math.round(dr * f), tokens: Math.round(dt * 1e6 * f) },
      lastUsed: last,
      daily: distributed,
    };
  };
  return [
    m(
      "sonnet",
      "Sonnet 5.5",
      "Anthropic",
      <ClaudeLogo />,
      "#0190fe",
      362,
      1.93,
      26.84,
      0.974,
      23,
      0.14,
      "2 mins ago",
      3_100_000,
      520_000,
    ),
    m(
      "opus",
      "Opus 5.5",
      "Anthropic",
      <ClaudeLogo />,
      "#d97757",
      94,
      1.23,
      32.45,
      0.952,
      16,
      0.25,
      "4 mins ago",
      2_000_000,
      420_000,
    ),
    m(
      "gpt",
      "GPT-6",
      "OpenAI",
      <OpenAILogo />,
      "#13b3a0",
      264,
      0.91,
      11.2,
      0.961,
      -21,
      -0.03,
      "13 mins ago",
      1_000_000,
      260_000,
    ),
    m(
      "gemini",
      "Gemini 3.8 Pro",
      "Google",
      <GeminiLogo />,
      "#a651f0",
      136,
      0.52,
      6.72,
      0.967,
      16,
      0.08,
      "21 mins ago",
      610_000,
      190_000,
    ),
    m(
      "haiku",
      "Haiku 5.5",
      "Anthropic",
      <ClaudeLogo />,
      "#e8458b",
      538,
      0.57,
      3.82,
      0.991,
      61,
      0.04,
      "1 hour ago",
      140_000,
      50_000,
    ),
    m(
      "deepseek",
      "DeepSeek V4",
      "DeepSeek",
      <DeepSeekLogo />,
      "#4d6bfe",
      89,
      0.24,
      0.6,
      0.91,
      -17,
      -0.07,
      "Yesterday",
      42_000,
      20_000,
    ),
  ];
};

/* ---------- Numbers ---------- */

const short = (n: number, digits = 1) => {
  const v = Math.abs(n);
  if (!Number.isFinite(v)) return "–";
  if (v >= 999_950_000) return `${+(v / 1e9).toFixed(digits)}B`;
  if (v >= 999_950) return `${+(v / 1e6).toFixed(digits)}M`;
  if (v >= 1000) return `${+(v / 1000).toFixed(digits)}k`;
  return `${Math.round(v)}`;
};
const signed = (n: number) =>
  !Number.isFinite(n) ? "–" : `${n > 0 ? "+" : n < 0 ? "−" : ""}${short(n)}`;
const usd = (n: number) =>
  !Number.isFinite(n)
    ? "–"
    : n >= 1000
      ? `$${+(n / 1000).toFixed(1)}k`
      : `$${n.toFixed(n < 10 ? 2 : 0)}`;
const pct = (v: number, d = 1) => (Number.isFinite(v) ? `${(v * 100).toFixed(d)}%` : "–");
const day = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});

/* ---------- Screen ---------- */

export type ModelUsageAnalyticsScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  /** The workspace in the sidebar */
  workspace?: string;
  /** The project in the head – its menu lists `projects` */
  project?: string;
  projects?: { name: string; sub?: string }[];
  /** The models for a period – left out, a sample that scales with the period */
  models?: AanModel[] | ((range: AanRange, project: string) => AanModel[]);
  /** For fixed datasets, supply the selected project and its models together. */
  onProjectChange?: (project: string) => void;
  /** The last day of the period – the chart's labels count back from it */
  today?: Date;
  /** Called when another tab is picked */
  onTab?: (tab: (typeof TABS)[number]) => void;
  onExport?: (range: AanRange) => void;
  /** Gray strip, chart and rows while the numbers load */
  loading?: boolean;
  /** No runs in this project yet */
  empty?: boolean;
};

export function ModelUsageAnalyticsScreen({
  workspace = "Tideglass Observatory",
  project: givenProject,
  projects = PROJECTS,
  models: given,
  onProjectChange,
  today = new Date(2026, 10, 25),
  onTab,
  onExport,
  loading = false,
  empty = false,
  ...props
}: ModelUsageAnalyticsScreenProps) {
  const [selectedProject, setProject] = useState(givenProject ?? projects[0]?.name ?? "");
  const fixedModels = Array.isArray(given);
  const project = fixedModels ? (givenProject ?? selectedProject) : selectedProject;
  const selectProject = (name: string) => {
    if (name === project) return;
    if (!fixedModels) setProject(name);
    onProjectChange?.(name);
  };
  const [tab, setTab] = useState<(typeof TABS)[number]>("Models");
  const [range, setRange] = useState<AanRange>("7d");
  const [hidden, setHidden] = useState<string[]>([]);
  const [hover, setHover] = useState<string | null>(null);
  const [toast, showToast] = useToast();
  const days = RANGES.find((r) => r.id === range)!.days;

  const models = useMemo(() => {
    if (empty) return [];
    if (typeof given === "function") return given(range, project);
    if (given) return given;
    return sampleModels(
      days,
      projects.findIndex((item) => item.name === project),
    );
  }, [given, range, days, empty, project, projects]);
  const labels = useMemo(() => {
    const n = Math.max(1, models[0]?.daily.length ?? days);
    return Array.from({ length: n }, (_, i): string =>
      i === n - 1 ? "Today" : day.format(new Date(today.getTime() - (n - 1 - i) * 86_400_000)),
    );
  }, [models, days, today]);
  const total = (k: "runs" | "tokens" | "cost") =>
    models.reduce((n, m) => n + (Number.isFinite(m[k]) ? m[k] : 0), 0);
  const runs = total("runs");
  const tokens = total("tokens");
  const success = runs
    ? models.reduce((n, m) => n + (Number.isFinite(m.success) ? m.success * m.runs : 0), 0) / runs
    : NaN;
  const fin = (n: number) => (Number.isFinite(n) ? n : 0);
  const top = [...models].sort((a, b) => fin(b.runs) - fin(a.runs))[0];
  const maxRuns = Math.max(1, ...models.map((m) => fin(m.runs)));
  const maxTokens = Math.max(1, ...models.map((m) => fin(m.tokens)));
  const visible = models.filter((m) => !hidden.includes(m.id));
  const shownTokens = visible.reduce((n, m) => n + fin(m.tokens), 0);
  const shownChange = visible.reduce((n, m) => n + fin(m.change.tokens), 0);

  const series: TrendSeries[] = visible.map((m) => ({
    label: m.name,
    values: m.daily,
    color: hover && hover !== m.id ? `${m.color}40` : m.color,
  }));

  const pickTab = (t: (typeof TABS)[number]) => {
    setTab(t);
    onTab?.(t);
    if (t !== "Models") showToast(`${t} opens here – this screen shows Models`);
  };
  /** A row click: the chart shows just that model – again for all */
  const solo = (id: string) =>
    setHidden((h) =>
      h.length === models.length - 1 && !h.includes(id)
        ? []
        : models.filter((m) => m.id !== id).map((m) => m.id),
    );

  const kpis: {
    label: string;
    icon: typeof Coins01Icon;
    value: ReactNode;
    change?: string;
    dir?: "up" | "down";
    title?: string;
  }[] = [
    {
      label: "Agent runs",
      icon: RepeatIcon,
      value: short(runs),
      change: "+8%",
      dir: "up",
      title: runs.toLocaleString("en-US"),
    },
    {
      label: "Success rate",
      icon: CheckmarkCircle02Icon,
      value: pct(success),
      change: "+1.3%",
      dir: "up",
    },
    {
      label: "Tokens used",
      icon: Coins01Icon,
      value: short(tokens),
      change: signed(models.reduce((n, m) => n + fin(m.change.tokens), 0)),
      dir: "up",
      title: `${tokens.toLocaleString("en-US")} tokens · ${usd(total("cost"))}`,
    },
    {
      label: "Most used model",
      icon: AiBrain01Icon,
      value: top ? (
        <span className={"ui-aan-kpi__model flex items-center gap-2 min-w-0 max-w-full"}>
          {top.logo && (
            <span className={"ui-aan-logo inline-grid flex-none place-items-center w-4 h-4"}>
              {top.logo}
            </span>
          )}
          <span dir="auto" title={top.name}>
            {top.name}
          </span>
        </span>
      ) : (
        "–"
      ),
    },
  ];

  return (
    <WorkspaceShellScreen
      active="Model usage"
      nav={nav}
      groups={[]}
      workspace={workspace}
      workspaceMeta="Pro plan"
      {...props}
    >
      <div className={"ui-aan relative flex flex-col gap-4 h-full min-h-0 overflow-y-auto"}>
        {/* Head: the project with its switch, the tabs and Settings */}
        <header className="ui-aan-head">
          <Dropdown
            items={[
              ...projects.map((p) => ({
                label: p.name,
                description: p.sub,
                icon: DashboardSquare01Icon,
                checked: p.name === project,
                disabled: fixedModels && !onProjectChange && p.name !== project,
                onSelect: () => selectProject(p.name),
              })),
              {
                label: "New project",
                icon: PlusSignIcon,
                divider: true,
                onSelect: () => showToast("A new project starts here"),
              },
            ]}
            trigger={({ open, toggle }) => (
              <ControlButton
                type="button"
                className={
                  "ui-aan-project inline-flex items-center gap-1.5 max-w-full px-1.5 py-0.5"
                }
                aria-haspopup="menu"
                aria-expanded={open}
                onClick={toggle}
              >
                <h1 dir="auto" title={project}>
                  {project}
                </h1>
                <Icon icon={ArrowDown01Icon} size={14} />
              </ControlButton>
            )}
          />
          <div className={"ui-aan-tabsrow flex items-center gap-3"}>
            <div
              className={"ui-aan-tabs flex flex-1 gap-5 min-w-0 overflow-x-auto"}
              role="tablist"
              aria-label={`${project} analytics`}
              onKeyDown={(e) => rove(e, TABS, tab, pickTab)}
            >
              {TABS.map((t) => (
                <ControlButton
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  tabIndex={tab === t ? 0 : -1}
                  onClick={() => pickTab(t)}
                >
                  {t}
                </ControlButton>
              ))}
            </div>
            <AnimateIcon animateOnHover animateOnTap asChild>
              <ControlButton
                type="button"
                className={
                  "ui-aan-link inline-flex flex-none items-center gap-1.5 h-7 px-2 py-0 text-[13px]"
                }
                onClick={() => showToast("Project settings open here")}
              >
                <Settings02 size={15} strokeWidth={1.9} aria-hidden="true" />
                Settings
              </ControlButton>
            </AnimateIcon>
          </div>
        </header>

        {/* The period – only the picked one filled, no frame around the group – and the actions */}
        <div className={"ui-aan-bar flex items-center gap-2 flex-wrap"}>
          <div
            className={"ui-aan-seg flex gap-0.5"}
            role="radiogroup"
            aria-label="Period"
            onKeyDown={(e) =>
              rove(
                e,
                RANGES.map((r) => r.id),
                range,
                setRange,
              )
            }
          >
            {RANGES.map((r) => (
              <ControlButton
                key={r.id}
                type="button"
                role="radio"
                aria-checked={range === r.id}
                tabIndex={range === r.id ? 0 : -1}
                onClick={() => setRange(r.id)}
              >
                {r.label}
              </ControlButton>
            ))}
          </div>
          <span className={"ui-aan-bar__gap flex-1"} />
          <ControlButton
            type="button"
            className={
              "ui-aan-btn inline-flex flex-none items-center gap-1.5 h-7 px-2.5 py-0 text-[13px] font-medium whitespace-nowrap"
            }
            onClick={() => (onExport ? onExport(range) : showToast("model-usage.csv downloaded"))}
          >
            <Icon icon={Download04Icon} size={15} />
            Export
          </ControlButton>
          <ControlButton
            type="button"
            className={
              "ui-aan-btn inline-flex flex-none items-center gap-1.5 h-7 px-2.5 py-0 text-[13px] font-medium whitespace-nowrap"
            }
            onClick={() => showToast("All runs open here")}
          >
            Runs
            <Icon icon={ArrowUpRight01Icon} size={14} />
          </ControlButton>
        </div>

        {/* Four numbers in one strip */}
        <section
          className={"ui-aan-kpis grid grid-cols-4 gap-2 mt-1"}
          aria-label="This period in numbers"
        >
          {kpis.map((k) => (
            <div
              key={k.label}
              className={"ui-aan-kpi grid gap-1 min-w-0 px-3.5 py-3"}
              title={k.title}
            >
              <span
                className={
                  "ui-aan-kpi__label flex items-center justify-between gap-2 text-[12px] leading-4"
                }
              >
                {k.label}
                <Icon icon={k.icon} size={16} />
              </span>
              {loading ? (
                <Loading label={`Loading ${k.label.toLowerCase()}`}>
                  <span className={"ui-aan-kpi__skel flex items-center h-[22px]"}>
                    <Skeleton width={96} height={12} />
                  </span>
                </Loading>
              ) : (
                <span className={"ui-aan-kpi__value flex items-baseline gap-1.5 min-w-0 h-[22px]"}>
                  <b className={"ui-aan-num tabular-nums"}>{empty ? "–" : k.value}</b>
                  {!empty && k.change && (
                    <span
                      className={
                        "ui-aan-delta text-[12px] font-medium [color:var(--ui-shell-muted)] ui-aan-num tabular-nums"
                      }
                      data-dir={k.dir}
                    >
                      {k.change}
                    </span>
                  )}
                </span>
              )}
            </div>
          ))}
        </section>

        {/* Tokens by model: the total, a legend to show or hide each line, the chart, then a row per model */}
        <section className={"ui-aan-card"} aria-label="Tokens by model">
          <header className={"ui-aan-card__head flex items-start justify-between gap-3"}>
            <div>
              <h2>Tokens by model</h2>
              {loading ? (
                <Loading label="Loading the total">
                  <span className={"ui-aan-total flex items-baseline gap-1.5 min-h-[22px]"}>
                    <Skeleton width={120} height={16} />
                  </span>
                </Loading>
              ) : empty ? null : (
                <p className={"ui-aan-total flex items-baseline gap-1.5 min-h-[22px]"}>
                  <b className={"ui-aan-num tabular-nums"}>{shownTokens.toLocaleString("en-US")}</b>
                  <span
                    className={
                      "ui-aan-delta text-[12px] font-medium [color:var(--ui-shell-muted)] ui-aan-num tabular-nums"
                    }
                    data-dir={shownChange > 0 ? "up" : shownChange < 0 ? "down" : undefined}
                  >
                    {signed(shownChange)}
                  </span>
                </p>
              )}
            </div>
            <ControlButton
              type="button"
              className={
                "ui-aan-btn inline-flex flex-none items-center gap-1.5 h-7 px-2.5 py-0 text-[13px] font-medium whitespace-nowrap"
              }
              onClick={() => showToast("Every model's usage opens here")}
            >
              View all
              <Icon icon={ArrowUpRight01Icon} size={14} />
            </ControlButton>
          </header>

          {!loading && !empty && (
            <div className={"ui-aan-legend flex flex-wrap"} role="group" aria-label="Show models">
              {models.map((m) => (
                <ControlButton
                  key={m.id}
                  type="button"
                  aria-pressed={!hidden.includes(m.id)}
                  onClick={() =>
                    setHidden((h) =>
                      h.includes(m.id) ? h.filter((x) => x !== m.id) : [...h, m.id],
                    )
                  }
                  onPointerEnter={() => setHover(m.id)}
                  onPointerLeave={() => setHover(null)}
                  style={{ "--c": m.color } as CSSProperties}
                >
                  <i aria-hidden="true" />
                  <span dir="auto">{m.name}</span>
                </ControlButton>
              ))}
            </div>
          )}

          <div className={"ui-aan-chart"}>
            {loading ? (
              <Loading label="Loading the chart" className={"ui-aan-chart__skel"}>
                <Skeleton width="100%" height={260} radius={8} />
              </Loading>
            ) : empty ? (
              <EmptyState
                bare
                icon={Analytics01Icon}
                title="No runs yet"
                text="Once this project's agents run, the tokens each model uses show up here day by day."
              />
            ) : visible.length ? (
              <TrendChart
                labels={labels}
                series={series}
                variant="area"
                fill={{ opacity: 0.12, fade: 0.55 }}
                height={280}
                format={(n) => short(n)}
                zero={false}
                label="Tokens by model, per day"
              />
            ) : (
              <EmptyState
                bare
                icon={Analytics01Icon}
                title="Every model is hidden"
                text="Pick one in the legend above to see its line again."
              />
            )}
          </div>

          {/* Every model as a row */}
          {!empty && (
            <div className={"ui-aan-table"} role="table" aria-label="Models">
              <div
                className={
                  "ui-aan-row grid [grid-template-columns:minmax(180px,_1.4fr)_minmax(130px,_1fr)_minmax(130px,_1fr)_76px_76px_110px] items-center gap-5 min-h-11 px-2 py-0 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] text-[13px] [color:var(--ui-shell-ink)] cursor-pointer outline-none [transition:background-color_120ms_ease,_opacity_200ms_ease] ui-aan-row--head"
                }
                role="row"
              >
                <span role="columnheader">Model</span>
                <span role="columnheader">Runs</span>
                <span role="columnheader">Tokens</span>
                <span role="columnheader" data-num>
                  Cost
                </span>
                <span role="columnheader" data-num className="ui-aan-col-success">
                  Success
                </span>
                <span role="columnheader" className={"ui-aan-col-last flex min-w-0"}>
                  Last used
                </span>
              </div>
              {loading ? (
                <Loading label="Loading the models">
                  {[120, 96, 84, 110, 72].map((w, i) => (
                    <div
                      key={i}
                      className={
                        "ui-aan-row grid [grid-template-columns:minmax(180px,_1.4fr)_minmax(130px,_1fr)_minmax(130px,_1fr)_76px_76px_110px] items-center gap-5 min-h-11 px-2 py-0 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] text-[13px] [color:var(--ui-shell-ink)] cursor-pointer outline-none [transition:background-color_120ms_ease,_opacity_200ms_ease]"
                      }
                      data-skel=""
                    >
                      <span className={"ui-aan-cell-model flex items-center gap-2 min-w-0"}>
                        <Skeleton width={16} height={16} radius={4} />
                        <Skeleton width={w} height={9} />
                      </span>
                      <Skeleton width={110} height={8} />
                      <Skeleton width={110} height={8} />
                      <Skeleton width={44} height={8} />
                      <span className="ui-aan-col-success">
                        <Skeleton width={40} height={8} />
                      </span>
                      <span className={"ui-aan-col-last flex min-w-0"}>
                        <Skeleton width={70} height={8} />
                      </span>
                    </div>
                  ))}
                </Loading>
              ) : (
                models.map((m) => (
                  <div
                    key={m.id}
                    role="row"
                    tabIndex={0}
                    className={
                      "ui-aan-row grid [grid-template-columns:minmax(180px,_1.4fr)_minmax(130px,_1fr)_minmax(130px,_1fr)_76px_76px_110px] items-center gap-5 min-h-11 px-2 py-0 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] text-[13px] [color:var(--ui-shell-ink)] cursor-pointer outline-none [transition:background-color_120ms_ease,_opacity_200ms_ease]"
                    }
                    data-off={hidden.includes(m.id) || undefined}
                    aria-label={`${m.name} by ${m.maker}: ${Number.isFinite(m.runs) ? m.runs.toLocaleString("en-US") : "no"} runs, ${short(m.tokens)} tokens, ${usd(m.cost)}, ${pct(m.success)} succeeded, last used ${m.lastUsed}`}
                    style={{ "--c": m.color } as CSSProperties}
                    onPointerEnter={() => setHover(m.id)}
                    onPointerLeave={() => setHover(null)}
                    onFocus={() => setHover(m.id)}
                    onBlur={() => setHover(null)}
                    onClick={() => solo(m.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        solo(m.id);
                      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                        e.preventDefault();
                        const rows = [
                          ...(e.currentTarget.parentElement?.querySelectorAll<HTMLElement>(
                            ".ui-aan-row[tabindex]",
                          ) ?? []),
                        ];
                        rows[
                          Math.max(
                            0,
                            Math.min(
                              rows.length - 1,
                              rows.indexOf(e.currentTarget) + (e.key === "ArrowDown" ? 1 : -1),
                            ),
                          )
                        ]?.focus();
                      }
                    }}
                  >
                    <span
                      role="cell"
                      className={"ui-aan-cell-model flex items-center gap-2 min-w-0"}
                    >
                      <span
                        className={"ui-aan-logo inline-grid flex-none place-items-center w-4 h-4"}
                        aria-hidden="true"
                      >
                        {m.logo}
                      </span>
                      <b dir="auto" title={m.name}>
                        {m.name}
                      </b>
                      <small dir="auto">{m.maker}</small>
                    </span>
                    <span
                      role="cell"
                      className={"ui-aan-cell-bar flex items-center gap-2.5 min-w-0"}
                    >
                      <span className={"ui-aan-num tabular-nums"}>
                        {short(m.runs)}{" "}
                        <em data-dir={m.change.runs >= 0 ? "up" : "down"}>
                          {signed(m.change.runs)}
                        </em>
                      </span>
                      <span
                        className={
                          "ui-aan-meter flex-1 min-w-8 max-w-[120px] h-1.5 overflow-hidden rounded-[3px]"
                        }
                        aria-hidden="true"
                      >
                        <i
                          style={{
                            width: `${(Math.max(0, fin(m.runs)) / maxRuns) * 100}%`,
                          }}
                        />
                      </span>
                    </span>
                    <span
                      role="cell"
                      className={"ui-aan-cell-bar flex items-center gap-2.5 min-w-0"}
                    >
                      <span className={"ui-aan-num tabular-nums"}>
                        {short(m.tokens)}{" "}
                        <em data-dir={m.change.tokens >= 0 ? "up" : "down"}>
                          {signed(m.change.tokens)}
                        </em>
                      </span>
                      <span
                        className={
                          "ui-aan-meter flex-1 min-w-8 max-w-[120px] h-1.5 overflow-hidden rounded-[3px]"
                        }
                        aria-hidden="true"
                      >
                        <i
                          style={{
                            width: `${(Math.max(0, fin(m.tokens)) / maxTokens) * 100}%`,
                          }}
                        />
                      </span>
                    </span>
                    <span role="cell" data-num className={"ui-aan-num tabular-nums"}>
                      {usd(m.cost)}
                    </span>
                    <span
                      role="cell"
                      data-num
                      className={"ui-aan-num tabular-nums ui-aan-col-success"}
                    >
                      {pct(m.success)}
                    </span>
                    <span role="cell" className={"ui-aan-col-last flex min-w-0"}>
                      <span title={m.lastUsed}>{m.lastUsed}</span>
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
        {toast}
      </div>
    </WorkspaceShellScreen>
  );
}

/* ---------- Styles ---------- */
