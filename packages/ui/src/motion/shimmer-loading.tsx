"use client";

import { motion, useReducedMotion } from "motion/react";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "../lib/utils";

export type SkeletonProps = {
  width?: number | string;
  height?: number | string;
  radius?: number | string;
  circle?: boolean;
  className?: string;
  style?: CSSProperties;
};

export type ShimmerLoadingProps = {
  children: ReactNode;
  duration?: number;
  className?: string;
};

function length(value: number | string | undefined) {
  return typeof value === "number" ? `${value}px` : value;
}

export function Skeleton({ width, height, radius, circle, className, style }: SkeletonProps) {
  const reduced = useReducedMotion();
  const widthValue = length(width);
  const vars = {
    "--ui-skeleton-width": widthValue,
    "--ui-skeleton-height": circle ? (widthValue ?? length(height)) : length(height),
    "--ui-skeleton-radius": circle ? "50%" : length(radius),
    ...style,
  } as CSSProperties;

  return (
    <motion.span
      className={cn(
        "block h-[var(--ui-skeleton-height,0.75rem)] w-[var(--ui-skeleton-width,100%)] max-w-full flex-none rounded-[var(--ui-skeleton-radius,0.375rem)] bg-muted",
        "motion-safe:bg-[linear-gradient(100deg,transparent_30%,var(--card)_50%,transparent_70%)] motion-safe:[background-attachment:fixed] motion-safe:[background-size:150vw_100%]",
        className,
      )}
      aria-hidden="true"
      style={vars}
      initial={false}
      animate={reduced ? undefined : { backgroundPosition: ["-50vw 0", "100vw 0"] }}
      transition={{ duration: 2.2, ease: "linear", repeat: Infinity }}
    />
  );
}

export function ShimmerLoading({ children, duration = 2, className }: ShimmerLoadingProps) {
  const reduced = useReducedMotion();
  const animate = !reduced && duration > 0;

  return (
    <motion.span
      className={cn(
        "inline-block text-muted-foreground",
        animate &&
          "bg-[linear-gradient(90deg,var(--muted-foreground)_40%,var(--foreground)_50%,var(--muted-foreground)_60%)] bg-clip-text text-transparent [background-size:300%_100%]",
        className,
      )}
      initial={false}
      animate={animate ? { backgroundPosition: ["100% 0", "0% 0"] } : undefined}
      transition={{ duration, ease: "linear", repeat: Infinity }}
    >
      {children}
    </motion.span>
  );
}
