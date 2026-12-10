import { useState, type RefObject } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "./use-isomorphic-layout-effect";

export function useRuleCardPosition(
  rule: number | null,
  root: RefObject<HTMLElement | null>,
  frame: RefObject<HTMLDivElement | null>,
  card: RefObject<HTMLDivElement | null>,
) {
  const [position, setPosition] = useState({ top: 0, left: 8 });

  useLayoutEffect(() => {
    const host = root.current;
    const scroller = frame.current;
    const popup = card.current;
    const row = scroller?.querySelector<HTMLElement>(`[data-row="${rule}"]`);
    if (rule === null || !host || !scroller || !popup || !row) return;

    const place = () => {
      const bounds = host.getBoundingClientRect();
      const anchor = row.getBoundingClientRect();
      const scale = bounds.width / host.offsetWidth || 1;
      const maxLeft = Math.max(8, host.clientWidth - popup.offsetWidth - 8);
      const left = Math.min(maxLeft, Math.max(8, (anchor.left - bounds.left) / scale + 40));
      const below = (anchor.bottom - bounds.top) / scale + 6;
      const above = (anchor.top - bounds.top) / scale - popup.offsetHeight - 6;
      const maxTop = Math.max(0, host.clientHeight - popup.offsetHeight);
      const top = below > maxTop && above >= 0 ? above : Math.min(maxTop, below);
      setPosition((previous) =>
        previous.left === left && previous.top === top ? previous : { left, top },
      );
    };

    place();
    const observer = new ResizeObserver(place);
    for (const node of [host, scroller, row, popup]) observer.observe(node);
    scroller.addEventListener("scroll", place, { passive: true });
    return () => {
      observer.disconnect();
      scroller.removeEventListener("scroll", place);
    };
  }, [rule, root, frame, card]);

  return position;
}
