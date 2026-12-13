"use client";
import { isChineseLocale } from "./internal/locale";
import { Tabs as T } from "@base-ui/react/tabs";
import { Accordion as A } from "@base-ui/react/accordion";
import { DirectionProvider } from "@base-ui/react/direction-provider";
import { type ComponentProps, type ReactNode, useId, useRef, useState } from "react";
import { TextField, type TextFieldProps } from "./components/text-field";
import { Combobox } from "./components/combobox";
import { useVoidmix } from "./ui/voidmix-provider";
import { focus } from "./ui/control-styles";
import { cn } from "./lib/utils";

type Pane = { id: string; label: ReactNode; content: ReactNode; disabled?: boolean };
type Panes = { items: readonly Pane[]; className?: string };
export function Tabs({
  items,
  label,
  className,
  value,
  defaultValue,
  onValueChange,
  keepMounted = false,
}: Panes & {
  label: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (id: string) => void;
  keepMounted?: boolean;
}) {
  const { dir } = useVoidmix();
  return (
    <DirectionProvider direction={dir}>
      <T.Root
        dir={dir}
        className={cn("min-w-0", className)}
        value={value}
        defaultValue={defaultValue ?? items.find((i) => !i.disabled)?.id ?? null}
        onValueChange={(id) => {
          if (typeof id === "string") onValueChange?.(id);
        }}
      >
        <T.List
          aria-label={label}
          className="flex gap-4 overflow-x-auto border-b border-border text-sm"
          activateOnFocus
        >
          {items.map((i) => (
            <T.Tab
              key={i.id}
              value={i.id}
              disabled={i.disabled}
              className={cn(
                focus,
                "shrink-0 border-b-2 border-transparent py-2.5 font-medium text-muted-foreground hover:text-foreground focus-visible:outline-offset-[-2px] disabled:opacity-50 data-active:border-primary data-active:text-foreground",
              )}
            >
              {i.label}
            </T.Tab>
          ))}
        </T.List>
        {items.map((i) => (
          <T.Panel
            key={i.id}
            value={i.id}
            keepMounted={keepMounted}
            className={cn("min-w-0 pt-4", focus)}
          >
            {i.content}
          </T.Panel>
        ))}
      </T.Root>
    </DirectionProvider>
  );
}
export function Accordion({
  items,
  className,
  ...props
}: Panes &
  Pick<
    ComponentProps<typeof A.Root>,
    "multiple" | "value" | "defaultValue" | "onValueChange" | "disabled"
  >) {
  return (
    <A.Root {...props} className={cn("divide-y divide-border text-sm", className)}>
      {items.map((i) => (
        <A.Item key={i.id} value={i.id} disabled={i.disabled}>
          <A.Header>
            <A.Trigger
              className={cn(
                focus,
                "group flex w-full items-center justify-between gap-3 py-3 text-start font-medium disabled:opacity-50",
              )}
            >
              {i.label}
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                className="size-4 shrink-0 motion-safe:transition-transform group-aria-expanded:rotate-180"
              >
                <path d="m3 6 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </A.Trigger>
          </A.Header>
          <A.Panel className="pb-4 text-muted-foreground">{i.content}</A.Panel>
        </A.Item>
      ))}
    </A.Root>
  );
}
export function RadioGroup({
  label,
  options,
  name,
  value,
  defaultValue,
  onValueChange,
  required,
  ...rest
}: Omit<ComponentProps<"fieldset">, "defaultValue"> & {
  label: ReactNode;
  options: readonly { value: string; label: ReactNode; disabled?: boolean }[];
  value?: string;
  defaultValue?: string;
  required?: boolean;
  onValueChange?: (v: string) => void;
}) {
  const id = useId();
  return (
    <fieldset {...rest}>
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      {options.map((o) => (
        <label
          key={o.value}
          className="flex min-h-9 items-center gap-2 text-sm has-disabled:opacity-50"
        >
          <input
            type="radio"
            className={cn(focus, "size-4 accent-primary")}
            required={required}
            disabled={o.disabled}
            name={name ?? id}
            value={o.value}
            checked={value === undefined ? undefined : o.value === value}
            defaultChecked={value === undefined ? o.value === defaultValue : undefined}
            onChange={() => onValueChange?.(o.value)}
          />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}
export function Slider({
  label,
  className,
  ...props
}: ComponentProps<"input"> & { label: ReactNode }) {
  return (
    <label className="grid gap-1 text-sm font-medium">
      {label}
      <input
        {...props}
        type="range"
        className={cn(focus, "h-9 w-full min-w-0 accent-primary disabled:opacity-50", className)}
      />
    </label>
  );
}
export function Alert({
  tone = "info",
  className,
  ...props
}: ComponentProps<"div"> & { tone?: "info" | "error" }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      {...props}
      className={cn(
        "rounded-control border border-border bg-muted p-3 text-sm",
        tone === "error" && "border-destructive/40 bg-destructive/5 text-destructive",
        className,
      )}
    />
  );
}
export function Progress({
  label,
  className,
  ...props
}: ComponentProps<"progress"> & { label: ReactNode }) {
  return (
    <label className="grid gap-2 text-sm">
      {label}
      <progress
        {...props}
        className={cn(
          "h-1.5 w-full overflow-hidden rounded-full accent-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary",
          className,
        )}
      />
    </label>
  );
}
export function InputGroup({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      role="group"
      {...props}
      className={cn("flex min-w-0 flex-wrap items-end gap-2", className)}
    />
  );
}
export function PasswordInput(props: Omit<TextFieldProps, "type">) {
  return <TextField autoComplete="current-password" {...props} type="password" />;
}
export function SearchInput(props: Omit<TextFieldProps, "type">) {
  return <TextField clearable {...props} type="search" />;
}
export function DateTimePicker(props: Omit<TextFieldProps, "type">) {
  return <TextField {...props} type="datetime-local" />;
}
export function TimeRangePicker({
  start,
  end,
  label,
}: {
  start: TextFieldProps;
  end: TextFieldProps;
  label: string;
}) {
  const zh = isChineseLocale(useVoidmix().locale);
  return (
    <InputGroup aria-label={label}>
      <TextField label={zh ? "开始" : "Start"} {...start} type="time" />
      <TextField
        label={zh ? "结束" : "End"}
        min={typeof start.value === "string" ? start.value : undefined}
        {...end}
        type="time"
      />
    </InputGroup>
  );
}
export function TimeZonePicker(
  props: Omit<ComponentProps<typeof Combobox>, "options" | "multiple">,
) {
  const options = ["UTC", ...Intl.supportedValuesOf("timeZone")].map((value) => ({
    value,
    label: value.replaceAll("_", " "),
  }));
  return <Combobox {...props} options={options} multiple={false} />;
}
export function Editable({
  value,
  defaultValue = "",
  onSave,
  label,
  disabled,
  className,
}: {
  label: string;
  value?: string;
  defaultValue?: string;
  disabled?: boolean;
  className?: string;
  onSave: (v: string) => void | Promise<void>;
}) {
  const [own, setOwn] = useState(defaultValue),
    [draft, edit] = useState<string | null>(null),
    [pending, setPending] = useState(false),
    [error, setError] = useState(false);
  const current = value ?? own,
    button = useRef<HTMLButtonElement>(null),
    zh = isChineseLocale(useVoidmix().locale);
  const busy = useRef(false);
  function close() {
    edit(null);
    setError(false);
    requestAnimationFrame(() => button.current?.focus());
  }
  async function commit() {
    if (draft === null || busy.current || disabled) return;
    if (draft === current) return close();
    busy.current = true;
    setPending(true);
    setError(false);
    try {
      await onSave(draft);
      setOwn(draft);
      close();
    } catch {
      setError(true);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return draft === null ? (
    <button
      ref={button}
      disabled={disabled}
      type="button"
      className={cn(focus, "rounded-control px-1 text-start hover:bg-muted", className)}
      aria-label={label + " " + current}
      onClick={() => edit(current)}
    >
      {current || label}
    </button>
  ) : (
    <InputGroup aria-label={label} className={className}>
      <TextField
        autoFocus
        aria-label={label}
        value={draft}
        disabled={disabled || pending}
        error={error ? (zh ? "保存失败，请重试" : "Could not save. Try again.") : undefined}
        onChange={(e) => edit(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape" || e.key === "Enter") {
            e.preventDefault();
            e.stopPropagation();
            if (e.key === "Escape") close();
            else void commit();
          }
        }}
      />
      <button
        type="button"
        className={cn(focus, "h-10 text-sm font-medium")}
        disabled={disabled || pending}
        onClick={commit}
      >
        {zh ? "保存" : "Save"}
      </button>
      <button
        type="button"
        className={cn(focus, "h-10 text-sm text-muted-foreground")}
        disabled={pending}
        onClick={close}
      >
        {zh ? "取消" : "Cancel"}
      </button>
    </InputGroup>
  );
}
