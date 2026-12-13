import { useRef, useState } from "react";
import { useIsomorphicLayoutEffect } from "../lib/use-isomorphic-layout-effect";

export function useTransaction(scope: unknown) {
  const active = useRef<symbol | null>(null);
  const [state, setState] = useState<"pending" | "failed">();
  useIsomorphicLayoutEffect(() => {
    setState(undefined);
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
    setState("pending");
    try {
      const result = await work();
      if (active.current === id) {
        commit(result);
        setState(undefined);
      }
    } catch {
      if (active.current === id) {
        setState("failed");
        onError?.();
      }
    } finally {
      if (active.current === id) active.current = null;
    }
  }
  return { run, pending: state === "pending", failed: state === "failed" };
}
