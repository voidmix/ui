"use client";

import { Combobox as BaseCombobox } from "@animate-ui/react/primitives/base-ui/combobox";
import type { Combobox as RawCombobox } from "@base-ui/react/combobox";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import PlusSignIcon from "@hugeicons/core-free-icons/PlusSignIcon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEventHandler,
  type ReactNode,
} from "react";
import { hasText } from "../internal/text";
import { cn } from "../lib/utils";
import { usePortalContainer } from "./overlay-container";
import { field, focus } from "./control-styles";

export type ComboboxOption = {
  value: string;
  label: string;
  hint?: string;
  avatar?: string | boolean;
  color?: string;
  icon?: ReactNode;
  group?: string;
  keywords?: string;
  disabled?: boolean;
};

export type ComboboxProps = {
  options: ComboboxOption[];
  multiple?: boolean;
  name?: string;
  error?: ReactNode;
  onBlur?: FocusEventHandler<HTMLInputElement>;
  onOpenChange?: (open: boolean) => void;
  value?: string[];
  defaultValue?: string[];
  onChange?: (value: string[], options: ComboboxOption[]) => void;
  placeholder?: string;
  clearOnClose?: boolean;
  creatable?: boolean;
  onCreate?: (text: string) => ComboboxOption | void;
  createLabel?: (text: string) => string;
  maxVisibleTags?: number;
  label?: string;
  defaultOpen?: boolean;
  emptyText?: string;
  className?: string;
};

type Item = ComboboxOption & { create?: true };

const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const equal = (option: Item, value: Item) =>
  option.value === value.value && option.create === value.create;
const optionLabel = (option: Item) => option.label;
const optionValue = (option: Item) => option.value;

function Highlight({ text, query }: { text: string; query: string }) {
  const folded = fold(text);
  const needle = fold(query);
  const start = needle && folded.length === text.length ? folded.indexOf(needle) : -1;
  if (start < 0) return text;
  return (
    <>
      {text.slice(0, start)}
      <mark className="rounded-[2px] bg-accent text-accent-foreground">
        {text.slice(start, start + needle.length)}
      </mark>
      {text.slice(start + needle.length)}
    </>
  );
}

function OptionVisual({ option }: { option: ComboboxOption }) {
  const [brokenSource, setBrokenSource] = useState<string>();
  if (option.icon)
    return (
      <span
        className="grid size-4 shrink-0 place-items-center text-muted-foreground [&_svg]:size-full"
        aria-hidden
      >
        {option.icon}
      </span>
    );
  if (typeof option.avatar === "string" && option.avatar !== brokenSource) {
    return (
      <img
        className="size-4 shrink-0 rounded-full bg-muted object-cover"
        src={option.avatar}
        alt=""
        onError={() => setBrokenSource(String(option.avatar))}
      />
    );
  }
  if (option.avatar) {
    const initials = option.label
      .trim()
      .split(/\s+/)
      .map((word) => word.match(/[\p{L}\p{N}]/u)?.[0] ?? "")
      .filter(Boolean);
    const abbreviation = (initials[0] ?? "") + (initials.length > 1 ? initials.at(-1) : "");
    return (
      <span
        className="grid size-4 shrink-0 place-items-center rounded-full bg-accent text-[9px] font-medium text-accent-foreground"
        aria-hidden
      >
        {abbreviation.toUpperCase()}
      </span>
    );
  }
  if (option.color)
    return (
      <span
        className="size-2 shrink-0 rounded-full bg-(--option-swatch)"
        style={{ "--option-swatch": option.color } as CSSProperties}
        aria-hidden
      />
    );
  return null;
}

