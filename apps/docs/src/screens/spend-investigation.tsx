"use client";

import "./spend-investigation.css";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Switch } from "@voidmix/ui/components/switch";
import ArrowUpRight01Icon from "@hugeicons/core-free-icons/ArrowUpRight01Icon";
import ChartLineData02Icon from "@hugeicons/core-free-icons/ChartLineData02Icon";
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import Download04Icon from "@hugeicons/core-free-icons/Download04Icon";
import RefreshIcon from "@hugeicons/core-free-icons/RefreshIcon";
import ThumbsUpIcon from "@hugeicons/core-free-icons/ThumbsUpIcon";
import { ChatComposer } from "@voidmix/ui/components/chat-composer";
import { TrendChart, type TrendSeries } from "@voidmix/ui/components/trend-chart";
import { ModelUsage } from "@voidmix/ui/components/model-usage";
import {
  WorkspaceShellScreen,
  EmptyState,
  Icon,
  Loading,
  Skeleton,
  type WorkspaceShellScreenProps,
  type ShellChat,
} from "./workspace-shell";
import { recentChats } from "./internal/recent-chats";
import { WAVE, AGENT_CELLS as CELLS } from "../../../../packages/ui/src/internal/pixel-pattern";
import { prefersReducedMotion as reduced } from "../../../../packages/ui/src/internal/reduced-motion";
import {
  ClaudeLogo,
  OpenAILogo,
  GeminiLogo,
} from "../../../../packages/ui/src/internal/model-logos";
import { getEventTarget } from "@voidmix/ui/lib/dom";

export type LineChart = {
  kind: "trend";
  labels: string[];
  current: number[];
  previous: number[];
  mark?: { at: number; text: string };
};

export type SplitChart = {
  kind: "split";
  title: string;
  previous?: number;
  since?: string;
  groups: {
    name: string;
    logo?: ReactNode;
    color?: string;
    parts: { name: string; value: number }[];
  }[];
};
export type ForecastChart = {
  kind: "forecast";
  labels: string[];
  actual: number[];
  forecast: number[];
  target?: number;
};

export type Lever = {
  id: string;
  label: string;

  detail: string;
  kind: "range" | "switch";

  base: number;

  save: number;

  max?: number;

  value: number;
};

export type PlanChart = {
  kind: "plan";
  now: number;
  months: string[];
  growth: number;
  levers: Lever[];
};

export type AskableChart = LineChart | SplitChart | ForecastChart;
export type SpendChart = AskableChart | PlanChart;
export type Kpi = {
  label: string;
  value: string;
  change?: number;
  since?: string;
  goodWhenDown?: boolean;
};

export type ChartFocus = {
  chart: AskableChart;
  from: number;
  to: number;
  label: string;
  detail: string;
};
export type ChatTurn =
  | { id: string; role: "user"; text: string; quote?: string }
  | {
      id: string;
      role: "assistant";
      text: string;
      kpis?: Kpi[];
      chart?: SpendChart;
      caption?: string;
      sources?: string[];
      next?: string[];
    };

const TITLE = "Archive processing costs";
const FIRST = "Why did archive processing cost more this month?";

type Answer = Omit<Extract<ChatTurn, { role: "assistant" }>, "id">;
const PROVIDER = {
  anthropic: "#d97757",
  openai: "var(--ui-teal, #13b3a0)",
  google: "var(--ui-blue, #0190fe)",
};

export const overviewAnswer: Answer = {
  role: "assistant",
  text: "September processing cost $20.3K, up 18% from $17.2K in August. The increase came from digitizing the plan collection, where difficult scans went through a second extraction pass.",
  kpis: [
    { label: "September spend", value: "$20.3K", change: 18, since: "August", goodWhenDown: true },
    { label: "August spend", value: "$17.2K" },
    { label: "Digitization spend", value: "$9.18K" },
  ],
  chart: {
    kind: "split",
    title: "September",
    previous: 17_200,
    since: "August",
    groups: [
      {
        name: "Anthropic",
        logo: <ClaudeLogo />,
        color: PROVIDER.anthropic,
        parts: [
          { name: "Claude Opus", value: 5_400 },
          { name: "Claude Sonnet", value: 2_850 },
          { name: "Claude Haiku", value: 630 },
        ],
      },
      {
        name: "OpenAI",
        logo: <OpenAILogo />,
        color: PROVIDER.openai,
        parts: [
          { name: "GPT standard", value: 4_900 },
          { name: "GPT mini", value: 1_840 },
        ],
      },
      {
        name: "Google",
        logo: <GeminiLogo />,
        color: PROVIDER.google,
        parts: [
          { name: "Gemini Pro", value: 3_180 },
          { name: "Gemini Flash", value: 1_500 },
        ],
      },
    ],
  },
  caption: "September processing spend by provider and model",
  sources: ["Usage ledger", "Digitization queue"],
  next: ["Where can we save?", "Show the trend", "Which team spends most?"],
};

export const trendAnswer: Answer = {
  role: "assistant",
  text: "The third week was the most expensive at $6.8K. Digitization reran a batch of low-contrast plans that week. Spend fell to $5K after the batch cleared.",
  kpis: [
    { label: "Weekly average", value: "$5.08K", change: 18, since: "August", goodWhenDown: true },
    { label: "Highest week", value: "$6.8K" },
    { label: "Final week", value: "$5K" },
  ],
  chart: {
    kind: "trend",
    labels: ["Week 1", "Week 2", "Week 3", "Week 4"],
    current: [3.6, 4.9, 6.8, 5.0],
    previous: [3.8, 4.1, 4.2, 5.1],
    mark: { at: 2, text: "Second extraction pass" },
  },
  caption: "Weekly September processing spend compared with August",
  sources: ["Usage ledger"],
  next: ["Where can we save?", "Which team spends most?"],
};

