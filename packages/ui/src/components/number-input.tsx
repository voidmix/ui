"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type ReactNode,
} from "react";
import { cn } from "../lib/utils";

export type NumberInputProps = Omit<
  ComponentPropsWithRef<"input">,
  "type" | "size" | "prefix" | "value" | "defaultValue" | "onChange" | "min" | "max" | "step"
> & {
  value?: number | null;
  defaultValue?: number | null;
  onValueChange?: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  largeStep?: number;
  unit?: ReactNode;
  prefix?: ReactNode;
  locale?: string;
  formatOptions?: Intl.NumberFormatOptions;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  optional?: boolean;
  size?: "sm" | "md" | "lg";
  inputClassName?: string;
};

const NUMBER_SIZES = {
  sm: {
    box: "h-7 [@media(pointer:coarse)]:h-9 rounded-[6px] ps-2 pe-1",
    text: "text-[13px] [@media(pointer:coarse)]:text-base",
    step: "size-5 [@media(pointer:coarse)]:size-8 rounded-[4px]",
  },
  md: {
    box: "h-8 [@media(pointer:coarse)]:h-10 rounded-[7px] ps-2.5 pe-1",
    text: "text-[13px] [@media(pointer:coarse)]:text-base",
    step: "size-6 [@media(pointer:coarse)]:size-8 rounded-[4px]",
  },
  lg: {
    box: "h-9 [@media(pointer:coarse)]:h-11 rounded-md ps-3 pe-1",
    text: "text-sm [@media(pointer:coarse)]:text-base",
    step: "size-[26px] [@media(pointer:coarse)]:size-8 rounded-[5px]",
  },
} as const;

