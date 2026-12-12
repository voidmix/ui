"use client";

import {
  cloneElement,
  isValidElement,
  useId,
  useContext,
  type ComponentPropsWithRef,
  type ReactElement,
  type ReactNode,
} from "react";
import { FormContext } from "../internal/form-context";
import { hasText } from "../internal/text";
import { cn } from "../lib/utils";

export type FormFieldControlProps = {
  id: string;
  name?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
  "aria-required"?: true;
  labelId: string;
  "aria-labelledby"?: string;
  required?: boolean;
  disabled?: boolean;
};

export type FormFieldProps = Omit<ComponentPropsWithRef<"div">, "children"> & {
  label?: ReactNode;
  name?: string;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  optional?: boolean;
  optionalLabel?: ReactNode;
  counter?: ReactNode;
  disabled?: boolean;
  htmlFor?: string;
  children: ReactElement | ((control: FormFieldControlProps) => ReactNode);
};

export function FormField({
  label,
  hint,
  error: explicitError,
  name: fieldName,
  required = false,
  optional = false,
  optionalLabel = "Optional",
  counter,
  disabled = false,
  htmlFor,
  className,
  children,
  ...rest
}: FormFieldProps) {
  const autoId = useId();
  const form = useContext(FormContext);
  const child =
    typeof children === "function"
      ? null
      : isValidElement<Record<string, unknown>>(children)
        ? children
        : null;
  const childProps = (child?.props ?? {}) as Record<string, unknown>;

  const name = typeof childProps.name === "string" ? childProps.name : fieldName;
  const error = explicitError ?? (name ? form?.errors.get(name) : undefined);
  const controlId =
    (typeof childProps.id === "string" && childProps.id) || htmlFor || `${autoId}-control`;
  const labelId = `${autoId}-label`;
  const messageId = `${autoId}-message`;
  const counterId = `${autoId}-count`;

  const invalid = hasText(error);
  const message = hasText(error) ? error : hasText(hint) ? hint : null;
  const hasCounter = hasText(counter);
  const describedBy =
    [
      typeof childProps["aria-describedby"] === "string" ? childProps["aria-describedby"] : null,
      message != null ? messageId : null,
      hasCounter ? counterId : null,
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  const control: FormFieldControlProps = {
    id: controlId,
    ...(name ? { name } : null),
    "aria-describedby": describedBy,
    "aria-invalid": invalid || undefined,
    "aria-required": required || undefined,
    labelId,
    "aria-labelledby": label != null ? labelId : undefined,
    required: required || undefined,
    disabled: disabled || undefined,
  };

  let body: ReactNode = null;
  if (typeof children === "function") body = children(control);
  else if (child) {
    const tag = typeof child.type === "string" ? child.type : null;
    const native = tag !== null && NATIVE.includes(tag);
    const named =
      childProps.label != null ||
      childProps["aria-label"] != null ||
      childProps["aria-labelledby"] != null;
    body = cloneElement(child, {
      id: controlId,
      ...(name ? { name } : null),
      "aria-describedby": describedBy,
      "aria-invalid": invalid || childProps["aria-invalid"] || undefined,
      "aria-required": required || childProps["aria-required"] || undefined,
      ...((native || tag === null) && required ? { required: true } : null),
      ...(!native && !named && label != null ? { "aria-labelledby": labelId } : null),
      ...(disabled ? { disabled: true } : null),
    });
  }

  return (
    <div
      {...rest}
      data-slot="form-field"
      data-field-name={name}
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
      className={cn(
        "flex flex-col gap-[7px] min-w-0 text-[13.5px] leading-5 text-foreground antialiased data-[disabled]:opacity-55",
        className,
      )}
    >
      {label != null && (
        <div className="flex items-baseline gap-1.5 min-w-0">
          <label
            data-slot="form-field-label"
            className="min-w-0 text-[13px] font-medium text-foreground wrap-anywhere cursor-default"
            id={labelId}
            htmlFor={controlId}
          >
            {label}
            {required && (
              <span
                className="ms-0.5 font-normal text-muted-foreground whitespace-nowrap"
                aria-hidden="true"
              >
                *
              </span>
            )}
          </label>
          {optional && !required && (
            <span className="shrink-0 text-xs leading-4 text-muted-foreground">
              {optionalLabel}
            </span>
          )}
        </div>
      )}
      {body}
      {(message != null || hasCounter) && (
        <div className="flex items-start gap-3 min-w-0">
          <p
            data-slot="form-field-message"
            className={cn(
              "flex-1 min-w-0 m-0 text-[12.5px] leading-[17px] wrap-anywhere motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-[3px] motion-safe:blur-in-2 motion-safe:animation-duration-200 motion-safe:fill-mode-both",
              invalid ? "text-destructive" : "text-muted-foreground",
            )}
            id={messageId}
            key={hasText(error) ? "error" : "hint"}
            dir="auto"
            aria-live={hasText(error) ? "polite" : undefined}
          >
            {message}
          </p>
          {hasCounter && (
            <span
              data-slot="form-field-counter"
              className="ms-auto shrink-0 text-xs leading-[17px] text-muted-foreground tabular-nums whitespace-nowrap"
              id={counterId}
            >
              {counter}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

const NATIVE = ["input", "select", "textarea"];
