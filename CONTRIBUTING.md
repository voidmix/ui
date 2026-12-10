# Contributing to Voidmix UI

Thanks for contributing to Voidmix UI.

## Prerequisites

- [Bun](https://bun.sh) 1.4+
- Node.js 22+
- Playwright Chromium (`bunx playwright install chromium`) for browser tests

## Setup

```bash
bun install --frozen-lockfile
bun run dev
```

## Workflow

1. Create a focused branch from `canary`.
2. Make your changes in `packages/ui` or `apps/docs`.
3. When adding a new catalog entry:
   - Export the component from `packages/ui/src/<section>/<slug>.tsx`
   - Add an example in `apps/docs/src/examples/<slug>.tsx` if needed
   - Add its description in `scripts/preview-descriptions.json` and matching MDX frontmatter under `apps/docs/content/<section>/<slug>.mdx`
4. For user-facing changes in `packages/ui`, add a changeset via `bun run changeset`.
5. Run formatting and the full verification suite before opening a PR:

```bash
bun run format
bun run check
bun run test:ui
bun run test:e2e
```

## Conventions

- Follow Conventional Commits (for example `feat(ui): add split button variant`).
- Keep `packages/ui/src/{components,blocks,ui}` free of `.css` files; use Tailwind CSS v4 utilities and tokens from `packages/ui/src/styles/theme.css`.
- Ensure Shadow DOM compatibility by using helpers from `packages/ui/src/lib/dom.ts` and `OverlayContainer`.
- Check `bun run size` if your change alters CSS or bundle output; only update `size-budget.json` when an increase is intentional and justified in the PR description.
