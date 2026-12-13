import type { RunEvent, RunCommand } from "./run";
type Request = Extract<RunEvent, { type: "approval" }>;
type Decision = Required<RunCommand>["decision"];
export type TaskResult<T> =
  | { status: "done"; value: T }
  | { status: "failed"; error: unknown }
  | { status: "stopped" };
/** Limit parallel work. Results use input order regardless of completion order. */
export async function runPool<T, R>(
  items: readonly T[],
  worker: (item: T, signal: AbortSignal) => Promise<R>,
  {
    concurrency = 3,
    signal = new AbortController().signal,
    onResult,
  }: {
    concurrency?: number;
    signal?: AbortSignal;
    onResult?: (index: number, result: TaskResult<R>) => void;
  } = {},
) {
  if (!Number.isSafeInteger(concurrency) || concurrency < 1)
    throw RangeError("Expected a positive concurrency limit");
  const results: TaskResult<R>[] = items.map(() => ({ status: "stopped" }));
  let next = 0;
  async function consume() {
    while (!signal.aborted && next < items.length) {
      const i = next++;
      try {
        const value = await worker(items[i], signal);
        if (!signal.aborted) results[i] = { status: "done", value };
      } catch (error) {
        if (!signal.aborted) results[i] = { status: "failed", error };
      }
      onResult?.(i, results[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(items.length, concurrency) }, consume));
  return results;
}
/** Applications must validate access and decision freshness on the service. */
export function createApprovalQueue(
  submit: (decision: Decision, signal: AbortSignal) => Promise<void>,
) {
  const inFlight = new Set<string>();
  return async function decide(
    requests: readonly Request[],
    approved: boolean,
    signal?: AbortSignal,
  ) {
    if (new Set(requests.map((r) => r.requestId)).size !== requests.length)
      throw Error("Duplicate approval request");
    return runPool(
      requests,
      async ({ requestId, expiresAt }, signal) => {
        if (!requestId || inFlight.has(requestId))
          throw Error("Approval already pending or missing");
        if (expiresAt !== undefined && Date.now() >= expiresAt) throw Error("Approval expired");
        inFlight.add(requestId);
        try {
          await submit({ requestId, approved }, signal);
        } finally {
          inFlight.delete(requestId);
        }
      },
      { signal, concurrency: 1 },
    );
  };
}
