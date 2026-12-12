# Agent workflows

For a standalone project, run `bun run pack:examples` at the repository root. Extract `dist/downloads/agent-workflows.zip` into an empty folder, run `npm install`, then `npm run dev`. The archive installs the published UI package and includes an editable dashboard in `src/blocks/run-operations-panel.tsx`.

For development with the local UI source, from the repository root, run `bun install --frozen-lockfile` and `bun --filter voidmix-agent-workflows dev`. Use `bun --filter voidmix-agent-workflows dev:api` for the HTTP demo. The example uses the local Web package. Send a task and check that the same request appears in Approvals and Dashboard. Approving in either view clears the other inbox. Rejecting a task exposes retry and dismiss actions in the dashboard.

## Try two tabs

With Node.js 22.22 or later, run `npm run dev:api` in the extracted project. Use the printed 127.0.0.1 URL.

1. Send a task in the first tab. Open the same URL in a second tab to see the pending card.
2. Approve in the first tab. In the second tab, deny the original request before refreshing.
3. The second tab shows a conflict notice and the latest decision. Choose **Refresh tasks** to fetch changes made in another tab.

`npm run dev` keeps tasks in the current page. `npm run dev:api` shares them through [a local HTTP server](./demo-api.mjs) until the server stops. Both use [the same in-memory store](./src/workflow.ts). The demo has no accounts, persistent storage or task executor. Keep it on loopback and use sample data.

## Production integration

[Workspace](./src/workspace.tsx) renders one versioned list of tasks. Use the `http` adapter in [src/main.tsx](./src/main.tsx) with your own same-origin service. Select it explicitly for your app. A default production build uses page-local data.

| Request         | Payload                        | Response                                                                              |
| --------------- | ------------------------------ | ------------------------------------------------------------------------------------- |
| GET /api/tasks  | None                           | The current snapshot with a numeric `revision` and a `requests` array, newest first   |
| POST /api/tasks | `{ action: "send", id, task }` | The committed snapshot. Replaying the same ID and task leaves the snapshot unchanged. |
| POST /api/tasks | `{ action, id, requestId }`    | The updated snapshot or HTTP 409 with the current snapshot for a stale decision       |

- Treat `id` as stable for the task and issue a fresh `requestId` for every transition. Approve or reject a waiting task. Retry or dismiss a failed task.
- Authenticate and authorize requests in your application. Check the revision and commit a decision atomically. Scope IDs and version counters to the workspace. Never execute task text directly.
- Increase the snapshot revision after each change. The page ignores older responses. Return the committed snapshot with the write so a later refresh failure leaves delivery intact.
- The page retains the ID of the last unacknowledged send while retrying the same text. For recovery across reloads, persist outstanding IDs in your application. Keep edits and permission checks separate from the demo.
- Return the real promise from callbacks. Keep the request locked across views until it settles. A rejected promise leaves the user free to try again.
- Set `locale` and `timeZone` on VoidmixProvider identically during SSR and hydration. The provider supplies English defaults and Chinese overrides for common workflow actions. Use `messages` to override individual labels. Pass user-authored content and product-specific titles in the selected language. Read `dir` from `useVoidmix()` and apply it to the document or a scoped container.

## Choosing components

Use QuickChat for a contextual conversation and ChatComposer for a full-page editor. Use ApprovalCard for one request and RunReviewQueue for multiple requests. RunOperationsPanel combines the queue, overview, and recap. Add ToolCallNetwork when individual call timings matter.

For Agent UI, the MCP tool `plan_workflow` accepts `chat`, `dashboard`, `approval` and `workspace`. It returns suggested imports, state updates and the same type-checked workspace example. The `contract` field of `get_component` lists locally declared props, defaults, controlled pairs and events. Inherited platform attributes and complex type constraints remain in the package declarations.
