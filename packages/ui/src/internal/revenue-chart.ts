import type { TrendSeries } from "../components/trend-chart";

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
  groups: { name: string; parts: { name: string; value: number }[] }[];
};
export type ForecastChart = {
  kind: "forecast";
  labels: string[];
  actual: number[];
  forecast: number[];
  target?: number;
};
export type RevenueChart = LineChart | SplitChart | ForecastChart;
export type Kpi = { label: string; value: string; change?: number };

export type ChartFocus = {
  chart: RevenueChart;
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
      chart?: RevenueChart;
      caption?: string;
      sources?: string[];
      next?: string[];
    };

// The block and screen expose mutable samples. Keep their objects independent.
export function createRevenueSamples() {
  const weeks = Array.from({ length: 13 }, (_, i) => `W${27 + i}`);

  const trendAnswer: Omit<Extract<ChatTurn, { role: "assistant" }>, "id"> = {
    role: "assistant",
    text: "Q3 closed at $1.24M – 18% more than a year ago. Growth was steady through August and jumped in the back-to-school week, then settled about 12% higher than before.",
    kpis: [
      { label: "Revenue", value: "$1.24M", change: 18.2 },
      { label: "New MRR", value: "$86K", change: 9.4 },
      { label: "Churn", value: "2.1%", change: -0.6 },
    ],
    chart: {
      kind: "trend",
      labels: weeks,
      current: [82, 86, 84, 89, 91, 94, 93, 97, 134, 104, 102, 106, 109],
      previous: [74, 75, 73, 77, 78, 79, 81, 80, 84, 86, 85, 88, 90],
      mark: { at: 8, text: "Back to school · +38%" },
    },
    caption: "Weekly revenue · Q3 2026 against Q3 2025 · back to school in W35",
    sources: ["Stripe", "HubSpot"],
    next: ["Split it by region", "Forecast Q4", "Why did week 35 jump?"],
  };
  const splitAnswer: Omit<Extract<ChatTurn, { role: "assistant" }>, "id"> = {
    role: "assistant",
    text: "Europe still brings in half, but North America grew fastest – up 31% on last quarter. Asia-Pacific is small and flat.",
    chart: {
      kind: "split",
      title: "Q3 2026",
      previous: 1_052_000,
      since: "Q2",
      groups: [
        {
          name: "Europe",
          parts: [
            { name: "Business", value: 318_000 },
            { name: "Pro", value: 196_000 },
            { name: "Starter", value: 99_000 },
          ],
        },
        {
          name: "North America",
          parts: [
            { name: "Business", value: 236_000 },
            { name: "Pro", value: 128_000 },
            { name: "Starter", value: 57_000 },
          ],
        },
        {
          name: "Asia-Pacific",
          parts: [
            { name: "Pro", value: 74_000 },
            { name: "Business", value: 52_000 },
            { name: "Starter", value: 35_000 },
          ],
        },
        {
          name: "Latin America",
          parts: [
            { name: "Pro", value: 21_000 },
            { name: "Starter", value: 14_000 },
            { name: "Business", value: 9_000 },
          ],
        },
      ],
    },
    caption: "Revenue by region, by plan",
    sources: ["Stripe"],
    next: ["Forecast Q4", "Which plans grew in North America?"],
  };
  const forecastAnswer: Omit<Extract<ChatTurn, { role: "assistant" }>, "id"> = {
    role: "assistant",
    text: "At this pace Q4 lands around $1.41M – likely between $1.33M and $1.49M. That clears the $1.35M target unless churn doubles.",
    kpis: [
      { label: "Q4 forecast", value: "$1.41M", change: 13.7 },
      { label: "Likely range", value: "$1.33–1.49M" },
      { label: "Chance to hit target", value: "78%" },
    ],
    chart: {
      kind: "forecast",
      labels: ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
      actual: [366, 399, 430],
      forecast: [430, 452, 468, 490],
      target: 450,
    },
    caption: "Monthly revenue · forecast from 18 months of history",
    sources: ["Stripe", "Forecast model"],
    next: ["What if churn doubles?", "Export as slides"],
  };
  const sampleTurns: ChatTurn[] = [
    { id: "u1", role: "user", text: "How did revenue develop last quarter?" },
    { id: "a1", ...trendAnswer },
  ];

  const sampleReplies: Record<string, Omit<Extract<ChatTurn, { role: "assistant" }>, "id">> = {
    "Split it by region": splitAnswer,
    "Forecast Q4": forecastAnswer,
  };

  return { trendAnswer, splitAnswer, forecastAnswer, sampleTurns, sampleReplies };
}

