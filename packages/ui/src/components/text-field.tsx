"use client";
import { isChineseLocale } from "../internal/locale";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type ReactNode,
} from "react";
import { useVoidmix } from "../ui/voidmix-provider";
import { hasText } from "../internal/text";
import { getEventTarget } from "../lib/dom";
import { sizes } from "../ui/control-styles";
import { cn } from "../lib/utils";

export type TextFieldProps = Omit<ComponentPropsWithRef<"input">, "size" | "prefix"> & {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  prefix?: ReactNode;
  suffix?: ReactNode;
  size?: "sm" | "md" | "lg";
  optional?: boolean;
  clearable?: boolean;
  copyable?: boolean;
  counter?: boolean;
  onClear?: () => void;
  inputClassName?: string;
};

const FIELD_SIZES = {
  sm: {
    pxEndAction: "pe-1",
    text: "text-[13px] [@media(pointer:coarse)]:text-base",
    action: "size-5 [@media(pointer:coarse)]:size-8",
  },
  md: {
    pxEndAction: "pe-1.5",
    text: "text-[13px] [@media(pointer:coarse)]:text-base",
    action: "size-6 [@media(pointer:coarse)]:size-8",
  },
  lg: {
    pxEndAction: "pe-2",
    text: "text-sm [@media(pointer:coarse)]:text-base",
    action: "size-[26px] [@media(pointer:coarse)]:size-8",
  },
} as const;

