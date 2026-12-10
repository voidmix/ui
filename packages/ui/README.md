<p align="center">
  <img alt="Voidmix UI — React components for agent workflows" src="https://raw.githubusercontent.com/voidmix/ui/canary/.github/assets/banner-light.png" width="100%" />
</p>

# @voidmix/ui

React 19 UI components, AI agent workflow blocks, motion primitives, and animated illustrations built with **Base UI**, **Tailwind CSS v4**, **Motion**, **`@voidmix/themes`**, and **`base-cmdk`**.

Browse live interactive docs at [ui.voidmix.com](https://ui.voidmix.com) or customize themes at [ui.voidmix.com/create](https://ui.voidmix.com/create).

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

Import `@voidmix/ui/styles.css` once at your app entry, then import components by subpath — no root providers required:

```tsx
import { ApprovalCard } from "@voidmix/ui/components/approval-card";
import { Button } from "@voidmix/ui/components/button";
import { CountUp } from "@voidmix/ui/motion/count-up";
import "@voidmix/ui/styles.css";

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

### Custom Tailwind Entry & Vite Plugin

If your app already imports Tailwind CSS v4, pair `@voidmix/ui/theme.css` with `@voidmix/ui/source.css` so Tailwind scans the installed package automatically without any `node_modules` relative paths:

```css
@import "tailwindcss";
@import "@voidmix/ui/theme.css";
@import "@voidmix/ui/source.css";
```

In Vite apps (including monorepos), add `voidmix()` from `@voidmix/ui/vite` to `vite.config.ts` so `@voidmix/ui/source.css` (and `@voidmix/charts/source.css`) scans **only** the components your app actually imports instead of the entire package:

```ts
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { voidmix } from "@voidmix/ui/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [voidmix(), react(), tailwindcss()],
});
```

Full-page examples live in [apps/docs/src/screens](https://github.com/voidmix/ui/tree/canary/apps/docs/src/screens). To adapt one, copy its source, scoped styles, and local dependencies into your app. The examples use `@/` for the docs app’s `src/` directory.

All components and blocks are pure Tailwind CSS v4 (zero component `.css` files). Illustrations import their scoped CSS on demand. If you consume stylesheets outside a CSS-import bundler, aggregate entries are also exported:

- `@voidmix/ui/patterns.css`
- `@voidmix/ui/patterns-motion.css`

## Subpath Exports

| Subpath                       | Contents                                                                                                                                                                         |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@voidmix/ui`                 | `ThemeProvider`, `ThemeScope`, `useTheme`, `useThemeScope`, `observeTheme`, `MotionRoot`, `OnboardingProvider`, `OverlayContainer`                                               |
| `@voidmix/ui/components/*`    | 190 UI and agent workflow components (`button`, `dialog`, `select`, `command-menu`, `approval-card`, `tool-call-card`, `thinking-state`, `data-table`, `tree-view`, `drawer`, …) |
| `@voidmix/ui/blocks/*`        | 28 composed product and agent sections (`task-board`, `mission-control`, `run-inspector`, `pricing-plans`, …)                                                                    |
| `@voidmix/ui/illustrations/*` | 31 animated product, model, and integration scenes                                                                                                                               |
| `@voidmix/ui/motion/*`        | 14 motion primitives (`auto-height`, `highlight`, `number-ticker`, `sliding-number`, …) and `@voidmix/ui/motion/utils`                                                           |
| `@voidmix/ui/icons`           | Animated icon primitives (`AnimateIcon` and icon components)                                                                                                                     |
| `@voidmix/ui/hooks`           | Shared hooks (`useControllableState`)                                                                                                                                            |
| `@voidmix/ui/*.css`           | Stylesheets: `styles.css` (all-in-one), `theme.css` (tokens), `source.css` (Tailwind v4 `@source`), `palettes.css` (Lagoon & Iris)                                               |

## Scoped Theming & Shadow DOM

- Light and dark themes are controlled via `.light` / `.dark` classes or `data-theme="light"` / `data-theme="dark"` attributes, powered by [`@voidmix/themes`](https://github.com/voidmix/themes).
- Theme tokens live in `@voidmix/ui/theme.css` and can be overridden on any ancestor container.
- Portaled overlays mount into the document by default. When scoping a theme to a subtree or rendering inside a Shadow Root, pass the container ref to `OverlayContainer` so popovers, dialogs, and menus inherit the same CSS variables and focus boundaries.

## Vite Configuration

`@voidmix/ui` ships precompiled ESM `.js` and `.d.ts` files, so Vite apps only need the React and Tailwind CSS plugins—no custom `optimizeDeps` configuration is needed. See [`examples/vite-starter/vite.config.ts`](https://github.com/voidmix/ui/blob/canary/examples/vite-starter/vite.config.ts).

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
