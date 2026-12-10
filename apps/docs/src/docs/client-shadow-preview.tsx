import { lazy, useSyncExternalStore } from "react";
import type { ShadowPreviewProps } from "./shadow-preview";

const ShadowPreview = import.meta.env.SSR ? null : lazy(() => import("./shadow-preview"));
const emptySubscribe = () => () => {};

export function useHydrated() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

export function ClientShadowPreview(props: ShadowPreviewProps) {
  const hydrated = useHydrated();
  return ShadowPreview && hydrated ? <ShadowPreview {...props} /> : props.fallback;
}
