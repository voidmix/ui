"use client";

import { createContext, useContext, useEffect, useState, type RefObject } from "react";

type PortalRef = RefObject<HTMLElement | null>;
export const OverlayContainer = createContext<PortalRef | undefined>(undefined);

export function useOverlayContainer() {
  return useContext(OverlayContainer);
}

function observeRoots(observer: MutationObserver, root: Document | ShadowRoot | Element) {
  if (root instanceof Element) {
    if (root.shadowRoot) observeRoots(observer, root.shadowRoot);
  } else {
    observer.observe(root, { childList: true, subtree: true });
  }
  for (const el of root.querySelectorAll("*")) {
    if (el.shadowRoot) observeRoots(observer, el.shadowRoot);
  }
}

export function useResolvedPortalContainer(ref: PortalRef | undefined) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  // Parent DOM refs attach after child layout effects. Base UI treats an
  // explicit null as pending and an undefined container as document.body.
  useEffect(() => {
    const current = ref?.current ?? null;
    if (host !== current) setHost(current);
  });
  useEffect(() => {
    if (!ref || ref.current) return;
    // The container may also be mounted by a sibling in a later commit, including inside a ShadowRoot.
    const observer = new MutationObserver((changes) => {
      if (ref.current) {
        setHost(ref.current);
        observer.disconnect();
        return;
      }
      for (const change of changes) {
        for (const node of change.addedNodes) {
          if (node instanceof Element && node.isConnected) observeRoots(observer, node);
        }
      }
    });
    observeRoots(observer, document);
    return () => observer.disconnect();
  }, [ref, host]);
  if (!ref) return undefined;
  return host === ref.current ? host : null;
}

export function usePortalContainer(fallback?: PortalRef) {
  return useResolvedPortalContainer(useOverlayContainer() ?? fallback);
}
