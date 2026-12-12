"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export function useCopyFeedback(resetMs = 1500) {
  const [copied, setCopied] = useState(false);
  const attempt = useRef(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      attempt.current++;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const copy = useCallback(
    async (text: string): Promise<boolean> => {
      if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
        return false;
      }
      const id = ++attempt.current;
      try {
        await navigator.clipboard.writeText(text);
        if (attempt.current !== id) return true;
        setCopied(true);
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => {
          setCopied(false);
          timerRef.current = null;
        }, resetMs);
        return true;
      } catch {
        return false;
      }
    },
    [resetMs],
  );

  return { copied, copy } as const;
}
