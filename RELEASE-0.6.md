# Voidmix UI 0.6.0 release plan

[Product direction](ROADMAP.md) · [65 acceptance checks](SCOPE-0.6.md) · [Test results and outstanding work](VERIFICATION-0.6.md)

**Status — candidate under review.** The baseline is `@voidmix/ui@0.5.0` at `e9b7166`. Keep development on `codex/ui-0-6` with one minor changeset. The version PR owns the switch to 0.6.0.

## What a developer should be able to do

- Add a single control to a React application and install only its required peers.
- Find an approval inbox, inspect its files, mount it in an existing project and replace its service. Retry a failed action and upgrade without losing local edits.
- Download a focused starter and complete a real task with sample data. Use the [examples guide](examples/README.md) to choose a project.

This minor release combines the earlier milestones for components (0.6), editable source (0.7), starters (0.8), discovery (0.9) and compatibility and adoption testing (1.0). The example applications provide reproducible independent tests. Record external user feedback separately when available.

## Starting inventory

At the baseline, 191 top-level [component files](packages/ui/src/components), [controls](packages/ui/src/controls.tsx), [layouts](packages/ui/src/layout.tsx) and [integrations](packages/ui/src/integrations) already covered many interaction patterns. The catalog contained 28 blocks, 56 screens and [six workflow guides](scripts/workflow-plans.ts). Six presets shared 22 source files and varied mainly by entry route. Marketing had its own project. Earlier standalone archives pinned UI 0.3.0.

The reference inventory covered 50 block categories, 13 solutions and 21 templates. Use it to identify user tasks. Implement each task with Voidmix APIs, original examples and tests. Inventory counts alone do not establish readiness.

## What ships where

| Layer      | Source                                                                         | Consumer contract                                                                         |
| ---------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Components | [Web UI](packages/ui/src)                                                      | Stable npm subpaths for behavior, accessibility, types and optional integrations.         |
| Blocks     | [Compositions](packages/ui/src/blocks)                                         | Editable layout, local hooks, types and required helpers.                                 |
| Screens    | [Pages](apps/docs/src/screens)                                                 | Editable route content, state and data replacement instructions.                          |
| Solutions  | [Workflow sources](examples/solutions)                                         | Connected pages, shared services, fixtures, tests and stable entity IDs.                  |
| Templates  | [Workspace](examples/workspace) and [file selection](scripts/starter-files.ts) | Independent projects with their own entry, routes, theme, dependencies, README and tests. |

Keep existing subpaths and source IDs. No new npm package is required. Generated applications must run without private docs imports, monorepo aliases or Kipivo code.

## Validate approvals first

Use an existing React project at `../app` and a clean destination for the console. Run from this repository after installing dependencies. Check the file plan before each write.

```sh
bun run voidmix list
bun run voidmix init --cwd ../app --write
bun run voidmix add solution/approvals --cwd ../app
bun run voidmix add solution/approvals --cwd ../app --write
bun run voidmix diff solution/approvals --cwd ../app
bun run voidmix update solution/approvals --merge --cwd ../app
bun run voidmix update solution/approvals --merge --cwd ../app --write
bun run voidmix doctor --cwd ../app
bun run voidmix create console --template agent-console --write
```

Use `--deps` when the CLI should add missing dependency declarations, then install them with the host package manager. The [CLI](scripts/voidmix.ts) writes these approval files under the configured source directory.

| File under `features/` | Responsibility                                |
| ---------------------- | --------------------------------------------- |
| `approvals.tsx`        | Inbox, request details and history            |
| `decisions.ts`         | Domain types, sample data and decision checks |
| `core.tsx`             | Subscriptions, commands and recovery          |
| `service.ts`           | Local persistence and HTTP adapters           |
| `approvals.test.ts`    | Idempotency, conflicts and permission cases   |

Solutions share the core and service. The [application shell](examples/solutions/app.tsx) uses the routes selected for each project. Keep filters and selections in the URL and scope drafts to the account, project and conversation.

1. **Connect the service.** The host supplies sessions and credentials. The server checks scope, authorization, deadlines and revisions. Start with the [travel desk](examples/review-desk/README.md) or [agent workflow](examples/agent-workflows) HTTP fixture.
2. **Exercise two clients.** Send a request ID and expected revision. Reuse the operation ID on retry. Update lists, counters, details and history from the same result. Preserve input on conflict and show the server state.
3. **Recover interrupted work.** Ignore stale responses and cancel work when a subscription ends. Follow [RunTransport](packages/ui/src/agent/transport.tsx) and [run state](packages/ui/src/agent/run.tsx) to resume by cursor and deduplicate events.
4. **Test an upgrade.** Edit a local rule, update against a newer registry and check both a clean merge and a conflict. Repeat the update to confirm it produces no further changes.

## Keep discovery and installation consistent

Generate the [preview](apps/docs/workspace-preview.ts), CLI, downloads, MCP, skills and llms.txt from the same source revision. Maintain the [screen catalog](apps/docs/screen-source-catalog.ts), [source bundles](apps/docs/source-bundles.ts) and [shadcn compatibility output](apps/docs/shadcn-registry.ts). Direct users to the ZIP or create command when a registry client cannot create an application. MCP exposes read-only queries.