export function NumberInput({
  value,
  defaultValue = null,
  onValueChange,
  min,
  max,
  step = 1,
  largeStep,
  unit,
  prefix,
  locale,
  formatOptions,
  label,
  hint,
  error,
  optional = false,
  size = "md",
  className,
  inputClassName,
  id,
  name,
  form,
  disabled,
  readOnly,
  placeholder,
  onKeyDown,
  onBlur,
  ref,
  "aria-describedby": describedBy,
  ...rest
}: NumberInputProps) {
  const autoId = useId();
  const inputId = id ?? `${autoId}-input`;
  const messageId = `${autoId}-message`;
  const input = useRef<HTMLInputElement | null>(null);

  const [own, setOwn] = useState<number | null>(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? value : own;
  const num = current != null && Number.isFinite(current) ? current : null;
  const [draft, setDraft] = useState<string | null>(null);

  const stepSize = step > 0 && Number.isFinite(step) ? step : 1;
  const bigStep = largeStep && largeStep > 0 ? largeStep : stepSize * 10;
  const lo = min ?? -Infinity;
  const hi = max ?? Infinity;

  const fmt = useMemo(() => {
    try {
      return new Intl.NumberFormat(locale, formatOptions);
    } catch {
      return new Intl.NumberFormat(undefined, formatOptions);
    }
  }, [locale, formatOptions]);
  const percent = formatOptions?.style === "percent";
  const marks = useMemo(() => separators(fmt), [fmt]);

  const shown = draft ?? (num === null ? "" : fmt.format(num));
  const invalid =
    Boolean(error) || rest["aria-invalid"] === true || rest["aria-invalid"] === "true";
  const message = shows(error) ? error : shows(hint) ? hint : null;
  const scale = size === "sm" || size === "lg" ? size : "md";
  const metrics = NUMBER_SIZES[scale];
  const fallbackName =
    label == null &&
    !rest["aria-label"] &&
    !rest["aria-labelledby"] &&
    typeof placeholder === "string"
      ? placeholder
      : undefined;

  const clamp = (v: number) => Math.min(hi, Math.max(lo, v));
  const set = (next: number | null) => {
    if (!controlled) setOwn(next);
    if (next !== num) onValueChange?.(next);
  };

  const read = (text: string): number | null => {
    let t = text.replace(/[\s\u00A0\u202F]/g, "");
    if (t === "") return null;
    for (const [digit, ascii] of marks.digits) t = t.replaceAll(digit, ascii);
    t = t.replace(/\p{Cf}/gu, "");
    for (const affix of marks.affixes) t = t.replaceAll(affix, "");
    if (marks.group) t = t.split(marks.group).join("");
    if (marks.decimal !== ".") t = t.split(marks.decimal).join(".");
    t = t
      .replaceAll("−", "-")
      .replace(/^\((.*)\)$/, "-$1")
      .replace(/^([\d.]+)-$/, "-$1");
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(t)) return NaN;
    const n = Number(t);
    return percent ? n / 100 : n;
  };

  const commit = () => {
    if (draft === null) return;
    const parsed = read(draft);
    setDraft(null);
    if (parsed === null) return set(null);
    if (!Number.isFinite(parsed)) return;
    set(clamp(round(parsed, stepSize)));
  };

  const nudge = (dir: 1 | -1, by = stepSize) => {
    if (disabled || readOnly) return;
    const typed = draft !== null ? read(draft) : num;
    const base = typed !== null && Number.isFinite(typed) ? typed : null;
    const origin = Number.isFinite(lo) ? lo : 0;
    let next: number;
    if (base === null) next = clamp(Number.isFinite(lo) ? lo : 0);
    else if (by !== stepSize)
      next = clamp(
        round(origin + Math.round((base + dir * by - origin) / stepSize) * stepSize, stepSize),
      );
    else {
      const k = (base - origin) / by;
      const snapped = dir > 0 ? Math.floor(k + 1e-9) + 1 : Math.ceil(k - 1e-9) - 1;
      next = clamp(round(origin + snapped * by, by));
    }
    setDraft(null);
    if (next === base) {
      if (draft !== null) set(next);
      return;
    }
    set(next);
    roll(input.current, dir);
  };

  const atMin = num !== null && num <= lo;
  const atMax = num !== null && num >= hi;

  const hold = useRef<{ timer: number; dir: 1 | -1 } | null>(null);
  const stop = () => {
    if (hold.current) window.clearTimeout(hold.current.timer);
    hold.current = null;
  };
  const nudgeRef = useRef(nudge);
  nudgeRef.current = nudge;
  const press = (dir: 1 | -1) => {
    stop();
    nudgeRef.current(dir);
    const tick = (delay: number) => {
      hold.current = {
        dir,
        timer: window.setTimeout(() => {
          nudgeRef.current(dir);
          tick(delay >= 400 ? 120 : Math.max(40, delay * 0.9));
        }, delay),
      };
    };
    tick(400);
  };
  useEffect(() => stop, []);

  useEffect(() => {
    if (hold.current && ((hold.current.dir > 0 && atMax) || (hold.current.dir < 0 && atMin)))
      stop();
  }, [atMax, atMin]);

  const unitText = typeof unit === "string" ? unit : "";
  const valueText =
    num === null
      ? undefined
      : `${typeof prefix === "string" ? prefix : ""}${fmt.format(num)}${unitText ? ` ${unitText}` : ""}`;

  const stepper = (dir: 1 | -1) => {
    const blocked = disabled || readOnly || (dir > 0 ? atMax : atMin);
    return (
      <button
        type="button"
        tabIndex={-1}
        aria-label={dir > 0 ? "Increase" : "Decrease"}
        aria-controls={inputId}
        aria-disabled={blocked || undefined}
        disabled={disabled}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          if (!blocked) press(dir);
        }}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => {
          if (e.detail === 0 && !blocked) nudge(dir);
        }}
        className={cn(
          "group/step relative m-0 grid touch-manipulation place-items-center border-0 bg-transparent p-0 text-muted-foreground select-none transition-[background-color,color] duration-140 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:before:absolute [@media(pointer:coarse)]:before:-inset-y-1 [@media(pointer:coarse)]:before:inset-x-0 [@media(pointer:coarse)]:before:content-[''] [&_svg]:block [&_svg]:transition-transform [&_svg]:duration-120 motion-reduce:[&_svg]:transition-none",
          metrics.step,
          blocked
            ? "cursor-default opacity-35"
            : "cursor-pointer hover:bg-foreground/4 hover:text-foreground active:bg-foreground/7 dark:hover:bg-foreground/7 dark:active:bg-foreground/11 motion-safe:active:[&_svg]:scale-[0.86]",
        )}
      >
        {dir > 0 ? <PlusIcon /> : <MinusIcon />}
      </button>
    );
  };

  return (
    <div
      data-slot="number-input"
      data-size={scale}
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
      data-readonly={readOnly || undefined}
      className={cn(
        "flex min-w-0 flex-col gap-1.5 font-sans text-[13px] leading-5 text-foreground antialiased",
        disabled && "opacity-55",
        className,
      )}
    >
      {label != null && (
        <div className="flex min-w-0 items-baseline gap-1.5">
          <label
            className="min-w-0 cursor-default font-medium text-foreground [overflow-wrap:anywhere]"
            htmlFor={inputId}
          >
            {label}
          </label>
          {optional && (
            <span className="flex-none text-xs leading-4 text-muted-foreground">Optional</span>
          )}
        </div>
      )}
      <div
        data-slot="number-input-box"
        onPointerDown={(e) => {
          if (e.target === input.current || (e.target as HTMLElement).closest("button")) return;
          e.preventDefault();
          input.current?.focus();
        }}
        className={cn(
          "flex min-w-0 items-center gap-1 transition-[border-color,box-shadow,background-color] duration-140 motion-reduce:transition-none",
          metrics.box,
          disabled
            ? "cursor-not-allowed border border-border/60 bg-muted/40 shadow-none"
            : readOnly
              ? "cursor-default border border-border/70 bg-muted/40 shadow-none"
              : invalid
                ? "cursor-text border border-destructive/60 bg-card shadow-xs has-[input:focus]:border-destructive"
                : "cursor-text border border-border/80 bg-card shadow-xs hover:border-input has-[input:focus]:border-foreground/35",
        )}
      >
        {prefix != null && (
          <span
            data-side="start"
            className={cn(
              "-me-0.5 inline-flex max-w-[40%] min-w-0 flex-[0_1_auto] items-center truncate whitespace-nowrap text-muted-foreground select-none [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none",
              metrics.text,
            )}
          >
            {prefix}
          </span>
        )}
        <input
          {...rest}
          ref={(el) => {
            input.current = el;
            if (typeof ref === "function") ref(el);
            else if (ref) ref.current = el;
          }}
          id={inputId}
          data-slot="number-input-input"
          type="text"
          inputMode={
            lo < 0
              ? "text"
              : !Number.isInteger(stepSize) || marks.decimals || percent
                ? "decimal"
                : "numeric"
          }
          role="spinbutton"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={shown}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={readOnly}
          form={form}
          aria-label={rest["aria-label"] ?? fallbackName}
          aria-valuenow={num ?? undefined}
          aria-valuemin={Number.isFinite(lo) ? lo : undefined}
          aria-valuemax={Number.isFinite(hi) ? hi : undefined}
          aria-valuetext={valueText}
          aria-invalid={invalid || undefined}
          aria-describedby={
            [describedBy, message ? messageId : null].filter(Boolean).join(" ") || undefined
          }
          style={{
            width: `calc(${Math.max(2, (shown || placeholder || "").length)}ch + 2px)`,
            ...rest.style,
          }}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={(e) => {
            commit();
            onBlur?.(e);
          }}
          onKeyDown={(e) => {
            onKeyDown?.(e);
            if (e.defaultPrevented || e.nativeEvent.isComposing) return;
            const keys: Record<string, () => void> = {
              ArrowUp: () => nudge(1),
              ArrowDown: () => nudge(-1),
              PageUp: () => nudge(1, bigStep),
              PageDown: () => nudge(-1, bigStep),
              Enter: () => commit(),
              Escape: () => setDraft(null),
            };
            if (Number.isFinite(lo))
              keys.Home = () => (setDraft(null), set(lo), roll(input.current, -1));
            if (Number.isFinite(hi))
              keys.End = () => (setDraft(null), set(hi), roll(input.current, 1));
            const run = keys[e.key];
            if (!run || readOnly) return;
            if (e.key === "Escape" && draft === null) return;
            if (e.key !== "Enter") e.preventDefault();
            run();
          }}
          className={cn(
            "m-0 h-full max-w-full min-w-[2ch] flex-[0_1_auto] appearance-none border-0 bg-transparent p-0 text-ellipsis text-foreground tabular-nums outline-none placeholder:text-muted-foreground/60 placeholder:opacity-100 disabled:cursor-not-allowed",
            metrics.text,
            inputClassName,
          )}
        />
        {unit != null && (
          <span
            data-side="end"
            className={cn(
              "inline-flex max-w-[40%] min-w-0 flex-[0_1_auto] items-center truncate whitespace-nowrap text-muted-foreground select-none [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none",
              metrics.text,
            )}
          >
            {unit}
          </span>
        )}
        {!readOnly && (
          <span className="ms-auto flex flex-none gap-0.5 ps-1">
            {stepper(-1)}
            {stepper(1)}
          </span>
        )}
      </div>
      {name && (
        <input type="hidden" name={name} form={form} value={num ?? ""} disabled={disabled} />
      )}
      {message && (
        <p
          id={messageId}
          key={shows(error) ? "error" : "hint"}
          dir="auto"
          aria-live={shows(error) ? "polite" : undefined}
          className={cn(
            "m-0 text-xs leading-4 [overflow-wrap:anywhere] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:blur-in-2 motion-safe:duration-250 motion-safe:fill-mode-both",
            invalid ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {message}
        </p>
      )}
    </div>
  );
}

const shows = (v: ReactNode) => v != null && typeof v !== "boolean" && v !== "";

function separators(fmt: Intl.NumberFormat) {
  const { locale, numberingSystem } = fmt.resolvedOptions();
  const decimal = new Intl.NumberFormat(locale, { numberingSystem, useGrouping: false });
  const parts = fmt.formatToParts(-12345.6789);
  const digits = Array.from({ length: 10 }, (_, i) => [decimal.format(i), String(i)] as const);
  const affixes = [...parts, ...fmt.formatToParts(1)]
    .filter((part) => ["currency", "unit", "percentSign"].includes(part.type))
    .map((part) => part.value.replace(/\s/g, ""));
  return {
    digits,
    affixes,
    group: parts.find((p) => p.type === "group")?.value ?? "",
    decimal: decimal.formatToParts(1.5).find((p) => p.type === "decimal")?.value ?? ".",
    decimals: (fmt.resolvedOptions().minimumFractionDigits ?? 0) > 0,
  };
}

function round(v: number, step: number) {
  const places = Math.max(10, (String(step).split(".")[1] ?? "").length);
  return Number(v.toFixed(Math.min(places, 15)));
}

function roll(el: HTMLInputElement | null, dir: 1 | -1) {
  if (!el || typeof el.animate !== "function") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  el.animate(
    [
      { transform: `translateY(${dir * 5}px)`, opacity: 0.35, filter: "blur(1.5px)" },
      { transform: "none", opacity: 1, filter: "none" },
    ],
    { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
  );
}

function MinusIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M20 12H4" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 4v16M20 12H4" />
    </svg>
  );
}
