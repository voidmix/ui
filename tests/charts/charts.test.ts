import { describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  AreaChart,
  BarChart,
  CHART_PALETTE,
  ChartCard,
  ChartStyle,
  FunnelChart,
  LineChart,
  PieChart,
  RadarChart,
  RadialChart,
  Sparkline,
  cn,
  paletteColor,
} from "../../packages/charts/src";

const root = resolve(import.meta.dir, "../..");
const chartsPkgDir = join(root, "packages/charts");

const sampleSeries = [
  { month: "Jan", automated: 320, reviewed: 140 },
  { month: "Feb", automated: 410, reviewed: 165 },
];

const samplePie = [
  { model: "claude", runs: 468 },
  { model: "gpt", runs: 312 },
];

describe("@voidmix/charts", () => {
  it("cycles Voidmix semantic chart palette tokens cleanly", () => {
    expect(CHART_PALETTE).toEqual([
      "var(--chart-1)",
      "var(--chart-2)",
      "var(--chart-3)",
      "var(--chart-4)",
      "var(--chart-5)",
    ]);
    expect(paletteColor(0)).toBe("var(--chart-1)");
    expect(paletteColor(5)).toBe("var(--chart-1)");
    expect(paletteColor(7)).toBe("var(--chart-3)");
    expect(cn("p-2", "p-4")).toBe("p-4");
  });

  it("emits scoped light/dark CSS variables in ChartStyle", () => {
    const html = renderToStaticMarkup(
      createElement(ChartStyle, {
        id: "chart-test",
        config: {
          automated: { label: "Automated", color: "var(--chart-1)" },
          reviewed: {
            label: "Reviewed",
            theme: { light: "#047857", dark: "#34d399" },
          },
        },
      }),
    );

    expect(html).toContain('[data-chart="chart-test"]');
    expect(html).toContain("--color-automated: var(--chart-1);");
    expect(html).toContain("--color-reviewed: #047857;");
    expect(html).toContain('.dark [data-chart="chart-test"]');
    expect(html).toContain("--color-reviewed: #34d399;");
  });

  it("renders all 6 chart components and ChartCard safely during SSR", () => {
    const views = [
      createElement(ChartCard, {
        title: "Test Card",
        description: "Summary",
        footer: "Footer note",
        children: createElement("div", null, "Body"),
      }),
      createElement(AreaChart, {
        data: sampleSeries,
        index: "month",
        series: ["automated", "reviewed"],
      }),
      createElement(BarChart, {
        data: sampleSeries,
        index: "month",
        series: ["automated", "reviewed"],
      }),
      createElement(LineChart, {
        data: sampleSeries,
        index: "month",
        series: ["automated", "reviewed"],
      }),
      createElement(PieChart, {
        data: samplePie,
        nameKey: "model",
        dataKey: "runs",
        centerValue: "780",
      }),
      createElement(RadarChart, {
        data: [
          { metric: "Speed", v2: 90, v1: 75 },
          { metric: "Safety", v2: 95, v1: 82 },
        ],
        index: "metric",
        series: ["v2", "v1"],
      }),
      createElement(RadialChart, {
        data: [{ tier: "uptime", score: 99 }],
        nameKey: "tier",
        dataKey: "score",
        centerValue: "99%",
      }),
      createElement(FunnelChart, {
        data: [
          { stage: "Visits", count: 1000 },
          { stage: "Signed", count: 240 },
        ],
        nameKey: "stage",
        dataKey: "count",
      }),
      createElement(Sparkline, {
        data: [10, 24, 18, 36, 42],
        tone: "success",
      }),
    ];

    for (const node of views) {
      const markup = renderToStaticMarkup(node);
      expect(markup.length).toBeGreaterThan(20);
    }
  });

  it("declares valid package exports and Recharts v3 dependency", () => {
    const pkg = JSON.parse(readFileSync(join(chartsPkgDir, "package.json"), "utf8")) as {
      name: string;
      exports: Record<string, string | { source: string; types: string; default: string }>;
      dependencies: Record<string, string>;
    };
    const sourceOf = (entry: string | { source: string; types: string; default: string }) =>
      typeof entry === "string" ? entry : entry.source;
    expect(pkg.name).toBe("@voidmix/charts");
    expect(pkg.dependencies.recharts).toMatch(/^3\./);
    expect(existsSync(join(chartsPkgDir, sourceOf(pkg.exports["."]!)))).toBe(true);
    expect(existsSync(join(chartsPkgDir, sourceOf(pkg.exports["./chart"]!)))).toBe(true);
    expect(existsSync(join(chartsPkgDir, sourceOf(pkg.exports["./source.css"]!)))).toBe(true);
  });
});
