# `@voidmix/charts`

Composable Recharts v3 charting primitives and ready-to-use chart components themed with Voidmix UI semantic tokens (`--chart-1` through `--chart-5`, `--card`, `--border`, `--popover`, `--foreground`, and `--muted-foreground`).

## Included

- **Core primitives** (`@voidmix/charts/chart`): `ChartContainer`, `ChartTooltip`, `ChartTooltipContent`, `ChartLegend`, `ChartLegendContent`, `ChartStyle`, `useChart`, and `ChartConfig`.
- **Chart components** (`@voidmix/charts/components/*`):
  - `AreaChart` — smooth, linear, or stacked area charts with optional gradient fills
  - `BarChart` — grouped, stacked, and horizontal bar charts with rounded bars
  - `LineChart` — multi-series line charts with curve presets and dot controls
  - `PieChart` — pie and donut charts with optional center KPI readout
  - `RadarChart` — polar polygon/circle multi-series comparisons
  - `RadialChart` — ring/gauge radial progress bars with center stat
  - `FunnelChart` — horizontal conversion funnel with stage drop-off percentages
  - `Sparkline` — compact inline metric trendline with live hover readout
  - `ChartCard` — Voidmix surface wrapper with header, actions, and trend footer

## Installation

```bash
bun add @voidmix/charts
# or
npm install @voidmix/charts
```

Import `@voidmix/charts/source.css` in your Tailwind CSS v4 entry so tooltips, legends, and `ChartCard` utilities are scanned automatically.
