"use client";

import { cva } from "class-variance-authority";
import { type ComponentPropsWithRef, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { Glyph, type HugeIcon } from "../internal/glyph";

export type { HugeIcon };

export type BadgeTone = "neutral" | "info" | "success" | "warning" | "danger" | "purple";

export type BadgeProps = ComponentPropsWithRef<"span"> & {
  tone?: BadgeTone;
  size?: "sm" | "md";
  dot?: boolean;
  live?: boolean;
  icon?: ReactNode | HugeIcon;
  count?: number;
  max?: number;
};

const TONES: BadgeTone[] = ["neutral", "info", "success", "warning", "danger", "purple"];

const badgeVariants = cva(
  "inline-flex shrink-0 items-center box-border max-w-full font-medium whitespace-nowrap align-middle tabular-nums tracking-normal antialiased",
  {
    variants: {
      tone: {
        neutral: "bg-muted text-muted-foreground",
        info: "bg-info-soft text-info",
        success: "bg-success-soft text-success",
        warning: "bg-warning-soft text-warning",
        danger: "bg-destructive-soft text-destructive",
        purple: "bg-chart-5/15 text-chart-5",
      },
      size: {
        sm: "h-5 gap-1 rounded-[calc(var(--radius-sm)-1px)] px-2 text-[11px] leading-4",
        md: "h-[22px] gap-[5px] rounded-sm px-[9px] text-xs leading-4",
      },
    },
    defaultVariants: {
      tone: "neutral",
      size: "sm",
    },
  },
);

export function Badge({
  tone = "neutral",
  size = "sm",
  dot,
  live,
  icon,
  count,
  max = 99,
  className,
  children,
  ...rest
}: BadgeProps) {
  const hue = TONES.includes(tone) ? tone : "neutral";
  const scale = size === "md" ? "md" : "sm";
  const isCount = typeof count === "number" && Number.isFinite(count);
  const lead = isCount
    ? null
    : live || dot
      ? "dot"
      : icon != null && icon !== false
        ? "icon"
        : null;
  const empty = !isCount && !lead && (children == null || children === false || children === "");

  if (empty) return null;

  return (
    <span
      data-slot="badge"
      data-tone={hue}
      data-size={scale}
      data-count={isCount ? "" : undefined}
      data-lead={lead ?? undefined}
      className={cn(
        badgeVariants({ tone: hue, size: scale }),
        lead && (scale === "md" ? "ps-[7px]" : "ps-1.5"),
        isCount && [
          "justify-center rounded-full px-[5px]",
          scale === "md" ? "min-w-[22px]" : "min-w-5",
        ],
        className,
      )}
      {...rest}
    >
      {lead === "dot" && (
        <span
          data-slot="badge-dot"
          data-live={live ? "" : undefined}
          className={cn(
            "relative mx-px size-1.5 shrink-0 rounded-full",
            hue === "neutral" ? "bg-muted-foreground/60" : "bg-current",
            live &&
              "after:content-[''] after:absolute after:inset-0 after:rounded-full after:bg-inherit after:opacity-50 after:animate-ping motion-reduce:after:animate-none motion-reduce:after:opacity-0",
          )}
          aria-hidden="true"
        />
      )}
      {lead === "icon" && (
        <span
          data-slot="badge-icon"
          className={cn(
            "grid shrink-0 place-items-center [&_svg]:block [&_svg]:size-full [&_img]:block [&_img]:size-full",
            scale === "md" ? "size-[13px]" : "size-3",
          )}
          aria-hidden="true"
        >
          <Glyph icon={icon} strokeWidth={2} />
        </span>
      )}
      {isCount ? (
        formatCount(count, max)
      ) : (
        <span data-slot="badge-label" className="min-w-0 truncate">
          {children}
        </span>
      )}
    </span>
  );
}

const formatCount = (count: number, max: number) => {
  const n = Math.max(0, Math.floor(count));
  const top = Math.max(0, Math.floor(Number.isFinite(max) ? max : 99));
  const format = (v: number) => new Intl.NumberFormat().format(v);
  return n > top ? `${format(top)}+` : format(n);
};
