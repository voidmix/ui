"use client";

import { safeLocale } from "../internal/calendar";
import { PickerChevron as ChevronIcon } from "../internal/inline-icons";
import { Popover } from "@animate-ui/react/primitives/base-ui/popover";
import {
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { usePortalContainer } from "../ui/overlay-container";
import { animatedPanelOrigin } from "../ui/positioned-surface";

export type TimePickerProps = {
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string | null) => void;
  step?: number;
  min?: string;
  max?: string;
  hourCycle?: 12 | 24;
  locale?: string;
  placeholder?: string;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  optional?: boolean;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  name?: string;
  required?: boolean;
  id?: string;
  className?: string;
  "aria-label"?: string;
  ref?: Ref<HTMLInputElement>;
};

const FIELD_SIZES = {
  sm: {
    box: "h-7 [@media(pointer:coarse)]:h-[34px] rounded-sm ps-2 pe-0.5",
    text: "text-[13px] [@media(pointer:coarse)]:text-base",
  },
  md: {
    box: "h-8 [@media(pointer:coarse)]:h-[38px] rounded-[7px] ps-2.5 pe-1",
    text: "text-[13px] [@media(pointer:coarse)]:text-base",
  },
  lg: {
    box: "h-9 [@media(pointer:coarse)]:h-10 rounded-md ps-3 pe-1.5",
    text: "text-sm [@media(pointer:coarse)]:text-base",
  },
} as const;

const DAY = 24 * 60;
const pad = (n: number) => String(n).padStart(2, "0");

