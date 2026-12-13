"use client";
import { isChineseLocale } from "./internal/locale";
import { useState, type ReactNode } from "react";
import { Button } from "./components/button";
import { TextField, type TextFieldProps } from "./components/text-field";
import { Select, type SelectProps } from "./components/select";
import { AlertDialog } from "./components/dialog";
import { useVoidmix } from "./ui/voidmix-provider";
import { useTransaction } from "./internal/use-transaction";

export function SecretField(props: Omit<TextFieldProps, "type" | "copyable" | "defaultValue">) {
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

export function ModelPicker({ options, value, error, ...rest }: SelectProps) {
  const zh = isChineseLocale(useVoidmix().locale);
  const stale = value != null && !options.some((m) => m.value === value && !m.disabled);
  return (
    <Select
      placeholder={zh ? "选择模型" : "Choose a model"}
      {...rest}
      options={options}
      value={stale ? null : value}
      error={
        error ??
        (stale
          ? zh
            ? "该模型不可用，请重新选择"
            : "Model unavailable. Choose another."
          : undefined)
      }
    />
  );
}

export function PathPicker({
  value,
  onChange,
  onPick,
  pickLabel,
  disabled,
  ...rest
}: Omit<TextFieldProps, "onChange" | "value" | "defaultValue"> & {
  value: string;
  onChange: (path: string) => void;
  onPick: () => Promise<string | null>;
  pickLabel?: string;
}) {
  const tx = useTransaction(value),
    zh = isChineseLocale(useVoidmix().locale);
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
      <TextField
        {...rest}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.currentTarget.value)}
        error={
          rest.error ??
          (tx.failed ? (zh ? "无法打开文件选择器" : "Could not open picker") : undefined)
        }
      />
      <Button
        type="button"
        variant="secondary"
        disabled={disabled}
        loading={tx.pending}
        onClick={() =>
          void tx.run(onPick, (path) => {
            if (path) onChange(path);
          })
        }
      >
        {pickLabel ?? (zh ? "浏览" : "Browse")}
      </Button>
    </div>
  );
}

export type SettingEntry = { id: string; key: string; value: string };
export function KeyValueEditor({
  value,
  onChange,
  label,
  secret = false,
  disabled,
  max = 50,
}: {
  value: readonly SettingEntry[];
  onChange: (rows: SettingEntry[]) => void;
  label: string;
  secret?: boolean;
  disabled?: boolean;
  max?: number;
}) {
  const zh = isChineseLocale(useVoidmix().locale);
  const Value = secret ? SecretField : TextField;
  function update(row: SettingEntry, change: Partial<SettingEntry>) {
    onChange(value.map((r) => (r.id === row.id ? { ...r, ...change } : r)));
  }
  return (
    <fieldset className="grid min-w-0 gap-2" disabled={disabled}>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      {value.map((row, i) => (
        <div
          key={row.id}
          className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_auto] gap-2"
        >
          <TextField
            aria-label={(zh ? "键 " : "Key ") + (i + 1)}
            required
            value={row.key}
            onChange={(e) => update(row, { key: e.currentTarget.value })}
            error={
              row.key.trim() &&
              value.some((r) => r.id !== row.id && r.key.trim() === row.key.trim())
                ? zh
                  ? "键名重复"
                  : "Duplicate key"
                : undefined
            }
          />
          <Value
            aria-label={(zh ? "值 " : "Value ") + (i + 1)}
            value={row.value}
            onChange={(e) => update(row, { value: e.currentTarget.value })}
          />
          <Button
            type="button"
            variant="ghost"
            aria-label={(zh ? "移除第 " : "Remove row ") + (i + 1)}
            onClick={() => onChange(value.filter((r) => r.id !== row.id))}
          >
            ×
          </Button>
        </div>
      ))}
      <Button
        type="button"
        className="justify-self-start"
        variant="outline"
        disabled={disabled || value.length >= max}
        onClick={() => onChange([...value, { id: crypto.randomUUID(), key: "", value: "" }])}
      >
        {zh ? "添加一行" : "Add row"}
      </Button>
    </fieldset>
  );
}

