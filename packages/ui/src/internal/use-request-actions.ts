import type { ActionStatus } from "./use-transaction";
import { useRef, useReducer } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";

type Entry<T> = { revision: string; status: Exclude<ActionStatus, "idle">; value?: T };

// Scope local outcomes and in-flight callbacks to a single appearance of a request.
export function useRequestActions<T>(revisions: Map<string, string>) {
  const entries = useRef(new Map<string, Entry<T>>());
  const [, refresh] = useReducer((n) => n + 1, 0);
  useLayoutEffect(() => {
    for (const [id, entry] of entries.current) {
      if (revisions.get(id) !== entry.revision) entries.current.delete(id);
    }
  });
  useLayoutEffect(
    () => () => {
      entries.current.clear();
    },
    [],
  );
  function get(id: string) {
    const entry = entries.current.get(id);
    return entry?.revision === revisions.get(id) ? entry : undefined;
  }
  async function run(id: string, action: () => unknown, value?: T, commit?: () => void) {
    const revision = revisions.get(id);
    if (revision === undefined || get(id)?.status === "pending") return;
    const entry: Entry<T> = { revision, status: "pending", value: get(id)?.value };
    entries.current.set(id, entry);
    refresh();
    try {
      await action();
      if (entries.current.get(id) !== entry) return;
      commit?.();
      if (value === undefined) entries.current.delete(id);
      else entries.current.set(id, { revision, status: "success", value });
    } catch {
      if (entries.current.get(id) !== entry) return;
      entries.current.set(id, { revision, status: "failed", value: entry.value });
    }
    refresh();
  }
  return {
    get,
    run,
    pending: (id: string) => get(id)?.status === "pending",
    failed: [...entries.current.keys()].some((id) => get(id)?.status === "failed"),
  };
}
