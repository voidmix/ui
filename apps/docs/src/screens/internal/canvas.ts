import {
  useEffect,
  type Dispatch,
  type SetStateAction,
  type RefObject,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { getActiveElement } from "@voidmix/ui/lib/dom";

export type View = { x: number; y: number; k: number };
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function useCanvasWheel(
  vp: RefObject<HTMLDivElement | null>,
  engaged: RefObject<boolean>,
  zoomAt: (point: { x: number; y: number }, factor: number) => void,
  setView: Dispatch<SetStateAction<View>>,
) {
  useEffect(() => {
    const el = vp.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const r = el.getBoundingClientRect();
        const s = r.width / el.offsetWidth || 1;
        zoomAt(
          { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s },
          Math.exp(-e.deltaY * 0.01),
        );
        return;
      }

      const page = document.scrollingElement;
      if (!engaged.current && page && page.scrollHeight > page.clientHeight + 1) return;
      e.preventDefault();
      setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    };
    const leave = () => (engaged.current = false);
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);
}

// Double the grid spacing while zooming out to keep dots at least 16px apart.
export function gridStep(k: number) {
  let step = 20 * k;
  while (step < 16) step *= 2;
  return step;
}

export const typing = (el: EventTarget | null) =>
  el instanceof HTMLElement &&
  !!el.closest("input, textarea, select, [contenteditable], .ui-as-popover");

export const trapTab = (e: ReactKeyboardEvent<HTMLElement>) => {
  if (e.key !== "Tab") return;
  const list = [
    ...e.currentTarget.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input, textarea, [tabindex]:not([tabindex="-1"])',
    ),
  ].filter((el) => el.offsetParent !== null);
  if (!list.length) return;
  const first = list[0];
  const last = list[list.length - 1];
  if (e.shiftKey && (getActiveElement() === first || getActiveElement() === e.currentTarget))
    (e.preventDefault(), last.focus());
  else if (!e.shiftKey && getActiveElement() === last) (e.preventDefault(), first.focus());
};

export const roveRows = (e: ReactKeyboardEvent<HTMLElement>, selector: string) => {
  const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
  if (!step && e.key !== "Home" && e.key !== "End") return false;
  const list = [...e.currentTarget.querySelectorAll<HTMLElement>(selector)];
  const at = list.indexOf(getActiveElement() as HTMLElement);
  const next =
    e.key === "Home"
      ? list[0]
      : e.key === "End"
        ? list[list.length - 1]
        : list[clamp(at + step, 0, list.length - 1)];
  if (!next) return false;
  e.preventDefault();
  next.focus();
  return true;
};
