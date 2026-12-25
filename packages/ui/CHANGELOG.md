# @voidmix/ui

## 0.7.0

### Minor Changes

- 0b73d06: Import Hugeicons from their individual `@hugeicons/core-free-icons/<IconName>` subpaths instead of the root barrel so Node ESM test runners and SSR development servers load only the icons used by imported components.

  Add a standalone `@voidmix/ui/components/secret-field` component export for masked API keys and credentials with autocomplete, autocorrect and copy shortcuts turned off, while keeping `SecretField` re-exported from `@voidmix/ui/settings-fields`.

## 0.6.1

### Patch Changes

- 437bcaa: Update Animate UI, Base UI, Hugeicons and Motion. Icons now accept both numeric SVG path lengths and React CSS styles without patching Motion's type declarations.

  Allow compatible updates to `class-variance-authority`, `clsx`, `tailwind-merge` and `tw-animate-css`. The animation stylesheet now starts at 1.5.0, so consumers can remove overrides for the deprecated 1.4.0 release.

## 0.6.0

### Minor Changes

- 6c8f868: Add opt-in field, upload, scheduling and icon entry points. Ship editable workflow sources and focused starter applications alongside the existing component and workspace APIs.

  Use a single focus indicator around the agent composer and distinguish the send action with the active theme’s accent colors.

  Use neutral focus colors in the default light and dark themes. Keep keyboard focus visible without the orange outline on buttons and select triggers.

## 0.5.0

### Minor Changes

- 55fd6e9: Customize message, queue, model and recording labels with VoidmixProvider. Composer, AgentComposer, ChatComposer and QuickChat now preserve retyped drafts during delivery, and editing a new draft clears stale retry feedback.

  Restore keyboard focus to the exact folder in RunArtifactBrowser, including IDs containing slashes. Share clocks, visibility handling, reduced motion and clipboard feedback across components.

  Separate table editing and clipboard operations, agent queue and network calculations, memory layout, review state and token flow rendering. Existing import paths and component props remain available.

## 0.4.2

### Patch Changes

- 64f76b4: Keep newly typed drafts when an earlier ChatComposer or AgentComposer delivery finishes, even if the text matches the previous message. Clear stale queue and send errors after successful retries, and use the provider's localized failure message in ChatComposer.

## 0.4.1

### Patch Changes

- b36ce48: Add a composable agent workspace, controlled composer, conversation list, response comparison and localized message controls. Markdown supports host renderers, remark plugins, deferred rendering and text-only links.

  Support pinned model selection, custom chat tools and absolute server deadlines for approvals. Offer model, secret, path, key-value and schedule editors and an unsaved changes dialog through the optional settings-fields entry.

## 0.4.0

### Minor Changes

- 3698989: Add application controls and responsive layouts with localized actions, keyboard navigation and optional integration entry points.

  Build a multi-step SchemaForm, switch between table, list, board and calendar views, edit a range of spreadsheet cells and exchange CSV data. TanStack Table supports grouping, aggregates and expandable rows.

  Stream agent responses over HTTP or WebSocket, fork conversations, recover interrupted commands and replay recorded workflow decisions. The optional Markdown, Tiptap and CodeMirror integrations load separately from the base controls.

  Get editable application templates and preview source changes through the remote registry. The source CLI supports three-way merges and a read-only MCP server.

## 0.3.0

### Minor Changes

- 9b0fcbb: Add Form and FormSubmit for native constraint checks, cross-field validation and asynchronous saves. FormField can pass a name to its child and display matching submission errors. Editing, resetting or unmounting a form cancels the pending signal and ignores stale results.
- 8f90e69: Connect FormField labels, validation and required state to TextField and Select. TextField now uses the shared control heights of 32, 40 and 48 pixels at the default root font size. Check dense forms and custom input layouts when upgrading.

  Keep pending confirmations scoped to each AlertDialog opening, preserve focus when leaving a DataTable editor, and improve keyboard navigation, narrow breadcrumbs and page size changes.

- 7cfd5a9: Add a preview slot to HeroSection for custom product content. Pass null to hide the built-in showcase, or omit the prop to keep it. The built-in tabs now support arrow keys, Home and End.
- bd6f3d9: Add an optional `@voidmix/ui/integrations/tanstack-form/extended` entry with Switch, Combobox and DatePicker bindings. Support accessible errors for Switch and Combobox, named Combobox submissions and popup focus callbacks for Combobox and DatePicker.
- cfadb40: Add optional TanStack Form bindings at `@voidmix/ui/integrations/tanstack-form` for TextField, TextArea, Select, Checkbox and a pending submit button. Select now exposes blur and open change callbacks. Existing native forms work without installing `@tanstack/react-form`.
- dcab3b6: Add an outline Button variant and an opt-in matchField prop that aligns button heights with TextField and Select. Existing button heights stay unchanged by default. Secondary buttons now use the secondary color pair. Scoped themes can customize control and panel radii at runtime.
- 9b1bd31: Add settings layouts, a responsive application shell, streaming agent runs, and optional TanStack Form array and validation helpers. The new table integration supports manual and client-side data, column controls, virtual rows, saved views and URL state. Install `@tanstack/react-table@^8.21.3` and `@tanstack/react-virtual@^3.14.34` only when importing that entry.