export const usd = (k: number) =>
  k === 0
    ? "$0"
    : k >= 1e6
      ? `$${+(k / 1e6).toFixed(2)}B`
      : k >= 1000
        ? `$${+(k / 1000).toFixed(2)}M`
        : `$${Math.round(k)}K`;
export const pctText = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(1)}%`;

export const seriesOf = (
  c: LineChart | ForecastChart,
  color: string,
  targetColor: string,
): TrendSeries[] =>
  c.kind === "trend"
    ? [
        { label: "This year", values: c.current, color },
        { label: "Last year", values: c.previous, previous: true },
      ]
    : [
        {
          label: "Revenue",
          values: [...c.actual, ...c.forecast.slice(1).map(() => null)],
          color,
        },
        {
          label: "Forecast",
          values: [...c.actual.slice(0, -1).map(() => null), ...c.forecast],
          color,
          previous: true,
        },
        ...(c.target !== undefined
          ? [
              {
                label: "Target",
                values: c.labels.map(() => c.target as number),
                color: targetColor,
                previous: true,
              },
            ]
          : []),
      ];

const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : 0);

export function describe(
  chart: RevenueChart,
  from: number,
  to: number,
): { label: string; detail: string } {
  if (chart.kind === "split") {
    const g = chart.groups[from];
    const total = sum(chart.groups.map((x) => sum(x.parts.map((p) => p.value))));
    const v = sum(g.parts.map((p) => p.value));
    return {
      label: g.name,
      detail: `${usd(v / 1000)} · ${Math.round((v / total) * 100)}% of revenue`,
    };
  }
  const { labels } = chart;
  const label = from === to ? labels[from] : `${labels[from]} – ${labels[to]}`;
  if (chart.kind === "trend") {
    const cur = sum(chart.current.slice(from, to + 1));
    const prev = sum(chart.previous.slice(from, to + 1));
    return { label, detail: `${usd(cur)} · ${pctText(pct(cur, prev))} on last year` };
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
      text: `${g.name} brought in ${usd(v / 1000)} in ${c.title}. ${parts[0].name} is its biggest plan with ${Math.round((parts[0].value / v) * 100)}% – ${parts[parts.length - 1].name} is still small at ${usd(parts[parts.length - 1].value / 1000)}.`,
      kpis: parts.map((p) => ({ label: p.name, value: usd(p.value / 1000) })),
      chart: {
        kind: "split",
        title: `${g.name} · ${c.title}`,
        groups: parts.map((p) => ({ name: p.name, parts: [{ name: p.name, value: p.value }] })),
      },
      caption: `${g.name} by plan`,
      sources: ["Stripe"],
      next: ["Forecast Q4"],
    };
  }
  if (c.kind === "trend") {
    const cur = c.current.slice(f.from, f.to + 1);
    const prev = c.previous.slice(f.from, f.to + 1);
    const spike = c.mark && c.mark.at >= f.from && c.mark.at <= f.to;
    const change = pct(sum(cur), sum(prev));
    return {
      role: "assistant",
      text: `${f.label} made ${usd(sum(cur))} – ${pctText(change)} on the same weeks last year.${spike ? ` Most of the gap is the back-to-school week, when the annual plans on discount sold ${pctText(pct(c.current[c.mark!.at], c.previous[c.mark!.at]))} more.` : " Growth here is steady – no single week stands out."}`,
      kpis: [
        { label: "This year", value: usd(sum(cur)) },
        { label: "Last year", value: usd(sum(prev)) },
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
      caption: `Weekly revenue · ${f.label}`,
      sources: ["Stripe"],
      next: ["Split it by region", "Forecast Q4"],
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
    sources: ["Stripe", "Forecast model"],
    next: ["What if churn doubles?"],
  };
}
