"use client";

import { useCallback, useRef, useState } from "react";

export interface UseControllableStateOptions<T> {
  value?: T;
  defaultValue: T | (() => T);
  onChange?: (value: T) => void;
}

export function useControllableState<T>({
  value,
  defaultValue,
  onChange,
}: UseControllableStateOptions<T>): readonly [T, (next: T | ((prev: T) => T)) => void] {
  const [uncontrolled, setUncontrolled] = useState<T>(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? value : uncontrolled;

  const renderedValue = useRef(current);
  renderedValue.current = current;
  const currentRef = useRef(current);
  currentRef.current = current;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const setValue = useCallback(
    (next: T | ((prev: T) => T)) => {
      const resolved =
        typeof next === "function" ? (next as (prev: T) => T)(currentRef.current) : next;
      if (Object.is(resolved, currentRef.current)) return;
      currentRef.current = resolved;
      if (controlled) {
        // Chain synchronous updaters, then defer to the value the host actually rendered.
        queueMicrotask(() => {
          currentRef.current = renderedValue.current;
        });
      } else setUncontrolled(resolved);
      onChangeRef.current?.(resolved);
    },
    [controlled],
  );

  return [current, setValue] as const;
}