export const planAnswer: Answer = {
  role: "assistant",
  text: "The starting plan reduces the modeled bill by about a fifth. Keep the thorough retry for difficult scans and adjust lower-risk work first.",
  chart: {
    kind: "plan",
    now: 20_300,
    months: ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar"],
    growth: 0.035,
    levers: [
      {
        id: "route",
        label: "Use a smaller model for clean scans",
        detail: "Keep the current extraction model for low-contrast plans",
        kind: "range",
        base: 6_800,
        save: 0.6,
        value: 45,
      },
      {
        id: "cache",
        label: "Reuse the cataloging instructions",
        detail: "Keep the shared language and catalog rules across a batch",
        kind: "range",
        base: 4_100,
        save: 0.8,
        max: 80,
        value: 50,
      },
      {
        id: "batch",
        label: "Batch overnight format checks",
        detail: "Run the format checks together before the next shift",
        kind: "switch",
        base: 1_500,
        save: 0.5,
        value: 1,
      },
    ],
  },
  caption: "Projected monthly processing spend with the selected rules",
  sources: ["Usage ledger"],
  next: ["Show the trend", "Which team spends most?"],
};

export const teamAnswer: Answer = {
  role: "assistant",
  text: "Digitization accounts for $9.18K, almost half of September spend. Cataloging follows at $5.27K, then Intake at $4.05K and Preservation at $1.8K.",
  chart: {
    kind: "split",
    title: "September",
    groups: [
      {
        name: "Digitization",
        parts: [
          { name: "Claude Opus", value: 4_100 },
          { name: "GPT standard", value: 3_100 },
          { name: "Gemini Pro", value: 1_980 },
        ],
      },
      {
        name: "Cataloging",
        parts: [
          { name: "Claude Opus", value: 1_300 },
          { name: "Claude Sonnet", value: 1_800 },
          { name: "Claude Haiku", value: 230 },
          { name: "GPT mini", value: 1_040 },
          { name: "Gemini Flash", value: 900 },
        ],
      },
      {
        name: "Intake",
        parts: [
          { name: "Claude Sonnet", value: 1_050 },
          { name: "Claude Haiku", value: 400 },
          { name: "GPT standard", value: 1_800 },
          { name: "GPT mini", value: 800 },
        ],
      },
      {
        name: "Preservation",
        parts: [
          { name: "Gemini Pro", value: 1_200 },
          { name: "Gemini Flash", value: 600 },
        ],
      },
    ],
  },
  caption: "September processing spend by team and model",
  sources: ["Usage ledger"],
  next: ["Where can we save?"],
};

export const rulesAnswer: Answer = {
  role: "assistant",
  text: "Three draft rules are ready to review: route clean scans to a smaller model, reuse cataloging instructions, and batch format checks overnight.",
  sources: ["Draft rules"],
  next: ["Show the trend"],
};

export const sampleTurns: ChatTurn[] = [
  { id: "u1", role: "user", text: FIRST },
  { id: "a1", ...overviewAnswer },
];

export const sampleReplies: Record<string, Answer> = {
  "Where can we save?": planAnswer,
  "Show the trend": trendAnswer,
  "Which team spends most?": teamAnswer,
  "Turn the plan into rules": rulesAnswer,
};

const usd = (k: number) =>
  k === 0
    ? "$0"
    : k >= 1e6
      ? `$${+(k / 1e6).toFixed(2)}B`
      : k >= 1000
        ? `$${+(k / 1000).toFixed(2)}M`
        : k < 1
          ? `$${Math.round(k * 1000)}`
          : `$${+k.toFixed(k < 100 ? 1 : 0)}K`;
