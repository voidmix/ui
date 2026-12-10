import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@voidmix/ui/hooks";

// The demo owns its data. This clock only advances visible, unattended previews.
export function usePreviewSteps(
  last: number,
  interval: number,
  { repeatAfter, paused = false }: { repeatAfter?: number; paused?: boolean } = {},
) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || paused || reduced) return;
    const delay = step === last ? repeatAfter : interval;
    if (delay === undefined) return;
    const timer = window.setTimeout(() => setStep(step === last ? 0 : step + 1), delay);
    return () => window.clearTimeout(timer);
  }, [visible, paused, reduced, step, last, interval, repeatAfter]);

  return { ref, step: reduced ? last : step, reduced, restart: () => setStep(0) };
}
