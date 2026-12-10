import { useEffect, useState } from "react";

// Each component family owns its timer so mounting another family never shifts its ticks.
export function createUseNow(interval: number) {
  const ticker = { subs: new Set<() => void>(), id: 0 };
  return function useNow(active: boolean) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
      if (!active) return;
      const tick = () => setNow(Date.now());
      tick();
      ticker.subs.add(tick);
      if (!ticker.id)
        ticker.id = window.setInterval(() => ticker.subs.forEach((f) => f()), interval);
      return () => {
        ticker.subs.delete(tick);
        if (!ticker.subs.size) {
          window.clearInterval(ticker.id);
          ticker.id = 0;
        }
      };
    }, [active]);
    return now;
  };
}
