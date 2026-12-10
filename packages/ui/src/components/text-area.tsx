"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type ReactNode,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type TextAreaProps = Omit<ComponentPropsWithRef<"textarea">, "rows"> & {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  optional?: boolean;
  counter?: boolean;
  minRows?: number;
  maxRows?: number;
  expandable?: boolean;
  expandedRows?: number;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  onSubmitShortcut?: (value: string) => void;
  inputClassName?: string;
};

export function TextArea({
  label,
  hint,
  error,
  optional = false,
  counter = false,
  minRows = 3,
  maxRows = 10,
  expandable = false,
  expandedRows = 16,
  expanded: expandedProp,
  onExpandedChange,
  onSubmitShortcut,
  className,
  inputClassName,
  id,
  value,
  defaultValue,
  onChange,
  onKeyDown,
  disabled,
  readOnly,
  maxLength,
  ref,
  "aria-describedby": describedBy,
  ...rest
}: TextAreaProps) {
  const autoId = useId();
  const inputId = id ?? `${autoId}-input`;
  const messageId = `${autoId}-message`;
  const counterId = `${autoId}-count`;
  const area = useRef<HTMLTextAreaElement | null>(null);

  const [own, setOwn] = useState(String(defaultValue ?? ""));
  const text = value !== undefined && value !== null ? String(value) : own;

  const [ownExpanded, setOwnExpanded] = useState(false);
  const expanded = expandable && (expandedProp ?? ownExpanded);

  const [gliding, setGliding] = useState(false);
  const glideTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(glideTimer.current), []);

  const invalid =
    Boolean(error) || rest["aria-invalid"] === true || rest["aria-invalid"] === "true";
  const message = shows(error) ? error : shows(hint) ? hint : null;
  const showCount = counter && typeof maxLength === "number";
  const fallbackName =
    label == null &&
    !rest["aria-label"] &&
    !rest["aria-labelledby"] &&
    typeof rest.placeholder === "string"
      ? rest.placeholder
      : undefined;

  const fit = () => {
    const el = area.current;
    if (!el) return;
    const cs = getComputedStyle(el);
    const line = parseFloat(cs.lineHeight) || 20;
    const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const min = (expanded ? Math.max(expandedRows, minRows) : minRows) * line + pad;
    const max =
      (expanded ? Math.max(expandedRows, maxRows) : Math.max(maxRows, minRows)) * line + pad;
    const before = el.style.height;
    el.style.height = "auto";
    const needed = el.scrollHeight;
    const next = Math.min(Math.max(needed, min), max);
    el.style.height = before;
    void el.offsetHeight;
    el.style.height = `${next}px`;
    el.style.overflowY = needed > max + 1 ? "auto" : "hidden";
  };

  useLayoutEffect(fit, [text, expanded, minRows, maxRows, expandedRows]);

  useEffect(() => {
    const el = area.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let width = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fit();
    });
    const mq = window.matchMedia("(pointer: coarse)");
    mq.addEventListener("change", fit);
    ro.observe(el);
    return () => {
      ro.disconnect();
      mq.removeEventListener("change", fit);
    };
  });

  useEffect(() => {
    const form = area.current?.form;
    if (!form || value !== undefined) return;
    const onReset = () => window.setTimeout(() => setOwn(area.current?.value ?? ""));
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [value]);

  const toggle = () => {
    const next = !expanded;
    setGliding(true);
    window.clearTimeout(glideTimer.current);
    glideTimer.current = window.setTimeout(() => setGliding(false), 320);
    if (expandedProp === undefined) setOwnExpanded(next);
    onExpandedChange?.(next);
  };

  return (
    <div
      data-slot="text-area"
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
      data-readonly={readOnly || undefined}
      data-expandable={expandable || undefined}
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
        data-slot="text-area-box"
        className={cn(
          "relative flex min-w-0 rounded-md transition-[border-color,box-shadow,background-color] duration-140 motion-reduce:transition-none",
          disabled
            ? "cursor-not-allowed border border-border/60 bg-muted/40 shadow-none"
            : readOnly
              ? "cursor-default border border-border/70 bg-muted/40 shadow-none"
              : invalid
                ? "cursor-text border border-destructive/60 bg-card shadow-xs focus-within:border-destructive"
                : "cursor-text border border-border/80 bg-card shadow-xs hover:border-input focus-within:border-foreground/35",
        )}
      >
        <textarea
          {...rest}
          ref={(el) => {
            area.current = el;
            if (typeof ref === "function") ref(el);
            else if (ref) ref.current = el;
          }}
          id={inputId}
          data-slot="text-area-input"
          rows={minRows}
          value={value}
          defaultValue={defaultValue}
          disabled={disabled}
          readOnly={readOnly}
          maxLength={maxLength}
          dir={rest.dir ?? "auto"}
          aria-label={rest["aria-label"] ?? fallbackName}
          aria-invalid={invalid || undefined}
          aria-describedby={
            [describedBy, message ? messageId : null, showCount ? counterId : null]
              .filter(Boolean)
              .join(" ") || undefined
          }
          aria-keyshortcuts={
            onSubmitShortcut ? "Meta+Enter Control+Enter" : rest["aria-keyshortcuts"]
          }
          data-gliding={gliding || undefined}
          onChange={(e) => {
            if (value === undefined) setOwn(e.target.value);
            onChange?.(e);
          }}
          onKeyDown={(e) => {
            if (
              onSubmitShortcut &&
              e.key === "Enter" &&
              (e.metaKey || e.ctrlKey) &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              onSubmitShortcut(e.currentTarget.value);
            }
            onKeyDown?.(e);
          }}
          className={cn(
            "m-0 block w-full min-w-0 flex-1 resize-none appearance-none overflow-y-hidden rounded-[inherit] border-0 bg-transparent px-2.5 py-[7px] text-[13px] leading-5 text-foreground [overflow-wrap:anywhere] [scrollbar-width:thin] outline-none placeholder:text-muted-foreground/60 placeholder:opacity-100 disabled:cursor-not-allowed [@media(pointer:coarse)]:text-base [@media(pointer:coarse)]:leading-6",
            expandable && "pe-9 [@media(pointer:coarse)]:pe-[42px]",
            gliding && "transition-[height] duration-300 ease-out motion-reduce:transition-none",
            inputClassName,
          )}
        />
        {expandable && !disabled && (
          <button
            type="button"
            data-slot="text-area-expand"
            aria-label={expanded ? "Less room" : "More room"}
            aria-pressed={expanded}
            aria-controls={inputId}
            onClick={toggle}
            className="absolute top-1 end-1 m-0 grid size-[26px] cursor-pointer place-items-center rounded-[5px] border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color] duration-140 hover:bg-foreground/4 hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none dark:hover:bg-foreground/7 [@media(pointer:coarse)]:size-8 [@media(pointer:coarse)]:before:absolute [@media(pointer:coarse)]:before:-inset-1 [@media(pointer:coarse)]:before:content-[''] [&_svg]:block"
          >
            <span
              key={expanded ? "less" : "more"}
              className="grid motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:blur-in-2 motion-safe:duration-250 motion-safe:fill-mode-both"
            >
              {expanded ? <CollapseIcon /> : <ExpandIcon />}
            </span>
          </button>
        )}
      </div>
      {(message || showCount) && (
        <div className="flex min-w-0 items-start gap-3">
          <p
            id={messageId}
            key={shows(error) ? "error" : "hint"}
            dir="auto"
            aria-live={shows(error) ? "polite" : undefined}
            className={cn(
              "m-0 min-w-0 flex-1 text-xs leading-4 [overflow-wrap:anywhere] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:blur-in-2 motion-safe:duration-250 motion-safe:fill-mode-both",
              invalid ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {message}
          </p>
          {showCount && (
            <span
              id={counterId}
              data-slot="text-area-count"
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
              {text.length.toLocaleString()}/{maxLength.toLocaleString()}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

const shows = (v: ReactNode) => v != null && typeof v !== "boolean" && v !== "";

function ExpandIcon() {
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
      <path d="M16.5 3h4.5v4.5M21 3l-6 6M7.5 21H3v-4.5M3 21l6-6" />
    </svg>
  );
}

function CollapseIcon() {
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
      <path d="M14.5 5v4.5H19M14.5 9.5 20 4M9.5 19v-4.5H5M9.5 14.5 4 20" />
    </svg>
  );
}
