import { useRef, useState } from "react";
import { useIsomorphicLayoutEffect } from "../lib/use-isomorphic-layout-effect";

export type ActionStatus = "idle" | "pending" | "success" | "failed";

export function useTransaction(scope: unknown) {
  const active = useRef<symbol | null>(null);
  const [status, setStatus] = useState<ActionStatus>("idle");
  useIsomorphicLayoutEffect(() => {
    setStatus("idle");
    return () => {
      active.current = null;
    };
  }, [scope]);
  async function run<T>(
    work: () => T | Promise<T>,
    commit: (result: T) => void,
    onError?: () => void,
  ) {
    if (active.current) return;
    const id = Symbol();
    active.current = id;
    setStatus("pending");
    try {
      const result = await work();
      if (active.current === id) {
        commit(result);
        setStatus("success");
      }
    } catch {
      if (active.current === id) {
        setStatus("failed");
        onError?.();
      }
    } finally {
      if (active.current === id) active.current = null;
    }
  }
  return { run, status, pending: status === "pending", failed: status === "failed" };
}
