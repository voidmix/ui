import { subscribeVisibility } from "./use-page-visibility";
import { useEffect, useState } from "react";

const clocks = new Map<number, (active: boolean) => number>();
// Share each cadence across component families. Resume from wall time after a hidden tab returns.
export function createUseNow(interval: number) {
  const existing = clocks.get(interval);
  if (existing) return existing;
  const subscribers = new Set<(time: number) => void>();
  let unsubscribe: (() => void) | undefined;
  let timer: number | undefined;
  const publish = () => {
    const time = Date.now();
    subscribers.forEach((update) => update(time));
  };
  const sync = () => {
    window.clearInterval(timer);
    if (document.hidden) return;
    publish();
    timer = window.setInterval(publish, interval);
  };
  function useNow(active: boolean) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
      if (!active) return;
      subscribers.add(setNow);
      if (subscribers.size === 1) {
        unsubscribe = subscribeVisibility(sync);
        sync();
      } else setNow(Date.now());
      return () => {
        subscribers.delete(setNow);
        if (!subscribers.size) {
          unsubscribe?.();
          window.clearInterval(timer);
        }
      };
    }, [active]);
    return now;
  }
  clocks.set(interval, useNow);
  return useNow;
}
