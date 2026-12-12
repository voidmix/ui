# Agent workflows

From the repository root, run `bun install --frozen-lockfile` and `bun --filter voidmix-agent-workflows dev`. The example uses the local Web package. Send a task and check that the same request appears in Approvals and Dashboard. Approving in either view clears the other inbox. Rejecting a task exposes retry and dismiss actions in the dashboard.

## Production integration

[Workspace](./src/workspace.tsx) owns the chat messages and requests. [The demo transport](./src/main.tsx) only simulates a delay. Replace it with a server adapter that rejects on failure. For example, with an application session and same-origin endpoint, pass this function to the workspace.

```tsx
import type { Submit } from "./workspace";

const submit: Submit = async ({ id, requestId, task }, action) => {
  const response = await fetch("/api/agent/decisions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, requestId, action, task }),
  });
  if (!response.ok) throw new Error("Request failed");
};
```

- Assign a stable agent ID and a distinct request ID to each waiting state. The demo creates one agent per message. A persistent worker should use the ID returned by your backend.
- Authorize the action on the server, validate the current request revision and apply each decision once. Refetch on a conflict. Reconcile the local transition with the server event stream or the response before allowing another operation.
- Keep pending decisions in a shared store across views. The sample locks each request locally and releases it on failure. Return the actual promise from event callbacks so controls can show errors and allow retries.
- Pass `messages` and `onSend` to QuickChat to turn off simulated replies. For ApiKeyManager, supply `keys`, `createKey` and `onRevoke`. Avoid persisting revealed secrets in browser storage or logs.
- Set `locale` and `timeZone` on VoidmixProvider identically during SSR and hydration. The provider supplies English defaults and Chinese overrides for common workflow actions. Use `messages` to override individual labels. Pass user-authored content and product-specific titles in the selected language. Read `dir` from `useVoidmix()` and apply it to the document or a scoped container.

## Choosing components

Use QuickChat for a contextual conversation and ChatComposer for a full-page editor. Use ApprovalCard for one request and RunReviewQueue for multiple requests. RunOperationsPanel combines the queue, overview, and recap. Add ToolCallNetwork when individual call timings matter.

The MCP tool `plan_workflow` accepts `chat`, `dashboard`, `approval` and `workspace`. It returns suggested imports, state updates and the same type-checked workspace example. The `contract` field of `get_component` lists locally declared props, defaults, controlled pairs and events. Inherited platform attributes and complex type constraints remain in the package declarations.
