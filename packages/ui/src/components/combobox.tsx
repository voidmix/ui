"use client";

import { StyledCombobox, type ComboboxProps } from "../ui/combobox";

export type { ComboboxOption, ComboboxProps } from "../ui/combobox";

export function Combobox(props: ComboboxProps) {
  return <StyledCombobox {...props} />;
}
