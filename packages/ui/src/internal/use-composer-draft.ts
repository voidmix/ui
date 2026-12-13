import { useRef } from "react";
import {
  useControllableState,
  type UseControllableStateOptions,
} from "../hooks/use-controllable-state";
import { useIsomorphicLayoutEffect } from "../lib/use-isomorphic-layout-effect";

export function useComposerDraft(options: UseControllableStateOptions<string>) {
  const [text, edit] = useControllableState(options);
  const revision = useRef(0);
  useIsomorphicLayoutEffect(() => {
    revision.current++;
  }, [text]);

  // Retyping the same message is a new draft, even when its contents match.
  function clearOnDelivery() {
    const sent = revision.current;
    return () => {
      if (sent === revision.current) edit((current) => (current === text ? "" : current));
    };
  }
  return [text, edit, clearOnDelivery] as const;
}
