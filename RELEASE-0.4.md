# Voidmix UI 0.4.0 release archive

[Maintainer guides](README.md#maintainer-guides) · [Web changelog](packages/ui/CHANGELOG.md) · [0.6.0 release plan](RELEASE-0.6.md)

This record describes the work that followed 0.3.0. The web features shared one minor changeset and used separate subpath exports so consumers could install only the optional dependencies they needed. Publication required a verified version commit on `canary`.

## What the release covered

| Area                | Acceptance target                                                                                                                   |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Release engineering | Guard against incorrect tags, branches and deletion events. Check the workspace, packages and downloadable examples.                |
| Foundations         | Exercise controls, layout, navigation, dates, drag and shortcuts with keyboard, RTL, touch and both state models.                   |
| Forms               | Cover schemas, conditional fields, steps, drafts, asynchronous checks, arrays, read-only fields and error focus.                    |
| Data                | Edit, filter, group and aggregate rows. Exercise trees, multi-page selections, CSV, optimistic writes and four synchronized views.  |
| Agents              | Branch, edit and retry messages. Handle attachments, mentions, stream recovery, approvals, artifacts, multiple agents and replay.   |
| Content             | Queue uploads, preview files and edit Markdown, rich text and code.                                                                 |
| Themes              | Check color scales, both modes, density, overrides, contrast and export formats for web, native and Figma.                          |
| Editable source     | Discover frameworks, install from a remote registry, lock sources, merge conflicts, diagnose issues and query MCP.                  |
| Templates           | Install SaaS, admin, agent, chat, projects, developer and marketing projects separately and replace their data.                     |
| Documentation       | Align public APIs, examples, skills and AI entry points.                                                                            |
| Integration         | Test isolated Kipivo adoption, production E2E, accessibility, visual regressions, performance, browser coverage and clean installs. |

## Reproduce the original walkthrough

In a checkout of this version, run `bun install --frozen-lockfile` and `bun run dev`. Open `/docs/workspace` for setup, `/workspace/#projects` for tasks and `/create` for theming. See the [package entry points](packages/ui/README.md) and [workspace guide](apps/docs/content/workspace.mdx).

| Action                                                          | Expected behavior                                                                                                               |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Enter a task name, cancel immediately, then reopen the form.    | The draft returns. A successful submission clears it on the next open.                                                          |
| Switch between four project views and paste several cells.      | Views share tasks. The whole batch validates before saving and rolls back on failure.                                           |
| Regenerate a chat reply and switch branches.                    | The original remains available. Workflow replay does not invoke the executor again.                                             |
| Change a component radius in the theme editor’s Other panel.    | The workspace updates. JSON exports use the current mode and a 16 px root size for dimensions. Reset restores inherited values. |
| Run `bun run voidmix create orbit --template projects --write`. | The new `orbit` folder includes editable source, a source lock and the UI tarball. Run `npm install` and `npm run dev` there.   |

## Evidence and limitations

- `bun run check` covered formatting, lint, types, examples, build, unit tests, audits, 15 size budgets and isolated installation.
- Chromium, Firefox and WebKit covered workflows and accessibility. Production checks exercised docs, MCP, first paint, themes and previews. Additional axe checks ran at 390 px on projects, chat, workflows, developer tools and subscriptions. Manual screen reader testing remained separate.
- `bun run test:workspace apps/docs/.output/public/downloads/workspace.zip` checked drafts, grids, chat and mobile layouts. `bun run test:templates` used the downloadable CLI over local HTTP to create, install and build all seven templates and open their mobile routes.
- Performance, Vite, TanStack Start and standalone examples ran separately. An isolated Kipivo checkout at `f27be6a` passed `pnpm check` against the preview package, including 16 integration tests. Three Docker or remote cases were skipped by project configuration.

Six templates shared the workspace shell, source and dependencies with distinct initial routes. The marketing site shipped separately. Sign-in, payments, models and approvals used demo data. Hosts supplied authentication, billing, execution and persistence.

The docs build generated the registry. The CLI required Bun, remote creation used `unzip` and three-way merges used Git. MCP was read-only. Theme JSON passed local validation. Import in the Figma client remained untested.