// Numeric five-field cron. Applications decide time zone, next run and DST policy.
export function validCron(value: string) {
  const fields = value.trim().split(/\s+/);
  return (
    fields.length === 5 &&
    fields.every((field, index) => {
      const lo = index === 2 || index === 3 ? 1 : 0,
        hi = [59, 23, 31, 12, 7][index];
      return field.split(",").every((term) => {
        const m = /^(\*|\d+)(?:-(\d+))?(?:\/(\d+))?$/.exec(term);
        if (!m || (m[3] !== undefined && (+m[3] < 1 || +m[3] > hi - lo + 1))) return false;
        if (m[1] === "*") return !m[2];
        const n = Number(m[1]);
        return n >= lo && n <= hi && (!m[2] || (+m[2] >= n && +m[2] <= hi)) && (!m[3] || !!m[2]);
      });
    })
  );
}
export function CronEditor({
  value,
  onChange,
  zone,
  onZoneChange,
  preview,
  label,
  zoneLabel,
  validate = validCron,
  disabled,
  presets,
}: {
  value: string;
  onChange: (v: string) => void;
  zone: string;
  onZoneChange: (v: string) => void;
  preview?: ReactNode;
  label?: string;
  zoneLabel?: string;
  validate?: (v: string) => boolean;
  disabled?: boolean;
  presets?: readonly { label: string; value: string }[];
}) {
  const zh = isChineseLocale(useVoidmix().locale);
  const [touched, touch] = useState(false);
  return (
    <div className="grid gap-2">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-3">
        <TextField
          label={label ?? (zh ? "Cron 表达式" : "Cron expression")}
          value={value}
          disabled={disabled}
          maxLength={120}
          onBlur={() => touch(true)}
          onChange={(e) => onChange(e.currentTarget.value)}
          error={
            touched && !validate(value) ? (zh ? "请检查时间设置" : "Check the schedule") : undefined
          }
        />
        <TextField
          label={zoneLabel ?? (zh ? "时区" : "Time zone")}
          value={zone}
          disabled={disabled}
          onChange={(e) => onZoneChange(e.currentTarget.value)}
        />
      </div>
      <div className="flex flex-wrap gap-1">
        {(
          presets ?? [
            { label: zh ? "每小时" : "Hourly", value: "0 * * * *" },
            { label: zh ? "每天 09:00" : "Daily 09:00", value: "0 9 * * *" },
            { label: zh ? "工作日" : "Weekdays", value: "0 9 * * 1-5" },
          ]
        ).map((p) => (
          <Button
            key={p.value}
            type="button"
            size="sm"
            variant={p.value === value ? "secondary" : "ghost"}
            disabled={disabled}
            onClick={() => onChange(p.value)}
          >
            {p.label}
          </Button>
        ))}
      </div>
      <div role="status" className="text-xs text-muted-foreground">
        {preview}
      </div>
    </div>
  );
}

export function UnsavedChangesDialog({
  open,
  onDiscard,
  onStay,
  description,
}: {
  open: boolean;
  onDiscard: () => void;
  onStay: () => void;
  description?: ReactNode;
}) {
  const zh = isChineseLocale(useVoidmix().locale);
  return (
    <AlertDialog
      open={open}
      onCancel={onStay}
      title={zh ? "放弃未保存的更改？" : "Discard unsaved changes?"}
      description={
        description ?? (zh ? "离开后将丢失这些更改。" : "Leaving will discard your changes.")
      }
      danger
      confirmLabel={zh ? "放弃更改" : "Discard changes"}
      cancelLabel={zh ? "继续编辑" : "Keep editing"}
      onConfirm={onDiscard}
    />
  );
}
