---
"@voidmix/ui": minor
"@voidmix/ui-native": minor
"@voidmix/charts": minor
---

Prepare the `0.1.0` milestone release across the Voidmix UI suite:

- **@voidmix/ui**: Precompiled ESM `dist/*.js` + `.d.ts` (zero Vite `optimizeDeps`), `@voidmix/ui/source.css` for zero-path Tailwind CSS v4 scanning, and 12 new AI/SaaS workflow components (`ConditionBuilder`, `QuickChat`, `AgentStarter`, `WorkspaceSwitcher`, `SharePopover`, `SelectionBar`, `StageBar`, `TargetCountdown`, `ChoiceCards`, `SignaturePad`, `PlanCards`, `CustomFields`).
- **@voidmix/ui-native**: Precompiled ESM `dist/*.js` + `.d.ts` for zero-config Metro, Expo, and Uniwind integration with full token parity to `@voidmix/ui`.
- **@voidmix/charts**: Recharts v3 core primitives (`ChartContainer`, `ChartTooltipContent`, `ChartLegendContent`, `@voidmix/charts/recharts`), 9 ready-to-use chart components (`AreaChart`, `BarChart`, `LineChart`, `PieChart`, `RadarChart`, `RadialChart`, `FunnelChart`, `Sparkline`, `ChartCard`), precompiled ESM `dist/`, and `@voidmix/charts/source.css`.
