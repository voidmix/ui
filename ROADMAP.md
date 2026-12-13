# From Kipivo to independent adoption

[Maintainer guides](README.md#maintainer-guides) · [0.6.0 delivery plan](RELEASE-0.6.md) · [Acceptance criteria](SCOPE-0.6.md)

Voidmix uses Kipivo to uncover problems in real applications. A developer building a different product should be able to find an example, run it, connect their own service and upgrade it without a Kipivo account or checkout. The [React guide](apps/docs/content/react.mdx) and [agent guide](apps/docs/content/agent.mdx) are the two starting points.

The 0.6.0 candidate builds on `@voidmix/ui@0.5.0` at `e9b7166`. The [verification record](VERIFICATION-0.6.md) separates automated coverage from device checks and external adoption.

## Decide what belongs in Voidmix

1. **Observe the failure.** Check the actual call site. A dependency or re-export can overstate usage. For example, Kipivo re-exported AuthCard while its sign-in page used a custom form.
2. **Reproduce it independently.** Use public APIs and fictional data. Extract an application adapter whenever the reproduction requires a private import. Fix a general defect directly. Test a proposed abstraction against a second use case.
3. **Choose the delivery format.** Package stable behavior, deliver layouts and workflows as editable source and add a guide when the gap is explanatory. Preserve existing imports and record package changes in a changeset.
4. **Verify both consumers.** Run CI outside Kipivo. Upgrade Kipivo separately to the published package and repeat the original task. Apply the same process to issues from other teams.

| Observed use                                            | Reusable behavior                                                | Owned by the application                             | Independent example                               |
| ------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------- |
| HeroSection and FeatureBento on the homepage            | Editable blocks, preview slots and localized defaults            | Brand, copy, links and routes                        | Developer tool homepage with a palette preview    |
| Sign-in with AuthMode, Button and a local Input         | TextField errors, password visibility and language support       | Authentication, validation, session and redirect     | Standalone sign-in form                           |
| Controlled ChatComposer on desktop                      | Preserve input during sends, failed delivery and IME composition | Model availability, connection and transport         | A task form that recovers from offline submission |
| ApprovalBanner with ApprovalCard and TerminalLog        | Pending state, previews, duplicate actions and stale responses   | Evidence, authorization, execution and logs          | Two reviewers opening one request                 |
| Shared environment, localization and database utilities | Minimal package examples and regression tests                    | Variables, translations, tables and business queries | A clean project using one package at a time       |

## Choose a distribution channel

| Need      | What the developer receives                                           | Upgrade contract                                                    |
| --------- | --------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Component | A public npm import and optional peers                                | Upgrade the dependency while preserving application files.          |
| Block     | A composition, local hooks, types and styling                         | Edit layout and event handlers in place.                            |
| Screen    | A page, blocks, local state, sample service and routing notes         | Mount two screens without overwriting shared files.                 |
| Solution  | Linked pages, shared state, service interface, fixtures and tests     | Replace the service and preserve work across navigation and reload. |
| Template  | A runnable application with framework, theme, routes and instructions | Install independently and complete a core workflow.                 |

The [source bundles](apps/docs/source-bundles.ts), [shadcn registry](apps/docs/shadcn-registry.ts) and [CLI](scripts/voidmix.ts) preserve existing ways to install source. Keep the editable files and source lock in the consumer repository. See the [workspace guide](apps/docs/content/workspace.mdx) for current commands.

## Keep the package list small

Start with an existing entry point. Before publishing a separate package, identify the audience, limitation of the current API, independent install benefit, migration cost and maintainer. Apply that test to proposed create, CLI, blocks, screens, templates, icons, hooks and tokens packages. Use `bun run voidmix` in this checkout while evaluating the CLI. A separate `@voidmix/create` package has no required role in this workflow.

The versions below come from the initial inventory of the [Voidmix npm organization](https://registry.npmjs.org/-/org/voidmix/package), the [unscoped name](https://registry.npmjs.org/voidmix/latest), UI at `72b27bc` and Kipivo at `1c67691`. They describe that snapshot only.

| Package                                                        | Initial use                                               | Maintenance priority                                                                                                         |
| -------------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `@voidmix/ui`                                                  | Kipivo used 0.2.0 directly.                               | Keep core imports stable. Document state, keyboard behavior and customization for Button, TextField, Select and Dialog.      |
| `@voidmix/themes`                                              | UI runtime dependency with common APIs re-exported by UI. | Maintain SSR and scope handling independently. Show one setup in the UI quick start.                                         |
| `@voidmix/intl`, `@voidmix/env`, `@voidmix/drizzle`            | Kipivo used 1.0.0, 0.1.0 and 0.3.2 respectively.          | Test request locale selection, empty environment values and PostgreSQL queries in separate guides.                           |
| `@voidmix/ui-native`, `@voidmix/charts`                        | No direct Kipivo dependency at the time.                  | Maintain compatibility and standalone examples. Extend coverage as concrete needs emerge.                                    |
| `@voidmix/devkit`, `@voidmix/tsconfig`, `@voidmix/drizzle-kit` | Alpha metadata pointed to earlier repositories.           | Verify ownership, consumers and migration paths. Distinguish the drizzle-kit command from the drizzle/kit configuration API. |
| `voidmix`                                                      | The inventory found no executable entry.                  | Validate the repository CLI with clean installations before deciding on distribution.                                        |

## Measure independent use

The original 90-day plan proposed the following experiments. These are targets. The [travel desk example](examples/review-desk/README.md) demonstrates integration with another service, while external trials still require separate evidence.

| Period     | Experiment                                                                                           | Success signal                                                                                                              |
| ---------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Weeks 1–2  | Reproduce drafts, approvals and export from a clean folder.                                          | Sends, rejection, retries and stale responses work without a Kipivo checkout.                                               |
| Weeks 3–4  | Install HeroSection, FeatureBento and a workbench together. Edit copy, layout and an API.            | Reinstallation preserves edits and requires no private or docs-site imports.                                                |
| Weeks 5–8  | Link React approvals and an editable SaaS homepage from npm, GitHub, docs, skills, MCP and llms.txt. | Invite three new users. Aim for two to complete an interaction within ten minutes and independently edit one business rule. |
| Weeks 9–12 | Have an independent project connect its own data and upgrade once.                                   | Record the actual diff, blockers and recovery steps. Revisit packaging if a problem recurs.                                 |

Review discovery, first interaction, first custom data and first upgrade monthly. Use voluntary feedback, reproducible examples and public issues. Record internal trials separately and use download counts as supporting context.

## Earlier integration evidence

The [workspace](examples/workspace/README.md) combined navigation, TanStack forms and tables, settings and streaming approvals. The first CLI covered 84 source items and five workspace items. The earliest downloadable projects pinned UI 0.2.0. The [Vite starter](examples/vite-starter/README.md) used a local tarball, [TanStack Start](examples/tanstack-start-starter/README.md) used `^0.2.0` and [agent workflows](examples/agent-workflows/README.md) tracked the workspace.

- `bun run pack:examples` generated projects in `dist/downloads/`. `bun run test:examples` installed them externally, exercised form recovery, theme persistence, palette export and approvals, then imported all 84 sources and checked types, shared files and local conflicts. [Browser regressions](tests/ui/regressions.mjs) covered concurrent edits and stale callbacks.
- The original ZIP installer previewed changes with `node add-source.mjs /path/to/app/src`. Adding `--write` copied files, skipped identical content and stopped on conflicts. The workbench supported single-page and local HTTP modes. Running `npm run dev:api` enabled two-tab tests for lost responses, refresh failure, stale responses and expiry. The sample service stored state in memory.
- On 2026-12-13, two isolated copies of Kipivo at `26ae5b1` plus local changes differed from `2e4434b` only by a development symlink. Both the published 0.2.0 package and a local preview passed builds, type checks and 24 tests with Node 24, pnpm 12 and Rust 1.100. Build first to generate route types. Verify the resolved tarball and use `TURBO_FORCE=true pnpm check` to exclude stale results. Three Docker or remote Rust cases were skipped.
- At 390 and 1360 px, web checks covered login, registration, invalid email focus and localized hero feedback. At 960 × 640 and 1360 × 860, desktop browser checks covered composition and sends. Wrapping CardHeader actions reduced the title height from 100 to 20 px in a 315 px card while preserving a 285 px input. Controlled drafts survived rejection, duplicate submission and edits during delivery.
- A local test bridge connected DesktopApproval to Core and the Rust Runner. A deterministic task covered denied writes, concurrent changes and approved edits with a test account. That run used no production account, live model or native window.

## When to revisit an agent package

First measure the benefit of independent installation and releases. The original dependency review covered QuickChat, ApprovalCard, ActiveAgentOverview, RunReviewQueue, RunRecap, ExecutionSwimlanes, DecisionQueue, `lib/agent-run`, private `use-request-actions` and two dependent blocks, RunOperationsPanel and RunActivityTimeline.

Among these 11 modules, the only incoming static reference from elsewhere in the package was the [UI root](packages/ui/src/index.ts) re-export of `lib/agent-run`. The modules referenced 15 other local modules, nine under `internal/`. This analysis excluded CSS, tests and external consumers.

For a private trial, forward the existing public exports with one implementation. A future agent package would depend on UI in one direction. Preserve existing blocks and root exports through a documented migration and keep rollback possible. Share theme, provider, portal and locale contexts. Test both the [Vite plugin](packages/ui/src/vite.ts) and manual `source.css` imports. Measure installed size and final JS and CSS against the [current budgets](size-budget.json), then run the quality suite and isolated Vite and TanStack Start consumers.
