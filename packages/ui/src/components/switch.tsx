"use client";

import { Switch as BaseSwitch } from "@animate-ui/react/primitives/base-ui/switch";
import { useId, type ComponentPropsWithRef, type ReactNode } from "react";
import { hasText } from "../internal/text";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";
import { forwardInputChange } from "../ui/input-change";

export type SwitchProps = Omit<ComponentPropsWithRef<"input">, "type" | "size" | "role"> & {
  label?: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  placement?: "start" | "end";
  size?: "sm" | "md";
};

export function Switch({
  label,
  description,
  error,
  placement = "start",
  size = "md",
  className,
  id,
  disabled,
  ref,
  value,
  onChange,
  "aria-describedby": describedBy,
  "aria-labelledby": labelledBy,
  "aria-label": ariaLabel,
  checked,
  defaultChecked,
  name,
  form,
  required,
  readOnly,
  ...props
}: SwitchProps) {
  const generatedId = useId();
  const controlId = id ?? `${generatedId}-input`;
  const descriptionId = `${generatedId}-description`;
  const labelId = `${generatedId}-label`;
  const errorId = `${generatedId}-error`;
  const invalid = hasText(error);
  const small = size === "sm";

  return (
    <div
      className={cn("inline-block min-w-0", className)}
      data-slot="switch-field"
      data-invalid={invalid || undefined}
      data-placement={placement}
      data-size={size}
      data-disabled={disabled || undefined}
      onChange={forwardInputChange(onChange)}
    >
      <label
        htmlFor={controlId}
        className={cn(
          "flex items-center gap-2.5",
          placement === "end" && "flex-row-reverse justify-between",
          disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
        )}
      >
        <BaseSwitch.Root
          {...(props as Record<string, unknown>)}
          checked={checked}
          defaultChecked={defaultChecked}
          name={name}
          form={form}
          required={required}
          readOnly={readOnly}
          id={controlId}
          disabled={disabled}
          value={value === undefined ? undefined : String(value)}
          inputRef={ref}
          nativeButton
          data-slot="switch"
          aria-label={ariaLabel}
          aria-invalid={invalid || props["aria-invalid"]}
          aria-labelledby={labelledBy ?? (label != null && !ariaLabel ? labelId : undefined)}
          aria-describedby={
            [describedBy, description != null && descriptionId, invalid && errorId]
              .filter(Boolean)
              .join(" ") || undefined
          }
          className={cn(
            "inline-flex shrink-0 cursor-inherit items-center rounded-full border border-transparent bg-input p-0.5 motion-safe:transition-colors data-checked:bg-primary",
            small ? "h-[1.125rem] w-8" : "h-[1.375rem] w-10",
            focus,
          )}
        >
          <BaseSwitch.Thumb
            className={cn(
              "block shrink-0 rounded-full bg-card",
              small
                ? "size-3 data-checked:translate-x-3 rtl:data-checked:-translate-x-3"
                : "size-4 data-checked:translate-x-4 rtl:data-checked:-translate-x-4",
            )}
          />
        </BaseSwitch.Root>
        {(label != null || description != null) && (
          <span className="grid min-w-0 gap-0.5 text-sm">
            {label != null && (
              <span id={labelId} className="font-medium">
                {label}
              </span>
            )}
            {description != null && (
              <span id={descriptionId} className="text-xs text-muted-foreground">
                {description}
              </span>
            )}
          </span>
        )}
      </label>
      {invalid && (
        <p className="mt-1.5 text-xs text-destructive" id={errorId} aria-live="polite">
          {error}
        </p>
      )}
    </div>
  );
}
