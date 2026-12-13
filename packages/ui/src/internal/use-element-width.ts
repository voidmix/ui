import { useState, type RefObject } from "react";
import { useIsomorphicLayoutEffect } from "../lib/use-isomorphic-layout-effect";

// Observe the padding box without rerendering when only height changes.
// The same ref may attach to a new keyed node (for example a different folder).
export function useElementWidth(ref: RefObject<HTMLElement | null>, key?: string) {
  const [width, setWidth] = useState(0);
  useIsomorphicLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setWidth(element.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, key]);
  return width;
}
