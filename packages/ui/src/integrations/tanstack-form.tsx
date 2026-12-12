"use client";

import { createFormHook, useStore } from "@tanstack/react-form";
import {
  useRef,
  useState,
  type ComponentPropsWithRef,
  type ComponentType,
  type PropsWithChildren,
  type ReactNode,
} from "react";
import { Button, type ButtonProps } from "../components/button";
import { Checkbox, type CheckboxProps } from "../components/checkbox";
import { Select, type SelectProps } from "../components/select";
import { TextArea, type TextAreaProps } from "../components/text-area";
import { TextField, type TextFieldProps } from "../components/text-field";

import {
  contexts,
  useControl,
  useFormContext,
  usePopupEvents,
  useToggle,
  type ValueProps,
} from "./tanstack-form/controls";

export { useFieldContext, useFormContext } from "./tanstack-form/controls";

function BoundTextField({ error, onChange, onBlur, ...props }: ValueProps<TextFieldProps>) {
  const { field, ...control } = useControl<string>(error);
  return (
    <TextField
      {...props}
      {...control}
      value={field.state.value ?? ""}
      onChange={(event) => {
        field.handleChange(event.currentTarget.value);
        onChange?.(event);
      }}
      onBlur={(event) => {
        field.handleBlur();
        onBlur?.(event);
      }}
    />
  );
}

function BoundTextArea({ error, onChange, onBlur, ...props }: ValueProps<TextAreaProps>) {
  const { field, ...control } = useControl<string>(error);
  return (
    <TextArea
      {...props}
      {...control}
      value={field.state.value ?? ""}
      onChange={(event) => {
        field.handleChange(event.currentTarget.value);
        onChange?.(event);
      }}
      onBlur={(event) => {
        field.handleBlur();
        onBlur?.(event);
      }}
    />
  );
}

function BoundSelect({ error, onChange, ...props }: ValueProps<SelectProps>) {
  const { field, ...control } = useControl<string | null>(error);
  const events = usePopupEvents(field.handleBlur, props);
  return (
    <Select
      {...props}
      {...control}
      {...events}
      value={field.state.value ?? null}
      onChange={(value, option) => {
        field.handleChange(value);
        onChange?.(value, option);
      }}
    />
  );
}

function BoundCheckbox(props: Omit<CheckboxProps, "name" | "checked" | "defaultChecked">) {
  const control = useToggle(props);
  return <Checkbox {...props} {...control} />;
}

function SubmitButton({ loading, ...props }: Omit<ButtonProps, "type">) {
  const form = useFormContext();
  const pending = useStore(form.store, (state) => state.isSubmitting);
  return <Button {...props} type="submit" loading={loading || pending} />;
}

const fieldComponents = {
  TextField: BoundTextField,
  TextArea: BoundTextArea,
  Select: BoundSelect,
  Checkbox: BoundCheckbox,
};
const formComponents = { SubmitButton };
type Hooks = ReturnType<typeof createFormHook<typeof fieldComponents, typeof formComponents>>;
const hooks: Hooks = createFormHook({ ...contexts, fieldComponents, formComponents });
export const useAppForm: Hooks["useAppForm"] = hooks.useAppForm;
export const withForm: Hooks["withForm"] = hooks.withForm;
export const withFieldGroup: Hooks["withFieldGroup"] = hooks.withFieldGroup;
export const extendForm: Hooks["extendForm"] = hooks.extendForm;

export type AppFormProps = Omit<ComponentPropsWithRef<"form">, "action" | "method" | "onSubmit"> & {
  form: {
    AppForm: ComponentType<PropsWithChildren>;
    handleSubmit(): Promise<void>;
    reset(): void;
    state: { isSubmitting: boolean; isValid: boolean };
  };
  submitError?: ReactNode;
};

/** Connect the TanStack provider to native submit and reset events. */
export function AppForm({
  form,
  children,
  onReset,
  submitError = "Could not submit the form. Please try again.",
  noValidate = true,
  ...props
}: AppFormProps) {
  const [failed, setFailed] = useState(false);
  const revision = useRef(0);
  return (
    <form.AppForm>
      <form
        {...props}
        noValidate={noValidate}
        onReset={(event) => {
          onReset?.(event);
          if (event.defaultPrevented) return;
          event.preventDefault();
          revision.current++;
          setFailed(false);
          form.reset();
        }}
        onSubmit={async (event) => {
          event.preventDefault();
          if (form.state.isSubmitting) return;
          const node = event.currentTarget;
          const attempt = ++revision.current;
          setFailed(false);
          try {
            await form.handleSubmit();
            if (!form.state.isValid) {
              requestAnimationFrame(() => {
                if (attempt === revision.current && node.isConnected)
                  node.querySelector<HTMLElement>('[aria-invalid="true"]:not(:disabled)')?.focus();
              });
            }
          } catch {
            if (attempt === revision.current) setFailed(true);
          }
        }}
      >
        {children}
        {failed && submitError && <div role="alert">{submitError}</div>}
      </form>
    </form.AppForm>
  );
}
