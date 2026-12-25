"use client";

import { FormContext } from "../internal/form-context";
import { hasText } from "../internal/text";
import { Select as BaseSelect } from "@animate-ui/react/primitives/base-ui/select";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { useContext, useId, useRef, type FocusEventHandler, type ReactNode, type Ref } from "react";
import { cn } from "../lib/utils";
import { disabled, field, focus, sizes, type Size } from "../ui/control-styles";
import { usePortalContainer } from "../ui/overlay-container";

export type SelectOption = {
  value: string;
  label: string;
  description?: string;
  icon?: ReactNode;
  disabled?: boolean;
};

export type SelectProps = {
  options: SelectOption[];
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string, option: SelectOption) => void;
  onBlur?: FocusEventHandler<HTMLButtonElement>;
  onOpenChange?: (open: boolean) => void;
  placeholder?: string;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  optional?: boolean;
  size?: Size;
  disabled?: boolean;
  name?: string;
  required?: boolean;
  id?: string;
  className?: string;
  triggerClassName?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-required"?: boolean | "true" | "false";
  ref?: Ref<HTMLButtonElement>;
};

export function Select({
  options,
  value,
  defaultValue = null,
  onChange,
  onBlur,
  onOpenChange,
  placeholder = "Choose…",
  label,
  hint,
  error,
  optional = false,
  size = "md",
  disabled: isDisabled = false,
  name,
  required,
  id,
  className,
  "aria-label": ariaLabel,
  "aria-labelledby": labelledBy,
  "aria-describedby": describedBy,
  "aria-invalid": ariaInvalid,
  "aria-required": ariaRequired,
  ref,
  triggerClassName,
}: SelectProps) {
  const form = useContext(FormContext);
  const container = usePortalContainer();
  const initialValue = useRef(defaultValue);
  const generatedId = useId();
  const triggerId = id ?? generatedId;
  const messageId = `${generatedId}-message`;
  const labelId = `${generatedId}-label`;
  const hasError = hasText(error);
  const invalid = hasError || ariaInvalid === true || ariaInvalid === "true";
  const message = hasError ? error : hint;
  const labelRef = labelledBy ?? (!ariaLabel && label != null ? labelId : undefined);

  return (
    <div
      className={cn("grid min-w-0 gap-1.5", className)}
      data-slot="select"
      data-size={size}
      data-invalid={invalid || undefined}
      data-disabled={isDisabled || undefined}
    >
      {label != null && (
        <div className="flex flex-wrap items-baseline justify-between gap-x-2">
          <label
            id={labelId}
            htmlFor={triggerId}
            className="wrap-anywhere text-[13px] font-medium text-foreground"
          >
            {label}
          </label>
          {optional && !required && <span className="text-xs text-muted-foreground">Optional</span>}
        </div>
      )}
      <BaseSelect.Root<string>
        id={triggerId}
        items={options}
        value={value}
        defaultValue={initialValue.current}
        name={name}
        required={required}
        disabled={isDisabled}
        onOpenChange={onOpenChange}
        onValueChange={(next) => {
          const option = options.find((item) => item.value === next);
          if (option) onChange?.(option.value, option);
          if (name) form?.changed(name);
        }}
      >
        <BaseSelect.Trigger
          ref={ref}
          onBlur={onBlur}
          data-slot="select-trigger"
          className={cn(
            "flex w-full min-w-0 cursor-pointer items-center justify-between gap-2 text-start text-sm",
            sizes[size],
            field,
            focus,
            disabled,
            "bg-background",
            triggerClassName,
          )}
          aria-label={ariaLabel ?? (!labelRef ? placeholder : undefined)}
          aria-labelledby={labelRef}
          aria-describedby={
            [describedBy, hasText(message) && messageId].filter(Boolean).join(" ") || undefined
          }
          aria-invalid={invalid || undefined}
          aria-required={required || ariaRequired || undefined}
        >
          <BaseSelect.Value className="flex min-w-0 items-center gap-2 data-placeholder:text-muted-foreground">
            {(selectedValue) => {
              const selected = options.find((item) => item.value === selectedValue);
              return (
                <>
                  {selected?.icon && (
                    <span className="shrink-0 text-muted-foreground" aria-hidden="true">
                      {selected.icon}
                    </span>
                  )}
                  <span className="truncate" title={selected?.label}>
                    {selected?.label ?? placeholder}
                  </span>
                </>
              );
            }}
          </BaseSelect.Value>
          <BaseSelect.Icon className="shrink-0 text-muted-foreground" aria-hidden="true">
            <HugeiconsIcon icon={ArrowDown01Icon} size={16} />
          </BaseSelect.Icon>
        </BaseSelect.Trigger>
        <BaseSelect.Portal container={container}>
          <BaseSelect.Positioner
            sideOffset={5}
            alignItemWithTrigger={false}
            collisionPadding={8}
            className="z-60"
          >
            <BaseSelect.Popup className="pointer-events-auto max-h-[min(var(--available-height),18rem)] max-w-(--available-width) min-w-[min(var(--anchor-width),var(--available-width))] origin-(--transform-origin) overflow-auto rounded-control border border-border bg-popover p-1 text-sm text-popover-foreground shadow-card">
              <BaseSelect.List aria-labelledby={labelRef} aria-label={ariaLabel}>
                {options.map((option) => (
                  <BaseSelect.Item
                    key={option.value}
                    value={option.value}
                    label={option.label}
                    disabled={option.disabled}
                    className="grid min-h-control-sm cursor-default grid-cols-[auto_minmax(0,1fr)_1rem] items-center gap-2 rounded-control px-2 py-1.5 data-disabled:opacity-50 data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                  >
                    {option.icon && (
                      <span className="text-muted-foreground" aria-hidden="true">
                        {option.icon}
                      </span>
                    )}
                    <span className="col-start-2 min-w-0">
                      <BaseSelect.ItemText className="block wrap-anywhere">
                        {option.label}
                      </BaseSelect.ItemText>
                      {option.description && (
                        <span className="block text-xs text-muted-foreground">
                          {option.description}
                        </span>
                      )}
                    </span>
                    <BaseSelect.ItemIndicator className="col-start-3" aria-hidden="true">
                      <HugeiconsIcon icon={Tick02Icon} size={16} />
                    </BaseSelect.ItemIndicator>
                  </BaseSelect.Item>
                ))}
              </BaseSelect.List>
            </BaseSelect.Popup>
          </BaseSelect.Positioner>
        </BaseSelect.Portal>
      </BaseSelect.Root>
      {hasText(message) && (
        <p
          id={messageId}
          className={cn(
            "wrap-anywhere text-xs",
            hasError ? "text-destructive" : "text-muted-foreground",
          )}
          aria-live={hasError ? "polite" : undefined}
        >
          {message}
        </p>
      )}
    </div>
  );
}
