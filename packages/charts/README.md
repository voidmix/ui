# `@voidmix/charts`

Composable **Recharts v3** data visualization primitives and ready-to-use chart components themed with Voidmix UI semantic tokens (`--chart-1` through `--chart-5`, `--card`, `--border`, `--popover`, `--foreground`, and `--muted-foreground`).

Browse live interactive docs with Twoslash type tooltips at [ui.voidmix.com/docs/charts](https://ui.voidmix.com/docs/charts).

## Installation

```bash
bun add @voidmix/charts
# or
npm install @voidmix/charts
```

`recharts` (v3) and `react-is` are bundled as direct dependencies—you do not need to install `recharts` separately.

## Quick Start

Import `@voidmix/charts/source.css` in your Tailwind CSS v4 entry (paired with `@voidmix/ui/theme.css` or your own `--chart-1..5` CSS variables):

```css
@import "tailwindcss";
@import "@voidmix/ui/theme.css";
@import "@voidmix/charts/source.css";
```

```tsx
import { AreaChart, ChartCard, type ChartConfig } from "@voidmix/charts";

const data = [
  { day: "Mon", automated: 312, reviewed: 84 },
  { day: "Tue", automated: 388, reviewed: 96 },
  { day: "Wed", automated: 425, reviewed: 112 },
];

const config = {
  automated: { label: "Automated", color: "var(--chart-1)" },
  reviewed: { label: "Human reviewed", color: "var(--chart-2)" },
} satisfies ChartConfig;

export function ThroughputChart() {
  return (
    <ChartCard title="Agent throughput" description="Completed runs">
      <AreaChart
        data={data}
        index="day"
        series={["automated", "reviewed"]}
        config={config}
        height={240}
      />
    </ChartCard>
  );
}
```

## Included Exports

| Entrypoint                     | Contents                                                                                                                                                    |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@voidmix/charts`              | Full barrel export: core primitives, all 9 chart components, `CHART_PALETTE`, `paletteColor`                                                                |
| `@voidmix/charts/chart`        | Core primitives only: `ChartContainer`, `ChartTooltip`, `ChartTooltipContent`, `ChartLegend`, `ChartLegendContent`, `ChartStyle`, `useChart`, `ChartConfig` |
| `@voidmix/charts/components/*` | `area-chart`, `bar-chart`, `line-chart`, `pie-chart`, `radar-chart`, `radial-chart`, `funnel-chart`, `sparkline`, `chart-card`                              |
| `@voidmix/charts/recharts`     | Re-exported Recharts v3 primitives for custom compositions inside `<ChartContainer />`                                                                      |
| `@voidmix/charts/source.css`   | Tailwind CSS v4 `@source` directive relative to `@voidmix/charts` (no `node_modules` path needed)                                                           |

## Related Packages

- [`@voidmix/ui`](https://www.npmjs.com/package/@voidmix/ui) — React 19 Web UI components on Base UI & Tailwind CSS v4
- [`@voidmix/ui-native`](https://www.npmjs.com/package/@voidmix/ui-native) — React Native components and agent workflows on Uniwind & Tailwind CSS v4
- [`@voidmix/themes`](https://github.com/voidmix/themes) — Zero-FOUC theming and `@scope` dark variants for React

## License

[Apache-2.0](./LICENSE)
