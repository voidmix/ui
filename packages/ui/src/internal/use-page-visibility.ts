import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
function notify() {
  listeners.forEach((listener) => listener());
}
export function subscribeVisibility(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) document.addEventListener("visibilitychange", notify);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) document.removeEventListener("visibilitychange", notify);
  };
}
const visible = () => !document.hidden;
const serverVisible = () => true;
export function usePageVisibility() {
  return useSyncExternalStore(subscribeVisibility, visible, serverVisible);
}
