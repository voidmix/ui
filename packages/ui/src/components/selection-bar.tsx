"use client";

import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";
import { Button } from "./button";

export interface SelectionBarAction {
  id: string;
  label: string;
  icon?: ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "destructive";
  onClick: () => void;
  disabled?: boolean;
}

export interface SelectionBarProps extends ComponentPropsWithoutRef<"div"> {
  count: number;
  total?: number;
  label?: string;
  actions: SelectionBarAction[];
  onSelectAll?: () => void;
  onClear: () => void;
}

export function SelectionBar({
  count,
  total,
  label = "selected",
  actions,
  onSelectAll,
  onClear,
  className,
  ...props
}: SelectionBarProps) {
  if (count <= 0) return null;

  return (
    <div
      data-slot="selection-bar"
      role="region"
      aria-label="Bulk selection actions"
      className={cn(
        "inline-flex flex-wrap items-center gap-2 rounded-panel border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-float",
        className,
      )}
      {...props}
    >
      <div className="flex items-center gap-2 pr-1">
        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 font-mono text-[11px] font-semibold text-primary-foreground tabular-nums">
          {count}
        </span>
        <span className="font-medium text-foreground">
          {total ? `of ${total} ${label}` : label}
        </span>
        {onSelectAll && total && count < total && (
          <button
            type="button"
            onClick={onSelectAll}
            className={cn(
              "cursor-pointer font-medium text-primary underline underline-offset-4 hover:opacity-80",
              focus,
            )}
          >
            Select all
          </button>
        )}
      </div>

      <span aria-hidden="true" className="h-4 w-px bg-border" />

      <div className="flex flex-wrap items-center gap-1.5">
        {actions.map((action) => (
          <Button
            key={action.id}
            type="button"
            size="sm"
            variant={action.variant ?? "secondary"}
            icon={action.icon}
            disabled={action.disabled}
            onClick={action.onClick}
          >
            {action.label}
          </Button>
        ))}
      </div>

      <button
        type="button"
        onClick={onClear}
        aria-label="Clear selection"
        title="Clear selection"
        className={cn(
          "ml-0.5 inline-flex size-7 cursor-pointer items-center justify-center rounded-control text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
          focus,
        )}
      >
        <HugeiconsIcon icon={Cancel01Icon} size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
