<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./.github/assets/banner-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./.github/assets/banner-light.png" />
    <img alt="Voidmix UI — React & React Native components for agent workflows" src="./.github/assets/banner-light.png" width="100%" />
  </picture>
</p>

<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./.github/assets/logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./.github/assets/logo-light.svg" />
    <img alt="Voidmix UI" src="./.github/assets/logo-light.svg" height="36" />
  </picture>
</h1>

<p align="center">
  React 19, React Native, and Recharts v3 component suite for AI agent workflows.<br />
  Built on <strong>Base UI</strong>, <strong>Tailwind CSS v4</strong>, <strong>Motion</strong>, <strong>Uniwind</strong>, <strong>Recharts v3</strong>, <code>@voidmix/themes</code>, and <code>base-cmdk</code>.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@voidmix/ui">
    <img src="https://img.shields.io/npm/v/@voidmix/ui?style=flat-square&color=18181b&label=%40voidmix%2Fui" alt="@voidmix/ui npm version" />
  </a>
  <a href="https://www.npmjs.com/package/@voidmix/ui-native">
    <img src="https://img.shields.io/npm/v/@voidmix/ui-native?style=flat-square&color=18181b&label=%40voidmix%2Fui-native" alt="@voidmix/ui-native npm version" />
  </a>
  <a href="https://www.npmjs.com/package/@voidmix/charts">
    <img src="https://img.shields.io/npm/v/@voidmix/charts?style=flat-square&color=18181b&label=%40voidmix%2Fcharts" alt="@voidmix/charts npm version" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/license-Apache--2.0-18181b?style=flat-square" alt="Apache-2.0 License" />
  </a>
  <a href="https://ui.voidmix.com">
    <img src="https://img.shields.io/badge/docs-ui.voidmix.com-18181b?style=flat-square" alt="Voidmix UI Docs" />
  </a>
</p>

<p align="center">
  <a href="https://ui.voidmix.com">Docs</a> &nbsp;·&nbsp;
  <a href="https://ui.voidmix.com/create">Theme Studio</a> &nbsp;·&nbsp;
  <a href="#packages">Packages</a> &nbsp;·&nbsp;
  <a href="#quick-start">Quick Start</a> &nbsp;·&nbsp;
  <a href="#coding-agents--mcp">Coding Agents &amp; MCP</a> &nbsp;·&nbsp;
  <a href="#local-development">Develop</a>
</p>

---

## Highlights

