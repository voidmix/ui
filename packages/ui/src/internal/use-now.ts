import { useEffect, useState } from "react";

// One visual clock per component family. Resume from wall time after a hidden tab returns.
export function createUseNow(interval: number) {
  const subscribers = new Set<(time: number) => void>();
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
  return function useNow(active: boolean) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
      if (!active) return;
      subscribers.add(setNow);
      if (subscribers.size === 1) {
        document.addEventListener("visibilitychange", sync);
        sync();
      } else setNow(Date.now());
      return () => {
        subscribers.delete(setNow);
        if (!subscribers.size) {
          document.removeEventListener("visibilitychange", sync);
          window.clearInterval(timer);
        }
      };
    }, [active]);
    return now;
  };
}
