import { createElement, type ReactNode } from "react";

export type HugeIcon = readonly (readonly [string, { readonly [key: string]: string | number }])[];

const isHugeIcon = (icon: unknown): icon is HugeIcon =>
  Array.isArray(icon) &&
  icon.length > 0 &&
  icon.every((part) => Array.isArray(part) && typeof part[0] === "string");

export function Glyph({
  icon,
  strokeWidth,
}: {
  icon?: ReactNode | HugeIcon;
  strokeWidth?: number;
}) {
  if (!isHugeIcon(icon)) return <>{icon}</>;
  return (
    <svg viewBox="0 0 24 24" fill="none" focusable="false">
      {icon.map(([tag, { key, ...attrs }], i) =>
        createElement(tag, {
          ...attrs,
          key: String(key ?? i),
          ...(strokeWidth !== undefined && "strokeWidth" in attrs ? { strokeWidth } : null),
        }),
      )}
    </svg>
  );
}
