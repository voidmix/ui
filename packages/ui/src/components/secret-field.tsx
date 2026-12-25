"use client";
import type { ReactNode } from "react";
import { TextField, type TextFieldProps } from "./text-field";

export type SecretFieldProps = Omit<TextFieldProps, "type" | "copyable" | "defaultValue"> & {
  /** Field label rendered above the masked input. */
  label?: ReactNode;
  /** Helper note displayed below the input when there is no validation error. */
  hint?: ReactNode;
  /** Validation error message rendered below the input. */
  error?: ReactNode;
  /** Control height preset matching neighboring buttons and selects. */
  size?: "sm" | "md" | "lg";
  /** Marks the field as optional when a credential is not required. */
  optional?: boolean;
  /** Shows an inline clear button and lets Escape clear a non-empty draft. */
  clearable?: boolean;
};

/**
 * Enter an API key or webhook secret with autocomplete, autocorrect and copy shortcuts turned off.
 */
export function SecretField(props: SecretFieldProps) {
  return (
    <TextField
      autoComplete="off"
      {...props}
      copyable={false}
      type="password"
      spellCheck={false}
      autoCapitalize="none"
      autoCorrect="off"
    />
  );
}
