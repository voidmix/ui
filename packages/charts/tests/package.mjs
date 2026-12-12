import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dir, "../../..");
const temp = mkdtempSync(join(tmpdir(), "voidmix-charts-consumer-"));

try {
  execFileSync("node", [join(root, "scripts/pack-charts.mjs"), temp], { stdio: "inherit" });
  const { name, version } = JSON.parse(
    readFileSync(join(root, "packages/charts/package.json"), "utf8"),
  );
  const { devDependencies } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const tarball = `${name.replace(/^@/, "").replace("/", "-")}-${version}.tgz`;

  const files = execFileSync("tar", ["-tzf", tarball], { cwd: temp, encoding: "utf8" })
    .trim()
    .split("\n");

  for (const required of [
    "LICENSE",
    "README.md",
    "CHANGELOG.md",
    "dist/index.js",
    "dist/index.d.ts",
    "dist/chart.js",
    "dist/chart.d.ts",
    "dist/recharts.js",
    "dist/recharts.d.ts",
    "dist/source.css",
    "dist/components/area-chart.js",
    "dist/components/area-chart.d.ts",
    "dist/components/funnel-chart.js",
    "dist/components/sparkline.js",
    "dist/components/chart-card.js",
  ]) {
    assert.ok(files.includes(`package/${required}`), `Missing ${required} in packed tarball`);
  }

  assert.ok(
    files.every(
      (file) =>
        !file.endsWith(".tsx") &&
        !file.includes("/node_modules/") &&
        !file.endsWith("/tsconfig.json"),
    ),
    "Tarball must contain only precompiled dist files without .tsx, node_modules, or tsconfig.json",
  );

  writeFileSync(
    join(temp, "package.json"),
    JSON.stringify({
      private: true,
      type: "module",
      dependencies: {
        [name]: `file:./${tarball}`,
        react: devDependencies.react,
        "react-dom": devDependencies["react-dom"],
        tailwindcss: devDependencies.tailwindcss,
      },
    }),
  );

  execFileSync("bun", ["install", "--prefer-offline", "--ignore-scripts"], {
    cwd: temp,
    stdio: "inherit",
  });

  writeFileSync(
    join(temp, "consumer.tsx"),
    `
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import {
  AreaChart,
  BarChart,
  ChartCard,
  FunnelChart,
  LineChart,
  PieChart,
  RadarChart,
  RadialChart,
  Sparkline,
  paletteColor,
} from "@voidmix/charts";
import { ChartContainer, ChartStyle } from "@voidmix/charts/chart";
import { Area } from "@voidmix/charts/recharts";
import { AreaChart as AreaSubpath } from "@voidmix/charts/components/area-chart";

assert.equal(AreaChart, AreaSubpath);
assert.equal(paletteColor(0), "var(--chart-1)");
assert.ok(typeof ChartContainer === "function" && Boolean(Area));
assert.ok(import.meta.resolve("@voidmix/charts/source.css").endsWith("/source.css"));

const series = [
  { month: "Jan", automated: 320, reviewed: 140 },
  { month: "Feb", automated: 410, reviewed: 165 },
];

const html = renderToStaticMarkup(
  <ChartCard title="Throughput" description="Weekly">
    <ChartStyle id="pkg-test" config={{ automated: { label: "Automated", color: "var(--chart-1)" } }} />
    <AreaChart data={series} index="month" series={["automated", "reviewed"]} />
    <BarChart data={series} index="month" series={["automated"]} />
    <LineChart data={series} index="month" series={["automated"]} />
    <PieChart data={[{ name: "a", value: 10 }]} nameKey="name" dataKey="value" />
    <RadarChart data={[{ metric: "Speed", score: 90 }]} index="metric" series={["score"]} />
    <RadialChart data={[{ tier: "slo", score: 98 }]} nameKey="tier" dataKey="score" />
    <FunnelChart data={[{ stage: "visits", count: 100 }]} nameKey="stage" dataKey="count" />
    <Sparkline data={[12, 18, 15, 24]} tone="success" />
  </ChartCard>,
);
assert.match(html, /Throughput/);
assert.ok(html.includes("--color-automated: var(--chart-1)"));
`,
  );

  execFileSync("bun", ["run", "consumer.tsx"], { cwd: temp, stdio: "inherit" });

  // Verify precompiled ESM works directly in Node.js without any TS transpiler.
  execFileSync(
    "node",
    [
      "--input-type=module",
      "-e",
      `import assert from "node:assert/strict";
       import { createElement } from "react";
       import { renderToStaticMarkup } from "react-dom/server";
       import { ChartCard, Sparkline, paletteColor } from "@voidmix/charts";
       import { ChartStyle } from "@voidmix/charts/chart";
       assert.equal(paletteColor(1), "var(--chart-2)");
       assert.equal(typeof ChartStyle, "function");
       const markup = renderToStaticMarkup(createElement(ChartCard, { title: "Node ESM" }, createElement(Sparkline, { data: [1, 3, 2, 5] })));
       assert.match(markup, /Node ESM/);`,
    ],
    { cwd: temp, stdio: "inherit" },
  );

  console.log("Packed @voidmix/charts passed isolated installation, SSR, and Node ESM checks.");
} finally {
  rmSync(temp, { recursive: true, force: true });
}
