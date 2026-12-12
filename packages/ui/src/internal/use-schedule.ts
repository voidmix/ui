import { useRef, useMemo } from "react";
import { useIsomorphicLayoutEffect } from "../lib/use-isomorphic-layout-effect";

// One-shot work owned by the mounted component, including work queued from event handlers.
export function useSchedule() {
  const jobs = useRef(new Set<() => void>());
  const mounted = useRef(false);
  useIsomorphicLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      jobs.current.forEach((cancel) => cancel());
      jobs.current.clear();
    };
  }, []);
  return useMemo(
    () => ({
      delay(callback: () => void, ms: number) {
        if (!mounted.current) return;
        const id = window.setTimeout(() => {
          jobs.current.delete(cancel);
          callback();
        }, ms);
        const cancel = () => window.clearTimeout(id);
        jobs.current.add(cancel);
      },
      frame(callback: FrameRequestCallback) {
        if (!mounted.current) return;
        const id = window.requestAnimationFrame((now) => {
          jobs.current.delete(cancel);
          callback(now);
        });
        const cancel = () => window.cancelAnimationFrame(id);
        jobs.current.add(cancel);
      },
    }),
    [],
  );
}
