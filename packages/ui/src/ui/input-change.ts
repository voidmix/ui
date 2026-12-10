import type { ChangeEventHandler, FormEventHandler } from "react";

export function forwardInputChange(
  onChange: ChangeEventHandler<HTMLInputElement> | undefined,
): FormEventHandler<HTMLDivElement> | undefined {
  if (!onChange) return undefined;
  return (event) => {
    const input = event.target;
    if (event.defaultPrevented || !(input instanceof HTMLInputElement) || input.type !== "checkbox")
      return;

    // The primitive's form input emits the native change and owns the input ref.
    const container = event.currentTarget;
    try {
      onChange(Object.assign(event, { currentTarget: input, target: input }));
    } finally {
      Object.assign(event, { currentTarget: container });
    }
  };
}
