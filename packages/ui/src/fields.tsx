"use client";
import { useEffect, useState, useRef, type ReactNode } from "react";
import { Autocomplete as Base } from "@base-ui/react/autocomplete";
import { Menubar as Bar } from "@base-ui/react/menubar";
import { Menu } from "@base-ui/react/menu";
import { usePortalContainer } from "./ui/overlay-container";
import { useControllableState } from "./hooks/use-controllable-state";
import { useVoidmix } from "./ui/voidmix-provider";
import { Select, type SelectOption } from "./components/select";
import { field, focus } from "./ui/control-styles";
import { cn } from "./lib/utils";
type Value<T> = {
  value?: T;
  defaultValue?: T;
  onChange?: (next: T) => void;
  disabled?: boolean;
  label: string;
};
const input = cn(field, focus, "w-full min-w-0 px-3 py-2 text-sm");
const popup =
  "max-h-64 overflow-y-auto rounded-control border border-border bg-card p-1 text-sm text-card-foreground shadow-lg";
const item =
  "cursor-pointer rounded-control px-3 py-2 text-sm data-highlighted:bg-muted data-disabled:opacity-50";
function useOptions<T>(
  loader: ((query: string, signal: AbortSignal) => Promise<T[]>) | undefined,
  query: string,
) {
  const [result, set] = useState<{ query: string; data?: T[]; error?: boolean }>();
  useEffect(() => {
    if (!loader) return;
    const abort = new AbortController();
    set({ query });
    void Promise.resolve()
      .then(() => loader(query, abort.signal))
      .then(
        (data) => {
          if (!abort.signal.aborted) set({ query, data });
        },
        () => {
          if (!abort.signal.aborted) set({ query, error: true });
        },
      );
    return () => abort.abort();
  }, [loader, query]);
  return result?.query === query ? result : undefined;
}
function useLabels() {
  const zh = useVoidmix().locale.startsWith("zh");
  return (en: string, cn: string) => (zh ? cn : en);
}
export function Autocomplete({
  label,
  options = [],
  inputRef,
  load,
  disabled,
  value,
  defaultValue = "",
  onChange,
}: Value<string> & {
  options?: string[];
  inputRef?: React.Ref<HTMLInputElement>;
  load?: (query: string, signal: AbortSignal) => Promise<string[]>;
}) {
  const [text, edit] = useControllableState({ value, defaultValue, onChange });
  const [composing, compose] = useState(false);
  const result = useOptions(composing ? undefined : load, text);
  const container = usePortalContainer(),
    t = useLabels();
  return (
    <Base.Root
      value={text}
      onValueChange={edit}
      disabled={disabled}
      items={composing ? [] : load ? (result?.data ?? []) : options}
      filter={load ? null : undefined}
    >
      <Base.Input
        ref={inputRef}
        aria-label={label}
        className={input}
        onCompositionStart={() => compose(true)}
        onCompositionEnd={() => compose(false)}
      />
      <Base.Portal container={container}>
        <Base.Positioner sideOffset={4} className="z-50">
          <Base.Popup className={cn(popup, "w-(--anchor-width)")}>
            <Base.Empty className="p-2">
              {result?.error
                ? t("Could not load", "加载失败")
                : load && !result?.data
                  ? t("Loading…", "加载中…")
                  : t("No matches", "没有匹配项")}
            </Base.Empty>
            <Base.List>
              {(value: string) => (
                <Base.Item key={value} value={value} className={item}>
                  {value}
                </Base.Item>
              )}
            </Base.List>
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}
export function Cascader({
  label,
  options,
  load,
  disabled,
  value,
  defaultValue = [],
  onChange,
}: Value<string[]> & {
  options: SelectOption[];
  load: (parent: string, signal: AbortSignal) => Promise<SelectOption[]>;
}) {
  const [path, choose] = useControllableState({ value, defaultValue, onChange });
  const t = useLabels();
  return (
    <fieldset disabled={disabled} className="flex flex-wrap gap-2">
      <legend className="mb-2 text-sm">{label}</legend>
      {["", ...path].map((parent, i) => (
        <Level
          key={JSON.stringify(path.slice(0, i))}
          parent={parent}
          load={i ? load : undefined}
          options={options}
          label={label + " " + (i + 1)}
          value={path[i]}
          disabled={disabled}
          onChange={(next) => choose([...path.slice(0, i), next])}
        />
      ))}
      {!!path.length && (
        <button type="button" className={focus} onClick={() => choose([])}>
          {t("Clear", "清空")}
        </button>
      )}
    </fieldset>
  );
}
function Level({
  parent,
  load,
  options,
  label,
  value,
  disabled,
  onChange,
}: {
  parent: string;
  load?: (id: string, signal: AbortSignal) => Promise<SelectOption[]>;
  options: SelectOption[];
} & Value<string>) {
  const data = useOptions(load, parent),
    t = useLabels();
  if (load && !data?.data)
    return (
      <span role="status">
        {data?.error ? t("Could not load", "加载失败") : t("Loading…", "加载中…")}
      </span>
    );
  const list = data?.data ?? options;
  return list.length ? (
    <Select
      aria-label={label}
      value={value ?? null}
      options={list}
      disabled={disabled}
      onChange={onChange}
      placeholder={t("Choose", "请选择")}
    />
  ) : null;
}
export function PhoneInput({
  regions,
  label,
  disabled,
  value,
  defaultValue = { dial: regions[0]?.value ?? "", number: "" },
  onChange,
}: Value<{ dial: string; number: string }> & { regions: SelectOption[] }) {
  const [phone, set] = useControllableState({ value, defaultValue, onChange });
  const t = useLabels();
  return (
    <div className="flex gap-2">
      <Select
        disabled={disabled}
        aria-label={t("Dial code", "区号")}
        value={phone.dial}
        options={regions}
        onChange={(dial) => set({ ...phone, dial })}
      />
      <input
        type="tel"
        autoComplete="tel-national"
        aria-label={label}
        disabled={disabled}
        className={input}
        value={phone.number}
        onChange={(e) => set({ ...phone, number: e.currentTarget.value })}
      />
    </div>
  );
}
export function EmojiPicker({
  items,
  label,
  onChange,
  disabled,
  returnFocus,
}: Value<string> & { items: Record<string, string>; returnFocus?: () => void }) {
  const [query, search] = useState("");
  return (
    <fieldset disabled={disabled} className="space-y-2">
      <input
        className={input}
        type="search"
        aria-label={label}
        placeholder={label}
        value={query}
        onChange={(e) => search(e.currentTarget.value)}
      />
      <div className="flex flex-wrap gap-1">
        {Object.entries(items)
          .filter(([name, emoji]) => (name + emoji).toLowerCase().includes(query.toLowerCase()))
          .map(([name, emoji]) => (
            <button
              className={cn(focus, "rounded-control p-2 hover:bg-muted")}
              key={name}
              type="button"
              aria-label={name}
              onClick={() => {
                onChange?.(emoji);
                returnFocus?.();
              }}
            >
              {emoji}
            </button>
          ))}
      </div>
    </fieldset>
  );
}
export function ButtonGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap items-center gap-1">
      {children}
    </div>
  );
}
export type MenuAction = { label: string; disabled?: boolean } & (
  | { run: () => void; items?: never }
  | { items: MenuAction[]; run?: never }
);
function MenuItems({ items }: { items: MenuAction[] }) {
  const container = usePortalContainer();
  return items.map((entry) =>
    entry.items ? (
      <Menu.SubmenuRoot key={entry.label}>
        <Menu.SubmenuTrigger disabled={entry.disabled} className={item}>
          {entry.label} <span aria-hidden="true">›</span>
        </Menu.SubmenuTrigger>
        <Menu.Portal container={container}>
          <Menu.Positioner className="z-50">
            <Menu.Popup className={popup}>
              <MenuItems items={entry.items} />
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.SubmenuRoot>
    ) : (
      <Menu.Item key={entry.label} disabled={entry.disabled} onClick={entry.run} className={item}>
        {entry.label}
      </Menu.Item>
    ),
  );
}
export function Menubar({
  label,
  menus,
}: {
  label: string;
  menus: { label: string; items: MenuAction[] }[];
}) {
  const container = usePortalContainer();
  return (
    <Bar aria-label={label} className="flex flex-wrap gap-1">
      {menus.map((m) => (
        <Menu.Root key={m.label}>
          <Menu.Trigger className={cn(item, focus)}>{m.label}</Menu.Trigger>
          <Menu.Portal container={container}>
            <Menu.Positioner className="z-50">
              <Menu.Popup className={popup}>
                <MenuItems items={m.items} />
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))}
    </Bar>
  );
}
export function Stepper({
  steps,
  label,
  value,
  defaultValue = 0,
  onChange,
  disabled,
}: Value<number> & { steps: string[] }) {
  const [current, go] = useControllableState({ value, defaultValue, onChange });
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {steps.map((step, i) => (
        <button
          type="button"
          key={step}
          disabled={disabled}
          aria-current={i === current ? "step" : undefined}
          onClick={() => go(i)}
          className={cn(item, focus, "aria-current:bg-muted")}
        >
          {i + 1}. {step}
        </button>
      ))}
    </nav>
  );
}
export function Wizard({
  label,
  steps,
  onComplete,
}: {
  label: string;
  steps: { label: string; content: ReactNode; validate?: () => Promise<void> | void }[];
  onComplete: () => Promise<void> | void;
}) {
  const [index, set] = useState(0),
    [error, warn] = useState(""),
    [busy, lock] = useState(false);
  const active = useRef(false),
    t = useLabels();
  async function go(next: number) {
    if (active.current) return;
    warn("");
    lock(true);
    active.current = true;
    try {
      for (let i = index; i < next; i++) await steps[i]?.validate?.();
      if (next === steps.length) await onComplete();
      else set(next);
    } catch (e) {
      warn(e instanceof Error ? e.message : String(e));
    } finally {
      active.current = false;
      lock(false);
    }
  }
  return steps.length ? (
    <div className="grid gap-4">
      <Stepper
        label={label}
        steps={steps.map((s) => s.label)}
        value={index}
        disabled={busy}
        onChange={go}
      />
      {steps.map((s, i) => (
        <div key={s.label} hidden={index !== i}>
          {s.content}
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
      <div className="flex gap-2">
        <button type="button" disabled={busy || !index} onClick={() => void go(index - 1)}>
          {t("Back", "上一步")}
        </button>
        <button type="button" disabled={busy} onClick={() => void go(index + 1)}>
          {index === steps.length - 1 ? t("Finish", "完成") : t("Next", "下一步")}
        </button>
      </div>
    </div>
  ) : null;
}

export type FilterRule = {
  id: string;
  key: string;
  operator: "contains" | "equals" | "excludes";
  text: string;
};
export type FilterGroup = { match: "all" | "any"; rules: FilterRule[] };
export function matchesFilters<T>(
  row: T,
  filters: FilterGroup,
  read: (row: T, key: string) => unknown,
) {
  const rules = filters.rules.filter((r) => r.text.trim());
  function test(r: FilterRule) {
    const value = String(read(row, r.key) ?? "").toLocaleLowerCase();
    const term = r.text.trim().toLocaleLowerCase();
    return r.operator === "equals"
      ? value === term
      : r.operator === "contains"
        ? value.includes(term)
        : !value.includes(term);
  }
  return !rules.length || (filters.match === "all" ? rules.every(test) : rules.some(test));
}
export function Filters({
  fields,
  label,
  value,
  defaultValue = { match: "all", rules: [] },
  onChange,
  disabled,
}: Value<FilterGroup> & { fields: SelectOption[] }) {
  const [group, set] = useControllableState({ value, defaultValue, onChange });
  const t = useLabels();
  function patch(id: string, change: Partial<FilterRule>) {
    set({ ...group, rules: group.rules.map((r) => (r.id === id ? { ...r, ...change } : r)) });
  }
  return (
    <fieldset className="grid gap-2 text-sm" disabled={disabled}>
      <legend className="mb-2 font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        <Select
          disabled={disabled}
          aria-label={t("Match rules", "匹配条件")}
          value={group.match}
          options={[
            { value: "all", label: t("Match all", "符合全部") },
            { value: "any", label: t("Match any", "符合任一") },
          ]}
          onChange={(v) => set({ ...group, match: v === "any" ? "any" : "all" })}
        />
        <button
          className={cn(item, focus)}
          disabled={!fields.length}
          type="button"
          onClick={() =>
            set({
              ...group,
              rules: [
                ...group.rules,
                { key: fields[0]!.value, operator: "contains", id: crypto.randomUUID(), text: "" },
              ],
            })
          }
        >
          {t("Add condition", "添加条件")}
        </button>
      </div>
      {group.rules.map((r, i) => (
        <div key={r.id} className="flex flex-wrap gap-2">
          <Select
            disabled={disabled}
            aria-label={t("Field ", "字段 ") + (i + 1)}
            options={fields}
            value={r.key}
            onChange={(key) => patch(r.id, { key })}
          />
          <Select
            disabled={disabled}
            aria-label={t("Operator ", "运算符 ") + (i + 1)}
            options={[
              { value: "contains", label: t("Contains", "包含") },
              { value: "equals", label: t("Equals", "等于") },
              { value: "excludes", label: t("Excludes", "不包含") },
            ]}
            value={r.operator}
            onChange={(operator) => patch(r.id, { operator: operator as FilterRule["operator"] })}
          />
          <input
            className={cn(input, "w-auto flex-1 basis-28")}
            aria-label={t("Value ", "值 ") + (i + 1)}
            value={r.text}
            onChange={(e) => patch(r.id, { text: e.currentTarget.value })}
          />
          <button
            className={cn(item, focus)}
            type="button"
            onClick={() => set({ ...group, rules: group.rules.filter((row) => row.id !== r.id) })}
          >
            {t("Remove", "删除")}
          </button>
        </div>
      ))}
    </fieldset>
  );
}
