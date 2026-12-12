# Voidmix UI Engineering Guide

## Commands

- Install: `bun install --frozen-lockfile`
- Local docs dev: `bun run dev`
- Full quality gate: `bun run check` (`compile`, `format:check`, `lint`, `typecheck` + doc examples check, Nitro `build`, `audit`, `size`, `test:pkg`)
- Browser UI tests: `bun run test:ui` (Playwright Chromium: `regressions`, `drawer`, `theme`, `docs`)
- Additional checks: `bun run test:visual`, `bun run test:matrix`, `bun run test:perf`, `bun run test:vite`, `bun run test:tanstack-start`.
- Production E2E tests: `bun run test:e2e` (`smoke`, `first-paint`, `docs`, `preview` against Nitro output)
- Update bundle size budgets intentionally: `bun run size -- --update`
- Record a release note for `packages/ui` or `packages/ui-native` changes: `bun run changeset`; to release `@voidmix/ui`, run `bun run version-packages`, commit, and push tag `@voidmix/ui@<version>` (triggers OIDC npm publish via `.github/workflows/release.yml`; dry-run locally with `bun run release:dry-run`). To release `@voidmix/ui-native`, push tag `@voidmix/ui-native@<version>` (triggers `.github/workflows/release-native.yml`; dry-run locally with `bun run release:native:dry-run`).

## Workspace Structure

- `packages/ui`: `@voidmix/ui` Web library source (`components`, `blocks`, `illustrations`, `motion`, `icons`, `ui`, `hooks`, `lib`, `styles`, `skills`).
- `packages/ui-native`: `@voidmix/ui-native` React Native library source built with Uniwind + Tailwind CSS v4 (`components`, `tokens`, `theme`, `hooks`, `lib`, `styles`); tokens are audited for exact parity with `packages/ui/src/styles/theme.css` via `scripts/check-native-tokens.mjs`.
- `apps/docs`: TanStack Start + Fumadocs + Nitro documentation site, full-page examples in `src/screens`, Shadow DOM previews, and `/llms.txt` + `/llms/*.md` endpoints.
- `examples/vite-starter`: Minimal standalone Vite consumer starter.
- `scripts/`: Audit, doc generation, example typecheck, size budget, and tarball packaging scripts.
- `packages/*/tests`: Package unit, browser fixture and isolated installation tests. Run `bun run test` through Turbo or use package-local scripts.
- `tests/`: Shared browser regression (`tests/ui`) and production smoke (`tests/smoke`) tests.

## Engineering Rules

- **Zero component CSS files**: `packages/ui/src/{components,blocks,ui}` must stay pure Tailwind CSS v4 (no `.css` files); enforced by `scripts/audit.mjs`.
- **Shadow DOM safety**: Never read `document.activeElement`, `document.elementFromPoint`, or raw `event.target` across shadow boundaries inside `packages/ui/src/`; always use `getActiveElement`, `getElementFromPoint`, and `getEventTarget` from `packages/ui/src/lib/dom.ts`.
- **Overlays**: Portaled overlays must resolve their container through `usePortalContainer()` / `OverlayContainer`.
- **No raw `<select>`**: Use `Select`, `Combobox`, or `DropdownMenu`.
- **Docs descriptions in sync**: Keep MDX frontmatter `description:` and `scripts/preview-descriptions.json` identical (`scripts/check-doc-examples.mjs` enforces exact match).
- **Size budgets**: `size-budget.json` locks docs first-paint CSS, Shadow DOM preview CSS, server entry size, and representative `@voidmix/ui` subpaths. Never weaken checks to hide regressions.
- **Conventional Commits**: Use `feat(...)`, `fix(...)`, `perf(...)`, `style(...)`, `docs(...)`, `refactor(...)`, `chore(...)`.