export function TextField({
  label,
  hint,
  error,
  prefix,
  suffix,
  size = "md",
  optional = false,
  clearable = false,
  copyable = false,
  counter = false,
  onClear,
  onKeyDown,
  className,
  inputClassName,
  id,
  type = "text",
  value,
  defaultValue,
  onChange,
  disabled,
  readOnly,
  maxLength,
  ref,
  "aria-describedby": describedBy,
  ...rest
}: TextFieldProps) {
  const autoId = useId();
  const zh = isChineseLocale(useVoidmix().locale);
  const inputId = id ?? `${autoId}-input`;
  const messageId = `${autoId}-message`;
  const counterId = `${autoId}-count`;
  const input = useRef<HTMLInputElement | null>(null);

  const [own, setOwn] = useState(String(defaultValue ?? ""));
  const text = value !== undefined && value !== null ? String(value) : own;

  const isPassword = type === "password";
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  const invalid =
    hasText(error) || rest["aria-invalid"] === true || rest["aria-invalid"] === "true";
  const message = hasText(error) ? error : hasText(hint) ? hint : null;
  const showCount = counter && typeof maxLength === "number";
  const fallbackName =
    label == null &&
    !rest["aria-label"] &&
    !rest["aria-labelledby"] &&
    typeof rest.placeholder === "string"
      ? rest.placeholder
      : undefined;

  useEffect(() => {
    const form = input.current?.form;
    if (!form || value !== undefined) return;
    const onReset = () =>
      queueMicrotask(() => {
        if (input.current) setOwn(input.current.value);
      });
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [value]);

  const showClear = clearable && !disabled && !readOnly && text.length > 0;
  const showPasswordToggle = isPassword && !disabled;
  const hasAction = showClear || showPasswordToggle || copyable;
  const hasAffix = prefix != null || suffix != null;
  const scale = size === "sm" || size === "lg" ? size : "md";
  const metrics = FIELD_SIZES[scale];

  const clear = () => {
    const el = input.current;
    if (!el) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(el, "");
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.focus();
    onClear?.();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      input.current?.select();
      return;
    }
    setCopied(true);
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 1600);
  };

  const actionClass = cn(
    "relative m-0 grid flex-none cursor-pointer place-items-center rounded-[5px] border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color] duration-140 hover:enabled:bg-foreground/4 hover:enabled:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-40 motion-reduce:transition-none dark:hover:enabled:bg-foreground/7 [@media(pointer:coarse)]:before:absolute [@media(pointer:coarse)]:before:-inset-1 [@media(pointer:coarse)]:before:content-[''] [&_svg]:block",
    metrics.action,
  );

  return (
    <div
      data-slot="text-field"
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
          {optional && !rest.required && (
            <span className="flex-none text-xs leading-4 text-muted-foreground">Optional</span>
          )}
        </div>
      )}
      <div
        data-slot="text-field-box"
        onPointerDown={(e) => {
          const target = getEventTarget(e.nativeEvent);
          if (target === input.current || (target instanceof Element && target.closest("button")))
            return;
          e.preventDefault();
          input.current?.focus();
        }}
        className={cn(
          "flex min-w-0 items-center gap-1.5 transition-[border-color,box-shadow,background-color] duration-140 motion-reduce:transition-none",
          sizes[scale],
          "rounded-[var(--radius-field,var(--radius-control))] has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ring",
          hasAction && metrics.pxEndAction,
          disabled
            ? "cursor-not-allowed border border-border/60 bg-muted/40 shadow-none"
            : readOnly
              ? "cursor-default border border-border/70 bg-muted/40 shadow-none"
              : invalid
                ? "cursor-text border border-destructive/60 bg-card shadow-xs focus-within:border-destructive"
                : "cursor-text border border-border/80 bg-card shadow-xs hover:border-input focus-within:border-foreground/35",
        )}
      >
        {prefix != null && (
          <span
            data-side="start"
            className={cn(
              "inline-flex max-w-[70%] min-w-0 flex-[0_1_auto] items-center truncate whitespace-nowrap text-muted-foreground select-none [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none",
              metrics.text,
              typeof prefix === "string" && "-me-1.5",
            )}
          >
            {typeof prefix === "string" ? (
              <span className="truncate whitespace-nowrap [&:dir(ltr)]:[direction:rtl] [&:dir(ltr)]:text-left [&:dir(ltr)]:after:content-['\200E']">
                {prefix}
              </span>
            ) : (
              prefix
            )}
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
          data-slot="text-field-input"
          type={isPassword && revealed ? "text" : type}
          value={value}
          defaultValue={defaultValue}
          disabled={disabled}
          readOnly={readOnly}
          maxLength={maxLength}
          aria-label={rest["aria-label"] ?? fallbackName}
          aria-invalid={invalid || undefined}
          aria-describedby={
            [describedBy, message != null ? messageId : null, showCount ? counterId : null]
              .filter(Boolean)
              .join(" ") || undefined
          }
          dir={rest.dir ?? "auto"}
          data-revealed={isPassword ? (revealed ? "true" : "false") : undefined}
          onKeyDown={(e) => {
            onKeyDown?.(e);
            if (
              e.key === "Escape" &&
              showClear &&
              !e.defaultPrevented &&
              !e.nativeEvent.isComposing &&
              !e.repeat
            ) {
              e.stopPropagation();
              e.preventDefault();
              clear();
            }
          }}
          onChange={(e) => {
            if (value === undefined) setOwn(e.currentTarget.value);
            onChange?.(e);
          }}
          className={cn(
            "m-0 h-full appearance-none border-0 bg-transparent p-0 text-ellipsis text-foreground outline-none placeholder:text-muted-foreground/60 placeholder:opacity-100 disabled:cursor-not-allowed [&::-webkit-inner-spin-button]:m-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:m-0 [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-search-cancel-button]:hidden",
            type === "number" && "tabular-nums [appearance:textfield]",
            hasAffix ? "min-w-0 flex-[1_1_6em]" : "min-w-0 flex-1",
            metrics.text,
            inputClassName,
          )}
        />
        {suffix != null && (
          <span
            data-side="end"
            className={cn(
              "inline-flex max-w-[40%] min-w-0 flex-[0_1_auto] items-center truncate whitespace-nowrap text-muted-foreground select-none [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none",
              metrics.text,
              typeof suffix === "string" && "-ms-1.5",
            )}
          >
            {suffix}
          </span>
        )}
        {hasAction && (
          <span className="flex flex-none items-center gap-0.5">
            {showClear && (
              <button
                type="button"
                className={actionClass}
                aria-label={zh ? "清空" : "Clear"}
                tabIndex={-1}
                onClick={clear}
              >
                <ClearIcon />
              </button>
            )}
            {showPasswordToggle && (
              <button
                type="button"
                className={actionClass}
                aria-label={
                  zh
                    ? revealed
                      ? "隐藏密码"
                      : "显示密码"
                    : revealed
                      ? "Hide password"
                      : "Show password"
                }
                aria-pressed={revealed}
                onClick={() => setRevealed((r) => !r)}
              >
                <span
                  key={revealed ? "hide" : "show"}
                  className="grid motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:blur-in-2 motion-safe:duration-250 motion-safe:fill-mode-both"
                >
                  {revealed ? <EyeOffIcon /> : <EyeIcon />}
                </span>
              </button>
            )}
            {copyable && (
              <button
                type="button"
                className={cn(actionClass, copied && "text-success hover:enabled:text-success")}
                data-copied={copied || undefined}
                aria-label={zh ? (copied ? "已复制" : "复制") : copied ? "Copied" : "Copy"}
                onClick={copy}
                disabled={disabled || !text}
              >
                <span
                  key={copied ? "done" : "copy"}
                  className="grid motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:blur-in-2 motion-safe:duration-250 motion-safe:fill-mode-both"
                >
                  {copied ? <CheckIcon /> : <CopyIcon />}
                </span>
              </button>
            )}
          </span>
        )}
        {copyable && (
          <span className="sr-only" role="status">
            {copied ? "Copied" : ""}
          </span>
        )}
      </div>
      {(message != null || showCount) && (
        <div className="flex min-w-0 items-start gap-3">
          <p
            id={messageId}
            key={hasText(error) ? "error" : "hint"}
            dir="auto"
            aria-live={hasText(error) ? "polite" : undefined}
            className={cn(
              "m-0 min-w-0 flex-1 text-xs leading-4 [overflow-wrap:anywhere] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:blur-in-2 motion-safe:duration-250 motion-safe:fill-mode-both",
              hasText(error) ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {message}
          </p>
          {showCount && (
            <span
              id={counterId}
              data-full={text.length === maxLength || undefined}
              data-over={text.length > maxLength || undefined}
              className={cn(
                "ml-auto flex-none text-xs leading-4 tabular-nums transition-colors duration-140",
                text.length > maxLength
                  ? "text-destructive"
                  : text.length === maxLength
                    ? "text-muted-foreground"
                    : "text-muted-foreground",
              )}
            >
              {text.length}/{maxLength}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function ClearIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
      <path d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25Zm3.53 12.22a.75.75 0 1 1-1.06 1.06L12 13.06l-2.47 2.47a.75.75 0 0 1-1.06-1.06L10.94 12 8.47 9.53a.75.75 0 0 1 1.06-1.06L12 10.94l2.47-2.47a.75.75 0 1 1 1.06 1.06L13.06 12l2.47 2.47Z" />
    </svg>
  );
}
function EyeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21.544 11.045C21.848 11.471 22 11.685 22 12c0 .316-.152.529-.456.955C20.178 14.871 16.689 19 12 19c-4.69 0-8.178-4.13-9.544-6.045C2.152 12.529 2 12.315 2 12c0-.316.152-.529.456-.955C3.822 9.129 7.311 5 12 5c4.69 0 8.178 4.13 9.544 6.045Z" />
      <path d="M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z" />
    </svg>
  );
}
function EyeOffIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19.439 15.439c.996-.91 1.719-1.82 2.105-2.36.304-.426.456-.64.456-.955 0-.316-.152-.529-.456-.955C20.178 9.253 16.689 5.124 12 5.124c-.908 0-1.77.155-2.582.418M6.74 6.869c-2.09 1.267-3.6 3.083-4.284 4.04-.304.426-.456.64-.456.955 0 .316.152.529.456.955C3.822 14.735 7.311 18.864 12 18.864c2.008 0 3.786-.757 5.26-1.746" />
      <path d="M9.858 10a2.98 2.98 0 0 0-.858 2.124 3 3 0 0 0 5.124 2.12M3 3l18 18" />
    </svg>
  );
}
function CopyIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 15c0-2.828 0-4.243.879-5.121C10.757 9 12.172 9 15 9h1c2.828 0 4.243 0 5.121.879C22 10.757 22 12.172 22 15v1c0 2.828 0 4.243-.879 5.121C20.243 22 18.828 22 16 22h-1c-2.828 0-4.243 0-5.121-.879C9 20.243 9 18.828 9 16v-1Z" />
      <path d="M17 9c-.003-2.957-.047-4.489-.908-5.538a4 4 0 0 0-.554-.554C14.43 2 12.788 2 9.5 2c-3.287 0-4.931 0-6.038.908a4 4 0 0 0-.554.554C2 4.57 2 6.212 2 9.5c0 3.287 0 4.931.908 6.038a4 4 0 0 0 .554.554c1.05.86 2.58.906 5.538.908" />
    </svg>
  );
}
function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path
        d="M5 12.5 9.5 17 19 7"
        pathLength={1}
        className="[stroke-dasharray:1] animate-[stroke-draw_320ms_60ms_var(--ui-ease)_both] motion-reduce:animate-none"
      />
    </svg>
  );
}