const fromValue = (v?: string | null) => {
  const m =
    typeof v === "string" ? v.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/) : null;
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  return h < 24 && mi < 60 ? h * 60 + mi : null;
};
const toValue = (t: number) => `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
const norm = (s: string) => s.toLowerCase().replace(/[.\s\u00a0\u202f]/g, "");

const ZEROS = [
  0x660, 0x6f0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66, 0xe50, 0xed0, 0xf20,
  0x1040, 0x17e0, 0x1810, 0xff10,
];

const latinDigits = (s: string) =>
  s.replace(/\p{Nd}/gu, (c) => {
    const cp = c.codePointAt(0)!;
    const zero = ZEROS.find((z) => cp >= z && cp <= z + 9);
    return zero == null ? c : String(cp - zero);
  });

function parseTime(text: string, am: Set<string>, pm: Set<string>): number | null {
  const t = latinDigits(text).trim().toLowerCase();
  if (!t) return null;
  let pre = "";
  let post = "";
  let h: number;
  let mi = 0;
  const a = t.match(/^(\D*?)\s*(\d{1,2})(?:\s*[:.h]\s*(\d{2}))?\s*(\D*)$/);
  const b = a ? null : t.match(/^(\D*?)\s*(\d{3,4})\s*(\D*)$/);
  if (a) {
    [, pre, , , post] = a;
    h = Number(a[2]);
    mi = a[3] ? Number(a[3]) : 0;
  } else if (b) {
    [, pre, , post] = b;
    h = Number(b[2].slice(0, -2));
    mi = Number(b[2].slice(-2));
  } else return null;
  const before = norm(pre);
  const after = norm(post);
  if (before && after) return null;
  const word = before || after;
  const period = !word ? null : am.has(word) ? "am" : pm.has(word) ? "pm" : undefined;
  if (period === undefined || mi > 59) return null;
  if (period) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (period === "pm" ? 12 : 0);
  } else if (h === 24 && mi === 0) h = 0;
  else if (h > 23) return null;
  return h * 60 + mi;
}

export function TimePicker({
  value: valueProp,
  defaultValue = null,
  onChange,
  step: stepProp = 15,
  min,
  max,
  hourCycle,
  locale,
  placeholder,
  label,
  hint,
  error,
  optional = false,
  size = "md",
  disabled = false,
  name,
  required,
  id,
  className,
  "aria-label": ariaLabel,
  ref,
}: TimePickerProps) {
  const autoId = useId();
  const inputId = id ?? `${autoId}-input`;
  const listId = `${autoId}-list`;
  const labelId = `${autoId}-label`;
  const messageId = `${autoId}-message`;
  const optionId = (i: number) => `${autoId}-option-${i}`;
  const container = usePortalContainer();

  const loc = safeLocale(locale);
  const { format, am, pm } = useMemo(() => {
    const twelve =
      hourCycle === 12 || hourCycle === 24
        ? hourCycle === 12
        : /h1[12]/.test(
            new Intl.DateTimeFormat(loc, { hour: "numeric" }).resolvedOptions().hourCycle ?? "",
          );
    const f = new Intl.DateTimeFormat(loc, {
      hour: twelve ? "numeric" : "2-digit",
      minute: "2-digit",
      hourCycle: twelve ? "h12" : "h23",
    });

    const period = (h: number) => {
      const part = new Intl.DateTimeFormat(loc, { hour: "numeric", hourCycle: "h12" })
        .formatToParts(new Date(2000, 0, 1, h))
        .find((p) => p.type === "dayPeriod");
      return part ? norm(part.value) : "";
    };
    return {
      format: (t: number) => f.format(new Date(2000, 0, 1, Math.floor(t / 60), t % 60)),
      am: new Set(["a", "am", period(1)].filter(Boolean)),
      pm: new Set(["p", "pm", period(13)].filter(Boolean)),
    };
  }, [loc, hourCycle]);

  const step = Number.isFinite(stepProp) ? Math.min(DAY, Math.max(1, Math.round(stepProp))) : 15;
  const minT = fromValue(min) ?? 0;
  const maxRaw = fromValue(max);
  const maxT = maxRaw != null && maxRaw >= minT ? maxRaw : DAY - 1;
  const times = useMemo(() => {
    const out: number[] = [];
    for (let t = minT; t <= maxT; t += step) out.push(t);
    return out;
  }, [minT, maxT, step]);

  const [own, setOwn] = useState<number | null>(() => fromValue(defaultValue));
  const value = valueProp !== undefined ? fromValue(valueProp) : own;
  const shown = value != null ? format(value) : "";

  const [text, setText] = useState(shown);
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [glow, setGlow] = useState<{ top: number; height: number } | null>(null);
  const navigated = useRef(false);
  const center = useRef(false);

  const input = useRef<HTMLInputElement | null>(null);
  const box = useRef<HTMLDivElement | null>(null);
  const list = useRef<HTMLDivElement | null>(null);

  const fieldText = editing ? text : shown;
  const invalid = Boolean(error);
  const message = shows(error) ? error : shows(hint) ? hint : null;
  const scale = size === "sm" || size === "lg" ? size : "md";
  const metrics = FIELD_SIZES[scale];

  const nearest = (t: number) => {
    const i = times.findIndex((x) => x >= t);
    return i < 0 ? times.length - 1 : i;
  };
  const now = () => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  };

  const show = (at?: number) => {
    if (disabled || !times.length) return;
    const exact = value != null ? times.indexOf(value) : -1;
    setActive(at ?? (exact >= 0 ? exact : nearest(value ?? now())));
    navigated.current = false;
    center.current = true;
    setOpen(true);
  };
  const hide = () => {
    setOpen(false);
    setGlow(null);
  };
  const commit = (t: number | null) => {
    if (valueProp === undefined) setOwn(t);
    if (t !== value) onChange?.(t == null ? null : toValue(t));
    setEditing(false);
  };
  const pick = (i: number) => {
    if (i < 0 || i >= times.length) return;
    commit(times[i]);
    hide();
  };

  const settle = () => {
    if (!editing) return;
    const t = text.trim() ? parseTime(text, am, pm) : null;
    if (!text.trim()) commit(null);
    else if (t != null && t >= minT && t <= maxT) commit(t);
    else setEditing(false);
  };

  const type = (next: string) => {
    setText(next);
    setEditing(true);
    navigated.current = false;
    if (!times.length) return;

    const t = next.trim() ? parseTime(next, am, pm) : null;
    const q = norm(latinDigits(next));
    const hit =
      t != null
        ? nearest(t)
        : q
          ? times.findIndex((x) => norm(latinDigits(format(x))).startsWith(q))
          : -1;
    if (!open) {
      center.current = true;
      setOpen(true);
    }
    if (hit >= 0) setActive(hit);
  };

  useLayoutEffect(() => {
    if (!open || active < 0) return;
    const el = list.current;
    const row = el?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    if (!el || !row) return;
    setGlow({ top: row.offsetTop, height: row.offsetHeight });
    if (center.current) {
      el.scrollTop = row.offsetTop - (el.clientHeight - row.offsetHeight) / 2;
      center.current = false;
    } else row.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const move = (by: number) => {
    if (!open) return show();
    navigated.current = true;
    setActive((a) => Math.min(times.length - 1, Math.max(0, (a < 0 ? 0 : a) + by)));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    const page = Math.max(1, Math.round(60 / step));
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (e.altKey && !open) show();
        else move(1);
        break;
      case "ArrowUp":
        e.preventDefault();
        move(-1);
        break;
      case "PageDown":
        if (!open) return;
        e.preventDefault();
        move(page);
        break;
      case "PageUp":
        if (!open) return;
        e.preventDefault();
        move(-page);
        break;
      case "Enter":
        if (open && navigated.current && active >= 0) {
          e.preventDefault();
          pick(active);
        } else if (editing || open) {
          e.preventDefault();
          settle();
          hide();
        }
        break;
      case "Escape":
        if (open) {
          e.preventDefault();
          e.stopPropagation();
          hide();
        } else if (editing) {
          e.preventDefault();
          setEditing(false);
        }
        break;
      case "Tab":
        hide();
        break;
    }
  };

  const ph = placeholder ?? format(9 * 60);

  return (
    <div
      data-slot="time-picker"
      data-size={scale}
      data-open={open || undefined}
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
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
            id={labelId}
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
        ref={box}
        data-slot="time-picker-box"
        className={cn(
          "flex w-full min-w-0 items-center gap-2 transition-[border-color,box-shadow,background-color] duration-140 motion-reduce:transition-none forced-colors:border-[ButtonBorder]",
          metrics.box,
          disabled
            ? "cursor-not-allowed border border-border/60 bg-muted/40 shadow-none"
            : invalid
              ? "cursor-text border border-destructive/60 bg-card shadow-xs focus-within:border-destructive"
              : open
                ? "cursor-text border border-foreground/35 bg-card shadow-xs"
                : "cursor-text border border-border/80 bg-card shadow-xs hover:border-input focus-within:border-foreground/35",
        )}
        onClick={() => input.current?.focus()}
      >
        <span
          className="grid size-4 flex-none place-items-center text-muted-foreground [&_svg]:block"
          aria-hidden="true"
        >
          <ClockIcon />
        </span>
        <input
          ref={(el) => {
            input.current = el;
            if (typeof ref === "function") ref(el);
            else if (ref) ref.current = el;
          }}
          id={inputId}
          data-slot="time-picker-input"
          className={cn(
            "m-0 h-full w-full min-w-0 flex-1 border-0 bg-transparent p-0 text-ellipsis tabular-nums text-foreground outline-none placeholder:text-muted-foreground/60 placeholder:opacity-100 disabled:cursor-not-allowed",
            metrics.text,
          )}
          type="text"
          role="combobox"
          inputMode="text"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
          aria-label={ariaLabel}
          aria-describedby={message ? messageId : undefined}
          aria-invalid={invalid || undefined}
          aria-required={required || undefined}
          placeholder={ph}
          disabled={disabled}
          value={fieldText}
          onChange={(e) => type(e.target.value)}
          onKeyDown={onKeyDown}
          onPointerDown={() => !open && show()}
          onBlur={(e) => {
            if (e.relatedTarget instanceof Node && list.current?.contains(e.relatedTarget)) return;
            settle();
            hide();
          }}
        />
        <button
          type="button"
          data-slot="time-picker-toggle"
          className={cn(
            "m-0 grid size-6 flex-none cursor-pointer place-items-center rounded-[5px] border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color] duration-120 [-webkit-tap-highlight-color:transparent] hover:enabled:bg-foreground/[0.045] hover:enabled:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed motion-reduce:transition-none dark:hover:enabled:bg-foreground/[0.07] [@media(pointer:coarse)]:size-8 [&_svg]:block [&_svg]:transition-transform [&_svg]:duration-240 [&_svg]:ease-[var(--ui-ease)] [&_svg]:motion-reduce:transition-none",
            open && "[&_svg]:rotate-180",
          )}
          tabIndex={-1}
          aria-label={open ? "Hide times" : "Show times"}
          disabled={disabled}
          onPointerDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            input.current?.focus();
            if (open) hide();
            else show();
          }}
        >
          <ChevronIcon />
        </button>
      </div>
      {name && <input type="hidden" name={name} value={value != null ? toValue(value) : ""} />}
      <Popover.Root
        open={open}
        modal={false}
        onOpenChange={(next, details) => {
          if (!next) {
            const target = details.event?.target;
            if (
              details.reason === "outside-press" &&
              target instanceof Node &&
              box.current?.contains(target)
            ) {
              details.cancel();
              return;
            }
            hide();
          }
        }}
      >
        <Popover.Portal container={container}>
          <Popover.Positioner
            anchor={box}
            side="bottom"
            align="start"
            sideOffset={4}
            collisionPadding={8}
            className="z-70"
          >
            <Popover.Popup
              ref={list}
              id={listId}
              data-slot="time-picker-list"
              role="listbox"
              initialFocus={false}
              finalFocus={false}
              aria-labelledby={label != null ? labelId : undefined}
              aria-label={label == null ? (ariaLabel ?? "Times") : undefined}
              className={cn(
                "relative m-0 max-h-[min(16.5rem,var(--available-height,16.5rem))] w-[max(var(--anchor-width,120px),7.5rem)] max-w-[min(var(--available-width,calc(100vw-1rem)),calc(100vw-1rem))] overflow-y-auto overscroll-contain rounded-lg border border-border bg-popover p-1 font-sans text-[13px] leading-5 text-popover-foreground antialiased shadow-float outline-none [scrollbar-width:thin]",
                animatedPanelOrigin,
              )}
            >
              {glow && (
                <span
                  data-slot="time-picker-glow"
                  className="pointer-events-none absolute top-0 right-1 left-1 rounded-sm bg-foreground/[0.045] transition-[transform,height] duration-160 ease-[var(--ui-ease)] motion-reduce:transition-none dark:bg-foreground/[0.07] forced-colors:border forced-colors:border-[Highlight]"
                  aria-hidden="true"
                  style={{ transform: `translateY(${glow.top}px)`, height: glow.height }}
                />
              )}
              {times.map((t, i) => (
                <div
                  key={t}
                  id={optionId(i)}
                  data-slot="time-picker-option"
                  className="relative flex h-8 cursor-pointer items-center gap-2 rounded-sm px-2 text-[13px] leading-5 tabular-nums whitespace-nowrap select-none [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:text-[15px]"
                  role="option"
                  data-index={i}
                  aria-selected={t === value}
                  data-active={i === active || undefined}
                  onPointerMove={() => {
                    navigated.current = true;
                    if (i !== active) setActive(i);
                  }}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => pick(i)}
                >
                  <span
                    className={cn(
                      "min-w-0 flex-1 overflow-hidden text-ellipsis",
                      t === value && "font-medium",
                    )}
                  >
                    {format(t)}
                  </span>
                  <span
                    className="grid size-4 flex-none place-items-center text-foreground [&_svg]:block"
                    aria-hidden="true"
                  >
                    {t === value && <CheckIcon />}
                  </span>
                </div>
              ))}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      {message && (
        <p
          data-slot="time-picker-message"
          className={cn(
            "m-0 text-xs leading-4 [overflow-wrap:anywhere] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:blur-in-2 motion-safe:duration-250 motion-safe:fill-mode-both",
            invalid ? "text-destructive" : "text-muted-foreground",
          )}
          id={messageId}
          key={shows(error) ? "error" : "hint"}
          aria-live={shows(error) ? "polite" : undefined}
        >
          {message}
        </p>
      )}
    </div>
  );
}

const shows = (v: ReactNode) => v != null && typeof v !== "boolean" && v !== "";

function ClockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8V12L14 14" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path
        className="[stroke-dasharray:1] animate-[stroke-draw_280ms_40ms_var(--ui-ease)_both] motion-reduce:animate-none"
        d="M5 14L8.5 17.5L19 6.5"
        pathLength={1}
      />
    </svg>
  );
}
