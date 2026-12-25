<p align="center">
  <img alt="Voidmix UI — React components for agent workflows" src="https://raw.githubusercontent.com/voidmix/ui/canary/.github/assets/banner-light.png" width="100%" />
</p>

# @voidmix/ui

React 19 components, editable product pages, agent workflow blocks, motion primitives, and animated illustrations built with **Base UI**, **Tailwind CSS v4**, **Motion**, **`@voidmix/themes`**, and **`base-cmdk`**.

Browse live interactive docs at [ui.voidmix.com](https://ui.voidmix.com) or customize themes at [ui.voidmix.com/create](https://ui.voidmix.com/create).

## Start with a working example

- [React UI](https://ui.voidmix.com/docs/react) includes a [settings form](https://ui.voidmix.com/downloads/react.zip) with a themed dialog and an [editable product homepage](https://ui.voidmix.com/downloads/product-page.zip).
- [Agent UI](https://ui.voidmix.com/docs/agent) connects chat to a shared approval queue and an editable dashboard.

All three starters use this package. To adapt a [Block](https://ui.voidmix.com/docs/blocks) or [Screen](https://ui.voidmix.com/docs/screens) in an existing app, choose **Source ZIP** and follow the [import guide](https://ui.voidmix.com/docs/installation#add-editable-source).

## Editable workflows

[Browse the source library](https://ui.voidmix.com/workspace/library.html) for a single workflow, an independent starter or editable screens. [Install and upgrade](https://ui.voidmix.com/docs/workspace) using the matching CLI and registry. Keep your service, routing and access checks in your application.

Optional imports include `@voidmix/ui/fields`, `@voidmix/ui/upload`, `@voidmix/ui/schedule` and `@voidmix/ui/symbols`. Existing icon and component subpaths remain available.

Inspect approval rules with `bun voidmix.ts inspect solution/approvals --file features/decisions.ts --registry https://ui.voidmix.com/downloads/registry.json` using the [downloaded CLI](https://ui.voidmix.com/downloads/voidmix.ts). Preview `update --merge` before using `--write`.

## Requirements

- React `>= 19.0.0` and `react-dom >= 19.0.0`
- Tailwind CSS `>= 4.0.0`
- Modern ESM runtime or bundler (Vite, Next.js, TanStack Start, Node.js — ships precompiled `.js` and `.d.ts`)

## Installation

```bash
npm install @voidmix/ui
# or
bun add @voidmix/ui
```

## Quick Start

### Vite and Tailwind CSS

In Vite apps (including monorepos), add `voidmix()` from `@voidmix/ui/vite` to `vite.config.ts`, then import only `@voidmix/ui/theme.css` in your Tailwind stylesheet — the plugin automatically scans static package imports in the project and follows their internal dependencies:

```ts
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { voidmix } from "@voidmix/ui/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [voidmix(), react(), tailwindcss()],
});
```

```css
@import "tailwindcss";
@import "@voidmix/ui/theme.css";
```

Without Vite (for example in Next.js or standalone PostCSS), also add `@import "@voidmix/ui/source.css";` after `@voidmix/ui/theme.css`.

For a single full stylesheet, import `@voidmix/ui/styles.css` once instead. It includes all component utilities and illustration styles. Use the full scan for computed import paths that the plugin cannot discover.

### Import components

Import components by subpath. Root providers are optional.

```tsx
import { ApprovalCard } from "@voidmix/ui/components/approval-card";
import { Button } from "@voidmix/ui/components/button";
import { CountUp } from "@voidmix/ui/motion/count-up";

export function Example() {
  return (
    <>
      <ApprovalCard
        title="Deploy release v0.2"
        description="All checks and size budgets passed."
        status="pending"
        onApprove={() => {}}
        onDeny={() => {}}
      />
      <Button variant="primary">Save</Button>
      <CountUp value={128} />
    </>
  );
}
```

### Optional Root Providers

- **`ThemeProvider`**: Manages runtime theme switching (`"light" | "dark" | "system"`) and persists the user's preference via `@voidmix/themes`. Without it, `@voidmix/ui/theme.css` automatically follows `prefers-color-scheme`, `.dark`, or `data-theme`.
- **`MotionRoot`**: Respects `prefers-reduced-motion` across all `motion/react` animations (`<MotionConfig reducedMotion="user">`) and lets you globally tune `tempo` or `checkAnimation`. Without it, all components still work with their default motion settings.

```tsx
import { MotionRoot, ThemeProvider } from "@voidmix/ui";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="data-theme" defaultTheme="system">
      <MotionRoot>{children}</MotionRoot>
    </ThemeProvider>
  );
}
```

Full-page examples live in [apps/docs/src/screens](https://github.com/voidmix/ui/tree/canary/apps/docs/src/screens). To adapt one, copy its source, scoped styles, and local dependencies into your app. The examples use `@/` for the docs app’s `src/` directory.

All components and blocks are pure Tailwind CSS v4 (zero component `.css` files). Illustrations import their scoped CSS on demand. If you consume stylesheets outside a CSS-import bundler, aggregate entries are also exported:

- `@voidmix/ui/patterns.css`
- `@voidmix/ui/patterns-motion.css`

## Subpath Exports

| Subpath                       | Contents                                                                                                                                                                                         |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@voidmix/ui`                 | `ThemeProvider`, `ThemeScope`, `useTheme`, `useThemeScope`, `observeTheme`, `MotionRoot`, `OnboardingProvider`, `OverlayContainer`                                                               |
| `@voidmix/ui/components/*`    | 192 UI and agent workflow components (`button`, `dialog`, `select`, `secret-field`, `command-menu`, `approval-card`, `tool-call-card`, `thinking-state`, `data-table`, `tree-view`, `drawer`, …) |
| `@voidmix/ui/blocks/*`        | 28 composed product and agent sections (`task-board-block`, `run-operations-panel`, `execution-inspector`, `plan-comparison`, …)                                                                 |
| `@voidmix/ui/illustrations/*` | 31 animated product, model, and integration scenes                                                                                                                                               |
| `@voidmix/ui/motion/*`        | 14 motion primitives (`auto-height`, `highlight`, `count-up`, `sliding-number`, …) and `@voidmix/ui/motion/utils`                                                                                |
| `@voidmix/ui/icons`           | Animated icon primitives (`AnimateIcon` and icon components)                                                                                                                                     |
| `@voidmix/ui/hooks`           | Shared hooks (`useControllableState`, `useElementSize`, `useReducedMotion`, `useOutsidePointerDown`, `useCopyFeedback`, `useIsomorphicLayoutEffect`)                                             |
| `@voidmix/ui/*.css`           | Stylesheets: `styles.css` (all-in-one), `theme.css` (tokens), `source.css` (Tailwind v4 `@source`), `palettes.css` (Lagoon & Iris)                                                               |

### Optional TanStack Form integration

Install `@tanstack/react-form@^1.33.6` and import `AppForm` and `useAppForm` from `@voidmix/ui/integrations/tanstack-form` for typed fields and cross-field validation. For Switch, Combobox and DatePicker, use the same imports from `@voidmix/ui/integrations/tanstack-form/extended`. The native `@voidmix/ui/components/form` entry works without this peer.

### Workspace APIs

- `@voidmix/ui/settings` and `@voidmix/ui/application-shell` expose settings sections, navigation, save controls and a responsive application shell.
- `@voidmix/ui/integrations/tanstack-form/advanced` provides FieldArray and serverValidation for TanStack Form.
- `@voidmix/ui/integrations/tanstack-table` provides useDataTable, DataGrid, TableControls, TablePager, URL synchronization and saved views. Install `@tanstack/react-table@^8.21.3` and `@tanstack/react-virtual@^3.14.34` to use this entry.
- `@voidmix/ui/agent/run` connects an abortable async event stream to tool progress and approvals. The host owns authorization and execution.

See the [workspace guide](https://ui.voidmix.com/docs/workspace) for a full example.

### Application entry points

Import only the modules your app needs. The [workspace examples](https://ui.voidmix.com/docs/workspace) include runnable projects.

| Subpath under @voidmix/ui         | Exports                                                                                                                                                 |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| controls                          | Tabs, Accordion, RadioGroup, Slider, Progress, Alert, Editable, InputGroup, SearchInput, PasswordInput, TimeZonePicker, TimeRangePicker, DateTimePicker |
| layout                            | Container, Stack, Grid, AspectRatio, SplitPane, NavigationMenu, Dock, Sidebar, BottomNavigation, Sortable, useShortcut                                  |
| calendar, data-view               | Calendar, DataView                                                                                                                                      |
| integrations/sheet, lib/csv       | Sheet, pasteRange, parseCSV, toCSV                                                                                                                      |
| integrations/tanstack-form/schema | SchemaForm with the optional TanStack Form peer                                                                                                         |
| agent/conversation, agent/queue   | Composer, useConversation, runPool, createApprovalQueue                                                                                                 |
| agent/transport, agent/workflow   | sseTransport, socketTransport, textTransport, executeWorkflow, replay                                                                                   |
| agent/artifact                    | HtmlPreview, FilePreview, ArtifactPreview, Dropzone                                                                                                     |
| integrations/markdown             | Markdown with react-markdown                                                                                                                            |
| integrations/rich-text            | RichTextEditor with @tiptap/react and @tiptap/starter-kit                                                                                               |
| integrations/code-editor          | CodeEditor with @uiw/react-codemirror and @codemirror/lang-javascript                                                                                   |

## Agent workspace and settings fields

Use `@voidmix/ui/agent/workspace` to compose navigation, a `MessageList`, an inspector and a composer. The list follows streaming content until the reader scrolls up. Key the list by conversation ID. See `src/screens/conversations.tsx` in the editable workspace ZIP for branching, attachments and cancellation.

- Use `ComposerInput` for existing forms or `AgentComposer` for a controlled draft. Supply model IDs, upload progress from 0 to 100, and callbacks for retry, remove, stop and queue. Return false or reject to keep the draft. A missing pinned model blocks delivery. For `ChatComposer`, pass `tools={null}` to hide demo controls or pass your own toolbar.
- Return the delivery promise so the composer can distinguish a pending send from a new draft. Editing clears the old retry state. Clearing and retyping identical text also starts a new draft.
- Override composer labels through `VoidmixProvider` with `messages` keys such as `sendAction`, `queue`, `stop`, `retry` and `failure`. Use `send` for the send button’s accessible name in ChatComposer and QuickChat. A nested provider inherits overrides when the locale stays the same.
- Render metadata with `MessageAttribution` and actions with `MessageActions`. Supply two matching turns to `ResponseComparison`. Use `StreamingMarkdown` from `@voidmix/ui/integrations/markdown` with `links="text"` for untrusted replies. Images are off by default. Pass remark plugins and custom renderers explicitly.
- Use `ApprovalPreview` for command, tool or diff text. Pass the server deadline in epoch milliseconds as `expiresAt` on `ApprovalCard`, and reload via `onRefresh`. Expiry disables decisions. Check the digest, scope, request ID and deadline on the server for every decision.
- Import `SecretField` from `@voidmix/ui/components/secret-field` (or alongside `ModelPicker`, `PathPicker`, `KeyValueEditor`, `CronEditor` and `UnsavedChangesDialog` from `@voidmix/ui/settings-fields`). Keep secrets out of persisted drafts. Supply native folder selection with `onPick`. The default schedule validator accepts five numeric cron fields. The host owns time zone rules, previews and custom schedule syntax.

## Scoped Theming & Shadow DOM

- Light and dark themes are controlled via `.light` / `.dark` classes or `data-theme="light"` / `data-theme="dark"` attributes, powered by [`@voidmix/themes`](https://github.com/voidmix/themes).
- Theme tokens live in `@voidmix/ui/theme.css` and can be overridden on any ancestor container.
- Portaled overlays mount into the document by default. When scoping a theme to a subtree or rendering inside a Shadow Root, pass the container ref to `OverlayContainer` so popovers, dialogs, and menus inherit the same CSS variables and focus boundaries.

## Runtime compatibility

`@voidmix/ui` ships precompiled ESM `.js` and `.d.ts` files, so Vite apps only need the React and Tailwind CSS plugins—no custom `optimizeDeps` configuration is needed. See [`examples/vite-starter/vite.config.ts`](https://github.com/voidmix/ui/blob/canary/examples/vite-starter/vite.config.ts).

Browser bundlers load illustration and surface CSS on demand. Native Node ESM can render the same modules without a CSS loader. Include the corresponding styles in the browser build.

All public TypeScript entry points, including animated icons and Motion utilities, are tested with `strict: true` and `skipLibCheck: false`. No `csstype` override is required.

## Example data

`ApiKeyManager` creates local demo records. `Dropzone` simulates progress without `onUpload`. For live chat, pass `messages` and `onSend` to `QuickChat`, or `turns` and `onAsk` to `RevenueConversationPanel`.

## Coding Agent Skill

`@voidmix/ui` ships an agent skill in `skills/voidmix-ui/SKILL.md` for coding agents:

```bash
npx skills add voidmix/ui
```

## Related Packages

- [`@voidmix/ui-native`](https://www.npmjs.com/package/@voidmix/ui-native) — React Native components and agent workflows on Uniwind & Tailwind CSS v4
- [`@voidmix/charts`](https://www.npmjs.com/package/@voidmix/charts) — Composable Recharts v3 charts styled with Voidmix semantic tokens
- [`@voidmix/themes`](https://github.com/voidmix/themes) — Zero-FOUC theming and `@scope` dark variants for React
- [`base-cmdk`](https://www.npmjs.com/package/base-cmdk) — Unstyled React 19 command menu primitives built on Base UI

## License

[Apache-2.0](./LICENSE)