export function StyledCombobox({
  options,
  multiple = true,
  name,
  error,
  onBlur,
  onOpenChange,
  value,
  defaultValue = [],
  onChange,
  placeholder = "Search…",
  clearOnClose = false,
  creatable = false,
  onCreate,
  createLabel = (text) => `Create “${text}”`,
  maxVisibleTags,
  label,
  defaultOpen = false,
  emptyText = "No results",
  className,
}: ComboboxProps) {
  const id = useId();
  const invalid = hasText(error);
  const errorId = `${id}-error`;
  const overlay = usePortalContainer();
  const reduce = useReducedMotion();
  const input = useRef<HTMLInputElement>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const [own, setOwn] = useState(defaultValue);
  const [created, setCreated] = useState<ComboboxOption[]>([]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(defaultOpen);
  const [armed, setArmed] = useState<string>();
  const [announcement, setAnnouncement] = useState("");

  const values = [...new Set(value ?? own)];
  const selected = multiple ? values : values.slice(0, 1);
  const optionMap = useMemo(() => {
    const entries = new Map<string, ComboboxOption>();
    for (const option of [...(options ?? []), ...created]) {
      if (option?.value == null) continue;
      const key = String(option.value);
      if (entries.has(key)) continue;
      entries.set(key, { ...option, value: key, label: String(option.label || key) });
    }
    return entries;
  }, [options, created]);
  const optionOf = (key: string): Item => optionMap.get(key) ?? { value: key, label: key };
  const items = [...optionMap.values()];
  const text = query.trim();
  const needle = fold(text);
  const grouped = new Map<string, Item[]>();
  for (const option of items) {
    if (
      needle &&
      !fold(`${option.label} ${option.hint ?? ""} ${option.keywords ?? ""}`).includes(needle)
    )
      continue;
    const key = option.group || "";
    const group = grouped.get(key) ?? [];
    group.push(option);
    grouped.set(key, group);
  }
  const suggestion: Item | undefined =
    creatable &&
    text &&
    !items.some((option) => fold(option.label) === needle || fold(option.value) === needle)
      ? { value: text, label: createLabel(text), create: true }
      : undefined;
  const filtered = [...grouped.values()].flat();
  const visibleLimit =
    maxVisibleTags != null && Number.isFinite(maxVisibleTags)
      ? Math.max(0, Math.floor(maxVisibleTags))
      : Infinity;
  const visible = selected.slice(0, visibleLimit);
  const hiddenCount = selected.length - visible.length;

  function commit(next: string[], extra?: ComboboxOption) {
    if (value === undefined) setOwn(next);
    onChange?.(
      next,
      next.map((key) => (extra?.value === key ? extra : optionOf(key))),
    );
  }

  function announce(message: string, count: number) {
    setAnnouncement(multiple ? `${message}. ${count} selected` : message);
  }

  function updateSelection(next: Item[]) {
    const create = next.find((item) => item.create);
    const appended = next.find((item) => !selected.includes(item.value));
    const removed = selected.find((key) => !next.some((item) => item.value === key));
    if (create) {
      const option = onCreate?.(text) ?? { value: text, label: text };
      setCreated((current) => [...current.filter((item) => item.value !== option.value), option]);
      const nextValues = multiple
        ? selected.includes(option.value)
          ? selected
          : [...selected, option.value]
        : [option.value];
      commit(nextValues, option);
      announce(option.label + " selected", nextValues.length);
    } else {
      commit(next.map(optionValue));
      if (appended) announce(`${appended.label} selected`, next.length);
      else if (removed) announce(`${optionOf(removed).label} removed`, next.length);
    }
    setQuery("");
    setArmed(undefined);
  }

  function remove(key: string) {
    const next = selected.filter((item) => item !== key);
    commit(next);
    announce(`${optionOf(key).label} removed`, next.length);
    setArmed(undefined);
    input.current?.focus();
  }

  const common = {
    name,
    items: suggestion ? [...items, suggestion] : items,
    filteredItems: suggestion ? [...filtered, suggestion] : filtered,
    autoHighlight: true,
    itemToStringLabel: optionLabel,
    itemToStringValue: optionValue,
    isItemEqualToValue: equal,
    open,
    inputValue: query,
    onInputValueChange(next: string, details: RawCombobox.Root.ChangeEventDetails) {
      if (details.reason !== "input-change") return;
      setQuery(next);
      setArmed(undefined);
    },
    onOpenChange(next: boolean, details: RawCombobox.Root.OpenChangeEventDetails) {
      if (!next && multiple && details.reason === "item-press") {
        details.cancel();
        return;
      }
      setOpen(next);
      onOpenChange?.(next);
      if (!next) {
        setArmed(undefined);
        if (clearOnClose) setQuery("");
      }
    },
  };

  function popupItem(option: Item, index: number) {
    return (
      <BaseCombobox.Item
        key={option.create ? "create" : `option:${option.value}`}
        value={option}
        disabled={option.disabled}
        index={index}
        className="flex min-h-8 min-w-0 cursor-default select-none items-center gap-2 rounded-control px-2 data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:bg-accent data-highlighted:text-accent-foreground"
      >
        {option.create ? (
          <HugeiconsIcon icon={PlusSignIcon} size={16} aria-hidden />
        ) : (
          <OptionVisual option={option} />
        )}
        <span className="flex min-w-0 flex-1 items-baseline gap-2">
          <span className="shrink truncate" dir="auto" title={option.label}>
            {option.create ? option.label : <Highlight text={option.label} query={text} />}
          </span>
          {option.hint && (
            <span
              className="min-w-0 truncate text-xs text-muted-foreground"
              dir="auto"
              title={option.hint}
            >
              <Highlight text={option.hint} query={text} />
            </span>
          )}
        </span>
        {!option.create && (
          <BaseCombobox.ItemIndicator className="ml-auto shrink-0" aria-hidden>
            <HugeiconsIcon icon={Tick02Icon} size={16} />
          </BaseCombobox.ItemIndicator>
        )}
      </BaseCombobox.Item>
    );
  }

  let nextIndex = 0;
  const contents = (
    <>
      {label && (
        <label
          id={`${id}-label`}
          htmlFor={`${id}-input`}
          className="text-xs font-semibold text-foreground"
        >
          {label}
        </label>
      )}
      <BaseCombobox.InputGroup
        ref={anchor}
        className={cn(
          "flex min-w-0 cursor-text flex-wrap items-center gap-1 px-2 py-1.5 focus-within:ring-2 focus-within:ring-ring/30",
          field,
          "min-h-9 bg-background",
          invalid && "border-destructive",
        )}
      >
        <AnimatePresence initial={false}>
          {visible.map((key) => {
            const option = optionOf(key);
            return (
              <motion.span
                key={key}
                initial={reduce ? false : { opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                transition={{ duration: reduce ? 0 : 0.16 }}
                className={cn(
                  "inline-flex min-w-0 shrink-0 items-center gap-1.5 rounded-md border border-border bg-muted py-0.5 pr-0.5 pl-1.5 text-xs font-medium text-foreground",
                  armed === key && "border-ring bg-accent",
                )}
              >
                <OptionVisual option={option} />
                <span className="max-w-36 truncate" dir="auto" title={option.label}>
                  {option.label}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${option.label}`}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => remove(key)}
                  className={cn(
                    "grid size-5 shrink-0 cursor-pointer place-items-center rounded-sm text-muted-foreground hover:bg-background hover:text-foreground",
                    focus,
                  )}
                >
                  <HugeiconsIcon icon={Cancel01Icon} size={13} aria-hidden />
                </button>
              </motion.span>
            );
          })}
        </AnimatePresence>
        {hiddenCount > 0 && (
          <span
            className={cn(
              "shrink-0 rounded-md border border-border bg-muted px-1.5 py-1 text-xs tabular-nums",
              armed && !visible.includes(armed) && "border-ring bg-accent",
            )}
            aria-label={`${hiddenCount} additional selected`}
          >
            +{hiddenCount}
          </span>
        )}
        <BaseCombobox.Input
          ref={input}
          onBlur={onBlur}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          id={`${id}-input`}
          aria-labelledby={label ? `${id}-label` : undefined}
          aria-label={label ? undefined : placeholder}
          className="min-h-6 min-w-[4.5rem] flex-1 bg-transparent px-1 text-sm text-foreground outline-none placeholder:text-muted-foreground"
          placeholder={selected.length ? undefined : placeholder}
          spellCheck={false}
          dir="auto"
          onKeyDown={(event) => {
            if (event.key !== "Backspace") setArmed(undefined);
            if (event.key === "Backspace" && !query && selected.length) {
              event.preventDefault();
              event.preventBaseUIHandler();
              const last = selected.at(-1)!;
              if (armed === last) remove(last);
              else {
                setArmed(last);
                setAnnouncement(`${optionOf(last).label} – press Backspace again to remove`);
              }
            } else if (event.key === "Escape" && !open && query) {
              event.preventDefault();
              event.preventBaseUIHandler();
              setQuery("");
            }
          }}
        />
        <BaseCombobox.Trigger
          type="button"
          className={cn(
            "grid size-7 shrink-0 cursor-pointer place-items-center rounded-control text-muted-foreground hover:bg-muted hover:text-foreground",
            focus,
          )}
          aria-label={open ? "Close list" : "Open list"}
        >
          <HugeiconsIcon icon={ArrowDown01Icon} size={16} aria-hidden />
        </BaseCombobox.Trigger>
      </BaseCombobox.InputGroup>
      {invalid && (
        <p id={errorId} className="text-xs text-destructive" aria-live="polite">
          {error}
        </p>
      )}
      <BaseCombobox.Status className="sr-only">{announcement}</BaseCombobox.Status>
      <BaseCombobox.Portal container={overlay}>
        <BaseCombobox.Positioner
          anchor={anchor}
          sideOffset={5}
          collisionPadding={8}
          className="z-60"
        >
          <BaseCombobox.Popup className="pointer-events-auto max-h-[min(var(--available-height),19rem)] w-[min(var(--anchor-width),var(--available-width))] origin-(--transform-origin) overflow-auto rounded-control border border-border bg-popover p-1 text-sm text-popover-foreground shadow-card">
            {filtered.length === 0 &&
              (suggestion ? (
                <p className="px-2 py-2 text-center text-sm text-muted-foreground">
                  {emptyText} for “{text}”
                </p>
              ) : (
                <BaseCombobox.Empty className="px-2 py-2 text-center text-sm text-muted-foreground">
                  {emptyText}
                  {text && <> for “{text}”</>}
                </BaseCombobox.Empty>
              ))}
            <BaseCombobox.List aria-label={label ?? "Options"}>
              {[...grouped].map(([name, rows]) =>
                name ? (
                  <BaseCombobox.Group key={name}>
                    <BaseCombobox.GroupLabel
                      className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground"
                      dir="auto"
                    >
                      {name}
                    </BaseCombobox.GroupLabel>
                    {rows.map((option) => popupItem(option, nextIndex++))}
                  </BaseCombobox.Group>
                ) : (
                  rows.map((option) => popupItem(option, nextIndex++))
                ),
              )}
              {suggestion && popupItem(suggestion, nextIndex)}
            </BaseCombobox.List>
          </BaseCombobox.Popup>
        </BaseCombobox.Positioner>
      </BaseCombobox.Portal>
    </>
  );

  return (
    <div
      className={cn("grid w-full max-w-[440px] min-w-0 gap-1.5", className)}
      data-slot="combobox"
      data-invalid={invalid || undefined}
    >
      {multiple ? (
        <BaseCombobox.Root<Item, true>
          {...common}
          multiple
          value={selected.map(optionOf)}
          onValueChange={(next, details) => {
            if (details.reason !== "item-press") details.cancel();
            else updateSelection(next);
          }}
        >
          {contents}
        </BaseCombobox.Root>
      ) : (
        <BaseCombobox.Root<Item>
          {...common}
          value={selected[0] !== undefined ? optionOf(selected[0]) : null}
          onValueChange={(next, details) => {
            if (details.reason !== "item-press" || !next) details.cancel();
            else updateSelection([next]);
          }}
        >
          {contents}
        </BaseCombobox.Root>
      )}
    </div>
  );
}
