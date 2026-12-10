"use client";

import {
  AreaChart,
  BarChart,
  ChartCard,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  FunnelChart,
  LineChart,
  PieChart,
  RadarChart,
  RadialChart,
  Sparkline,
  type AreaCurveType,
  type ChartConfig,
  type LineCurveType,
} from "@voidmix/charts";
import { useState, type ReactNode } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "@voidmix/charts/recharts";

const MONTHLY_RUNS = [
  { month: "Jan", automated: 320, reviewed: 140, escalated: 38 },
  { month: "Feb", automated: 410, reviewed: 165, escalated: 32 },
  { month: "Mar", automated: 485, reviewed: 180, escalated: 29 },
  { month: "Apr", automated: 540, reviewed: 210, escalated: 24 },
  { month: "May", automated: 630, reviewed: 225, escalated: 19 },
  { month: "Jun", automated: 720, reviewed: 250, escalated: 16 },
];

const MODEL_SHARE = [
  { model: "claude", runs: 468 },
  { model: "gpt", runs: 312 },
  { model: "gemini", runs: 224 },
  { model: "local", runs: 118 },
];

const MODEL_CONFIG: ChartConfig = {
  claude: { label: "Claude Sonnet", color: "var(--chart-1)" },
  gpt: { label: "GPT-5", color: "var(--chart-2)" },
  gemini: { label: "Gemini Pro", color: "var(--chart-3)" },
  local: { label: "Local vLLM", color: "var(--chart-4)" },
};

const EVAL_RADAR = [
  { metric: "Accuracy", v2: 92, v1: 78 },
  { metric: "Latency", v2: 88, v1: 72 },
  { metric: "Safety", v2: 96, v1: 86 },
  { metric: "Cost", v2: 84, v1: 68 },
  { metric: "Tooling", v2: 91, v1: 74 },
  { metric: "Recall", v2: 89, v1: 80 },
];

const RADIAL_SLO = [
  { tier: "uptime", score: 99 },
  { tier: "checks", score: 94 },
  { tier: "cache", score: 82 },
];

const RADIAL_CONFIG: ChartConfig = {
  uptime: { label: "Edge Uptime", color: "var(--chart-1)" },
  checks: { label: "Gate Pass", color: "var(--chart-2)" },
  cache: { label: "KV Hit Rate", color: "var(--chart-3)" },
};

const pillCls = (active: boolean) =>
  `cursor-pointer rounded-md px-2 py-1 text-xs font-medium transition-colors ${
    active ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
  }`;

function AreaChartDemo() {
  const [stacked, setStacked] = useState(true);
  const [curve, setCurve] = useState<AreaCurveType>("natural");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-border bg-muted p-0.5">
          {(["natural", "monotone", "linear", "step"] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCurve(c)}
              className={pillCls(curve === c)}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="inline-flex rounded-lg border border-border bg-muted p-0.5">
          <button type="button" onClick={() => setStacked(true)} className={pillCls(stacked)}>
            Stacked
          </button>
          <button type="button" onClick={() => setStacked(false)} className={pillCls(!stacked)}>
            Overlaid
          </button>
        </div>
      </div>

      <ChartCard
        title="Workflow executions"
        description="Automated vs human-reviewed runs across the last 6 months"
        footer="Total volume grew +48.2% over Q1 while escalations dropped 57%."
      >
        <AreaChart
          data={MONTHLY_RUNS}
          index="month"
          series={["automated", "reviewed", "escalated"]}
          config={{
            automated: { label: "Automated" },
            reviewed: { label: "Reviewed" },
            escalated: { label: "Escalated" },
          }}
          stacked={stacked}
          curve={curve}
          showYAxis
        />
      </ChartCard>
    </div>
  );
}

function BarChartDemo() {
  const [mode, setMode] = useState<"grouped" | "stacked" | "vertical">("grouped");

  return (
    <div className="space-y-4">
      <div className="inline-flex rounded-lg border border-border bg-muted p-0.5">
        {(
          [
            ["grouped", "Grouped"],
            ["stacked", "Stacked"],
            ["vertical", "Horizontal"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setMode(key)}
            className={pillCls(mode === key)}
          >
            {label}
          </button>
        ))}
      </div>

      <ChartCard
        title="Monthly run breakdown"
        description="Grouped, stacked, or horizontal bars powered by Recharts"
      >
        <BarChart
          data={MONTHLY_RUNS}
          index="month"
          series={["automated", "reviewed"]}
          config={{
            automated: { label: "Automated" },
            reviewed: { label: "Reviewed" },
          }}
          stacked={mode === "stacked"}
          layout={mode === "vertical" ? "vertical" : "horizontal"}
          showYAxis={mode !== "vertical"}
        />
      </ChartCard>
    </div>
  );
}

