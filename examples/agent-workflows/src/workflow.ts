import type { Command, Snapshot } from "./workspace";

// One instance per page in local mode, or one per demo server in HTTP mode.
export function createStore() {
  let snapshot: Snapshot = { revision: 0, requests: [] };
  return (command?: Command) => {
    if (command === undefined) return { snapshot, conflict: false };
    if (!command || typeof command.id !== "string" || !command.id || command.id.length > 128)
      throw new Error("Invalid task ID");
    const { id, action } = command;
    const { revision, requests } = snapshot;
    const current = requests.find((item) => item.id === id);
    if (action === "send") {
      const { task } = command;
      if (typeof task !== "string" || !task.trim() || task.length > 4096)
        throw new Error("Invalid task");
      // A lost response can be retried with the original ID, even after a decision.
      if (current) return { snapshot, conflict: current.task !== task };
      const updated = Date.now();
      snapshot = {
        revision: revision + 1,
        requests: [
          {
            id,
            task,
            requestId: crypto.randomUUID(),
            started: updated,
            updated,
            status: "waiting",
            name: "Reviewer",
            ask: "Allow this task?",
          },
          ...requests,
        ],
      };
    } else {
      if (
        !["approve", "reject", "retry", "dismiss"].includes(action) ||
        typeof command.requestId !== "string"
      )
        throw new Error("Invalid decision");
      const expected = action === "approve" || action === "reject" ? "waiting" : "failed";
      if (!current || current.requestId !== command.requestId || current.status !== expected)
        return { snapshot, conflict: true };
      const status = action === "reject" ? "failed" : action === "dismiss" ? "done" : "running";
      snapshot = {
        revision: revision + 1,
        requests: requests.map((item) =>
          item === current
            ? {
                ...item,
                requestId: crypto.randomUUID(),
                status,
                updated: Date.now(),
                ask: undefined,
                error: status === "failed" ? "Request denied" : undefined,
              }
            : item,
        ),
      };
    }
    return { snapshot, conflict: false };
  };
}
