"use client";

import { Combobox, type ComboboxProps } from "../../components/combobox";
import { DatePicker, type DatePickerProps } from "../../components/date-picker";
import { Switch, type SwitchProps } from "../../components/switch";
import { extendForm as extendBaseForm } from "../tanstack-form";
import { useControl, usePopupEvents, useToggle, type ValueProps } from "./controls";

export { AppForm, type AppFormProps, useFieldContext, useFormContext } from "../tanstack-form";

function BoundSwitch(props: Omit<SwitchProps, "name" | "checked" | "defaultChecked">) {
  const control = useToggle(props);
  return <Switch {...props} {...control} />;
}

function BoundCombobox({ error, onChange, ...props }: ValueProps<ComboboxProps>) {
  const { field, ...control } = useControl<string[]>(error);
  const events = usePopupEvents(field.handleBlur, props);
  return (
    <Combobox
      clearOnClose
      {...props}
      {...control}
      {...events}
      value={field.state.value ?? []}
      onChange={(values, options) => {
        field.handleChange(values);
        onChange?.(values, options);
      }}
    />
  );
}

function BoundDatePicker({ error, onChange, ...props }: ValueProps<DatePickerProps>) {
  const { field, ...control } = useControl<Date | null>(error);
  const events = usePopupEvents(field.handleBlur, props);
  return (
    <DatePicker
      {...props}
      {...control}
      {...events}
      value={field.state.value ?? null}
      onChange={(date) => {
        field.handleChange(date);
        onChange?.(date);
      }}
    />
  );
}

const fieldComponents = {
  Switch: BoundSwitch,
  Combobox: BoundCombobox,
  DatePicker: BoundDatePicker,
};
type Hooks = ReturnType<typeof extendBaseForm<typeof fieldComponents, Record<never, never>>>;
const hooks: Hooks = extendBaseForm({ fieldComponents, formComponents: {} });
export const useAppForm: Hooks["useAppForm"] = hooks.useAppForm;
export const withForm: Hooks["withForm"] = hooks.withForm;
export const withFieldGroup: Hooks["withFieldGroup"] = hooks.withFieldGroup;
export const extendForm: Hooks["extendForm"] = hooks.extendForm;
