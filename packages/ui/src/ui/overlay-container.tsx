import { createContext, useContext, useEffect, useState, type RefObject } from "react";

type PortalRef = RefObject<HTMLElement | null>;
export const OverlayContainer = createContext<PortalRef | undefined>(undefined);

export function useOverlayContainer() {
  return useContext(OverlayContainer);
}

function observeRoots(observer: MutationObserver, root: Document | ShadowRoot, seen: Set<Node>) {
  if (seen.has(root)) return;
  seen.add(root);
  observer.observe(root, { childList: true, subtree: true });
  for (const el of root.querySelectorAll("*")) {
    if (el.shadowRoot) observeRoots(observer, el.shadowRoot, seen);
  }
}

export function useResolvedPortalContainer(ref: PortalRef | undefined) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  // Parent DOM refs attach after child layout effects. Base UI treats an
  // explicit null as pending and an undefined container as document.body.
  useEffect(() => {
    const current = ref?.current ?? null;
    if (host !== current) setHost(current);
    if (!ref || current) return;
    // The container may also be mounted by a sibling in a later commit, including inside a ShadowRoot.
    const seen = new Set<Node>();
    const observer = new MutationObserver(() => {
      if (ref.current) {
        setHost(ref.current);
        observer.disconnect();
        return;
      }
      observeRoots(observer, document, seen);
    });
    observeRoots(observer, document, seen);
    return () => observer.disconnect();
  });
  if (!ref) return undefined;
  return host === ref.current ? host : null;
}

export function usePortalContainer(fallback?: PortalRef) {
  return useResolvedPortalContainer(useOverlayContainer() ?? fallback);
}
