import type { ReactNode } from "react";

export const chars = (s: string) =>
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? Array.from(new Intl.Segmenter().segment(s), (g) => g.segment)
    : Array.from(s);

export const letters = (w: string) =>
  typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter().segment(w), (x) => x.segment)
    : Array.from(w);

export function hasText(value: ReactNode) {
  return value != null && typeof value !== "boolean" && value !== "";
}
