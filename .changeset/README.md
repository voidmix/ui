# Changesets

This repository uses [Changesets](https://github.com/changesets/changesets) to manage versions and changelogs for `@voidmix/ui`, `@voidmix/ui-native`, and `@voidmix/charts`.

## Workflow

1. Record user-facing package changes:
   ```bash
   bun run changeset
   ```
2. Push to `canary`. The **Version Packages** GitHub Action automatically opens/updates a release PR running `bun run version-packages` (or run `bun run version-packages` locally).
3. After the version bump commit is on `canary`, tag and trigger npm OIDC publishing:
   ```bash
   bun run release:tag
   git push origin --tags
   ```

Each `@voidmix/<pkg>@<version>` tag triggers its corresponding Trusted Publishing workflow (`release.yml`, `release-native.yml`, or `release-charts.yml`).
