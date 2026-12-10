"use client";

import type { ComponentPropsWithRef, CSSProperties } from "react";
import { cn } from "../lib/utils";

type Length = number | string;

export type SkeletonProps = Omit<ComponentPropsWithRef<"span">, "children"> & {
  width?: Length;
  height?: Length;
  radius?: Length;
  line?: boolean | Length;
};

export function Skeleton({
  width = "100%",
  height = 12,
  radius,
  line,
  className,
  style,
  ...rest
}: SkeletonProps) {
  const bar = (
    <span
      {...(line ? {} : rest)}
      data-slot="skeleton"
      className={cn(
        "relative block shrink-0 box-border max-w-full overflow-hidden rounded-sm bg-foreground/[0.06] dark:bg-foreground/[0.09]",
        "after:content-[''] after:absolute after:inset-0 after:bg-gradient-to-r after:from-transparent after:via-card/85 dark:after:via-foreground/[0.06] after:to-transparent after:animate-skeleton-sweep motion-reduce:after:hidden",
        line ? undefined : className,
      )}
      style={{ width, height, borderRadius: radius, ...(line ? undefined : style) }}
      aria-hidden="true"
    />
  );

  if (!line) return bar;

  return (
    <span
      {...rest}
      data-slot="skeleton-line"
      className={cn("flex items-center min-w-0 max-w-full", className)}
      style={{ height: line === true ? "1lh" : line, ...style } as CSSProperties}
      aria-hidden="true"
    >
      {bar}
    </span>
  );
}

export type LoadingProps = Omit<ComponentPropsWithRef<"div">, "role"> & {
  label?: string;
};

export function Loading({ label = "Loading", className, children, ...rest }: LoadingProps) {
  return (
    <div
      {...rest}
      data-slot="loading"
      className={cn(
        "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:animation-duration-300 motion-safe:delay-150 motion-safe:fill-mode-both",
        className,
      )}
      role="status"
      aria-busy="true"
      aria-label={label}
    >
      {children}
    </div>
  );
}
