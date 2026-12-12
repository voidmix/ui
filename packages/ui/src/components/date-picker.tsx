"use client";

import { safeLocale, clamp, addDays, valid, same } from "../internal/calendar";
import { PickerChevron as ChevronIcon } from "../internal/inline-icons";
import { Popover } from "@animate-ui/react/primitives/base-ui/popover";
import {
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEventHandler,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { usePortalContainer } from "../ui/overlay-container";
import { animatedPanelOrigin } from "../ui/positioned-surface";

export type DatePickerProps = {
  value?: Date | null;
  defaultValue?: Date | null;
  onChange?: (date: Date) => void;
  onBlur?: FocusEventHandler<HTMLButtonElement>;
  onOpenChange?: (open: boolean) => void;
  min?: Date;
  max?: Date;
  isDateDisabled?: (date: Date) => boolean;
  locale?: string;
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  placeholder?: string;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  optional?: boolean;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  name?: string;
  required?: boolean;
  today?: Date;
  defaultOpen?: boolean;
  id?: string;
  className?: string;
  "aria-label"?: string;
  ref?: Ref<HTMLButtonElement>;
};

const FIELD_SIZES = {
  sm: "h-7 [@media(pointer:coarse)]:h-[34px] rounded-sm ps-2 pe-1.5 text-[13px] [@media(pointer:coarse)]:text-base",
  md: "h-8 [@media(pointer:coarse)]:h-[38px] rounded-[7px] ps-2.5 pe-2 text-[13px] [@media(pointer:coarse)]:text-base",
  lg: "h-9 [@media(pointer:coarse)]:h-10 rounded-md ps-3 pe-2.5 text-sm [@media(pointer:coarse)]:text-base",
} as const;

const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate();

const addMonths = (d: Date, n: number) =>
  new Date(
    d.getFullYear(),
    d.getMonth() + n,
    Math.min(d.getDate(), daysIn(d.getFullYear(), d.getMonth() + n)),
  );

const sameMonth = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();

const pad = (n: number) => String(n).padStart(2, "0");

const iso = (d: Date) =>
  `${String(d.getFullYear()).padStart(4, "0")}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function weeks(month: Date, weekStart: number) {
  const first = startOfMonth(month);
  const start = addDays(first, -((first.getDay() - weekStart + 7) % 7));
  return Array.from({ length: 6 }, (_, w) =>
    Array.from({ length: 7 }, (_, i) => addDays(start, w * 7 + i)),
  );
}

const SUNDAY_FIRST = new Set([
  "US",
  "CA",
  "MX",
  "BR",
  "JP",
  "KR",
  "TW",
  "HK",
  "IL",
  "PH",
  "IN",
  "ZA",
  "SA",
  "PE",
  "CO",
  "VE",
  "GT",
  "PR",
]);

function localeWeekStart(locale?: string): number {
  try {
    type WeekLocale = Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    const loc = new Intl.Locale(
      locale ?? new Intl.DateTimeFormat().resolvedOptions().locale,
    ) as WeekLocale;
    const info = loc.getWeekInfo?.() ?? loc.weekInfo;
    if (info && info.firstDay >= 1 && info.firstDay <= 7) return info.firstDay % 7;
    const region = loc.maximize().region;
    return region && SUNDAY_FIRST.has(region) ? 0 : 1;
  } catch {
    return 1;
  }
}

export function DatePicker({
  value: valueProp,
  defaultValue = null,
  onChange,
  onBlur,
  onOpenChange,
  min,
  max,
  isDateDisabled,
  locale,
  weekStartsOn,
  placeholder = "Pick a date",
  label,
  hint,
  error,
  optional = false,
  size = "md",
  disabled = false,
  name,
  required,
  today: todayProp,
  defaultOpen = false,
  id,
  className,
  "aria-label": ariaLabel,
  ref,
}: DatePickerProps) {
  const autoId = useId();
  const triggerId = id ?? `${autoId}-trigger`;
  const panelId = `${autoId}-panel`;
  const labelId = `${autoId}-label`;
  const titleId = `${autoId}-title`;
  const messageId = `${autoId}-message`;
  const container = usePortalContainer();

  const loc = safeLocale(locale);
  const fmt = useMemo(() => {
    const f = (o: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(loc, { ...o, calendar: "gregory" });
    return {
      value: f({ weekday: "short", month: "short", day: "numeric", year: "numeric" }),
      month: f({ month: "long", year: "numeric" }),
      long: f({ weekday: "long", month: "long", day: "numeric", year: "numeric" }),
      day: (d: Date) =>
        f({ day: "numeric" })
          .formatToParts(d)
          .find((p) => p.type === "day")?.value ?? String(d.getDate()),
      wdShort: f({ weekday: "short" }),
      wdNarrow: f({ weekday: "narrow" }),
      wdLong: f({ weekday: "long" }),
    };
  }, [loc]);
  const wso =
    weekStartsOn != null && weekStartsOn >= 0 && weekStartsOn <= 6
      ? Math.floor(weekStartsOn)
      : localeWeekStart(loc);

  const todayTime = valid(todayProp) ? day(todayProp).getTime() : undefined;
  const today = useMemo(
    () => (todayTime != null ? new Date(todayTime) : day(new Date())),
    [todayTime],
  );
  const minDay = valid(min) ? day(min) : undefined;
  const maxDay = valid(max) && (!minDay || day(max) >= minDay) ? day(max) : undefined;
  const blocked = (d: Date) =>
    (!!minDay && d < minDay) || (!!maxDay && d > maxDay) || !!isDateDisabled?.(d);

  const [own, setOwn] = useState<Date | null>(() =>
    valid(defaultValue) ? day(defaultValue) : null,
  );
  const value = valueProp !== undefined ? (valid(valueProp) ? day(valueProp) : null) : own;

  const startDay = () => clamp(value ?? today, minDay, maxDay);
  const [open, setOpen] = useState(defaultOpen && !disabled);
  const [focus, setFocus] = useState<Date>(startDay);
  const [month, setMonth] = useState<Date>(() => startOfMonth(startDay()));
  const [dir, setDir] = useState<1 | -1>(1);

  const trigger = useRef<HTMLButtonElement | null>(null);
  const panel = useRef<HTMLDivElement | null>(null);
  const moveFocus = useRef(false);

  const invalid = Boolean(error);
  const message = shows(error) ? error : shows(hint) ? hint : null;
  const scale = size === "sm" || size === "lg" ? size : "md";

  const show = () => {
    if (disabled) return;
    const d = startDay();
    setFocus(d);
    setMonth(startOfMonth(d));
    moveFocus.current = true;
    setOpen(true);
    if (!open) onOpenChange?.(true);
  };
  const hide = (focusBack = true) => {
    setOpen(false);
    if (open) onOpenChange?.(false);
    moveFocus.current = false;
    if (focusBack) trigger.current?.focus({ preventScroll: true });
  };
  const pick = (d: Date) => {
    if (blocked(d)) return;
    if (valueProp === undefined) setOwn(d);
    if (!same(d, value)) onChange?.(d);
    hide();
  };
  const goMonth = (next: Date) => {
    const m = startOfMonth(next);
    if (m.getTime() !== month.getTime()) {
      setDir(m > month ? 1 : -1);
      setMonth(m);
    }
  };
  const shift = (n: number) => {
    moveFocus.current = false;
    const m = new Date(month.getFullYear(), month.getMonth() + n, 1);
    setFocus(clamp(addMonths(focus, n), minDay, maxDay));
    setDir(n > 0 ? 1 : -1);
    setMonth(m);
  };
  const canPrev = !minDay || startOfMonth(minDay) < month;
  const canNext = !maxDay || startOfMonth(maxDay) > month;

  useLayoutEffect(() => {
    if (!open || !moveFocus.current) return;
    panel.current
      ?.querySelector<HTMLButtonElement>(`[data-day="${focus.getTime()}"]`)
      ?.focus({ preventScroll: true });
  }, [open, focus, month]);

  const onGridKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const side = rtl ? -1 : 1;
    let next: Date | null = null;
    switch (e.key) {
      case "ArrowLeft":
        next = addDays(focus, -side);
        break;
      case "ArrowRight":
        next = addDays(focus, side);
        break;
      case "ArrowUp":
        next = addDays(focus, -7);
        break;
      case "ArrowDown":
        next = addDays(focus, 7);
        break;
      case "PageUp":
        next = addMonths(focus, e.shiftKey ? -12 : -1);
        break;
      case "PageDown":
        next = addMonths(focus, e.shiftKey ? 12 : 1);
        break;
      case "Home":
        next = addDays(focus, -((focus.getDay() - wso + 7) % 7));
        break;
      case "End":
        next = addDays(focus, 6 - ((focus.getDay() - wso + 7) % 7));
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        pick(focus);
        return;
      default:
        return;
    }
    e.preventDefault();
    next = clamp(next, minDay, maxDay);
    moveFocus.current = true;
    setFocus(next);
    goMonth(next);
  };

  const rows = weeks(month, wso);
  const visible = rows.flat();
  const tabDay = visible.some((d) => same(d, focus))
    ? focus
    : (visible.find((d) => sameMonth(d, month) && !blocked(d)) ??
      visible.find((d) => sameMonth(d, month))!);
  const heads = rows[0].map((d) => {
    const short = fmt.wdShort.format(d).replace(/\.$/, "");
    const text = /^\p{Script=Latin}/u.test(short)
      ? short.slice(0, 2)
      : short.length > 3
        ? fmt.wdNarrow.format(d)
        : short;
    return { key: d.getDay(), text, long: fmt.wdLong.format(d) };
  });

  return (
    <div
      data-slot="date-picker"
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
            htmlFor={triggerId}
          >
            {label}
          </label>
          {optional && (
            <span className="flex-none text-xs leading-4 text-muted-foreground">Optional</span>
          )}
        </div>
      )}
      <Popover.Root
        open={open}
        modal={false}
        onOpenChange={(next, details) => {
          if (next) show();
          else hide(details.reason === "escape-key" || details.reason === "trigger-press");
        }}
      >
        <Popover.Trigger
          onBlur={onBlur}
          ref={(el: HTMLElement | null) => {
            const btn = el as HTMLButtonElement | null;
            trigger.current = btn;
            if (typeof ref === "function") ref(btn);
            else if (ref) ref.current = btn;
          }}
          id={triggerId}
          type="button"
          data-slot="date-picker-trigger"
          className={cn(
            "m-0 flex w-full min-w-0 items-center gap-2 text-start text-foreground transition-[border-color,box-shadow,background-color] duration-140 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none forced-colors:border-[ButtonBorder]",
            FIELD_SIZES[scale],
            disabled
              ? "cursor-not-allowed border border-border/60 bg-muted/40 shadow-none"
              : invalid
                ? "cursor-pointer border border-destructive/60 bg-card shadow-xs"
                : open
                  ? "cursor-pointer border border-foreground/35 bg-card shadow-xs"
                  : "cursor-pointer border border-border/80 bg-card shadow-xs hover:border-input",
          )}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          aria-label={
            ariaLabel ? `${ariaLabel}, ${value ? fmt.long.format(value) : placeholder}` : undefined
          }
          aria-labelledby={
            ariaLabel ? undefined : label != null ? `${labelId} ${triggerId}` : undefined
          }
          aria-describedby={message ? messageId : undefined}
          aria-invalid={invalid || undefined}
          aria-required={required || undefined}
          disabled={disabled}
          onKeyDown={(e) => {
            if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
              e.preventDefault();
              show();
            } else if (open && e.key === "Escape") {
              e.preventDefault();
              hide();
            }
          }}
        >
          <span
            className="grid size-4 flex-none place-items-center text-muted-foreground [&_svg]:block"
            aria-hidden="true"
          >
            <CalendarIcon />
          </span>
          <span
            data-slot="date-picker-value"
            className={cn(
              "min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap tabular-nums",
              value
                ? "text-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-240 motion-safe:fill-mode-both"
                : "text-muted-foreground/60",
            )}
            data-empty={value ? undefined : ""}
            key={value ? value.getTime() : "empty"}
          >
            {value ? fmt.value.format(value) : placeholder}
          </span>
          <span
            className={cn(
              "grid size-4 flex-none place-items-center text-muted-foreground transition-transform duration-240 ease-[var(--ui-ease)] motion-reduce:transition-none [&_svg]:block",
              open && "rotate-180",
            )}
            aria-hidden="true"
          >
            <ChevronIcon />
          </span>
        </Popover.Trigger>
        {name && <input type="hidden" name={name} value={value ? iso(value) : ""} />}

        <Popover.Portal container={container}>
          <Popover.Positioner
            side="bottom"
            align="start"
            sideOffset={6}
            collisionPadding={8}
            className="z-70"
          >
            <Popover.Popup
              ref={panel}
              id={panelId}
              data-slot="date-picker-panel"
              role="dialog"
              aria-modal="false"
              aria-labelledby={titleId}
              initialFocus={false}
              finalFocus={false}
              className={cn(
                "[--cell:32px] [@media(pointer:coarse)]:[--cell:40px] m-0 w-[calc(var(--cell)*7+18px)] max-w-[min(var(--available-width,calc(100vw-1rem)),calc(100vw-1rem))] overflow-hidden rounded-lg border border-border bg-popover p-2 font-sans text-[13px] leading-5 text-popover-foreground antialiased shadow-float outline-none",
                animatedPanelOrigin,
              )}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  hide();
                }
              }}
              onBlur={(e) => {
                const to = e.relatedTarget as Node | null;
                if (to && !panel.current?.contains(to) && !trigger.current?.contains(to))
                  hide(false);
              }}
            >
              <div className="mb-1 flex h-7 items-center gap-1">
                <button
                  type="button"
                  data-slot="date-picker-prev"
                  className="m-0 grid size-7 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color] duration-120 [-webkit-tap-highlight-color:transparent] hover:enabled:bg-foreground/[0.045] hover:enabled:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-35 motion-reduce:transition-none dark:hover:enabled:bg-foreground/[0.07] [&_svg]:block"
                  aria-label="Previous month"
                  disabled={!canPrev}
                  onClick={() => shift(-1)}
                >
                  <ArrowIcon d="M15 6C15 6 9 10.42 9 12C9 13.58 15 18 15 18" />
                </button>
                <div
                  className="min-w-0 flex-1 overflow-hidden text-center font-medium whitespace-nowrap text-foreground"
                  id={titleId}
                  aria-live="polite"
                >
                  <span
                    key={month.getTime()}
                    data-dir={dir}
                    className="block overflow-hidden text-ellipsis animate-[fade-in_220ms_var(--ui-ease)_both] motion-reduce:animate-none"
                  >
                    {fmt.month.format(month)}
                  </span>
                </div>
                <button
                  type="button"
                  data-slot="date-picker-next"
                  className="m-0 grid size-7 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color] duration-120 [-webkit-tap-highlight-color:transparent] hover:enabled:bg-foreground/[0.045] hover:enabled:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-35 motion-reduce:transition-none dark:hover:enabled:bg-foreground/[0.07] [&_svg]:block"
                  aria-label="Next month"
                  disabled={!canNext}
                  onClick={() => shift(1)}
                >
                  <ArrowIcon d="M9 6C9 6 15 10.42 15 12C15 13.58 9 18 9 18" />
                </button>
              </div>

              <div
                role="grid"
                aria-labelledby={titleId}
                className="grid"
                onKeyDown={onGridKey}
                onPointerDown={() => (moveFocus.current = false)}
              >
                <div
                  role="row"
                  className="grid grid-cols-[repeat(7,minmax(0,var(--cell)))] justify-center"
                >
                  {heads.map((h) => (
                    <span
                      key={h.key}
                      role="columnheader"
                      aria-label={h.long}
                      className="h-6 overflow-hidden text-center text-[10px] leading-6 font-medium tracking-[0.5px] whitespace-nowrap text-muted-foreground uppercase [&_abbr]:cursor-default [&_abbr]:no-underline"
                    >
                      <abbr title={h.long}>{h.text}</abbr>
                    </span>
                  ))}
                </div>
                <div
                  key={month.getTime()}
                  data-dir={dir}
                  className={cn(
                    "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-250 motion-safe:fill-mode-both",
                    dir === 1
                      ? "motion-safe:slide-in-from-right-3"
                      : "motion-safe:slide-in-from-left-3",
                  )}
                >
                  {rows.map((week, wi) => (
                    <div
                      role="row"
                      key={wi}
                      className="grid grid-cols-[repeat(7,minmax(0,var(--cell)))] justify-center"
                    >
                      {week.map((d) => {
                        const chosen = same(d, value);
                        const off = blocked(d);
                        const outside = !sameMonth(d, month);
                        const isToday = same(d, today);
                        return (
                          <span
                            key={d.getTime()}
                            role="gridcell"
                            aria-selected={chosen}
                            className="grid h-(--cell)"
                          >
                            <button
                              type="button"
                              data-slot="date-picker-day"
                              className={cn(
                                "relative m-0.5 rounded-sm border-0 bg-transparent p-0 text-[13px] leading-5 tabular-nums transition-[background-color,color,transform] duration-120 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none",
                                off
                                  ? "cursor-default text-muted-foreground/45"
                                  : "cursor-pointer active:scale-94",
                                !off &&
                                  !chosen &&
                                  "hover:bg-foreground/[0.045] dark:hover:bg-foreground/[0.07]",
                                !off &&
                                  !chosen &&
                                  !isToday &&
                                  (outside ? "text-muted-foreground" : "text-foreground"),
                                isToday &&
                                  !chosen &&
                                  "font-medium text-info after:absolute after:bottom-[3px] after:left-1/2 after:-ml-0.5 after:size-1 after:rounded-full after:bg-current after:content-['']",
                                chosen &&
                                  "bg-primary font-medium text-primary-foreground motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-200 motion-safe:fill-mode-both forced-colors:border forced-colors:border-[Highlight]",
                                chosen &&
                                  isToday &&
                                  "after:absolute after:bottom-[3px] after:left-1/2 after:-ml-0.5 after:size-1 after:rounded-full after:bg-info-soft after:content-[''] dark:after:bg-info-foreground",
                              )}
                              data-day={d.getTime()}
                              data-outside={outside || undefined}
                              data-chosen={chosen || undefined}
                              tabIndex={same(d, tabDay) ? 0 : -1}
                              aria-label={fmt.long.format(d)}
                              aria-current={isToday ? "date" : undefined}
                              aria-disabled={off || undefined}
                              onClick={() => pick(d)}
                              onFocus={() => same(d, focus) || setFocus(d)}
                            >
                              {fmt.day(d)}
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>

      {message && (
        <p
          data-slot="date-picker-message"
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

function CalendarIcon() {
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
      <path d="M16 2V6M8 2V6" />
      <path d="M13 4H11C7.23 4 5.34 4 4.17 5.17C3 6.34 3 8.23 3 12V14C3 17.77 3 19.66 4.17 20.83C5.34 22 7.23 22 11 22H13C16.77 22 18.66 22 19.83 20.83C21 19.66 21 17.77 21 14V12C21 8.23 21 6.34 19.83 5.17C18.66 4 16.77 4 13 4Z" />
      <path d="M3 10H21" />
      <path d="M12 14H12.01M12 18H12.01M7.5 14H7.51M7.5 18H7.51M16.5 14H16.51" strokeWidth="2" />
    </svg>
  );
}
function ArrowIcon({ d }: { d: string }) {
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
      className="[&:dir(rtl)]:-scale-x-100"
    >
      <path d={d} />
    </svg>
  );
}