- Keep registry schema, source revision and UI version separate. Inspect the [solution definitions](scripts/solutions.ts) for IDs, kind, title, entry, routes, tags, requirements, dependencies, files and digests. Check the emitted schema before assuming optional aliases, peer constraints, preview metadata or migrations are present.
- Resolve dependencies in order and deduplicate shared files. Reject unknown IDs, cycles, incompatible requirements, conflicting targets, path traversal, symlink escapes and invalid digests before writing.
- Commit `voidmix.json` and `voidmix.lock.json` with the source. Preserve a backup before migrating older locks. Compare the recorded base, local edits and incoming source using `update --merge`. Review the plan before adding `--write`.
- Check ownership and edits before opting into `--prune`. Stop the batch on conflict. A handled write error restores files and lock. Recover from version control after unexpected process termination.

## Delivery sequence

| Phase           | Owner                      | Depends on              | Exit criteria                                                                                               | Person-weeks |
| --------------- | -------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------- | ------------ |
| P0 · Baseline   | Release lead               | —                       | Capture exports, 84 legacy blocks and screens, starter commands, sizes and screenshots. Assign test owners. | 1–2          |
| P1 · Approvals  | Tooling and workflow leads | P0                      | Search, install, edit and upgrade with conflicts. Settle manifest, route, service and test interfaces.      | 3–4          |
| P2 · Components | UI lead                    | P0                      | Complete C01–C10 and I01–I03, beginning with tables, forms, layout and files.                               | 6–9          |
| P3 · Workflows  | Workflow lead              | P1 and relevant P2 work | Verify B01–B09, S01–S10, H01–H04 and A01–A11 alone and together.                                            | 10–15        |
| P4 · Starters   | Application lead           | P1, then P3 modules     | Validate T01–T07, file selection and legacy entry points.                                                   | 5–7          |
| P5 · Discovery  | Tooling lead               | P1                      | Complete D01–D06 across registry, preview, search, updates, docs, MCP and AI tools.                         | 4–6          |
| P6 · Release    | Release lead               | P2–P5                   | Record V01–V05, integration evidence, rehearsal, CI and live checks.                                        | 3–5          |

The original estimate included implementation, documentation, tests and review. It totaled 32–48 person-weeks, or 16–24 weeks with two full-time engineers working in parallel under ideal conditions and support from design and QA. Dependencies and retests can change elapsed time.

## Run the quality suite

Start at the repository root. Install the Playwright engines before browser runs. Let the production build finish before testing its outputs. The [CI quality action](.github/actions/quality/action.yml) is the shared reference.

```sh
bun install --frozen-lockfile
bun run check
bun run test:ui
bun run test:visual
bun run test:matrix
bun run test:perf
bun run test:e2e
bun run test:workspace apps/docs/.output/public/downloads/workspace.zip
bun run test:compat
bun run test:solutions
bun run test:candidate
bun run test:solution-matrix
bun run test:solution-matrix --full
bun run test:review-desk
bun run test:templates
bun run pack:starters
bun run test:examples
bun run test:vite
bun run test:tanstack-start
```

Stop for data loss, authorization bypass, inaccessible core interactions, install or upgrade failures, incompatible public APIs or unexplained size regressions. Preserve the existing budgets. Record manual evidence against the [acceptance criteria](SCOPE-0.6.md).

## Publish once and verify

1. **Rehearse in isolation.** Apply `bun run version-packages` in a disposable copy. Confirm only the intended web release, run the suite, `bun run test:pkg:ui` and `bun run release:dry-run`. Check the candidate tarball in a clean application and an isolated Kipivo checkout.
2. **Check downloads.** In that versioned copy, run `VOIDMIX_PUBLIC_UI_VERSION=0.6.0 bun run build` followed by `node scripts/check-downloads.mjs`. Keep candidate downloads private until the dependency is available publicly. Preserve the previous site and registry for rollback.
3. **Review the two PRs.** Confirm the integration PR’s latest CI and all pre-release criteria before merging to `canary`. Review the [Version Packages PR](.github/workflows/version-packages.yml) for 0.6.0, changelog, lockfile, migration notes and CI. Merging its UI package version change triggers the [release workflow](.github/workflows/release.yml).
4. **Verify public delivery.** Check the npm OIDC publish, clean install, GitHub Release and `@voidmix/ui@0.6.0` tag against the version commit on `canary`. Verify the [Cloudflare deployment](.github/workflows/deploy-cloudflare.yml), registry, seven starters, CLI and legacy links. Record the results in V05. Update Kipivo separately.
5. **Recover safely.** Stop a failed rehearsal before merging. Restore the last verified site and manifest if downloads break. If npm succeeded but tagging or verification failed, reconcile the existing version and commit before repairing the missing step. Pin affected consumers to the prior version and ship a new patch for package defects. Preserve local source edits.
