# @voidmix/ui-native

## 0.1.2

### Patch Changes

- 6c8f868: Match the default light and dark focus colors to the web theme.

## 0.1.1

### Patch Changes

- ee11348: Prevent duplicate approval decisions, handle rejected callbacks and let users retry failed actions.

## 0.1.0

### Minor Changes

- 81d45c1: Prepare the `0.1.0` milestone release across the Voidmix UI suite:

  - **@voidmix/ui**: Precompiled ESM `dist/*.js` + `.d.ts` (zero Vite `optimizeDeps`), `@voidmix/ui/source.css` for zero-path Tailwind CSS v4 scanning, and 12 new AI/SaaS workflow components (`ConditionBuilder`, `QuickChat`, `AgentStarter`, `WorkspaceSwitcher`, `SharePopover`, `SelectionBar`, `StageBar`, `TargetCountdown`, `ChoiceCards`, `SignaturePad`, `PlanCards`, `CustomFields`).
  - **@voidmix/ui-native**: Precompiled ESM `dist/*.js` + `.d.ts` for zero-config Metro, Expo, and Uniwind integration with full token parity to `@voidmix/ui`.
  - **@voidmix/charts**: Recharts v3 core primitives (`ChartContainer`, `ChartTooltipContent`, `ChartLegendContent`, `@voidmix/charts/recharts`), 9 ready-to-use chart components (`AreaChart`, `BarChart`, `LineChart`, `PieChart`, `RadarChart`, `RadialChart`, `FunnelChart`, `Sparkline`, `ChartCard`), precompiled ESM `dist/`, and `@voidmix/charts/source.css`.

## 0.0.3

### Patch Changes

- Ship precompiled ESM (`dist/*.js`) and TypeScript declarations (`dist/*.d.ts`) in the published package for zero-config Metro, Expo, and Node.js ESM compatibility.

## 0.0.2

### Minor changes

- Added 10 React Native components: `ChatComposer`, `ThinkingLoader`, `ProgressTracker`, `ChangeSummary`, `SegmentedControl`, `BottomSheet`, `Avatar` (`AvatarGroup`), `EmptyState`, `Skeleton`, and `Toast`.
- Aligned `Button`, `TextField`, `Switch`, and `Checkbox` sizing with `@voidmix/ui` (`touch`: `32/36/40px`, `compact`: `24/28/32px`).

## 0.0.1

### Initial release

- Added `@voidmix/ui-native` React Native component library powered by Uniwind and Tailwind CSS v4.
- Added six-dimension Voidmix UI tokens (`colors`, `surfaces`, `tones`, `geometry`, `density`, `elevation`, `interaction`, `motion`, and `agent` recipes) with exact hex parity against `@voidmix/ui/theme.css`.
- Added Uniwind stylesheets (`@voidmix/ui-native/styles.css`, `@voidmix/ui-native/theme.css`, `@voidmix/ui-native/palettes.css`) supporting `light`, `dark`, `lagoon-light`, `lagoon-dark`, `iris-light`, and `iris-dark`.
- Added `VoidmixNativeProvider`, `useVoidmixTheme`, `useVoidmixThemeControls`, and `useHaptics`.
- Added core primitives and agent workflows: `ApprovalCard`, `Badge`, `Button`, `Card` (`CardHeader`, `CardContent`, `CardFooter`), `Checkbox`, `ListGroup`, `ListRow`, `Separator`, `Spinner`, `Switch`, `Text`, and `TextField`.
