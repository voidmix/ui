# Travel desk

This is an existing Vite application with a custom HTTP service. Copy this directory outside the monorepo, then use the downloaded CLI and registry from the same build. The automated version of this example runs with `bun run test:review-desk` in the Voidmix repository after building the docs.

```sh
bun voidmix.ts init --write
bun voidmix.ts add solution/approvals --registry https://ui.voidmix.com/downloads/registry.json --write
bun install
bun run dev
```

## Try it

Review a hotel charge in two tabs. Use the reason `deny-access` to simulate a permission error and `lost-response` to simulate a successful decision with a failed HTTP response. Refresh the history to see the server result. Restart the Vite process to reset the in-memory records. No real expense is processed.

Replace the Vite middleware with a service that authenticates the reviewer and persists decisions, revisions and request IDs in one transaction. Customize the local features, check `diff`, then preview `update --merge` with the same registry flag. Commit the lockfile together with the reviewed changes.
