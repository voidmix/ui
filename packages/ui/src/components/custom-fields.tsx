"use client";

import Add01Icon from "@hugeicons/core-free-icons/Add01Icon";
import Delete02Icon from "@hugeicons/core-free-icons/Delete02Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { type ComponentPropsWithoutRef, type FormEvent, useState } from "react";
import { useControllableState } from "../hooks";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";
import { Button } from "./button";
import { Select, type SelectOption } from "./select";
import { Switch } from "./switch";

export type CustomFieldType =
  | "text"
  | "number"
  | "currency"
  | "date"
  | "select"
  | "boolean"
  | "url";

export interface CustomFieldItem {
  id: string;
  label: string;
  type: CustomFieldType;
  value: string | boolean;
  options?: SelectOption[];
}

export interface CustomFieldsProps extends Omit<ComponentPropsWithoutRef<"div">, "onChange"> {
  fields?: CustomFieldItem[];
  defaultFields?: CustomFieldItem[];
  onChange?: (fields: CustomFieldItem[]) => void;
  title?: string;
  allowAdd?: boolean;
  readOnly?: boolean;
}

const FIELD_TYPE_OPTIONS: SelectOption[] = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "currency", label: "Currency" },
  { value: "date", label: "Date" },
  { value: "boolean", label: "Toggle" },
  { value: "url", label: "Link" },
];

export function CustomFields({
  fields: controlledFields,
  defaultFields = [],
  onChange,
  title = "Custom fields",
  allowAdd = true,
  readOnly = false,
  className,
  ...props
}: CustomFieldsProps) {
  const [fields, setFields] = useControllableState<CustomFieldItem[]>({
    value: controlledFields,
    defaultValue: defaultFields,
    onChange,
  });

  const [adding, setAdding] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newType, setNewType] = useState<CustomFieldType>("text");

  const updateValue = (id: string, value: string | boolean) => {
    setFields(fields.map((f) => (f.id === id ? { ...f, value } : f)));
  };

  const removeField = (id: string) => {
    setFields(fields.filter((f) => f.id !== id));
  };

  const handleAdd = (event: FormEvent) => {
    event.preventDefault();
    const label = newLabel.trim();
    if (!label) return;
    const item: CustomFieldItem = {
      id: `cf-${Date.now().toString(36)}`,
      label,
      type: newType,
      value: newType === "boolean" ? false : "",
    };
    setFields([...fields, item]);
    setNewLabel("");
    setNewType("text");
    setAdding(false);
  };

  return (
    <div
      data-slot="custom-fields"
      className={cn(
        "rounded-panel border border-border bg-card text-card-foreground shadow-xs",
        className,
      )}
      {...props}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <span className="text-xs font-semibold text-foreground">{title}</span>
        {allowAdd && !readOnly && !adding && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            icon={<HugeiconsIcon icon={Add01Icon} />}
            onClick={() => setAdding(true)}
          >
            Add field
          </Button>
        )}
      </div>

      <div className="divide-y divide-border px-4">
        {fields.length === 0 ? (
          <div className="py-5 text-center text-xs text-muted-foreground">
            No custom fields defined on this record.
          </div>
        ) : (
          fields.map((field) => (
            <div
              key={field.id}
              data-slot="custom-field-row"
              className="grid items-center gap-2 py-2.5 sm:grid-cols-[minmax(120px,0.75fr)_minmax(0,1.25fr)_auto]"
            >
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-foreground">{field.label}</div>
                <div className="font-mono text-[10px] text-muted-foreground uppercase">
                  {field.type}
                </div>
              </div>

              <div>
                {field.type === "boolean" ? (
                  <Switch
                    size="sm"
                    disabled={readOnly}
                    checked={Boolean(field.value)}
                    label={field.value ? "Enabled" : "Disabled"}
                    onChange={(event) => updateValue(field.id, event.target.checked)}
                  />
                ) : field.type === "select" && field.options ? (
                  <Select
                    size="sm"
                    disabled={readOnly}
                    aria-label={field.label}
                    options={field.options}
                    value={typeof field.value === "string" ? field.value : null}
                    onChange={(val) => updateValue(field.id, val)}
                  />
                ) : (
                  <div className="flex items-center rounded-control border border-border bg-background px-2.5">
                    {field.type === "currency" && (
                      <span className="pr-1 font-mono text-xs text-muted-foreground">$</span>
                    )}
                    <input
                      type={
                        field.type === "number" || field.type === "currency"
                          ? "number"
                          : field.type === "date"
                            ? "date"
                            : field.type === "url"
                              ? "url"
                              : "text"
                      }
                      aria-label={field.label}
                      disabled={readOnly}
                      value={typeof field.value === "string" ? field.value : ""}
                      placeholder={`Enter ${field.label.toLowerCase()}…`}
                      onChange={(event) => updateValue(field.id, event.target.value)}
                      className={cn(
                        "h-8 w-full min-w-0 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-60",
                        focus,
                      )}
                    />
                  </div>
                )}
              </div>

              {!readOnly && (
                <button
                  type="button"
                  aria-label={`Delete ${field.label}`}
                  onClick={() => removeField(field.id)}
                  className={cn(
                    "inline-flex size-7 cursor-pointer items-center justify-center rounded-control text-muted-foreground transition-colors hover:bg-destructive-soft hover:text-destructive",
                    focus,
                  )}
                >
                  <HugeiconsIcon icon={Delete02Icon} size={13} aria-hidden="true" />
                </button>
              )}
            </div>
          ))
        )}
      </div>

      {adding && !readOnly && (
        <form
          onSubmit={handleAdd}
          className="flex flex-wrap items-center gap-2 border-t border-border bg-muted/40 px-4 py-3"
        >
          <input
            type="text"
            value={newLabel}
            onChange={(event) => setNewLabel(event.target.value)}
            placeholder="Field name (e.g. Renewal owner)"
            aria-label="New field name"
            className={cn(
              "h-8 min-w-[160px] flex-1 rounded-control border border-border bg-background px-2.5 text-xs text-foreground outline-none placeholder:text-muted-foreground",
              focus,
            )}
          />
          <Select
            size="sm"
            aria-label="New field type"
            options={FIELD_TYPE_OPTIONS}
            value={newType}
            onChange={(val) => setNewType(val as CustomFieldType)}
            className="w-[120px]"
          />
          <div className="flex items-center gap-1.5">
            <Button type="submit" size="sm" disabled={!newLabel.trim()}>
              Save
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
