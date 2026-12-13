"use client";
import { isChineseLocale } from "../../internal/locale";
import { useStore, type DeepKeys } from "@tanstack/react-form";
import { type ReactNode } from "react";
import { useFieldContext } from "./controls";
import { Button } from "../../components/button";
import { useVoidmix } from "../../ui/voidmix-provider";

export { useUnsavedChanges } from "../../settings";
export type FieldIssues<T> = Partial<Record<DeepKeys<T> & string, string>>;

/** Pass this to validators.onSubmitAsync. TanStack owns error state and invalid focus. */
export function serverValidation<T>(
  validate: (value: T, signal: AbortSignal) => Promise<FieldIssues<T> | undefined>,
) {
  return async ({ value, signal }: { value: T; signal: AbortSignal }) => {
    const fields = await validate(value, signal);
    if (signal.aborted || !fields || !Object.values(fields).some(Boolean)) return;
    return { fields };
  };
}

export function FieldArray<T>({
  label,
  create,
  getKey,
  children,
  min = 0,
  max = Infinity,
  addLabel,
  removeLabel,
}: {
  label: string;
  create: () => T;
  getKey: (item: T) => string;
  children: (index: number, item: T) => ReactNode;
  min?: number;
  max?: number;
  addLabel?: string;
  removeLabel?: string;
}) {
  const field = useFieldContext<T[]>();
  const rows = useStore(field.store, (s) => s.value);
  const zh = isChineseLocale(useVoidmix().locale);
  return (
    <fieldset className="grid min-w-0 gap-3" data-slot="field-array">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      {rows.map((row, i) => (
        <div key={getKey(row)} className="flex min-w-0 flex-wrap items-start gap-2">
          <div className="min-w-0 flex-1 basis-48">{children(i, row)}</div>
          <Button
            variant="ghost"
            disabled={rows.length <= min}
            aria-label={(removeLabel ?? (zh ? "删除" : "Remove")) + " " + (i + 1)}
            onClick={() => void field.removeValue(i)}
          >
            {removeLabel ?? (zh ? "删除" : "Remove")}
          </Button>
        </div>
      ))}
      <Button
        variant="outline"
        className="justify-self-start"
        disabled={rows.length >= max}
        onClick={() => field.pushValue(create())}
      >
        {addLabel ?? (zh ? "添加一项" : "Add row")}
      </Button>
    </fieldset>
  );
}
