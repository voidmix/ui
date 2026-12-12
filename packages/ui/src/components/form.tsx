"use client";

import { useContext, useRef, useState, type ComponentPropsWithRef, type ReactNode } from "react";
import { FormContext } from "../internal/form-context";
import { getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { Button, type ButtonProps } from "./button";

export { FormField, type FormFieldProps, type FormFieldControlProps } from "./form-field";

export type FormErrors = Record<string, string | undefined>;
type Result = FormErrors | void;
export type FormProps = ComponentPropsWithRef<"form"> & {
  validate?: (data: FormData) => Result;
  onSubmitData?: (data: FormData, signal: AbortSignal) => Result | Promise<Result>;
  submitError?: ReactNode;
};

function messages(result: Result) {
  const errors = new Map<string, string>();
  for (const [key, value] of Object.entries(result ?? {})) {
    if (value) errors.set(key, value);
  }
  return errors;
}

function controls(form: HTMLFormElement) {
  return Array.from(form.elements).filter(
    (element): element is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement =>
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement ||
      element instanceof HTMLSelectElement,
  );
}

function validateForm(
  form: HTMLFormElement,
  data: FormData,
  validate: FormProps["validate"],
  skipNative: boolean,
) {
  const errors = messages(validate?.(data));
  if (!skipNative) {
    for (const input of controls(form)) {
      if (input.willValidate && !input.validity.valid && !errors.has(input.name)) {
        errors.set(input.name, input.validationMessage);
      }
    }
  }
  return errors;
}

export function Form({
  validate,
  onSubmitData,
  submitError = "Could not submit the form. Please try again.",
  noValidate = false,
  onSubmit,
  onReset,
  onChange,
  children,
  ...props
}: FormProps) {
  const [errors, setErrors] = useState(() => new Map<string, string>());
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [unbound, setUnbound] = useState<string[]>([]);
  const request = useRef<AbortController | null>(null);
  const submitted = useRef<HTMLFormElement | null>(null);
  const serverErrors = useRef(new Map<string, string>());
  const [revision, setRevision] = useState(0);
  const focusForm = useRef<HTMLFormElement | null>(null);

  useLayoutEffect(() => () => request.current?.abort(), []);

  function stop() {
    request.current?.abort();
    request.current = null;
    setPending(false);
    setFailed(false);
  }

  function report(form: HTMLFormElement, next: Map<string, string>, focus: boolean) {
    const remaining = new Map(next);
    if (remaining.size) {
      for (const field of form.querySelectorAll<HTMLElement>(
        '[data-slot="form-field"][data-field-name]',
      )) {
        if (field.dataset.fieldName) remaining.delete(field.dataset.fieldName);
      }
    }
    setUnbound([...remaining.values()]);
    focusForm.current = focus && next.size ? form : null;
    setErrors(next);
  }

  useLayoutEffect(() => {
    const form = focusForm.current;
    focusForm.current = null;
    if (!form) return;
    const first = controls(form).find(
      (el) => errors.has(el.name) && !el.matches(":disabled") && (el.name || !el.validity.valid),
    );
    if (!first) return;
    // Composite controls can submit through a visually hidden input.
    const trigger = first
      .closest('[data-slot="form-field"]')
      ?.querySelector<HTMLElement>('[aria-invalid="true"]');
    (trigger ?? first).focus();
  }, [errors]);

  function changed(name: string) {
    if (!submitted.current) return;
    stop();
    if (serverErrors.current.has(name)) {
      serverErrors.current = new Map(serverErrors.current);
      serverErrors.current.delete(name);
    }
    setRevision((n) => n + 1);
  }

  // Read the committed values, including hidden inputs updated by composite controls.
  useLayoutEffect(() => {
    const form = submitted.current;
    if (!form) return;
    const next = validateForm(form, new FormData(form), validate, noValidate);
    for (const [key, message] of serverErrors.current) next.set(key, message);
    report(form, next, false);
  }, [revision]);

  async function send(
    form: HTMLFormElement,
    data: FormData,
    submit: NonNullable<FormProps["onSubmitData"]>,
  ) {
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    try {
      const result = await submit(data, controller.signal);
      if (controller.signal.aborted) return;
      serverErrors.current = messages(result);
      report(form, serverErrors.current, true);
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPending(false);
      }
    }
  }

  return (
    <FormContext.Provider value={{ errors, pending, changed }}>
      <form
        {...props}
        data-slot="form"
        noValidate
        aria-busy={pending || props["aria-busy"]}
        onChange={(event) => {
          onChange?.(event);
          const target = getEventTarget(event.nativeEvent);
          if (target instanceof HTMLElement && "name" in target && typeof target.name === "string")
            changed(target.name);
        }}
        onReset={(event) => {
          onReset?.(event);
          if (event.defaultPrevented) return;
          stop();
          submitted.current = null;
          serverErrors.current = new Map();
          report(event.currentTarget, new Map(), false);
        }}
        onSubmit={(event) => {
          if (event.defaultPrevented) return;
          if (request.current) {
            event.preventDefault();
            return;
          }
          const form = event.currentTarget;
          const submitter = event.nativeEvent.submitter;
          const data = new FormData(form, submitter);
          submitted.current = form;
          serverErrors.current = new Map();
          setFailed(false);
          const next = submitter?.hasAttribute("formnovalidate")
            ? new Map<string, string>()
            : validateForm(form, data, validate, noValidate);
          report(form, next, true);
          if (next.size) {
            event.preventDefault();
            return;
          }
          onSubmit?.(event);
          if (!onSubmitData || event.defaultPrevented) return;
          event.preventDefault();
          void send(form, data, onSubmitData);
        }}
      >
        {children}
        {(failed || unbound.length > 0) && (
          <div role="alert" className="text-sm text-destructive wrap-anywhere">
            {failed ? submitError : unbound.join(" ")}
          </div>
        )}
      </form>
    </FormContext.Provider>
  );
}

export function FormSubmit({ loading, ...props }: Omit<ButtonProps, "type">) {
  const form = useContext(FormContext);
  return <Button {...props} type="submit" loading={loading || form?.pending} />;
}