- **319 Web catalog entries** — 190 components, 28 product blocks, 56 [docs-only screen examples](./apps/docs/src/screens) (agent activity, workflow builders, chat threads, approvals, inbox, kanban, settings, onboarding), 31 animated illustrations, and 14 motion primitives.
- **Cross-platform token parity** — `@voidmix/ui` (Web / Base UI), `@voidmix/ui-native` (21 React Native components on Uniwind + Tailwind CSS v4), and `@voidmix/charts` (9 Recharts v3 visualizations + composable primitives) share one semantic token system across Light/Dark and Default/Lagoon/Iris palettes.
- **Precompiled ESM + zero-path Tailwind v4** — All three packages ship precompiled ESM (`dist/*.js`) and TypeScript declarations (`dist/*.d.ts`) with zero Vite `optimizeDeps` or Radix UI dependencies, plus `@voidmix/ui/source.css` and `@voidmix/charts/source.css` for zero-path Tailwind v4 scanning across single-repo and monorepo setups.
- **Live Theme Studio & Registry** — Customize tokens, fonts, radii, shadows, and WCAG contrast live at [ui.voidmix.com/create](https://ui.voidmix.com/create), publish shareable `/r/theme/<id>.json` registry URLs backed by Cloudflare KV, or install any component via the shadcn CLI.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./.github/assets/showcase-light.png" />
    <img alt="Voidmix UI live agent components and illustrations" src="./.github/assets/showcase-light.png" width="100%" />
  </picture>
</p>

---

## Packages

| Package                                                | Target                             | Stack                                             | Docs                                                             |
| ------------------------------------------------------ | ---------------------------------- | ------------------------------------------------- | ---------------------------------------------------------------- |
| [`@voidmix/ui`](./packages/ui/README.md)               | Web (React 19)                     | Base UI, Tailwind CSS v4, Motion, `base-cmdk`     | [ui.voidmix.com/docs](https://ui.voidmix.com/docs)               |
| [`@voidmix/ui-native`](./packages/ui-native/README.md) | iOS & Android (React Native 0.81+) | Uniwind, Tailwind CSS v4, optional `expo-haptics` | [ui.voidmix.com/docs/native](https://ui.voidmix.com/docs/native) |
| [`@voidmix/charts`](./packages/charts/README.md)       | Web Data Visualization (React 19)  | Recharts v3, Tailwind CSS v4 (`--chart-1..5`)     | [ui.voidmix.com/docs/charts](https://ui.voidmix.com/docs/charts) |

---

## Quick Start

### 1. Web UI (`@voidmix/ui`)

```bash
bun add @voidmix/ui
# or
npm install @voidmix/ui
```

For Vite, add `voidmix()` from `@voidmix/ui/vite` to [your Vite config](./examples/vite-starter/vite.config.ts) alongside `@tailwindcss/vite`. Import Tailwind and the theme in your CSS entry. Include the third line for projects without the plugin.

```css
@import "tailwindcss";
@import "@voidmix/ui/theme.css";
@import "@voidmix/ui/source.css"; /* Without the Vite plugin */
```

_(Or use `@import "@voidmix/ui/styles.css";` as a single all-in-one entry.)_

```tsx
import { ApprovalCard } from "@voidmix/ui/components/approval-card";
import { Button } from "@voidmix/ui/components/button";
import { CountUp } from "@voidmix/ui/motion/count-up";

export function App() {
  return (
    <>
      <ApprovalCard
        title="Deploy release v0.1"
        description="All checks and size budgets passed."
        status="pending"
        onApprove={() => {}}
        onDeny={() => {}}
      />
      <Button variant="primary">Approve run</Button>
      <CountUp value={128} />
    </>
  );
}
```

### 2. Charts (`@voidmix/charts`)

```bash
bun add @voidmix/charts
# or
npm install @voidmix/charts
```

```css
@import "tailwindcss";
@import "@voidmix/ui/theme.css";
@import "@voidmix/charts/source.css";
```

```tsx
import { AreaChart, ChartCard } from "@voidmix/charts";

export function Throughput({ data }: { data: Array<Record<string, unknown>> }) {
  return (
    <ChartCard title="Agent throughput" description="Automated vs reviewed runs">
      <AreaChart data={data} index="day" series={["automated", "reviewed"]} height={240} />
    </ChartCard>
  );
}
```

### 3. React Native (`@voidmix/ui-native`)

```bash
bun add @voidmix/ui-native uniwind tailwindcss
```

See [`packages/ui-native/README.md`](./packages/ui-native/README.md) or [ui.voidmix.com/docs/native/installation](https://ui.voidmix.com/docs/native/installation) for Metro + Uniwind setup.

---

## Coding Agents & MCP

Voidmix UI works natively with the official [shadcn MCP server](https://ui.shadcn.com/docs/mcp), an installable Agent Skill, and `/llms.txt` Markdown endpoints so coding agents generate accurate imports and props on the first try.

### shadcn MCP (`@voidmix` registry)

Add `@voidmix` to your project's `components.json`:

```json
{
  "registries": {
    "@voidmix": "https://ui.voidmix.com/r/{name}.json"
  }
}
```

Follow the [MCP guide](https://ui.voidmix.com/docs/mcp) to connect Claude Code, Cursor, VS Code, Codex, or Antigravity, or install items directly with the shadcn CLI:

```bash
bunx shadcn@latest add @voidmix/theme
bunx shadcn@latest add @voidmix/approval-card
```

### Hosted MCP, Agent Skill & `llms.txt`

```bash
npx skills add voidmix/ui
```

- `https://ui.voidmix.com/mcp` — Hosted Remote MCP server (6 tools: component search, source lookup, theme publishing)
- `/r/registry.json` — Standard shadcn registry index (also aliased at `/r/index.json`)
- `/r/theme/<id>.json` — Published custom theme registry items from [Theme Studio](https://ui.voidmix.com/create)
- `/llms.txt` — Compact catalog index
- `/llms/<section>/<slug>.md` — Clean Markdown documentation and examples for every entry

---

## Local Development

Requires [Bun](https://bun.sh) (verified on Bun 1.4.5 and Node.js 22).

```bash
bun install --frozen-lockfile
bun run dev
```

Open `http://127.0.0.1:3000` for the homepage, `/create` for Theme Studio, or `/docs` for the interactive catalog (including live React Native Web previews and Twoslash type tooltips on Charts docs).

### Standalone Tarballs & Vite Starter

```bash
# Build precompiled ESM dist tarballs in dist/
bun run pack:ui
bun run pack:ui-native
bun run pack:charts

# Build dist/voidmix-ui-vite-starter-<version>.tar.gz (React 19 + Vite + Tailwind v4)
bun run pack:starter
```

See [`examples/vite-starter/README.md`](./examples/vite-starter/README.md).

---

## Repository Structure

| Path                                               | Description                                                                                                                   |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| [`packages/ui`](./packages/ui)                     | `@voidmix/ui` package source (190 components, 28 blocks, 31 illustrations, 14 motion primitives, icons, hooks, styles)        |
| [`packages/ui-native`](./packages/ui-native)       | `@voidmix/ui-native` React Native package (21 Uniwind components, 6-dimension token system, haptics/theme provider)           |
| [`packages/charts`](./packages/charts)             | `@voidmix/charts` Recharts v3 package (core primitives, 9 chart components, `@voidmix/charts/recharts`, `source.css`)         |
| [`apps/docs`](./apps/docs)                         | TanStack Start + Fumadocs + Nitro docs site on Cloudflare Workers (Shadow DOM previews, Theme Studio, Twoslash, `/llms.txt`)  |
| [`examples/vite-starter`](./examples/vite-starter) | Standalone zero-`optimizeDeps` React 19 + Vite + Tailwind CSS v4 + `@voidmix/themes` starter template                         |
| `scripts/`                                         | Catalog MDX generator, doc example typechecker, structure/CSS/native auditors, size budgets, precompiled pack & release tools |
| `tests/`                                           | Unit tests (`native`, `charts`), Playwright Chromium E2E suites (`ui`), and isolated tarball/Node ESM consumer tests (`pkg`)  |

---

## Verification & Releases

| Command                    | What it runs                                                                                                                                                                                                                                          |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun run check`            | MDX compile, `oxfmt`, `oxlint`, `tsc` (all workspaces + doc examples), unit tests, Nitro build, audits, 15 size budgets, and all 3 isolated tarball tests                                                                                             |
| `bun run test:ui`          | Playwright Chromium regression, drawer, theme scope, and docs tests (run `bunx playwright install chromium` once)                                                                                                                                     |
| `bun run test:e2e`         | Cold-cache production E2E against `wrangler dev` (first-paint CSS, search, previews, layouts)                                                                                                                                                         |
| `bun run preview`          | Serve the production Cloudflare Workers bundle locally at `http://127.0.0.1:3000`                                                                                                                                                                     |
| `bun run changeset`        | Record a Changeset entry for `@voidmix/ui`, `@voidmix/ui-native`, and/or `@voidmix/charts`                                                                                                                                                            |
| `bun run version-packages` | Apply pending changesets, bump versions, update `CHANGELOG.md` and `bun.lock` (automated via `Version Packages` PR on `canary`; merging the PR automatically publishes to npm via OIDC and creates `@voidmix/<pkg>@<version>` tags & GitHub Releases) |
| `bun run release:tag`      | Run `changeset git-tag` locally if manually tagging releases outside the automated PR merge flow                                                                                                                                                      |
| `bun run release:dry-run`  | Dry-run precompiled publish for `@voidmix/ui` (also `release:native:dry-run` and `release:charts:dry-run`)                                                                                                                                            |

Cloudflare Workers deploys `https://ui.voidmix.com` via [`apps/docs/wrangler.jsonc`](./apps/docs/wrangler.jsonc) and [`.github/workflows/deploy-cloudflare.yml`](./.github/workflows/deploy-cloudflare.yml) (prerendered static assets + Worker for `/healthz`, `/mcp`, and KV-backed `/r/theme/<id>.json`).

---

## Related Voidmix Packages

- [`@voidmix/themes`](https://github.com/voidmix/themes) — Zero-FOUC theming and `@scope` dark variants for React and TanStack Start
- [`@voidmix/intl`](https://github.com/voidmix/intl) — Zero-compile, ICU MessageFormat powered i18n for React, TanStack Start, Desktop, and Mobile
- [`base-cmdk`](https://github.com/loyep/base-cmdk) — Unstyled React 19 command menu primitives built on Base UI

---

## License

Adapted code and themes are covered by the [Apache License 2.0](./LICENSE).
