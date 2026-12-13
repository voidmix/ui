import type { FlowStep, FlowStepStatus } from "../components/flow-builder";
export type WorkflowEvent = { id: string; status: FlowStepStatus; time: number; detail?: string };
export function replay(
  events: readonly WorkflowEvent[],
  count = events.length,
): Record<string, FlowStepStatus> {
  return Object.fromEntries(events.slice(0, Math.max(0, count)).map((e) => [e.id, e.status]));
}
export async function executeWorkflow(
  steps: FlowStep[],
  handle: (step: FlowStep, signal: AbortSignal) => Promise<string | void>,
  {
    signal = new AbortController().signal,
    onEvent,
  }: { signal?: AbortSignal; onEvent?: (event: WorkflowEvent) => void } = {},
) {
  const ids = new Set<string>(),
    events: WorkflowEvent[] = [];
  function validate(nodes: FlowStep[]) {
    for (const node of nodes) {
      if (!node.id || ids.has(node.id)) throw Error("Duplicate or missing workflow step id");
      ids.add(node.id);
      const paths = node.paths ?? [];
      if (
        (node.kind === "branch") !== !!paths.length ||
        new Set(paths.map((p) => p.id)).size !== paths.length
      )
        throw Error("Invalid paths on " + node.id);
      for (const path of paths) validate(path.steps);
    }
  }
  validate(steps);
  function emit(id: string, status: FlowStepStatus, detail?: string) {
    const e = { id, status, time: Date.now(), detail };
    events.push(e);
    onEvent?.(e);
  }
  async function walk(nodes: FlowStep[], skip = false) {
    for (const node of nodes) {
      signal.throwIfAborted();
      if (skip) {
        emit(node.id, "skipped");
        for (const path of node.paths ?? []) await walk(path.steps, true);
        continue;
      }
      emit(node.id, "running");
      let result: string | void;
      try {
        result = await handle(node, signal);
        signal.throwIfAborted();
        if (node.kind === "branch" && !node.paths?.some((p) => p.id === result))
          throw Error("Unknown branch for " + node.id);
      } catch (e) {
        emit(node.id, signal.aborted ? "skipped" : "failed", String(e));
        throw e;
      }
      emit(node.id, "done", result || undefined);
      for (const path of node.paths ?? []) await walk(path.steps, path.id !== result);
    }
  }
  await walk(steps);
  return events;
}