const pctText = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(1)}%`;

function AgentMark({ busy }: { busy?: boolean }) {
  return (
    <span
      className={"ui-spc-mark grid flex-none gap-[1.5px] w-4 h-4"}
      data-busy={busy || undefined}
      aria-hidden="true"
    >
      {CELLS.map((on, i) => (
        <i key={i} data-on={on ? "" : undefined} style={{ animationDelay: `${WAVE[i]}ms` }} />
      ))}
    </span>
  );
}

const BLUE = "var(--spc-blue)";
const GREEN = "var(--spc-good)";
const REGION_COLORS = [
  "var(--ui-blue, #0190fe)",
  "var(--ui-purple, #a651f0)",
  "var(--ui-teal, #13b3a0)",
  "var(--ui-amber, #e8b000)",
  "var(--ui-pink, #ee3e9e)",
];

const seriesOf = (c: LineChart | ForecastChart): TrendSeries[] =>
  c.kind === "trend"
    ? [
        { label: "Now", values: c.current, color: BLUE },
        { label: "Before", values: c.previous, previous: true },
      ]
    : [
        {
          label: "Spend",
          values: [...c.actual, ...c.forecast.slice(1).map(() => null)],
          color: BLUE,
        },
        {
          label: "Forecast",
          values: [...c.actual.slice(0, -1).map(() => null), ...c.forecast],
          color: BLUE,
          previous: true,
        },
        ...(c.target !== undefined
          ? [
              {
                label: "Target",
                values: c.labels.map(() => c.target as number),
                color: GREEN,
                previous: true,
              },
            ]
          : []),
      ];

function ChartView({
  chart,
  caption,
  onAsk,
}: {
  chart: SpendChart;
  caption?: string;
  onAsk: (q: string, f?: ChartFocus, quote?: string) => void;
}) {
  if (chart.kind === "plan") return <PlanView chart={chart} caption={caption} onAsk={onAsk} />;
  if (chart.kind === "split")
    return (
      <div className={"ui-spc-usage-wrap grid gap-2"}>
        <Askable chart={chart} onAsk={onAsk}>
          <ModelUsage
            className="ui-spc-usage"
            title={chart.title}
            previous={chart.previous !== undefined ? { cost: chart.previous } : undefined}
            since={chart.since}
            metrics={["cost"]}
            companies={chart.groups.map((g, i) => ({
              id: g.name,
              name: g.name,
              logo: g.logo,
              color: g.color ?? REGION_COLORS[i % REGION_COLORS.length],
              models: g.parts.map((p) => ({ id: p.name, name: p.name, usage: { cost: p.value } })),
            }))}
          />
        </Askable>
        <p className={"ui-spc-hint m-0 text-[12px]"}>
          <span className="ui-spc-hint__mouse">Click</span>
          <span className={"ui-spc-hint__touch hidden"}>Tap</span> a bar to ask about it
        </p>
      </div>
    );
  return <LineView chart={chart} caption={caption} onAsk={onAsk} />;
}

function LineView({
  chart,
  caption,
  onAsk,
}: {
  chart: LineChart | ForecastChart;
  caption?: string;
  onAsk: (q: string, f?: ChartFocus) => void;
}) {
  const [active, setActive] = useState<number | null>(null);
  const series = seriesOf(chart);
  return (
    <figure className={"ui-spc-figure grid gap-2.5 m-0 rounded-[14px]"}>
      <figcaption
        className={"ui-spc-figure__head flex flex-wrap items-center justify-between text-[12.5px]"}
      >
        <span>{caption}</span>
        <span className={"ui-spc-legend flex flex-wrap gap-3 text-[12px]"}>
          {series.map((s) => (
            <span key={s.label}>
              <i
                style={{ background: s.color ?? "var(--spc-gray)" }}
                data-dashed={s.previous || undefined}
              />
              {s.label}
            </span>
          ))}
        </span>
      </figcaption>
      <Askable chart={chart} onAsk={onAsk} active={active}>
        <TrendChart
          onIndexChange={setActive}
          labels={chart.labels}
          series={series}
          variant={chart.kind === "trend" ? "area" : "line"}
          format={usd}
          height={190}
          zero={false}
          defaultIndex={chart.kind === "trend" ? chart.mark?.at : chart.actual.length - 1}
          label={caption ?? "Spend"}
        />
      </Askable>
      <p className={"ui-spc-hint m-0 text-[12px]"}>
        <span className="ui-spc-hint__mouse">Drag across</span>
        <span className={"ui-spc-hint__touch hidden"}>Slide a finger across</span> the chart to ask
        about those {chart.kind === "trend" ? "weeks" : "months"}
        <span className={"ui-spc-hint__keys hidden"}>
          {" "}
          – or press Enter, move with ← →, then Enter again
        </span>
      </p>
    </figure>
  );
}

const saving = (l: Lever, v: number) =>
  l.kind === "switch" ? (v ? l.base * l.save : 0) : l.base * l.save * (v / 100);

function PlanView({
  chart,
  caption,
  onAsk,
}: {
  chart: PlanChart;
  caption?: string;
  onAsk: (q: string, f?: ChartFocus, quote?: string) => void;
}) {
  const [values, setValues] = useState(
    () => Object.fromEntries(chart.levers.map((l) => [l.id, l.value])) as Record<string, number>,
  );
  const id = useId();
  const saved = chart.levers.reduce((a, l) => a + saving(l, values[l.id] ?? 0), 0);
  const planned = chart.now - saved;
  const path = chart.months.map(
    (_, i) => +((chart.now * (1 + chart.growth) ** (i + 1)) / 1000).toFixed(1),
  );
  const withPlan = path.map((v) => +(v * (planned / chart.now)).toFixed(1));
  const share = Math.round((saved / chart.now) * 100);
  const set = (k: string, v: number) => setValues((x) => ({ ...x, [k]: v }));
  const summary = chart.levers
    .filter((l) => values[l.id])
    .map((l) => (l.kind === "switch" ? l.label : `${l.label} ${values[l.id]}%`))
    .join(" · ");
  return (
    <div className={"ui-spc-plan grid gap-3 min-w-0"}>
      <div className={"ui-spc-kpis grid gap-2.5"}>
        <div className={"ui-spc-kpi grid gap-0.5 min-w-0 rounded-[12px]"}>
          <span className={"ui-spc-kpi__label text-[12px] leading-4"}>Now</span>
          <span
            className={
              "ui-spc-kpi__value overflow-hidden text-[20px] font-medium leading-7 [color:var(--ui-shell-ink)] whitespace-nowrap text-ellipsis tabular-nums"
            }
          >
            {usd(chart.now / 1000)}
          </span>
          <span className={"ui-spc-kpi__note text-[12px] leading-4"}>a month</span>
        </div>
        <div className={"ui-spc-kpi grid gap-0.5 min-w-0 rounded-[12px]"}>
          <span className={"ui-spc-kpi__label text-[12px] leading-4"}>With the plan</span>
          <span
            className={
              "ui-spc-kpi__value overflow-hidden text-[20px] font-medium leading-7 [color:var(--ui-shell-ink)] whitespace-nowrap text-ellipsis tabular-nums ui-spc-roll [animation:ui-spc-roll_260ms_var(--spc-out)_both]"
            }
            key={Math.round(planned / 100)}
          >
            {usd(planned / 1000)}
          </span>
          <span className={"ui-spc-kpi__note text-[12px] leading-4"}>a month</span>
        </div>
        <div className={"ui-spc-kpi grid gap-0.5 min-w-0 rounded-[12px]"}>
          <span className={"ui-spc-kpi__label text-[12px] leading-4"}>You save</span>
          <span
            className={
              "ui-spc-kpi__value overflow-hidden text-[20px] font-medium leading-7 [color:var(--ui-shell-ink)] whitespace-nowrap text-ellipsis tabular-nums ui-spc-roll [animation:ui-spc-roll_260ms_var(--spc-out)_both]"
            }
            key={`s${Math.round(saved / 100)}`}
          >
            {usd(saved / 1000)}
          </span>
          <span className={"ui-spc-kpi__change text-[12px] leading-4 tabular-nums"} data-good="">
            −{share}% a month
          </span>
        </div>
      </div>

      <div className={"ui-spc-levers grid rounded-[14px]"} role="group" aria-label="What to change">
        {chart.levers.map((l) => {
          const v = values[l.id] ?? 0;
          const max = l.max ?? 100;
          const s = saving(l, v);
          return (
            <div
              key={l.id}
              className={"ui-spc-lever grid items-center"}
              data-on={(l.kind === "switch" ? v : v > 0) || undefined}
            >
              <div className={"ui-spc-lever__text grid min-w-0"}>
                <label
                  className={"ui-spc-lever__label text-[13.5px] font-medium leading-5"}
                  htmlFor={`${id}-${l.id}`}
                >
                  {l.label}
                </label>
                <span className={"ui-spc-lever__detail text-[12.5px] leading-[18px]"}>
                  {l.detail}
                </span>
              </div>
              <span
                className={"ui-spc-lever__save text-[13px] font-medium tabular-nums"}
                aria-live="off"
              >
                {s > 0 ? `−${usd(s / 1000)}` : "—"}
              </span>
              {l.kind === "switch" ? (
                <Switch
                  id={`${id}-${l.id}`}
                  size="sm"
                  checked={!!v}
                  aria-label={l.label}
                  className="flex-none"
                  onChange={(event) => set(l.id, event.currentTarget.checked ? 1 : 0)}
                />
              ) : (
                <span className={"ui-spc-range-wrap flex items-center gap-3"}>
                  <input
                    id={`${id}-${l.id}`}
                    className={
                      "ui-spc-range flex-1 min-w-0 h-5 m-0 bg-transparent cursor-pointer appearance-none"
                    }
                    type="range"
                    min={0}
                    max={max}
                    step={5}
                    value={v}
                    aria-valuetext={`${v}% – saves ${usd(s / 1000)} a month`}
                    style={{ "--p": `${(v / max) * 100}%` } as CSSProperties}
                    onChange={(e) => set(l.id, Number(e.currentTarget.value))}
                  />
                  <span
                    className={
                      "ui-spc-range-value flex-none w-9 text-[12.5px] text-right tabular-nums"
                    }
                  >
                    {v}%
                  </span>
                </span>
              )}
            </div>
          );
        })}
      </div>

      <figure className={"ui-spc-figure grid gap-2.5 m-0 rounded-[14px]"}>
        <figcaption
          className={
            "ui-spc-figure__head flex flex-wrap items-center justify-between text-[12.5px]"
          }
        >
          <span>{caption}</span>
          <span className={"ui-spc-legend flex flex-wrap gap-3 text-[12px]"}>
            <span>
              <i style={{ background: "var(--spc-gray)" }} data-dashed="" />
              Today's path
            </span>
            <span>
              <i style={{ background: BLUE }} />
              With the plan
            </span>
          </span>
        </figcaption>
        <TrendChart
          labels={chart.months}
          series={[
            { label: "With the plan", values: withPlan, color: BLUE },
            { label: "Today's path", values: path, previous: true },
          ]}
          variant="area"
          format={usd}
          height={170}
          label={caption ?? "Forecast"}
        />
      </figure>

      <div className={"ui-spc-plan__foot flex flex-wrap items-center justify-between"}>
        <span className={"ui-spc-plan__sum text-[13px] tabular-nums"}>
          Over {chart.months.length} months: <b>{usd(withPlan.reduce((a, b) => a + b, 0))}</b>{" "}
          instead of {usd(path.reduce((a, b) => a + b, 0))}
        </span>
        <button
          type="button"
          className={"ui-spc-apply h-[30px] rounded-[9px] text-[13px] font-medium"}
          onClick={() => onAsk("Turn the plan into rules", undefined, summary || "No changes")}
        >
          Turn into rules
        </button>
      </div>
    </div>
  );
}

const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : 0);
const lineLabels = (c: LineChart | ForecastChart) => c.labels;

function describe(
  chart: AskableChart,
  from: number,
  to: number,
): { label: string; detail: string } {
  if (chart.kind === "split") {
    const g = chart.groups[from];
    const total = sum(chart.groups.map((x) => sum(x.parts.map((p) => p.value))));
    const v = sum(g.parts.map((p) => p.value));
    return {
      label: g.name,
      detail: `${usd(v / 1000)} · ${Math.round((v / total) * 100)}% of spend`,
    };
  }
  const labels = lineLabels(chart);
  const label = from === to ? labels[from] : `${labels[from]} – ${labels[to]}`;
  if (chart.kind === "trend") {
    const cur = sum(chart.current.slice(from, to + 1));
    const prev = sum(chart.previous.slice(from, to + 1));
    return { label, detail: `${usd(cur)} · ${pctText(pct(cur, prev))} on the weeks before` };
  }
  const values = [...chart.actual, ...chart.forecast.slice(1)];
  return {
    label,
    detail: `${usd(sum(values.slice(from, to + 1)))}${to >= chart.actual.length ? " · partly forecast" : ""}`,
  };
}

export function answerAbout(
  _question: string,
  f: ChartFocus,
): Omit<Extract<ChatTurn, { role: "assistant" }>, "id"> {
  const c = f.chart;
  if (c.kind === "split") {
    const g = c.groups[f.from];
    const v = sum(g.parts.map((p) => p.value));
    const parts = [...g.parts].sort((a, b) => b.value - a.value);
    return {
      role: "assistant",
      text: `${g.name} cost ${usd(v / 1000)} in ${c.title}. ${parts[0].name} is most of it with ${Math.round((parts[0].value / v) * 100)}%${parts.length > 1 ? ` – ${parts[parts.length - 1].name} is only ${usd(parts[parts.length - 1].value / 1000)}` : ""}.`,
      kpis: parts.map((p) => ({ label: p.name, value: usd(p.value / 1000) })),
      chart: {
        kind: "split",
        title: `${g.name} · ${c.title}`,
        groups: parts.map((p) => ({
          name: p.name,
          color: g.color,
          parts: [{ name: p.name, value: p.value }],
        })),
      },
      caption: `${g.name} by model`,
      sources: ["Usage API"],
      next: ["Where can we save?"],
    };
  }
  if (c.kind === "trend") {
    const cur = c.current.slice(f.from, f.to + 1);
    const prev = c.previous.slice(f.from, f.to + 1);
    const spike = c.mark && c.mark.at >= f.from && c.mark.at <= f.to;
    const change = pct(sum(cur), sum(prev));
    return {
      role: "assistant",
      text: `${f.label} cost ${usd(sum(cur))} – ${pctText(change)} on the weeks before.${spike ? ` Most of the gap is the eval run in ${c.labels[c.mark!.at]}, which ran the full suite on Opus twice – ${usd(c.current[c.mark!.at] - c.previous[c.mark!.at])} more than a usual week.` : " Growth here is steady – no single week stands out."}`,
      kpis: [
        { label: "Now", value: usd(sum(cur)) },
        { label: "Before", value: usd(sum(prev)) },
        { label: "Change", value: pctText(change) },
      ],
      chart:
        cur.length > 1
          ? {
              kind: "trend",
              labels: c.labels.slice(f.from, f.to + 1),
              current: cur,
              previous: prev,
            }
          : undefined,
      caption: `Weekly AI spend · ${f.label}`,
      sources: ["Usage API"],
      next: ["Where can we save?", "Which team spends most?"],
    };
  }
  const values = [...c.actual, ...c.forecast.slice(1)].slice(f.from, f.to + 1);
  const ahead = f.to >= c.actual.length;
  return {
    role: "assistant",
    text: `${f.label} adds up to ${usd(sum(values))}${ahead ? ", most of it still forecast – the closer to December, the wider the range" : ""}. ${c.target !== undefined ? `That's ${values.filter((v) => v >= c.target!).length} of ${values.length} months at or above the ${usd(c.target)} monthly target.` : ""}`,
    kpis: [
      { label: "Total", value: usd(sum(values)) },
      { label: "Per month", value: usd(sum(values) / values.length) },
    ],
    sources: ["Usage API", "Forecast model"],
    next: ["What if churn doubles?"],
  };
}

function Askable({
  chart,
  children,
  onAsk,
  active = null,
}: {
  chart: AskableChart;
  children: ReactNode;
  onAsk: (question: string, focus: ChartFocus) => void;
  active?: number | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const drag = useRef<{ start: number; plot: DOMRect } | null>(null);
  const [pick, setPick] = useState<{
    from: number;
    to: number;
    rect: { left: number; top: number; width: number; height: number };
    done: boolean;
  } | null>(null);
  const [q, setQ] = useState("");

  const anchor = useRef<number | null>(null);
  const close = (back = false) => {
    setPick(null);
    setQ("");
    anchor.current = null;

    if (back)
      box.current
        ?.querySelector<HTMLElement>("[data-slot='model-usage-col'][data-on], [tabindex='0']")
        ?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!pick?.done) return;
    const away = (e: PointerEvent) => !box.current?.contains(getEventTarget(e) as Node) && close();
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [pick?.done]);
  useEffect(() => {
    if (pick?.done) field.current?.focus({ preventScroll: true });
  }, [pick?.done]);

  const n = chart.kind === "split" ? chart.groups.length : chart.labels.length;

  const band = (from: number, to: number, plot: DOMRect) => {
    const b = box.current!.getBoundingClientRect();
    const step = plot.width / Math.max(1, n - 1);
    const l = Math.max(plot.left, plot.left + from * step - step / 2);
    const r = Math.min(plot.right, plot.left + to * step + step / 2);
    return {
      left: l - b.left,
      top: plot.top - b.top,
      width: Math.max(4, r - l),
      height: plot.height,
    };
  };
  const plotRect = () =>
    box.current?.querySelector('[data-slot="trend-chart-plot"]')?.getBoundingClientRect();

  useEffect(() => {
    const a = anchor.current;
    const plot = plotRect();
    if (a === null || active === null || !plot || pick?.done) return;
    const from = Math.min(a, active);
    const to = Math.max(a, active);
    setPick({ from, to, rect: band(from, to, plot), done: false });
  }, [active]);
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (chart.kind === "split" || (getEventTarget(e.nativeEvent) as Element).closest(".ui-spc-ask"))
      return;
    if (e.key === "Escape" && pick) {
      e.preventDefault();
      e.stopPropagation();
      return close(true);
    }
    if (e.key !== "Enter" || active === null) return;
    const plot = plotRect();
    if (!plot) return;
    e.preventDefault();
    if (anchor.current === null) {
      anchor.current = active;
      setPick({ from: active, to: active, rect: band(active, active, plot), done: false });
    } else setPick((p) => (p ? { ...p, done: true } : p));
  };
  const indexAt = (x: number, plot: DOMRect) =>
    Math.max(0, Math.min(n - 1, Math.round(((x - plot.left) / Math.max(1, plot.width)) * (n - 1))));

  const cancelDrag = () => {
    if (!drag.current) return;
    drag.current = null;
    setPick(null);
  };

  const lineHandlers =
    chart.kind === "split"
      ? {}
      : {
          onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
            const plotEl = (getEventTarget(e.nativeEvent) as Element).closest(
              '[data-slot="trend-chart-plot"]',
            );
            if (!plotEl || e.button !== 0) return;
            const plot = plotEl.getBoundingClientRect();
            const i = indexAt(e.clientX, plot);
            drag.current = { start: i, plot };
            anchor.current = null;
            e.currentTarget.setPointerCapture(e.pointerId);
            setPick({ from: i, to: i, rect: band(i, i, plot), done: false });
            e.preventDefault();
          },
          onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
            const d = drag.current;
            if (!d) return;
            const i = indexAt(e.clientX, d.plot);
            const from = Math.min(d.start, i);
            const to = Math.max(d.start, i);
            setPick({ from, to, rect: band(from, to, d.plot), done: false });
          },
          onLostPointerCapture: cancelDrag,
          onPointerCancel: cancelDrag,
          onPointerUp: () => {
            if (!drag.current) return;
            drag.current = null;
            setPick((p) => (p ? { ...p, done: true } : p));
          },
        };

  const onClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (chart.kind !== "split") return;
    const col = (getEventTarget(e.nativeEvent) as Element).closest('[data-slot="model-usage-col"]');
    if (!col || !box.current) return;
    const cols = [...box.current.querySelectorAll('[data-slot="model-usage-col"]')];
    const i = cols.indexOf(col);
    const stack = col.querySelector('[data-slot="model-usage-stack"]') ?? col;
    const r = stack.getBoundingClientRect();
    const b = box.current.getBoundingClientRect();
    setPick({
      from: i,
      to: i,
      rect: {
        left: r.left - b.left - 6,
        top: r.top - b.top - 6,
        width: r.width + 12,
        height: r.height + 12,
      },
      done: true,
    });
  };

  const what = pick ? describe(chart, pick.from, pick.to) : null;
  const send = (text: string) => {
    if (!pick || !what) return;
    onAsk(text.trim(), {
      chart,
      from: pick.from,
      to: pick.to,
      label: what.label,
      detail: what.detail,
    });
    close();
  };
  const bw = box.current?.clientWidth ?? 0;
  const center = pick ? pick.rect.left + pick.rect.width / 2 : 0;

  return (
    <div
      ref={box}
      className={"ui-spc-askable relative"}
      data-kind={chart.kind}
      data-dragging={(pick && !pick.done) || undefined}
      onClick={onClick}
      onKeyDown={onKeyDown}
      {...lineHandlers}
    >
      {children}
      {pick && (
        <span
          className={"ui-spc-pick absolute z-1 pointer-events-none"}
          data-bar={chart.kind === "split" || undefined}
          style={{
            left: pick.rect.left,
            top: pick.rect.top,
            width: pick.rect.width,
            height: pick.rect.height,
          }}
          aria-hidden="true"
        />
      )}
      {pick?.done && what && (
        <div
          className={
            "ui-spc-ask absolute z-5 grid w-[280px] py-0 px-3.5 rounded-[12px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_0.5px_var(--spc-edge),_0_12px_32px_-10px_rgba(0,_0,_0,_0.25)] [transform:translate(-50%,_calc(-100%_-_10px))] cursor-auto select-text [animation:ui-spc-ask-in_200ms_var(--spc-out)_both]"
          }
          role="dialog"
          aria-label={`Ask about ${what.label}`}
          style={{ left: Math.max(150, Math.min(bw - 150, center)), top: pick.rect.top }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) =>
            e.key === "Escape" && (e.preventDefault(), e.stopPropagation(), close(true))
          }
        >
          <form
            className={"ui-spc-ask__field flex items-center h-11"}
            onSubmit={(e) => {
              e.preventDefault();
              if (q.trim()) send(q);
            }}
          >
            <input
              ref={field}
              value={q}
              placeholder={`Ask about ${what.label}…`}
              aria-label={`Ask about ${what.label} – ${what.detail}`}
              dir="auto"
              enterKeyHint="send"
              onChange={(e) => setQ(e.currentTarget.value)}
            />
          </form>
        </div>
      )}
    </div>
  );
}

function Answer({
  turn,
  live,
  onAsk,
  onCopy,
}: {
  turn: Extract<ChatTurn, { role: "assistant" }>;
  live: boolean;
  onAsk: (q: string, focus?: ChartFocus, quote?: string) => void;
  onCopy: (t: string) => void;
}) {
  const words = turn.text.split(" ");
  const [shown, setShown] = useState(live && !reduced() ? 0 : words.length);
  useEffect(() => {
    if (shown >= words.length) return;
    const t = window.setTimeout(() => setShown((n) => n + 1), 28);
    return () => window.clearTimeout(t);
  }, [shown, words.length]);
  const done = shown >= words.length;
  return (
    <article className={"ui-spc-answer flex gap-3 min-w-0"} aria-busy={!done || undefined}>
      <AgentMark busy={!done} />
      <div className={"ui-spc-answer__body grid flex-1 gap-4 min-w-0"}>
        <p className={"ui-spc-text m-0 text-[14px] leading-[22px] wrap-anywhere"}>
          {words.slice(0, shown).join(" ")}
          {!done && (
            <span
              className={"ui-spc-caret inline-block w-[7px] h-3.5 ml-0.5 rounded-[2px]"}
              aria-hidden="true"
            />
          )}
        </p>
        {done && (
          <div className={"ui-spc-out grid gap-4 min-w-0"}>
            {turn.kpis && (
              <div className={"ui-spc-kpis grid gap-2.5"}>
                {turn.kpis.map((k, i) => (
                  <div
                    key={k.label}
                    className={"ui-spc-kpi grid gap-0.5 min-w-0 rounded-[12px]"}
                    style={{ animationDelay: `${i * 70}ms` } as CSSProperties}
                  >
                    <span className={"ui-spc-kpi__label text-[12px] leading-4"}>{k.label}</span>
                    <span
                      className={
                        "ui-spc-kpi__value overflow-hidden text-[20px] font-medium leading-7 [color:var(--ui-shell-ink)] whitespace-nowrap text-ellipsis tabular-nums"
                      }
                      title={k.value}
                    >
                      {k.value}
                    </span>
                    {k.change !== undefined && (
                      <span
                        className={"ui-spc-kpi__change text-[12px] leading-4 tabular-nums"}
                        data-good={(k.goodWhenDown ? k.change < 0 : k.change > 0) || undefined}
                      >
                        {pctText(k.change)} vs. {k.since ?? "before"}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
            {turn.chart && <ChartView chart={turn.chart} caption={turn.caption} onAsk={onAsk} />}
            <div className={"ui-spc-foot flex flex-wrap items-center justify-between gap-2"}>
              {turn.sources && (
                <span className={"ui-spc-sources flex flex-wrap items-center gap-1.5 text-[12px]"}>
                  From
                  {turn.sources.map((s) => (
                    <span key={s} className={"ui-spc-source rounded-[6px] text-[12px] leading-5"}>
                      {s}
                    </span>
                  ))}
                </span>
              )}
              <span className={"ui-spc-acts flex gap-0.5 ml-auto"}>
                <button
                  type="button"
                  className={"ui-spc-icon relative grid place-items-center w-7 h-7 rounded-[7px]"}
                  aria-label="Copy answer"
                  data-tip="Copy"
                  onClick={() => onCopy(turn.text)}
                >
                  <Icon icon={Copy01Icon} size={14} />
                </button>
                {turn.chart && (
                  <button
                    type="button"
                    className={"ui-spc-icon relative grid place-items-center w-7 h-7 rounded-[7px]"}
                    aria-label="Download chart"
                    data-tip="Download"
                  >
                    <Icon icon={Download04Icon} size={14} />
                  </button>
                )}
                <button
                  type="button"
                  className={"ui-spc-icon relative grid place-items-center w-7 h-7 rounded-[7px]"}
                  aria-label="Good answer"
                  data-tip="Good answer"
                >
                  <Icon icon={ThumbsUpIcon} size={14} />
                </button>
                <button
                  type="button"
                  className={"ui-spc-icon relative grid place-items-center w-7 h-7 rounded-[7px]"}
                  aria-label="Try again"
                  data-tip="Try again"
                >
                  <Icon icon={RefreshIcon} size={14} />
                </button>
              </span>
            </div>
            {turn.next?.length ? (
              <div className={"ui-spc-next flex flex-wrap gap-1.5"} aria-label="Ask next">
                {turn.next.map((q) => (
                  <button key={q} type="button" onClick={() => onAsk(q)}>
                    {q}
                    <Icon icon={ArrowUpRight01Icon} size={13} />
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </article>
  );
}

export type SpendInvestigationScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  turns?: ChatTurn[];

  onAsk?: (
    question: string,
    focus?: ChartFocus,
  ) =>
    | Omit<Extract<ChatTurn, { role: "assistant" }>, "id">
    | Promise<Omit<Extract<ChatTurn, { role: "assistant" }>, "id">>;

  chats?: ShellChat[];
  loading?: boolean;

  empty?: boolean;
};

export function SpendInvestigationScreen({
  turns: first = sampleTurns,
  onAsk,
  chats,
  loading,
  empty,
  ...props
}: SpendInvestigationScreenProps) {
  const [turns, setTurns] = useState<ChatTurn[]>(first);
  useEffect(() => setTurns(first), [first]);
  const [thinking, setThinking] = useState<string | null>(null);
  const [live, setLive] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const thread = useRef<HTMLDivElement>(null);
  const shown = empty ? [] : turns;

  useEffect(() => {
    const el = thread.current;
    if (!el || !live) return;
    const t = window.setInterval(
      () => el.scrollTo({ top: el.scrollHeight, behavior: reduced() ? "auto" : "smooth" }),
      400,
    );
    const stop = window.setTimeout(() => window.clearInterval(t), 5000);
    return () => (window.clearInterval(t), window.clearTimeout(stop));
  }, [live]);

  const ask = async (q: string, focus?: ChartFocus, quote?: string) => {
    const text = q.trim();
    if (!text || thinking) return;
    const uid = `u${Date.now()}`;
    setTurns((l) => [
      ...l,
      { id: uid, role: "user", text, quote: focus ? `${focus.label} · ${focus.detail}` : quote },
    ]);
    setThinking(text);
    window.setTimeout(
      () => thread.current?.scrollTo({ top: thread.current.scrollHeight, behavior: "smooth" }),
      30,
    );
    const fallback = focus
      ? answerAbout(text, focus)
      : (sampleReplies[text] ?? {
          role: "assistant" as const,
          text: "I can only answer the sample questions here – connect your usage data to ask anything.",
          next: Object.keys(sampleReplies),
        });
    const [reply] = await Promise.all([
      Promise.resolve(onAsk ? onAsk(text, focus) : fallback),
      new Promise((r) => window.setTimeout(r, reduced() ? 0 : 1400)),
    ]);
    const id = `a${Date.now()}`;
    setThinking(null);
    setLive(id);
    setTurns((l) => [...l, { id, ...reply }]);
  };
  const copy = (t: string) => {
    navigator.clipboard?.writeText(t).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <WorkspaceShellScreen
      active={empty ? undefined : TITLE}
      chats={
        chats ??
        (empty
          ? recentChats
          : [{ id: "c-spend", title: TITLE, folder: "Operations" }, ...recentChats])
      }
      sideCards={false}
      defaultCollapsed
      {...props}
    >
      <div className={"ui-spc relative flex flex-col h-full min-h-0"}>
        <h1 className={"ui-spc-sr absolute w-px h-px overflow-hidden whitespace-nowrap"}>
          {empty ? "New chat" : TITLE}
        </h1>
        <div ref={thread} className={"ui-spc-thread flex-1 min-h-0 overflow-y-auto"}>
          <div className={"ui-spc-col"}>
            {loading ? (
              <Loading label="Loading the chat" className={"ui-spc-turns flex flex-col gap-7"}>
                <div
                  className={
                    "ui-spc-user self-end max-w-[80%] m-0 [padding:9px_14px] rounded-[16px] [background:var(--ui-shell-chip)] text-[14px] leading-[21px] [color:var(--ui-shell-ink)] wrap-anywhere [animation:ui-spc-rise_320ms_var(--spc-out)_both] ui-spc-user--skel"
                  }
                >
                  <Skeleton width={220} height={10} />
                </div>
                <div className={"ui-spc-answer flex gap-3 min-w-0"}>
                  <Skeleton width={16} height={16} radius={4} />
                  <div className={"ui-spc-answer__body grid flex-1 gap-4 min-w-0"}>
                    <Skeleton width="96%" height={10} />
                    <Skeleton width="80%" height={10} />
                    <div className={"ui-spc-kpis grid gap-2.5"}>
                      {[0, 1, 2].map((i) => (
                        <Skeleton key={i} width="100%" height={84} radius={12} />
                      ))}
                    </div>
                    <Skeleton width="100%" height={268} radius={14} />
                  </div>
                </div>
              </Loading>
            ) : shown.length === 0 ? (
              <div className={"ui-spc-start grid min-h-[52vh] place-items-center"}>
                <EmptyState
                  bare
                  title="Ask about your AI spend"
                  text="Answers come with charts – where the money goes, how it grows and what to change, from your usage data."
                  action={
                    <div className={"ui-spc-next flex flex-wrap gap-1.5 ui-spc-next--start"}>
                      {[FIRST, ...Object.keys(sampleReplies).slice(0, 3)].map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() =>
                            q in sampleReplies ? ask(q) : (setTurns(sampleTurns), setLive("a1"))
                          }
                        >
                          {q}
                          <Icon icon={ArrowUpRight01Icon} size={13} />
                        </button>
                      ))}
                    </div>
                  }
                />
              </div>
            ) : (
              <div className={"ui-spc-turns flex flex-col gap-7"}>
                {shown.map((t) =>
                  t.role === "user" ? (
                    <div key={t.id} className={"ui-spc-user-wrap flex flex-col items-end gap-1"}>
                      {t.quote && (
                        <p
                          className={
                            "ui-spc-quote inline-flex items-center gap-1.5 max-w-[80%] m-0 rounded-[8px] text-[12.5px] leading-[18px]"
                          }
                          dir="auto"
                        >
                          <Icon icon={ChartLineData02Icon} size={12} />
                          {t.quote}
                        </p>
                      )}
                      <p
                        className={
                          "ui-spc-user self-end max-w-[80%] m-0 [padding:9px_14px] rounded-[16px] [background:var(--ui-shell-chip)] text-[14px] leading-[21px] [color:var(--ui-shell-ink)] wrap-anywhere [animation:ui-spc-rise_320ms_var(--spc-out)_both]"
                        }
                        dir="auto"
                      >
                        {t.text}
                      </p>
                    </div>
                  ) : (
                    <Answer key={t.id} turn={t} live={live === t.id} onAsk={ask} onCopy={copy} />
                  ),
                )}
                {thinking && (
                  <div
                    className={"ui-spc-answer flex gap-3 min-w-0 ui-spc-answer--thinking"}
                    role="status"
                  >
                    <AgentMark busy />
                    <span className={"ui-spc-thinking text-[13px]"}>Reading your usage…</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        <div className={"ui-spc-composer flex-none"}>
          <ChatComposer
            placeholder="Ask about spend, models or teams…"
            tray={false}
            sendDisabled={Boolean(thinking)}
            onSend={(text) => ask(text)}
          />
        </div>
        <span
          className={"ui-spc-sr absolute w-px h-px overflow-hidden whitespace-nowrap"}
          aria-live="polite"
        >
          {copied ? "Copied" : thinking ? "Working on it" : ""}
        </span>
      </div>
    </WorkspaceShellScreen>
  );
}
