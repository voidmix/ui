"use client";

import { createFormHookContexts } from "@tanstack/react-form";
import { useRef, type ChangeEventHandler, type FocusEventHandler, type ReactNode } from "react";

type Contexts = ReturnType<typeof createFormHookContexts>;
export const contexts: Contexts = createFormHookContexts();
export const useFieldContext: Contexts["useFieldContext"] = contexts.useFieldContext;
export const useFormContext: Contexts["useFormContext"] = contexts.useFormContext;

function message(error: unknown): string | undefined {
  if (typeof error === "string") return error || undefined;
  if (Array.isArray(error)) {
    for (const issue of error) {
      const text = message(issue);
      if (text) return text;
    }
  } else if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
}

export function useControl<T>(error: ReactNode) {
  const field = useFieldContext<T>();
  const { isTouched, errors } = field.state.meta;
  return { field, name: field.name, error: error ?? (isTouched ? message(errors) : undefined) };
}

export type ValueProps<P> = Omit<P, "name" | "value" | "defaultValue">;

type PopupEvents<E extends HTMLElement> = {
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onBlur?: FocusEventHandler<E>;
};

export function usePopupEvents<E extends HTMLElement>(
  blur: () => void,
  { defaultOpen, onOpenChange, onBlur }: PopupEvents<E>,
): PopupEvents<E> {
  const open = useRef(defaultOpen ?? false);
  return {
    onOpenChange(next) {
      open.current = next;
      if (!next) blur();
      onOpenChange?.(next);
    },
    onBlur(event) {
      // Moving focus into the portaled list or calendar is still part of editing.
      if (!open.current) blur();
      onBlur?.(event);
    },
  };
}

export function useToggle({
  error,
  onChange,
  onBlur,
}: {
  error?: ReactNode;
  onChange?: ChangeEventHandler<HTMLInputElement>;
  onBlur?: FocusEventHandler<HTMLInputElement>;
}) {
  const { field, ...control } = useControl<boolean>(error);
  const change: ChangeEventHandler<HTMLInputElement> = (event) => {
    field.handleChange(event.currentTarget.checked);
    onChange?.(event);
  };
  const blur: FocusEventHandler<HTMLInputElement> = (event) => {
    field.handleBlur();
    onBlur?.(event);
  };
  return { ...control, checked: field.state.value ?? false, onChange: change, onBlur: blur };
}
