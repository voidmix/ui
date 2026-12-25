"use client";

import Add01Icon from "@hugeicons/core-free-icons/Add01Icon";
import Delete02Icon from "@hugeicons/core-free-icons/Delete02Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { type ComponentPropsWithoutRef } from "react";
import { useControllableState } from "../hooks";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";
import { Button } from "./button";
import { Select, type SelectOption } from "./select";

export type ConditionCombinator = "all" | "any";

export type ConditionOperator =
  | "equals"
  | "not_equals"
  | "contains"
  | "gt"
  | "lt"
  | "is_set"
  | "is_empty";

export interface ConditionFieldOption {
  value: string;
  label: string;
  placeholder?: string;
  options?: SelectOption[];
}

export interface ConditionRule {
  id: string;
  field: string;
  operator: ConditionOperator;
  value: string;
}

export interface ConditionGroup {
  combinator: ConditionCombinator;
  rules: ConditionRule[];
}

export interface ConditionBuilderProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "onChange" | "defaultValue"
> {
  fields: ConditionFieldOption[];
  value?: ConditionGroup;
  defaultValue?: ConditionGroup;
  onChange?: (next: ConditionGroup) => void;
  title?: string;
  maxRules?: number;
  readOnly?: boolean;
}

const OPERATOR_OPTIONS: SelectOption[] = [
  { value: "equals", label: "is" },
  { value: "not_equals", label: "is not" },
  { value: "contains", label: "contains" },
  { value: "gt", label: "is greater than" },
  { value: "lt", label: "is less than" },
  { value: "is_set", label: "is set" },
  { value: "is_empty", label: "is empty" },
];

const VALUELESS_OPERATORS = new Set<ConditionOperator>(["is_set", "is_empty"]);

export function ConditionBuilder({
  fields,
  value,
  defaultValue,
  onChange,
  title = "Match conditions",
  maxRules = 10,
  readOnly = false,
  className,
  ...props
}: ConditionBuilderProps) {
  const fallback: ConditionGroup = defaultValue ?? {
    combinator: "all",
    rules: fields[0]
      ? [{ id: "rule-1", field: fields[0].value, operator: "equals", value: "" }]
      : [],
  };

  const [group, setGroup] = useControllableState<ConditionGroup>({
    value,
    defaultValue: fallback,
    onChange,
  });

  const fieldOptions: SelectOption[] = fields.map((f) => ({ value: f.value, label: f.label }));
  const fieldMap = new Map(fields.map((f) => [f.value, f]));

  const updateRule = (id: string, patch: Partial<ConditionRule>) => {
    setGroup({
      ...group,
      rules: group.rules.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule)),
    });
  };

  const addRule = () => {
    if (group.rules.length >= maxRules || !fields[0]) return;
    const nextId = `rule-${Date.now().toString(36)}-${group.rules.length + 1}`;
    setGroup({
      ...group,
      rules: [
        ...group.rules,
        { id: nextId, field: fields[0].value, operator: "equals", value: "" },
      ],
    });
  };

  const removeRule = (id: string) => {
    setGroup({
      ...group,
      rules: group.rules.filter((rule) => rule.id !== id),
    });
  };

  return (
    <div
      data-slot="condition-builder"
      className={cn(
        "rounded-panel border border-border bg-card text-card-foreground shadow-xs",
        className,
      )}
      {...props}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-foreground">{title}</span>
          <span className="text-muted-foreground">when</span>
          <div
            role="group"
            aria-label="Condition combinator"
            className="inline-flex rounded-control border border-border bg-muted/60 p-0.5"
          >
            {(
              [
                ["all", "All (AND)"],
                ["any", "Any (OR)"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                disabled={readOnly}
                aria-pressed={group.combinator === key}
                onClick={() => setGroup({ ...group, combinator: key })}
                className={cn(
                  "cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-2 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs disabled:cursor-not-allowed disabled:opacity-60",
                  focus,
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="text-muted-foreground">rules match</span>
        </div>

        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
          {group.rules.length} {group.rules.length === 1 ? "rule" : "rules"}
        </span>
      </div>

      <div className="space-y-2.5 p-4">
        {group.rules.length === 0 ? (
          <div className="rounded-control border border-dashed border-border bg-background/60 px-4 py-5 text-center text-xs text-muted-foreground">
            No conditions configured yet. Add a rule to filter runs or trigger actions.
          </div>
        ) : (
          group.rules.map((rule, idx) => {
            const spec = fieldMap.get(rule.field);
            const hideValue = VALUELESS_OPERATORS.has(rule.operator);
            return (
              <div
                key={rule.id}
                data-slot="condition-rule"
                className="grid items-center gap-2 sm:grid-cols-[54px_minmax(0,1.1fr)_minmax(0,0.95fr)_minmax(0,1.15fr)_auto]"
              >
                <span className="font-mono text-[11px] font-medium text-muted-foreground uppercase">
                  {idx === 0 ? "IF" : group.combinator === "all" ? "AND" : "OR"}
                </span>

                <Select
                  size="sm"
                  aria-label={`Rule ${idx + 1} field`}
                  disabled={readOnly}
                  options={fieldOptions}
                  value={rule.field}
                  onChange={(field) => updateRule(rule.id, { field, value: "" })}
                />

                <Select
                  size="sm"
                  aria-label={`Rule ${idx + 1} operator`}
                  disabled={readOnly}
                  options={OPERATOR_OPTIONS}
                  value={rule.operator}
                  onChange={(op) =>
                    updateRule(rule.id, {
                      operator: op as ConditionOperator,
                      ...(VALUELESS_OPERATORS.has(op as ConditionOperator) ? { value: "" } : {}),
                    })
                  }
                />

                {hideValue ? (
                  <span className="px-2 text-xs text-muted-foreground italic">No value needed</span>
                ) : spec?.options ? (
                  <Select
                    size="sm"
                    aria-label={`Rule ${idx + 1} value`}
                    disabled={readOnly}
                    options={spec.options}
                    value={rule.value || null}
                    placeholder={spec.placeholder ?? "Select value…"}
                    onChange={(nextVal) => updateRule(rule.id, { value: nextVal })}
                  />
                ) : (
                  <input
                    type="text"
                    aria-label={`Rule ${idx + 1} value`}
                    disabled={readOnly}
                    value={rule.value}
                    placeholder={spec?.placeholder ?? "Value…"}
                    onChange={(event) => updateRule(rule.id, { value: event.target.value })}
                    className={cn(
                      "h-8 w-full min-w-0 rounded-control border border-border bg-background px-2.5 text-xs text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-60",
                      focus,
                    )}
                  />
                )}

                {!readOnly && (
                  <button
                    type="button"
                    aria-label={`Remove rule ${idx + 1}`}
                    onClick={() => removeRule(rule.id)}
                    className={cn(
                      "inline-flex size-8 cursor-pointer items-center justify-center rounded-control text-muted-foreground transition-colors hover:bg-destructive-soft hover:text-destructive",
                      focus,
                    )}
                  >
                    <HugeiconsIcon icon={Delete02Icon} size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })
        )}

        {!readOnly && group.rules.length < maxRules && (
          <div className="pt-1">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              icon={<HugeiconsIcon icon={Add01Icon} />}
              onClick={addRule}
            >
              Add condition
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
