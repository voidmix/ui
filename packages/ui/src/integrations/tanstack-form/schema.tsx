"use client";
import { isChineseLocale } from "../../internal/locale";
import { useForm, useStore } from "@tanstack/react-form";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { TextField } from "../../components/text-field";
import { Checkbox } from "../../components/checkbox";
import { Select, type SelectOption } from "../../components/select";
import { Button } from "../../components/button";
import { useVoidmix } from "../../ui/voidmix-provider";

type Issues = Record<string, string | undefined>;
type Result<T> =
  | { success: true; data: T }
  | {
      success: false;
      error: { issues: readonly { message: string; path?: readonly PropertyKey[] }[] };
    };
export type SchemaField<T> = {
  name: keyof T & string;
  label: string;
  step?: number;
  when?: (data: T) => boolean;
  required?: boolean;
  readOnly?: boolean;
  component?: "text" | "email" | "date" | "checkbox" | "select" | "password";
  options?: SelectOption[];
  render?: (props: {
    values: T;
    set: (value: T[keyof T]) => void;
    error?: string;
    disabled: boolean;
  }) => ReactNode;
};
export type SchemaFormProps<T extends Record<string, unknown>, Output = T> = {
  defaultValues: T;
  fields: readonly SchemaField<T>[];
  steps?: readonly string[];
  readOnly?: boolean;
  schema: { safeParseAsync: (input: unknown) => Promise<Result<Output>> };
  draft?: { key: string; fields: readonly (keyof T & string)[]; delay?: number };
  /** Use this to close the form after the completed draft has been cleared. */
  onSuccess?: (output: Output) => void;
  onSubmit: (output: Output, signal: AbortSignal) => Promise<void | Issues> | void | Issues;
};
export function draftValues<T extends Record<string, unknown>>(
  data: T,
  fields: readonly SchemaField<T>[],
  keys: readonly string[],
) {
  return Object.fromEntries(
    fields
      .filter(
        (f) =>
          keys.includes(f.name) &&
          f.component !== "password" &&
          !f.readOnly &&
          Object.hasOwn(data, f.name),
      )
      .map((f) => [f.name, data[f.name]]),
  );
}
export function SchemaForm<T extends Record<string, unknown>, Output = T>(
  props: SchemaFormProps<T, Output>,
) {
  return <Session key={props.draft?.key} {...props} />;
}
function Session<T extends Record<string, unknown>, Output>({
  defaultValues,
  fields,
  schema,
  draft,
  onSubmit,
  onSuccess,
  steps = [],
  readOnly = false,
}: SchemaFormProps<T, Output>) {
  const form = useForm({ defaultValues: defaultValues as Record<string, unknown> });
  const values = useStore(form.store, (s) => s.values) as T;
  const [step, go] = useState(0),
    [errors, report] = useState<Issues>({}),
    [pending, setPending] = useState(false);
  const [draftError, warn] = useState(false),
    [restored, restore] = useState(false);
  const root = useRef<HTMLFormElement>(null),
    active = useRef<AbortController | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const zh = isChineseLocale(useVoidmix().locale);
  const flush = useRef<(() => void) | null>(null);
  const initial = useRef({ draft, fields, defaultValues, form, readOnly });
  useEffect(() => {
    const { draft, fields, defaultValues, form, readOnly } = initial.current;
    if (draft && !readOnly)
      try {
        const raw = localStorage.getItem(draft.key);
        if (raw) {
          const saved = JSON.parse(raw);
          if (!saved || typeof saved !== "object" || Array.isArray(saved)) throw Error();
          const patch = draftValues(saved, fields, draft.fields);
          for (const [key, v] of Object.entries(patch))
            if (
              typeof v !== typeof defaultValues[key] ||
              Array.isArray(v) !== Array.isArray(defaultValues[key])
            )
              delete patch[key];
          form.reset({ ...defaultValues, ...patch }, { keepDefaultValues: true });
          restore(Object.keys(patch).length > 0);
        }
      } catch {
        warn(true);
      }
    const persist = () => flush.current?.();
    window.addEventListener("pagehide", persist);
    return () => {
      window.removeEventListener("pagehide", persist);
      persist();
      active.current?.abort();
      clearTimeout(timer.current);
    };
  }, []);
  function cancel() {
    active.current?.abort();
    active.current = null;
    setPending(false);
    report({});
  }
  function update(field: SchemaField<T>, v: unknown) {
    if (readOnly || field.readOnly) return;
    cancel();
    form.setFieldValue(String(field.name), v);
    if (draft) {
      clearTimeout(timer.current);
      flush.current = () => {
        clearTimeout(timer.current);
        flush.current = null;
        try {
          localStorage.setItem(
            draft.key,
            JSON.stringify(draftValues(form.state.values as T, fields, draft.fields)),
          );
          warn(false);
        } catch {
          warn(true);
        }
      };
      timer.current = setTimeout(flush.current, draft.delay ?? 300);
    }
  }
  function clear() {
    flush.current = null;
    clearTimeout(timer.current);
    restore(false);
    if (draft)
      try {
        localStorage.removeItem(draft.key);
        warn(false);
      } catch {
        warn(true);
      }
  }
  const visible = fields.filter((f) => !f.when || f.when(values));
  const last = step >= steps.length - 1;
  function show(issues: Issues) {
    const first = visible.find((f) => issues[f.name]);
    const other = Object.entries(issues).filter(
      ([name, msg]) => msg && !visible.some((f) => f.name === name),
    );
    report({ ...issues, _form: other.map(([, m]) => m).join(" ") });
    if (first) {
      go(first.step ?? 0);
      requestAnimationFrame(() => {
        const field = Array.from(
          root.current?.querySelectorAll<HTMLElement>("[data-field]") ?? [],
        ).find((el) => el.dataset.field === first.name);
        field
          ?.querySelector<HTMLElement>(
            'button:not(:disabled),input:not([type="hidden"]),textarea,[tabindex="0"]',
          )
          ?.focus();
      });
    }
  }
  async function submit() {
    if (active.current || readOnly) return;
    const ctrl = new AbortController();
    active.current = ctrl;
    setPending(true);
    report({});
    try {
      const parsed = await schema.safeParseAsync(values);
      if (ctrl.signal.aborted) return;
      if (!parsed.success) {
        const issues: Issues = Object.create(null);
        for (const issue of parsed.error.issues) {
          const name = String(issue.path?.[0] ?? "_form");
          if (last || visible.some((f) => f.name === name && (f.step ?? 0) === step))
            issues[name] ??= issue.message;
        }
        if (last || Object.keys(issues).length) return show(issues);
      }
      if (!last) {
        go(step + 1);
        return;
      }
      if (!parsed.success) return;
      const result = await onSubmit(parsed.data, ctrl.signal);
      if (ctrl.signal.aborted) return;
      if (result && Object.values(result).some(Boolean)) show(result);
      else {
        clear();
        form.reset(values, { keepDefaultValues: true });
        onSuccess?.(parsed.data);
      }
    } catch {
      if (!ctrl.signal.aborted)
        report({ _form: zh ? "保存失败，请重试" : "Could not save. Try again." });
    } finally {
      if (active.current === ctrl) {
        active.current = null;
        setPending(false);
      }
    }
  }
  return (
    <form
      ref={root}
      className="grid min-w-0 gap-4"
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {steps.length > 0 && (
        <h3 className="text-sm font-medium" aria-live="polite">
          {step + 1} / {steps.length} · {steps[step]}
        </h3>
      )}
      {restored && (
        <div role="status" className="flex items-center gap-2 text-sm">
          {zh ? "已恢复草稿" : "Draft restored"}
          <Button
            variant="ghost"
            onClick={() => {
              cancel();
              clear();
              form.reset(defaultValues);
              go(0);
            }}
          >
            {zh ? "放弃草稿" : "Discard draft"}
          </Button>
        </div>
      )}
      {draftError && <p role="alert">{zh ? "无法访问草稿" : "Draft storage unavailable"}</p>}
      {visible
        .filter((f) => (f.step ?? 0) === step)
        .map((f) => {
          const v = values[f.name],
            disabled = readOnly || !!f.readOnly,
            set = (next: unknown) => update(f, next);
          const common = {
            name: f.name,
            disabled,
            label: f.label,
            required: f.required,
            error: errors[f.name],
          };
          return (
            <div data-field={f.name} key={f.name}>
              {f.render ? (
                f.render({ values, set, error: common.error, disabled })
              ) : f.component === "checkbox" ? (
                <Checkbox
                  {...common}
                  checked={!!v}
                  onChange={(e) => set(e.currentTarget.checked)}
                />
              ) : f.component === "select" ? (
                <Select
                  {...common}
                  value={v == null ? null : String(v)}
                  options={f.options ?? []}
                  onChange={set}
                />
              ) : (
                <TextField
                  {...common}
                  type={f.component ?? "text"}
                  value={String(v ?? "")}
                  onChange={(e) => set(e.currentTarget.value)}
                />
              )}
            </div>
          );
        })}
      {errors._form && (
        <p role="alert" className="text-sm text-destructive">
          {errors._form}
        </p>
      )}
      <div className="flex gap-2">
        {step > 0 && (
          <Button
            variant="outline"
            onClick={() => {
              cancel();
              go(step - 1);
            }}
          >
            {zh ? "上一步" : "Back"}
          </Button>
        )}
        {readOnly ? (
          !last && <Button onClick={() => go(step + 1)}>{zh ? "下一步" : "Next"}</Button>
        ) : (
          <Button type="submit" loading={pending}>
            {last ? (zh ? "保存" : "Save") : zh ? "下一步" : "Next"}
          </Button>
        )}
      </div>
    </form>
  );
}
