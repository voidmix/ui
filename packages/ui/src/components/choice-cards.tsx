"use client";

import Tick01Icon from "@hugeicons/core-free-icons/Tick01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { useControllableState } from "../hooks";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";
import { Badge } from "./badge";

export interface ChoiceCardOption {
  value: string;
  title: string;
  description?: string;
  badge?: string;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface ChoiceCardsProps extends Omit<ComponentPropsWithoutRef<"div">, "onChange"> {
  options: ChoiceCardOption[];
  multiple?: boolean;
  value?: string[];
  defaultValue?: string[];
  onChange?: (values: string[]) => void;
  columns?: 1 | 2 | 3;
  "aria-label"?: string;
}

const GRID_COLS: Record<1 | 2 | 3, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-3",
};

export function ChoiceCards({
  options,
  multiple = false,
  value,
  defaultValue = [],
  onChange,
  columns = 2,
  className,
  "aria-label": ariaLabel = "Choice options",
  ...props
}: ChoiceCardsProps) {
  const [selected, setSelected] = useControllableState<string[]>({
    value,
    defaultValue,
    onChange,
  });

  const toggle = (optionValue: string) => {
    if (multiple) {
      const next = selected.includes(optionValue)
        ? selected.filter((v) => v !== optionValue)
        : [...selected, optionValue];
      setSelected(next);
    } else {
      setSelected([optionValue]);
    }
  };

  return (
    <div
      data-slot="choice-cards"
      role={multiple ? "group" : "radiogroup"}
      aria-label={ariaLabel}
      className={cn("grid gap-2.5", GRID_COLS[columns], className)}
      {...props}
    >
      {options.map((opt) => {
        const isSelected = selected.includes(opt.value);
        return (
          <button
            key={opt.value}
            type="button"
            role={multiple ? "checkbox" : "radio"}
            aria-checked={isSelected}
            disabled={opt.disabled}
            onClick={() => toggle(opt.value)}
            className={cn(
              "group relative flex cursor-pointer items-start gap-3 rounded-panel border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
              isSelected
                ? "border-primary bg-accent/55 text-foreground shadow-xs"
                : "border-border bg-card text-card-foreground hover:border-input hover:bg-muted/40",
              focus,
            )}
          >
            {opt.icon && (
              <span
                className={cn(
                  "mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-control border",
                  isSelected
                    ? "border-primary/30 bg-background text-primary"
                    : "border-border bg-muted/60 text-muted-foreground",
                )}
              >
                {opt.icon}
              </span>
            )}

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-foreground">{opt.title}</span>
                {opt.badge && <Badge size="sm">{opt.badge}</Badge>}
              </div>
              {opt.description && (
                <p className="m-0 text-xs leading-relaxed text-muted-foreground">
                  {opt.description}
                </p>
              )}
            </div>

            <span
              aria-hidden="true"
              className={cn(
                "mt-0.5 inline-flex size-4 shrink-0 items-center justify-center border transition-colors",
                multiple ? "rounded-sm" : "rounded-full",
                isSelected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input bg-background",
              )}
            >
              {isSelected && <HugeiconsIcon icon={Tick01Icon} size={10} aria-hidden="true" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
