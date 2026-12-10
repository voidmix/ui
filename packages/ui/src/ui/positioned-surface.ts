import type { CSSProperties } from "react";

export const positionedPanel =
  "origin-(--transform-origin) motion-safe:transition-[opacity,scale] motion-safe:duration-150 data-starting-style:opacity-0 data-ending-style:opacity-0 data-starting-style:scale-95 data-ending-style:scale-95";

export const animatedPanelOrigin = "origin-(--transform-origin)";

export function surfaceWidth(value?: number | string, style?: CSSProperties) {
  return {
    "--ui-panel-width": typeof value === "number" ? `${value}px` : value,
    ...style,
  } as CSSProperties;
}

export const availableWidth = "max-w-[min(var(--available-width),calc(100vw_-_1rem))]";
