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
  function capture() {
    const sent = revision.current;
    const current = () => sent === revision.current;
    return {
      current,
      clear() {
        if (current()) edit((value) => (value === text ? "" : value));
      },
    };
  }
  return [text, edit, capture] as const;
}
