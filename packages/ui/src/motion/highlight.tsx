/* Sliding background highlight that glides between active or hovered items. */
"use client";

import {
  Highlight as BaseHighlight,
  HighlightItem,
  useHighlight,
  type HighlightItemProps,
  type HighlightProps,
} from "@animate-ui/react/primitives/effects/highlight";
import type { ElementType } from "react";
import { cn } from "../lib/utils";

export type { HighlightItemProps, HighlightProps };
export { HighlightItem, useHighlight };

export function Highlight<T extends ElementType = "div">({
  className,
  ...props
}: HighlightProps<T>) {
  return <BaseHighlight className={cn("rounded-control bg-muted", className)} {...props} />;
}
