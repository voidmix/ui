"use client";

import { useSyncExternalStore } from "react";

const query = "(prefers-reduced-motion: reduce)";
let media: MediaQueryList | undefined;
const getMedia = () =>
  (media ??= typeof window === "undefined" ? undefined : window.matchMedia?.(query));

function subscribe(update: () => void) {
  const list = getMedia();
  list?.addEventListener("change", update);
  return () => list?.removeEventListener("change", update);
}

const snapshot = () => getMedia()?.matches ?? false;
const serverSnapshot = () => false;

export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}
