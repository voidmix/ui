"use client";

import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon";
import Clock01Icon from "@hugeicons/core-free-icons/Clock01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ComponentPropsWithoutRef } from "react";
import { cn } from "../lib/utils";

export type TargetCountdownStatus = "on-track" | "at-risk" | "breached" | "completed";

export interface TargetCountdownProps extends ComponentPropsWithoutRef<"div"> {
  label: string;
  remainingText: string;
  status?: TargetCountdownStatus;
  progress?: number;
  dueLabel?: string;
  compact?: boolean;
}

const STATUS_STYLE: Record<TargetCountdownStatus, { badge: string; bar: string; text: string }> = {
  "on-track": {
    badge: "bg-success-soft text-success",
    bar: "bg-success",
    text: "text-success",
  },
  "at-risk": {
    badge: "bg-warning-soft text-warning",
    bar: "bg-warning",
    text: "text-warning",
  },
  breached: {
    badge: "bg-destructive-soft text-destructive",
    bar: "bg-destructive",
    text: "text-destructive",
  },
  completed: {
    badge: "bg-muted text-muted-foreground",
    bar: "bg-primary",
    text: "text-muted-foreground",
  },
};

export function TargetCountdown({
  label,
  remainingText,
  status = "on-track",
  progress,
  dueLabel,
  compact = false,
  className,
  ...props
}: TargetCountdownProps) {
  const tone = STATUS_STYLE[status];
  const clampedProgress =
    typeof progress === "number" ? Math.max(0, Math.min(100, progress)) : undefined;

  if (compact) {
    return (
      <div
        data-slot="target-countdown"
        data-status={status}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium tabular-nums",
          tone.badge,
          className,
        )}
        {...props}
      >
        <HugeiconsIcon
          icon={status === "completed" ? CheckmarkCircle02Icon : Clock01Icon}
          size={13}
          aria-hidden="true"
        />
        <span>{label}</span>
        <span aria-hidden="true">·</span>
        <span className="font-mono font-semibold">{remainingText}</span>
      </div>
    );
  }

  return (
    <div
      data-slot="target-countdown"
      data-status={status}
      className={cn(
        "space-y-2 rounded-panel border border-border bg-card p-3.5 text-card-foreground shadow-xs",
        className,
      )}
      {...props}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <HugeiconsIcon
            icon={status === "completed" ? CheckmarkCircle02Icon : Clock01Icon}
            size={14}
            className={tone.text}
            aria-hidden="true"
          />
          <span>{label}</span>
        </div>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums",
            tone.badge,
          )}
        >
          {remainingText}
        </span>
      </div>

      {clampedProgress !== undefined && (
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className={cn("h-full rounded-full transition-all", tone.bar)}
            style={{ width: `${clampedProgress}%` }}
          />
        </div>
      )}

      {dueLabel && <div className="text-[11px] text-muted-foreground">{dueLabel}</div>}
    </div>
  );
}
