"use client";

import { Toggle } from "@animate-ui/react/primitives/base-ui/toggle";
import { ToggleGroup as BaseToggleGroup } from "@animate-ui/react/primitives/base-ui/toggle-group";
import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { getActiveElement } from "../lib/dom";
import { cn } from "../lib/utils";
import { disabled as disabledStyles, focus, sizes, type Size } from "../ui/control-styles";
import { uniqueByValue } from "../ui/unique-by-value";

export type ToggleGroupItem<T extends string = string> = {
  value: T;
  label?: ReactNode;
  icon?: ReactNode;
  ariaLabel?: string;
  disabled?: boolean;
};

type Shared<T extends string> = {
  items: ToggleGroupItem<T>[];
  size?: Size;
  variant?: "buttons" | "tray";
  disabled?: boolean;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  className?: string;
};

export type ToggleGroupProps<T extends string = string> = Shared<T> &
  (
    | { type?: "multiple"; value?: T[]; defaultValue?: T[]; onChange?: (value: T[]) => void }
    | {
        type: "single";
        value?: T | null;
        defaultValue?: T | null;
        onChange?: (value: T | null) => void;
      }
  );

export function ToggleGroup<T extends string = string>(props: ToggleGroupProps<T>) {
  const {
    items: rawItems,
    size = "md",
    variant = "tray",
    disabled = false,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    className,
  } = props;
  const single = props.type === "single";
  const items = uniqueByValue(rawItems);
  const value = props.value === undefined ? undefined : list(props.value);
  const initialValue = useRef(list(props.defaultValue));

  return (
    <BaseToggleGroup<T>
      value={value}
      defaultValue={initialValue.current}
      onValueChange={(next) => {
        if (props.type === "single") props.onChange?.(next[0] ?? null);
        else
          props.onChange?.(
            items.filter((item) => next.includes(item.value)).map((item) => item.value),
          );
      }}
      multiple={!single}
      disabled={disabled}
      aria-disabled={disabled || undefined}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      data-slot="toggle-group"
      data-size={size}
      data-variant={variant}
      onKeyDown={moveVertically}
      className={cn(
        "inline-flex max-w-full flex-wrap items-stretch gap-1",
        variant === "tray" && "rounded-control bg-muted p-1",
        className,
      )}
    >
      {items.map((item) => {
        const label = item.label ?? (item.icon ? null : item.value);
        const iconOnly = label == null;
        return (
          <Toggle
            key={item.value}
            value={item.value}
            disabled={item.disabled}
            data-slot="toggle"
            data-icon-only={iconOnly || undefined}
            aria-label={item.ariaLabel}
            title={iconOnly ? item.ariaLabel : undefined}
            className={cn(
              "inline-flex min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-control text-sm font-medium text-muted-foreground hover:text-foreground data-pressed:bg-card data-pressed:text-foreground",
              variant === "buttons" &&
                "border border-border bg-card data-pressed:border-primary data-pressed:bg-primary data-pressed:text-primary-foreground",
              sizes[size],
              focus,
              disabledStyles,
            )}
          >
            {item.icon != null && (
              <span className="shrink-0 [&_svg]:size-4" aria-hidden="true">
                {item.icon}
              </span>
            )}
            {label != null && (
              <span dir="auto" className="truncate">
                {label}
              </span>
            )}
          </Toggle>
        );
      })}
    </BaseToggleGroup>
  );
}

function list<T extends string>(value: T | T[] | null | undefined): T[] {
  if (Array.isArray(value)) return value.filter((item) => item != null);
  return value == null ? [] : [value];
}

function moveVertically(event: KeyboardEvent<HTMLDivElement>) {
  if (
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    (event.key !== "ArrowUp" && event.key !== "ArrowDown")
  )
    return;
  const items = [
    ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
      '[data-slot="toggle"]:not(:disabled)',
    ),
  ];
  const index = items.findIndex((item) => item === getActiveElement());
  if (index < 0) return;
  const step = event.key === "ArrowUp" ? -1 : 1;
  event.preventDefault();
  items[(index + step + items.length) % items.length]?.focus();
}
