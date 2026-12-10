<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./.github/assets/banner-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./.github/assets/banner-light.png" />
    <img alt="Voidmix UI — React components for agent workflows" src="./.github/assets/banner-light.png" width="100%" />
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
  React 19 components, blocks, and full-page screens for AI agent workflows.<br />
  Built on <strong>Base UI</strong>, <strong>Tailwind CSS v4</strong>, <strong>Motion</strong>, <code>@voidmix/themes</code>, and <code>base-cmdk</code>.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@voidmix/ui">
    <img src="https://img.shields.io/npm/v/@voidmix/ui?style=flat-square&color=18181b&label=npm" alt="npm version" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/license-Apache--2.0-18181b?style=flat-square" alt="Apache-2.0 License" />
  </a>
  <a href="https://react.dev">
    <img src="https://img.shields.io/badge/React-19-18181b?style=flat-square" alt="React 19" />
  </a>
  <a href="https://tailwindcss.com">
    <img src="https://img.shields.io/badge/Tailwind_CSS-v4-18181b?style=flat-square" alt="Tailwind CSS v4" />
  </a>
</p>

<p align="center">
  <a href="#quick-start">Quick Start</a> &nbsp;·&nbsp;
  <a href="#catalog-highlights">Highlights</a> &nbsp;·&nbsp;
  <a href="#coding-agents--mcp">Coding Agents &amp; MCP</a> &nbsp;·&nbsp;
  <a href="#local-development">Develop</a> &nbsp;·&nbsp;
  <a href="./packages/ui/README.md">Package Docs</a>
</p>

---

## Catalog Highlights

