"use client";
import { isChineseLocale } from "./internal/locale";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { addDays, clamp, same } from "./internal/calendar";
import { useControllableState } from "./hooks/use-controllable-state";
import { useVoidmix } from "./ui/voidmix-provider";
import { cn } from "./lib/utils";
import { focus } from "./ui/control-styles";
const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export function monthDays(date: Date, weekStartsOn = 1) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const offset = (first.getDay() - weekStartsOn + 7) % 7;
  const length = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return Array.from({ length: Math.ceil((offset + length) / 7) * 7 }, (_, i) =>
    addDays(first, i - offset),
  );
}
export function Calendar({
  value,
  defaultValue,
  onChange,
  today = new Date(),
  min,
  max,
  weekStartsOn = 1,
  renderDay,
  className,
}: {
  value?: Date | null;
  defaultValue?: Date | null;
  onChange?: (date: Date) => void;
  today?: Date;
  min?: Date;
  max?: Date;
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  renderDay?: (date: Date) => ReactNode;
  className?: string;
}) {
  const [picked, pick] = useControllableState({
    value,
    defaultValue: defaultValue ?? null,
    onChange: (d) => {
      if (d) onChange?.(d);
    },
  });
  const { locale, dir } = useVoidmix(),
    zh = isChineseLocale(locale),
    root = useRef<HTMLDivElement>(null);
  const low = min && day(min),
    high = max && day(max);
  const [cursor, set] = useState(() => clamp(day(picked ?? today), low, high));
  const activeDate = picked ? +day(picked) : undefined;
  const start = low?.getTime(),
    end = high?.getTime();
  useEffect(() => {
    set((previous) => {
      const next = clamp(
        activeDate === undefined ? previous : new Date(activeDate),
        start === undefined ? undefined : new Date(start),
        end === undefined ? undefined : new Date(end),
      );
      return same(next, previous) ? previous : next;
    });
  }, [activeDate, start, end]);
  const days = monthDays(cursor, weekStartsOn);
  const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, options);
  const full = fmt({ dateStyle: "full" }),
    short = fmt({ weekday: "short" });
  function shift(n: number) {
    const last = new Date(cursor.getFullYear(), cursor.getMonth() + n + 1, 0);
    return new Date(
      last.getFullYear(),
      last.getMonth(),
      Math.min(cursor.getDate(), last.getDate()),
    );
  }
  function go(d: Date, focusDay = true) {
    set(clamp(d, low, high));
    if (focusDay)
      requestAnimationFrame(() =>
        root.current?.querySelector<HTMLButtonElement>('button[tabindex="0"]')?.focus(),
      );
  }
  return (
    <div ref={root} dir={dir} className={cn("w-full max-w-sm text-sm tabular-nums", className)}>
      <div className="mb-2 flex items-center justify-between">
        {([-1, 1] as const).map((n) => (
          <button
            key={n}
            type="button"
            className={cn(
              focus,
              "grid size-9 place-items-center rounded-control hover:bg-muted disabled:opacity-40",
              n === 1 && "order-last",
            )}
            aria-label={n < 0 ? (zh ? "上个月" : "Previous month") : zh ? "下个月" : "Next month"}
            disabled={
              n < 0
                ? !!low && low > new Date(cursor.getFullYear(), cursor.getMonth(), 0)
                : !!high && high < new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
            }
            onClick={() => go(shift(n), false)}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className={cn("size-4", (n === 1) !== (dir === "rtl") && "rotate-180")}
            >
              <path d="m10 3-5 5 5 5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </button>
        ))}
        <strong aria-live="polite">{fmt({ month: "long", year: "numeric" }).format(cursor)}</strong>
      </div>
      <div className="grid grid-cols-7 text-center">
        {days.slice(0, 7).map((d) => (
          <span key={+d} className="py-2 text-xs text-muted-foreground">
            {short.format(d)}
          </span>
        ))}
        {days.map((d, i) => (
          <button
            type="button"
            key={+d}
            tabIndex={same(cursor, d) ? 0 : -1}
            disabled={!!((low && d < low) || (high && d > high))}
            aria-label={full.format(d)}
            aria-current={same(day(today), d) ? "date" : undefined}
            aria-pressed={!!picked && same(day(picked), d)}
            className={cn(
              focus,
              "relative min-h-10 min-w-0 rounded-control hover:bg-muted disabled:opacity-30 aria-[current=date]:underline aria-pressed:bg-primary aria-pressed:text-primary-foreground",
              cursor.getMonth() !== d.getMonth() && "text-muted-foreground",
            )}
            onClick={() => {
              pick(d);
              go(d);
            }}
            onKeyDown={(e) => {
              const horizontal = dir === "rtl" ? -1 : 1;
              const offset = {
                ArrowRight: horizontal,
                ArrowLeft: -horizontal,
                ArrowUp: -7,
                ArrowDown: 7,
                Home: -(i % 7),
                End: 6 - (i % 7),
              }[e.key];
              if (offset !== undefined) {
                e.preventDefault();
                go(addDays(d, offset));
              } else if (e.key === "PageUp" || e.key === "PageDown") {
                e.preventDefault();
                go(shift((e.key === "PageUp" ? -1 : 1) * (e.shiftKey ? 12 : 1)));
              }
            }}
          >
            {d.getDate()}
            {renderDay?.(d)}
          </button>
        ))}
      </div>
    </div>
  );
}
