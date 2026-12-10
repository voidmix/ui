# Changesets

This repository uses [Changesets](https://github.com/changesets/changesets) to manage versions and changelogs for `@voidmix/ui`, `@voidmix/ui-native`, and `@voidmix/charts`.

## Automated Release Workflow

1. Record user-facing package changes:
   ```bash
   bun run changeset
   ```
2. Push to `canary`. The **Version Packages** GitHub Action automatically opens/updates a `chore(release): version packages` PR (bumping versions, `CHANGELOG.md`, and `bun.lock`).
3. Merge the **Version Packages** PR into `canary`. Merging updates `packages/*/package.json`, which automatically triggers the corresponding OIDC Trusted Publishing workflow (`release.yml`, `release-native.yml`, and/or `release-charts.yml`) to:
   - verify types, tests, and precompiled `dist/` tarballs,
   - publish new versions to npm with `--provenance`, and
   - create the `@voidmix/<pkg>@<version>` Git tag and GitHub Release automatically.
