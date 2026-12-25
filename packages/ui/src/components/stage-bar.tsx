"use client";

import Tick01Icon from "@hugeicons/core-free-icons/Tick01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { type ComponentPropsWithoutRef } from "react";
import { useControllableState } from "../hooks";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";

export interface StageItem {
  id: string;
  label: string;
  meta?: string;
}

export interface StageBarProps extends Omit<ComponentPropsWithoutRef<"ol">, "onChange"> {
  stages: StageItem[];
  value?: string;
  defaultValue?: string;
  onChange?: (stageId: string) => void;
  interactive?: boolean;
}

export function StageBar({
  stages,
  value,
  defaultValue,
  onChange,
  interactive = true,
  className,
  ...props
}: StageBarProps) {
  const [activeId, setActiveId] = useControllableState<string>({
    value,
    defaultValue: defaultValue ?? stages[0]?.id ?? "",
    onChange,
  });

  const activeIndex = Math.max(
    0,
    stages.findIndex((s) => s.id === activeId),
  );

  return (
    <ol
      data-slot="stage-bar"
      aria-label="Workflow stages"
      className={cn("m-0 grid list-none gap-1.5 p-0 sm:grid-flow-col sm:auto-cols-fr", className)}
      {...props}
    >
      {stages.map((stage, idx) => {
        const isCompleted = idx < activeIndex;
        const isCurrent = idx === activeIndex;

        const content = (
          <>
            <span
              aria-hidden="true"
              className={cn(
                "inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums",
                isCompleted
                  ? "bg-success-soft text-success"
                  : isCurrent
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground",
              )}
            >
              {isCompleted ? (
                <HugeiconsIcon icon={Tick01Icon} size={11} aria-hidden="true" />
              ) : (
                idx + 1
              )}
            </span>
            <span className="min-w-0 flex-1 text-left">
              <span className="block truncate text-xs font-medium">{stage.label}</span>
              {stage.meta && (
                <span className="block truncate text-[10px] text-muted-foreground">
                  {stage.meta}
                </span>
              )}
            </span>
          </>
        );

        const cellClass = cn(
          "flex w-full items-center gap-2 rounded-control border px-3 py-2 transition-colors",
          isCurrent
            ? "border-primary bg-accent/60 text-foreground"
            : isCompleted
              ? "border-border bg-card text-foreground"
              : "border-border bg-background text-muted-foreground",
          interactive && "cursor-pointer hover:border-input hover:text-foreground",
          focus,
        );

        return (
          <li
            key={stage.id}
            data-state={isCurrent ? "current" : isCompleted ? "completed" : "upcoming"}
          >
            {interactive ? (
              <button
                type="button"
                aria-current={isCurrent ? "step" : undefined}
                onClick={() => setActiveId(stage.id)}
                className={cellClass}
              >
                {content}
              </button>
            ) : (
              <div aria-current={isCurrent ? "step" : undefined} className={cellClass}>
                {content}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
