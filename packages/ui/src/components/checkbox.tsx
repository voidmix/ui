"use client";

import { Checkbox as BaseCheckbox } from "@animate-ui/react/primitives/base-ui/checkbox";
import MinusSignIcon from "@hugeicons/core-free-icons/MinusSignIcon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  useId,
  type ComponentPropsWithRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";
import { forwardInputChange } from "../ui/input-change";

export type CheckboxProps = Omit<ComponentPropsWithRef<"input">, "type" | "size"> & {
  label?: ReactNode;
  description?: ReactNode;
  indeterminate?: boolean;
  error?: ReactNode;
  variant?: "plain" | "card";
};

export function Checkbox({
  label,
  description,
  indeterminate = false,
  error,
  variant = "plain",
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
  "aria-invalid": ariaInvalid,
  ...props
}: CheckboxProps) {
  const generatedId = useId();
  const controlId = id ?? `${generatedId}-input`;
  const descriptionId = `${generatedId}-description`;
  const labelId = `${generatedId}-label`;
  const errorId = `${generatedId}-error`;
  const hasError = error != null && typeof error !== "boolean" && error !== "";

  return (
    <div
      className={cn("min-w-0", className)}
      data-slot="checkbox-field"
      data-variant={variant}
      data-invalid={hasError || undefined}
      data-disabled={disabled || undefined}
      onChange={forwardInputChange(onChange)}
    >
      <label
        htmlFor={controlId}
        className={cn(
          "flex items-start gap-2.5",
          disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
          variant === "card" &&
            "rounded-control border border-border bg-card p-3 hover:border-input",
          variant === "card" && hasError && "border-destructive",
        )}
      >
        <BaseCheckbox.Root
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
          indeterminate={indeterminate}
          nativeButton
          render={<button {...(props as ComponentPropsWithoutRef<"button">)} type="button" />}
          data-slot="checkbox"
          aria-invalid={hasError || ariaInvalid}
          aria-label={ariaLabel}
          aria-labelledby={labelledBy ?? (label != null && !ariaLabel ? labelId : undefined)}
          aria-describedby={
            [describedBy, description != null && descriptionId, hasError && errorId]
              .filter(Boolean)
              .join(" ") || undefined
          }
          className={cn(
            "mt-0.5 inline-flex size-4 shrink-0 cursor-inherit items-center justify-center rounded-[5px] border border-input bg-card text-primary-foreground motion-safe:transition-[background-color,border-color,color] data-checked:border-primary data-checked:bg-primary data-indeterminate:border-primary data-indeterminate:bg-primary",
            focus,
          )}
        >
          <BaseCheckbox.Indicator className="inline-flex items-center justify-center">
            <HugeiconsIcon
              icon={indeterminate ? MinusSignIcon : Tick02Icon}
              size={12}
              strokeWidth={2.5}
              aria-hidden="true"
            />
          </BaseCheckbox.Indicator>
        </BaseCheckbox.Root>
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
      {hasError && (
        <p className="mt-1.5 text-xs text-destructive" id={errorId} aria-live="polite">
          {error}
        </p>
      )}
    </div>
  );
}