- **300+ agent-ready building blocks** — 177 components, 28 product blocks, 56 [docs-only screen examples](./apps/docs/src/screens) (agent activity, workflow builders, chat threads, approvals, inbox, kanban, settings, onboarding), 31 animated illustrations, and 14 motion primitives.
- **Pure Tailwind CSS v4 on Base UI** — Accessible `@base-ui/react` primitives with zero component `.css` files, crisp semantic design tokens, and zero Radix dependencies.
- **Scoped theming & Shadow DOM safety** — Light/dark themes via `.dark` or `data-theme="light" | "dark"` powered by [`@voidmix/themes`](https://github.com/voidmix/themes), with `OverlayContainer` for portaled overlays inside themed subtrees and Shadow Roots.
- **Zero-provider drop-in** — Install `@voidmix/ui` from npm, import `@voidmix/ui/styles.css`, and render components immediately (`ThemeProvider` and `MotionRoot` are optional).

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./.github/assets/showcase-light.png" />
    <img alt="Voidmix UI live agent components and illustrations" src="./.github/assets/showcase-light.png" width="100%" />
  </picture>
</p>

---

## Quick Start

### Install @voidmix/ui

```bash
npm install @voidmix/ui
# or
bun add @voidmix/ui
```

```tsx
import { ApprovalCard } from "@voidmix/ui/components/approval-card";
import { Button } from "@voidmix/ui/components/button";
import { CountUp } from "@voidmix/ui/motion/count-up";
import "@voidmix/ui/styles.css";

export function App() {
  return (
    <>
      <ApprovalCard
        title="Deploy release v0.2"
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

For minimal production CSS, import `@voidmix/ui/theme.css` instead of `@voidmix/ui/styles.css` and declare `@source` paths for the components you use. See [`packages/ui/README.md`](./packages/ui/README.md) for subpath exports, optional `ThemeProvider` / `MotionRoot`, and Vite setup.

---

## Coding Agents & MCP

Voidmix UI works natively with the official [shadcn MCP server](https://ui.shadcn.com/docs/mcp), an installable Agent Skill, and `/llms.txt` Markdown endpoints so coding agents generate accurate imports and props on the first try.

### shadcn MCP (@voidmix registry)

Add `@voidmix` to your project's `components.json`:

```json
{
  "registries": {
    "@voidmix": "https://ui.voidmix.com/r/{name}.json"
  }
}
```

Follow the [MCP guide](https://ui.voidmix.com/docs/mcp) to connect Claude Code, Cursor, VS Code, or Codex and verify that your agent can find `@voidmix/approval-card`.

### Agent Skill & llms.txt

```bash
npx skills add voidmix/ui
```

- `/r/registry.json` — Standard shadcn registry index (also aliased at `/r/index.json`)
- `/llms.txt` — Compact catalog index
- `/llms/<section>/<slug>.md` — Clean Markdown documentation and examples for every entry

---

## Local Development

Requires [Bun](https://bun.sh) (verified on Bun 1.4.5 and Node.js 22).

```bash
bun install --frozen-lockfile
bun run dev
```

Open `http://127.0.0.1:4173` for the homepage or `http://127.0.0.1:4173/docs` for the interactive catalog.

### Standalone Tarball & Vite Starter

```bash
# Build dist/voidmix-ui-<version>.tgz with precompiled CSS subpaths
bun run pack:ui

# Build dist/voidmix-ui-vite-starter-<version>.tar.gz (React 19 + Vite + Tailwind v4)
bun run pack:starter
```

See [`examples/vite-starter/README.md`](./examples/vite-starter/README.md).

---

## Repository Structure

| Path                                               | Description                                                                                                     |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| [`packages/ui`](./packages/ui)                     | `@voidmix/ui` package source (components, blocks, illustrations, motion, icons, hooks, styles)                  |
| [`apps/docs`](./apps/docs)                         | TanStack Start + Fumadocs + Nitro docs site with screen examples, Shadow DOM previews and `/llms.txt` endpoints |
| [`examples/vite-starter`](./examples/vite-starter) | Standalone React 19 + Vite + Tailwind CSS v4 + `@voidmix/themes` starter template                               |
| `scripts/`                                         | Catalog MDX generator, doc example typechecker, structure/CSS auditor, size budget, and release scripts         |
| `tests/`                                           | Playwright Chromium UI/theme/drawer/production E2E suites and isolated tarball install tests (`pkg`)            |

---

## Verification & Releases

| Command                    | What it runs                                                                                                                                               |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun run check`            | MDX compile, `oxfmt`, `oxlint`, `tsc` + doc example typecheck, Nitro production build, structural & CSS audit, size budgets, isolated package tarball test |
| `bun run test:ui`          | Playwright Chromium regression, drawer, theme scope, and docs tests (run `bunx playwright install chromium` once)                                          |
| `bun run test:e2e`         | Cold-cache production E2E against the built Nitro server (first-paint CSS, search, previews, layouts)                                                      |
| `bun run preview`          | Serve the production build locally at `http://127.0.0.1:4173`                                                                                              |
| `bun run changeset`        | Record a Changeset entry for `@voidmix/ui` versioning and changelog generation                                                                             |
| `bun run version-packages` | Apply pending changesets, bump `@voidmix/ui` version, update `CHANGELOG.md` and `bun.lock` (push tag `v<version>` to publish via npm OIDC)                 |
| `bun run release:dry-run`  | Pack the precompiled `@voidmix/ui` tarball and run `npm publish --dry-run`                                                                                 |

Cloudflare Workers deploys `https://ui.voidmix.com` via [`apps/docs/wrangler.jsonc`](./apps/docs/wrangler.jsonc) and [`.github/workflows/deploy-cloudflare.yml`](./.github/workflows/deploy-cloudflare.yml) (prerendered static assets + Worker for `/healthz`, `/mcp`, and `/r/theme/<id>.json`; build locally with `bun run build`, preview with `bun run preview`, deploy with `bun run deploy`).

---

## Related Voidmix Packages

- [`@voidmix/themes`](https://github.com/voidmix/themes) — Zero-FOUC theming and `@scope` dark variants for React and TanStack Start
- [`@voidmix/intl`](https://github.com/voidmix/intl) — Zero-compile, ICU MessageFormat powered i18n for React, TanStack Start, Desktop, and Mobile
- [`base-cmdk`](https://github.com/loyep/base-cmdk) — Unstyled React 19 command menu primitives built on Base UI

---

## License

Adapted code and themes are covered by the [Apache License 2.0](./packages/ui/LICENSE).
