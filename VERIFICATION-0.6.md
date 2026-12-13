# Voidmix UI 0.6.0 verification record

2026-12-14 · `codex/ui-0-6` · Baseline `e9b7166` · [Release plan](RELEASE-0.6.md) · [Acceptance criteria](SCOPE-0.6.md)

**Hold publication.** Local evidence covers 62 of 65 checks. The development checkout retains version 0.5.0 and a [minor changeset](.changeset/complete-workflows.md). A separate copy produced the 0.6.0 candidate. No release tag or public npm publication is recorded here.

## Outstanding evidence

| ID  | Completed                                                                        | Still required                                                                                                                                    |
| --- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| V02 | Browser matrix, keyboard, simulated touch, accessibility roles and axe           | Test critical tasks with a screen reader and on physical touch hardware.                                                                          |
| V03 | Isolated Kipivo builds, input composition and draft restoration across processes | Select candidates with a system Chinese IME in the full desktop app. Verify real account authorization, sync and recovery across two devices.     |
| V05 | Local release and download rehearsals, prior PR checks                           | Verify CI on the latest PR commit before merging. After release, check the tag, npm install, site, seven starter downloads, CLI and legacy links. |

[PR #13](https://github.com/voidmix/ui/pull/13) has successful Production E2E records for [2daed11](https://github.com/voidmix/ui/actions/runs/49120515734) and [9769b11](https://github.com/voidmix/ui/actions/runs/49122942724). Those records apply to their respective commits.

## Reproduce a local candidate

Use Node 22.23.3 and Bun 1.4.5 to match the original UI verification environment. In an isolated copy, install dependencies and run `bun run version-packages` before building to reproduce the candidate version number. A regular checkout packs its current local version. Follow the [quality commands](RELEASE-0.6.md#run-the-quality-suite), then run `bun run pack:starters`.

Open `dist/examples/voidmix-examples.zip` for all eight projects or `dist/examples/review-desk.zip` for the independent integration. Follow the [examples guide](examples/README.md). For a browser preview, run `bun run dev` in the repository and open `/workspace/library.html#solution/approvals`.

| Project       | Reproduction                                                                                                                                                                                                    |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Travel desk   | Approve the Lyon hotel reimbursement with reason `deny-access`. Verify HTTP 403 and preserved input. Change to `lost-response`. The server commits before returning 503. Refresh and confirm a single decision. |
| Agent Console | Approve a failed run, retry and refresh. Compare original and retry IDs, then change and roll back a rollout.                                                                                                   |
| Chat          | Switch conversations with a draft, return and refresh. Send with Ctrl or Command plus Enter. Regenerate a reply, switch artifact versions and return to the message.                                            |
| Projects      | Upload a small file, assign a task, comment and attach the file. Reload and check the timeline.                                                                                                                 |

These examples use simulated services. Chat attachments need to be reselected after a reload. Billing snapshots are display data. Supply production identity, authorization, payments, model access and persistence in the host application.

## Automated results

| Area                                                                                        | Evidence                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Browser matrix](tests/ui/solution-matrix.mjs)                                              | The default run covered 30 routes on Chromium, Firefox and WebKit in two configurations with reduced motion. The 390 px dark RTL and 1280 px light LTR runs totaled 180 route checks and 60 Chromium axe scans. Each route had a content assertion, page error and horizontal overflow checks.       |
| Extended browser matrix                                                                     | `bun run test:solution-matrix --full` crossed three engines, two widths, two themes and two directions. All 720 route checks passed across 24 combinations, with 240 Chromium axe scans. Mobile widths simulated touch. Runs included normal and reduced motion.                                     |
| [Workflow tests](scripts/test-solutions.mjs)                                                | Verified approval and retry linkage, revoked access, replay, CSV cost reconciliation, missing and zero scores, rollback, cross-tab conflicts, offline drafts and attachments.                                                                                                                        |
| [Travel desk](scripts/test-review-desk.mjs)                                                 | Installed via a local HTTP registry, customized the service and exercised a three-way upgrade, denial and lost responses. WebKit sent a delayed rejection while Chromium approved the same train ticket. The stale request returned 409 and the mobile client showed the conflict and server result. |
| [Candidate cases](tests/ui/candidate.mjs)                                                   | Covered 16 cases including date boundaries in two time zones, invalid colors, OTP paste, permission changes, memory search, evaluation samples, missing attachments and data conflicts.                                                                                                              |
| [Workspace](scripts/test-workspace.mjs) and [browser regressions](tests/ui/regressions.mjs) | Verified late validation after deleting a row, grouped totals, child expansion and nested focus in both the document and Shadow DOM. Checked [18 animated aliases and eight symbols](SYMBOLS.md).                                                                                                    |
| [Templates](scripts/template-flows.mjs)                                                     | Installed and built seven standalone applications, tested mobile routes and exercised the main business flows. The legacy `agent` alias also passed installation, build and mobile startup.                                                                                                          |

## Compatibility and release rehearsal

- Compared 49 public paths, 94 source IDs and eight create commands against 0.5.0. Existing export conditions, dependencies, peers and theme files remained compatible. Unmodified `package.mjs` and `web-consumer.mjs` checked 365 Node ESM and strict TypeScript entries.
- Ran `node tests/compat/upgrade.mjs old.json new.json` against the two registries. Installed all 84 legacy entries outside the workspace subset, upgraded them and checked every digest and dependency. A second upgrade produced no changes.
- New table view fields are optional. Existing views still load. Calendar date buttons use relative positioning for markers. Public event signatures stayed compatible. Preview `update --merge` and check deleted paths before opting into `--prune`.
- Ran version generation, `bun run release:dry-run`, `bun run test:pkg:ui` and `bun run test:compat` in isolation. Production smoke, MCP, first paint, documentation, previews, UI, visual, browser and performance suites ran locally. All 15 budgets remained in place. The isolated SearchSymbol JavaScript measured 541 B gzip.
- Simulated the public version switch with `VOIDMIX_PUBLIC_UI_VERSION=0.6.0 bun run build` and `node scripts/check-downloads.mjs` in the versioned copy. The [pre-deployment check](scripts/check-downloads.mjs) compared 104 source IDs, 97 ZIPs with versioned dependencies and eight embedded packages. The standalone marketing link uses the published dependency in development. All eight projects in the combined archive use the candidate tarball.

## Defects found during verification

| Failure                                                     | Fix and regression coverage                                                                                                                                                                                                                       |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A stale agent memory draft could overwrite a newer edit.    | Show the server value and local draft together. Retested memory conflicts, rollout edits and revoked permissions. File actions use Web Locks when available and read the latest list before writing. Uploads and archives propagated across tabs. |
| A rejected name edit cleared the cell draft.                | Pass save state through context to keep the editing cell mounted. Repeated the two-window conflict.                                                                                                                                               |
| A docs build could reuse stale source downloads.            | Added 21 workflow source files and the public UI version variable to the build inputs and repeated the version-switch rehearsal.                                                                                                                  |
| The CLI accepted older installs that exposed only controls. | Check actual import paths against the export map. The [registry regression](scripts/test-registry.mjs) reports the missing upload path in a simulated 0.5.0 application.                                                                          |

## Isolated Kipivo checks

The original candidate tarball was installed in a separate copy of Kipivo at `b40ee26` on macOS 26.5.1 with Node 24.22.2. Desktop and web resolved 0.6.0. `pnpm check` completed with 38 tasks in the last Turbo group, including cached results. Three Rust cases were ignored and one desktop case was skipped.

- `pnpm run test:composer` in the desktop package passed 18 Chromium and WebKit cases for drafts, floating windows, approval targets, retries and context changes. Additional runs passed three web SSR, six API and six client cases covering login, registration, device revocation, offline state and cursor deduplication. API tests used isolated local services.
- A native WKWebView loaded the real composer fixture from Vite with simulated RPC. NSTextInputClient injected marked text `zhongwen` and committed a Chinese draft. Composition start, update and end fired with zero send requests. A second process using the same isolated WebKit data directory restored the draft and still made zero sends. The test directory was removed afterward. V03 tracks the remaining system IME and account tests.

### Desktop follow-up on December 14

Manual desktop testing exposed a second focus outline inside the composer. The revised candidate uses the enclosing frame for focus and the active theme for the send button. Buttons, icon buttons and select triggers use a neutral keyboard outline in the default themes. Pointer clicks on buttons leave no outline. The theme fixture checks light and dark modes, standalone inputs and emulated forced colors.

An isolated Kipivo desktop build used the revised UI tarball (SHA-256 `1df489e6c26d081fb81b02b2f94eeace7b4c9812ddc59f98f29905061285b9db`). The Chromium and WebKit composer suite passed 42 cases, including keyboard selection, task target confirmation and model labels. All 59 desktop tests passed with `KIPIVO_BROWSER_TEST=1`. These checks used fixtures and do not establish live provider availability, system IME behavior or cross-device sync.

## Local artifact checksums

These SHA-256 values identify local files under `dist/release-0.6-preview/`, which Git excludes. The original column identifies the artifacts used in the isolated Kipivo run. The English documentation build changed only `README.md` inside the UI tarball. The registry digest stayed the same.

The refreshed build passed the solution, travel desk, candidate, workspace and template suites. Archive checks covered 107 ZIPs, 115 Markdown entries and eight matching copies of the UI tarball in the combined examples.

| Artifact                  | Original candidate                                                 | English documentation build                                        |
| ------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------ |
| `voidmix-ui-0.6.0.tgz`    | `be54ffbb7a32da1003861550f0f9f40266bd281bcddf54f8cc0a844e88bee85a` | `692b7c75d825b3c45d8a54f4d4e162dae0f98c15d7d79189faa1ef344a42eff1` |
| `downloads/registry.json` | `43a73fdf5733cb6d98dffbc45b4926f22c7bf76d1a7d36274ddd3db21958a750` | `43a73fdf5733cb6d98dffbc45b4926f22c7bf76d1a7d36274ddd3db21958a750` |
| `review-desk.zip`         | `7628102ce1a9fa6cd8b3027e00bdd499145906376408d83837c9613d67b74afb` | `0951f69b23747c384cd610d89d7ec3bf21b73c33599236aa40a370b099a04da0` |
| `voidmix-examples.zip`    | `ff435515ae47286a957e1098cee8dfb78a6b393066b2e79645b23d40fa2c124c` | `334fcc45f1cf42491769af22a0e0b94b4cde2fe74e90535e43cb59fa89ced548` |