function LineChartDemo() {
  const [curve, setCurve] = useState<LineCurveType>("monotone");
  const [showDots, setShowDots] = useState(true);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-border bg-muted p-0.5">
          {(["monotone", "linear", "step"] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCurve(c)}
              className={pillCls(curve === c)}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="inline-flex rounded-lg border border-border bg-muted p-0.5">
          <button type="button" onClick={() => setShowDots(true)} className={pillCls(showDots)}>
            Dots on
          </button>
          <button type="button" onClick={() => setShowDots(false)} className={pillCls(!showDots)}>
            Dots off
          </button>
        </div>
      </div>

      <ChartCard
        title="Automation velocity"
        description="Multi-series line comparison with tabular tooltip values"
      >
        <LineChart
          data={MONTHLY_RUNS}
          index="month"
          series={["automated", "reviewed"]}
          config={{
            automated: { label: "Automated" },
            reviewed: { label: "Reviewed" },
          }}
          curve={curve}
          showDots={showDots}
          showYAxis
        />
      </ChartCard>
    </div>
  );
}

function PieChartDemo() {
  const [variant, setVariant] = useState<"donut" | "pie">("donut");

  return (
    <div className="space-y-4">
      <div className="inline-flex rounded-lg border border-border bg-muted p-0.5">
        <button
          type="button"
          onClick={() => setVariant("donut")}
          className={pillCls(variant === "donut")}
        >
          Donut
        </button>
        <button
          type="button"
          onClick={() => setVariant("pie")}
          className={pillCls(variant === "pie")}
        >
          Pie
        </button>
      </div>

      <ChartCard
        title="Model routing share"
        description="Distribution of 1,122 production agent runs by model family"
      >
        <PieChart
          data={MODEL_SHARE}
          nameKey="model"
          dataKey="runs"
          config={MODEL_CONFIG}
          variant={variant}
          centerValue="1,122"
          centerLabel="Total runs"
        />
      </ChartCard>
    </div>
  );
}

function RadarChartDemo() {
  const [gridType, setGridType] = useState<"polygon" | "circle">("polygon");

  return (
    <div className="space-y-4">
      <div className="inline-flex rounded-lg border border-border bg-muted p-0.5">
        <button
          type="button"
          onClick={() => setGridType("polygon")}
          className={pillCls(gridType === "polygon")}
        >
          Polygon
        </button>
        <button
          type="button"
          onClick={() => setGridType("circle")}
          className={pillCls(gridType === "circle")}
        >
          Circle
        </button>
      </div>

      <ChartCard
        title="Agent evaluation benchmark"
        description="Comparing release v2 against baseline v1 across 6 dimensions"
      >
        <RadarChart
          data={EVAL_RADAR}
          index="metric"
          series={["v2", "v1"]}
          config={{
            v2: { label: "Release v2" },
            v1: { label: "Baseline v1" },
          }}
          gridType={gridType}
        />
      </ChartCard>
    </div>
  );
}

function RadialChartDemo() {
  const [gauge, setGauge] = useState(false);

  return (
    <div className="space-y-4">
      <div className="inline-flex rounded-lg border border-border bg-muted p-0.5">
        <button type="button" onClick={() => setGauge(false)} className={pillCls(!gauge)}>
          Full rings
        </button>
        <button type="button" onClick={() => setGauge(true)} className={pillCls(gauge)}>
          Semi gauge
        </button>
      </div>

      <ChartCard
        title="Reliability targets"
        description="Live SLO compliance across edge, verification gates, and KV cache"
      >
        <RadialChart
          data={RADIAL_SLO}
          nameKey="tier"
          dataKey="score"
          config={RADIAL_CONFIG}
          centerValue="94.2%"
          centerLabel="Composite SLO"
          startAngle={gauge ? 180 : 90}
          endAngle={gauge ? 0 : -270}
          valueFormatter={(v) => `${v}%`}
        />
      </ChartCard>
    </div>
  );
}

