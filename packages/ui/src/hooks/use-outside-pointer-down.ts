"use client";

import { useEffect, useRef, type RefObject } from "react";
import { getEventTarget } from "../lib/dom";

type ElementRef = RefObject<Element | null>;

export function useOutsidePointerDown(
  refs: ElementRef | readonly ElementRef[],
  onOutside: (event: PointerEvent) => void,
  enabled = true,
): void {
  const handlerRef = useRef(onOutside);
  handlerRef.current = onOutside;
  const refsRef = useRef(refs);
  refsRef.current = refs;

  useEffect(() => {
    if (!enabled || typeof document === "undefined") return;
    const listener = (event: PointerEvent) => {
      const target = getEventTarget(event);
      if (!(target instanceof Node)) return;
      const list = Array.isArray(refsRef.current)
        ? refsRef.current
        : [refsRef.current as ElementRef];
      const path = event.composedPath?.();
      if (
        list.some(({ current }) => current && (path?.includes(current) || current.contains(target)))
      )
        return;
      handlerRef.current(event);
    };
    document.addEventListener("pointerdown", listener);
    return () => document.removeEventListener("pointerdown", listener);
  }, [enabled]);
}
