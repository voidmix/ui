# @voidmix/charts

## 0.1.0

### Minor Changes

- 81d45c1: Prepare the `0.1.0` milestone release across the Voidmix UI suite:

  - **@voidmix/ui**: Precompiled ESM `dist/*.js` + `.d.ts` (zero Vite `optimizeDeps`), `@voidmix/ui/source.css` for zero-path Tailwind CSS v4 scanning, and 12 new AI/SaaS workflow components (`ConditionBuilder`, `QuickChat`, `AgentStarter`, `WorkspaceSwitcher`, `SharePopover`, `SelectionBar`, `StageBar`, `TargetCountdown`, `ChoiceCards`, `SignaturePad`, `PlanCards`, `CustomFields`).
  - **@voidmix/ui-native**: Precompiled ESM `dist/*.js` + `.d.ts` for zero-config Metro, Expo, and Uniwind integration with full token parity to `@voidmix/ui`.
  - **@voidmix/charts**: Recharts v3 core primitives (`ChartContainer`, `ChartTooltipContent`, `ChartLegendContent`, `@voidmix/charts/recharts`), 9 ready-to-use chart components (`AreaChart`, `BarChart`, `LineChart`, `PieChart`, `RadarChart`, `RadialChart`, `FunnelChart`, `Sparkline`, `ChartCard`), precompiled ESM `dist/`, and `@voidmix/charts/source.css`.

## 0.0.2

### Patch Changes

- First full npm release of `@voidmix/charts` built on Recharts v3 and Voidmix semantic chart tokens (`--chart-1` through `--chart-5`).
- Includes core primitives (`ChartContainer`, `ChartTooltip`, `ChartTooltipContent`, `ChartLegend`, `ChartLegendContent`, `ChartStyle`, `useChart`, `@voidmix/charts/recharts`) and 9 ready-to-use components (`AreaChart`, `BarChart`, `LineChart`, `PieChart`, `RadarChart`, `RadialChart`, `FunnelChart`, `Sparkline`, `ChartCard`).
- Ships precompiled ESM `.js`, `.d.ts` declarations, and `@voidmix/charts/source.css` for zero-path Tailwind CSS v4 scanning.