function PrimitivesDemo() {
  const config: ChartConfig = {
    automated: { label: "Automated runs", color: "var(--chart-1)" },
    reviewed: { label: "Reviewed runs", color: "var(--chart-2)" },
  };

  return (
    <ChartCard
      title="Custom composed Recharts chart"
      description="Compose any Recharts primitive directly inside ChartContainer"
    >
      <ChartContainer config={config} height={260}>
        <ComposedChart data={MONTHLY_RUNS} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
          <YAxis tickLine={false} axisLine={false} width={40} />
          <ChartTooltip content={<ChartTooltipContent indicator="dashed" />} />
          <ChartLegend content={<ChartLegendContent />} />
          <Bar
            dataKey="automated"
            fill="var(--color-automated)"
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="reviewed"
            stroke="var(--color-reviewed)"
            strokeWidth={2.5}
            dot={{ r: 3, fill: "var(--color-reviewed)", strokeWidth: 0 }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ChartContainer>
    </ChartCard>
  );
}

function GalleryDemo() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <ChartCard title="Area" description="Stacked gradient trend">
        <AreaChart
          data={MONTHLY_RUNS}
          index="month"
          series={["automated", "reviewed"]}
          config={{ automated: { label: "Automated" }, reviewed: { label: "Reviewed" } }}
          stacked
          height={210}
        />
      </ChartCard>

      <ChartCard title="Bar" description="Grouped comparison">
        <BarChart
          data={MONTHLY_RUNS}
          index="month"
          series={["automated", "reviewed"]}
          config={{ automated: { label: "Automated" }, reviewed: { label: "Reviewed" } }}
          height={210}
        />
      </ChartCard>

      <ChartCard title="Donut" description="Model share with center KPI">
        <PieChart
          data={MODEL_SHARE}
          nameKey="model"
          dataKey="runs"
          config={MODEL_CONFIG}
          centerValue="1,122"
          centerLabel="Runs"
          height={220}
        />
      </ChartCard>

      <ChartCard title="Radar" description="Multi-metric evaluation">
        <RadarChart
          data={EVAL_RADAR}
          index="metric"
          series={["v2", "v1"]}
          config={{ v2: { label: "v2" }, v1: { label: "v1" } }}
          height={220}
        />
      </ChartCard>
    </div>
  );
}

function FunnelChartDemo() {
  const data = [
    { stage: "Captured", count: 4820 },
    { stage: "Qualified", count: 2940 },
    { stage: "Proposal", count: 1580 },
    { stage: "Signed", count: 760 },
  ];

  return (
    <ChartCard
      title="Pipeline conversion funnel"
      description="Stage-by-stage dropoff across 4,820 inbound leads"
    >
      <FunnelChart data={data} nameKey="stage" dataKey="count" height={260} />
    </ChartCard>
  );
}

function SparklineDemo() {
  const tiles = [
    {
      label: "Automated runs",
      value: "1,428",
      delta: "+18.4%",
      tone: "success" as const,
      data: [22, 34, 30, 46, 52, 49, 68, 74],
    },
    {
      label: "Median latency",
      value: "412 ms",
      delta: "-12.1%",
      tone: "chart" as const,
      data: [520, 495, 510, 470, 445, 430, 418, 412],
    },
    {
      label: "Escalation rate",
      value: "2.4%",
      delta: "+0.3%",
      tone: "destructive" as const,
      data: [1.8, 2.0, 1.9, 2.1, 2.0, 2.3, 2.2, 2.4],
    },
  ];

  return (
    <div className="grid gap-3 md:grid-cols-3">
      {tiles.map((tile) => (
        <div key={tile.label} className="rounded-panel border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{tile.label}</span>
            <span className="font-mono text-[11px]">{tile.delta}</span>
          </div>
          <div className="mt-1 text-xl font-semibold tracking-tight text-card-foreground tabular-nums">
            {tile.value}
          </div>
          <Sparkline data={tile.data} tone={tile.tone} height={42} className="mt-3" />
        </div>
      ))}
    </div>
  );
}

export const chartExamples: Record<string, () => ReactNode> = {
  gallery: () => <GalleryDemo />,
  "area-chart": () => <AreaChartDemo />,
  "bar-chart": () => <BarChartDemo />,
  "line-chart": () => <LineChartDemo />,
  "pie-chart": () => <PieChartDemo />,
  "radar-chart": () => <RadarChartDemo />,
  "radial-chart": () => <RadialChartDemo />,
  "funnel-chart": () => <FunnelChartDemo />,
  sparkline: () => <SparklineDemo />,
  primitives: () => <PrimitivesDemo />,
};

export type ChartPreviewId = keyof typeof chartExamples;
