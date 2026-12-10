/* Smoothly animates container height whenever its children resize or swap. */
"use client";

import {
  AutoHeight as BaseAutoHeight,
  type AutoHeightProps as BaseAutoHeightProps,
} from "@animate-ui/react/primitives/effects/auto-height";
import type { DependencyList, ReactNode } from "react";
import type { Transition } from "motion/react";
import { cn } from "../lib/utils";

export type AutoHeightProps = BaseAutoHeightProps & {
  /** Content whose height changes should animate smoothly. */
  children: ReactNode;
  /** Optional dependency list to re-measure when layout changes without child swaps. */
  deps?: DependencyList;
  /** Override the default spring height transition. */
  transition?: Transition;
  /** Additional classes applied to the animated outer container. */
  className?: string;
};

export function AutoHeight({ className, ...props }: AutoHeightProps) {
  return <BaseAutoHeight className={cn("min-w-0", className)} {...props} />;
}