### Patch Changes

- 7cfd5a9: Keep the QuickChat draft when an application declines a send by returning or resolving to false. Wrap long messages and follow new replies only while the reader is near the bottom. Document editable Block and Screen downloads alongside the existing package imports.
- 8625b0d: Localize HeroSection defaults, copy feedback and preview tabs for Chinese locales. Mark the built-in metrics as demo data and preserve caller-supplied content.
- 8625b0d: Let wide actions wrap below a card title when a narrow panel would squeeze the title to a single character per line.

## 0.2.0

### Minor Changes

- ee11348: Add VoidmixProvider for workflow localization, request-aware agent decisions, and server-backed API key creation. Preserve chat drafts when sending fails and reduce rendering work on large tool-call timelines and long recap intervals.

## 0.1.4

### Patch Changes

- a279630: Update `@voidmix/themes` to `>=0.2.1 <1` so applications can use newer 0.x themes without dependency overrides. Keep dark styles inside their nearest theme scope, including utilities on portal roots.

## 0.1.3

### Patch Changes

- ae7339e: Reduce CSS for Vite consumers, support native Node ESM imports of styled modules, and fix approval shortcuts, scope selection, uploads, asynchronous replies and Shadow DOM interactions. Share timers across active components and fix strict TypeScript checks for animated icons and Motion utilities without requiring a csstype override.

## 0.1.2

### Patch Changes

- bf8ba8e: Automatically attach per-import Tailwind CSS v4 scanning when `@voidmix/ui/theme.css` is imported under the `@voidmix/ui/vite` plugin, eliminating the need for a separate `@import "@voidmix/ui/source.css"` line in Vite apps.

## 0.1.1

### Patch Changes

- 26056c1: Add the `@voidmix/ui/vite` plugin for automatic per-import Tailwind CSS v4 scanning (`@voidmix/ui/source.css` and `@voidmix/charts/source.css`), switch workspace package exports to the `"source"` export condition, and build published packages with `tsdown`.

## 0.1.0

### Minor Changes

- 81d45c1: Prepare the `0.1.0` milestone release across the Voidmix UI suite:

  - **@voidmix/ui**: Precompiled ESM `dist/*.js` + `.d.ts` (zero Vite `optimizeDeps`), `@voidmix/ui/source.css` for zero-path Tailwind CSS v4 scanning, and 12 new AI/SaaS workflow components (`ConditionBuilder`, `QuickChat`, `AgentStarter`, `WorkspaceSwitcher`, `SharePopover`, `SelectionBar`, `StageBar`, `TargetCountdown`, `ChoiceCards`, `SignaturePad`, `PlanCards`, `CustomFields`).
  - **@voidmix/ui-native**: Precompiled ESM `dist/*.js` + `.d.ts` for zero-config Metro, Expo, and Uniwind integration with full token parity to `@voidmix/ui`.
  - **@voidmix/charts**: Recharts v3 core primitives (`ChartContainer`, `ChartTooltipContent`, `ChartLegendContent`, `@voidmix/charts/recharts`), 9 ready-to-use chart components (`AreaChart`, `BarChart`, `LineChart`, `PieChart`, `RadarChart`, `RadialChart`, `FunnelChart`, `Sparkline`, `ChartCard`), precompiled ESM `dist/`, and `@voidmix/charts/source.css`.

## 0.0.3

### Patch Changes

- Ship precompiled ESM (`dist/*.js`) and TypeScript declarations (`dist/*.d.ts`) in the published package, eliminating the Vite `optimizeDeps` workaround and enabling native Node.js ESM imports.
- Export `@voidmix/ui/source.css` for zero-path Tailwind CSS v4 source scanning across single-repo and monorepo setups.
- Add 12 new AI and SaaS workflow components (`ConditionBuilder`, `QuickChat`, `AgentStarter`, `WorkspaceSwitcher`, `SharePopover`, `SelectionBar`, `StageBar`, `TargetCountdown`, `ChoiceCards`, `SignaturePad`, `PlanCards`, `CustomFields`) alongside new SaaS blocks (`IntegrationShowcase`, `IntegrationRecipes`, `ConnectionMonitor`) and Agent Board enhancements.

## 0.0.2

### Patch Changes

- 884907e: Refresh light and dark theme palette with cleaner luminous white surfaces, brighter neutral dark elevation, and vivid vermilion accents.
