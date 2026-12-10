"use client";

import { clamp, addDays, valid, same } from "../internal/calendar";
import { Popover } from "@animate-ui/react/primitives/base-ui/popover";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { usePortalContainer } from "../ui/overlay-container";
import { animatedPanelOrigin } from "../ui/positioned-surface";

export type DateRange = { start: Date; end: Date };
export type CompareMode = "off" | "previous" | "year";

export type RangePreset = {
  id: string;
  label: string;
  range: (today: Date) => DateRange;
};

export type DateRangePickerProps = {
  value?: DateRange;
  defaultValue?: DateRange;
  onChange?: (range: DateRange, compare: DateRange | null, mode: CompareMode) => void;
  presets?: RangePreset[];
  compare?: boolean;
  defaultCompare?: CompareMode;
  weekStartsOn?: 0 | 1;
  max?: Date;
  min?: Date;
  defaultOpen?: boolean;
  today?: Date;
  className?: string;
};

const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

const addMonths = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, 1);
const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
const endOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 0);

const utc = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());

const span = (a: Date, b: Date) => Math.round((utc(b) - utc(a)) / 864e5) + 1;

const order = (a: Date, b: Date): DateRange =>
  a <= b ? { start: a, end: b } : { start: b, end: a };

const sane = (r: DateRange | null | undefined, fallback: DateRange): DateRange =>
  r && valid(r.start) && valid(r.end) ? order(day(r.start), day(r.end)) : fallback;
const count = new Intl.NumberFormat("en-US");

const fmtDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const fmtDayYear = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const fmtMonth = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });
const fmtLong = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});

export function formatRange({ start, end }: DateRange) {
  if (!valid(start) || !valid(end)) return "–";
  if (same(start, end)) return fmtDayYear.format(start);
  const sameYear = start.getFullYear() === end.getFullYear();
  return `${(sameYear ? fmtDay : fmtDayYear).format(start)} – ${fmtDayYear.format(end)}`;
}

export function compareRange(range: DateRange, mode: CompareMode): DateRange | null {
  if (mode === "previous") {
    const length = span(range.start, range.end);
    return { start: addDays(range.start, -length), end: addDays(range.start, -1) };
  }
  if (mode === "year") {
    const back = (d: Date) =>
      new Date(
        d.getFullYear() - 1,
        d.getMonth(),
        Math.min(d.getDate(), endOfMonth(new Date(d.getFullYear() - 1, d.getMonth(), 1)).getDate()),
      );
    return { start: back(range.start), end: back(range.end) };
  }
  return null;
}

const quarterStart = (d: Date) => new Date(d.getFullYear(), Math.floor(d.getMonth() / 3) * 3, 1);

export const defaultPresets: RangePreset[] = [
  { id: "today", label: "Today", range: (t) => ({ start: t, end: t }) },
  {
    id: "yesterday",
    label: "Yesterday",
    range: (t) => ({ start: addDays(t, -1), end: addDays(t, -1) }),
  },
  { id: "7d", label: "Last 7 days", range: (t) => ({ start: addDays(t, -6), end: t }) },
  { id: "30d", label: "Last 30 days", range: (t) => ({ start: addDays(t, -29), end: t }) },
  { id: "90d", label: "Last 90 days", range: (t) => ({ start: addDays(t, -89), end: t }) },
  { id: "month", label: "This month", range: (t) => ({ start: startOfMonth(t), end: t }) },
  {
    id: "last-month",
    label: "Last month",
    range: (t) => ({ start: addMonths(t, -1), end: endOfMonth(addMonths(t, -1)) }),
  },
  { id: "quarter", label: "This quarter", range: (t) => ({ start: quarterStart(t), end: t }) },
  {
    id: "ytd",
    label: "Year to date",
    range: (t) => ({ start: new Date(t.getFullYear(), 0, 1), end: t }),
  },
];

const COMPARE: { id: CompareMode; label: string }[] = [
  { id: "off", label: "Off" },
  { id: "previous", label: "Previous period" },
  { id: "year", label: "Previous year" },
];

const Glyph = ({ d, className }: { d: string; className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.65"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={cn("block size-4 flex-none", className)}
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);
const icons = {
  calendar:
    "M7 3v3M17 3v3M4.5 9.5h15M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z",
  chevron: "M8 10l4 4 4-4",
  left: "M14.5 6l-6 6 6 6",
  right: "M9.5 6l6 6-6 6",
  arrow: "M5 12h14M13 6l6 6-6 6",
};

function weeks(month: Date, weekStartsOn: number) {
  const first = startOfMonth(month);
  const lead = (first.getDay() - weekStartsOn + 7) % 7;
  const days = endOfMonth(month).getDate();
  const cells: (Date | null)[] = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= days; d++) cells.push(new Date(month.getFullYear(), month.getMonth(), d));
  while (cells.length % 7) cells.push(null);
  const out: (Date | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) out.push(cells.slice(i, i + 7));
  return out;
}

export function DateRangePicker({
  value,
  defaultValue,
  onChange,
  presets = defaultPresets,
  compare = true,
  defaultCompare = "previous",
  weekStartsOn = 1,
  max,
  min,
  defaultOpen = false,
  today: todayProp,
  className,
}: DateRangePickerProps) {
  const wso = weekStartsOn === 0 ? 0 : 1;
  const today = useMemo(
    () => day(valid(todayProp) ? todayProp : new Date()),
    [todayProp?.getTime()],
  );
  const maxDay = valid(max) ? day(max) : today;
  const minDay = valid(min) && day(min) <= maxDay ? day(min) : undefined;
  const container = usePortalContainer();

  const [own, setOwn] = useState<DateRange>(() => {
    const end = clamp(today, minDay, maxDay);
    return sane(defaultValue, { start: clamp(addDays(end, -29), minDay, maxDay), end });
  });
  const applied = value ? sane(value, own) : own;
  const [appliedMode, setAppliedMode] = useState<CompareMode>(
    compare && COMPARE.some((c) => c.id === defaultCompare) ? defaultCompare : "off",
  );
  const appliedCompare =
    compare && appliedMode !== "off" ? compareRange(applied, appliedMode) : null;

  const [open, setOpen] = useState(defaultOpen);
  const [draft, setDraft] = useState<{ start: Date; end: Date | null }>(applied);
  const [hover, setHover] = useState<Date | null>(null);
  const [mode, setMode] = useState<CompareMode>(appliedMode);
  const [month, setMonth] = useState(() => addMonths(applied.end, -1));
  const [dir, setDir] = useState<1 | -1>(1);
  const [focus, setFocus] = useState<Date>(() => clamp(applied.end, minDay, maxDay));

  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const keyboard = useRef(false);
  const uid = useId();
  const panelInner = useRef<HTMLDivElement>(null);
  const triggerInner = useRef<HTMLSpanElement>(null);
  const presetList = useRef<HTMLDivElement>(null);
  const lastCompare = useRef<DateRange | null>(null);

  const openPanel = () => {
    setDraft(applied);
    setMode(appliedMode);
    setMonth(addMonths(applied.end, -1));
    setFocus(clamp(applied.end, minDay, maxDay));
    setHover(null);
    setOpen(true);
  };
  const close = (restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus) trigger.current?.focus();
  };

  useLayoutEffect(() => {
    if (!open || !keyboard.current) return;
    grid.current?.querySelector<HTMLButtonElement>(`[data-day="${focus.getTime()}"]`)?.focus();
  }, [focus, month, open]);

  const range: DateRange | null = draft.end
    ? order(draft.start, draft.end)
    : hover
      ? order(draft.start, hover)
      : null;
  const shown = range ?? { start: draft.start, end: draft.start };
  const cmp = compare && range ? compareRange(range, mode) : null;
  const presetAt = draft.end
    ? presets.findIndex((p) => {
        const r = p.range(today);
        return (
          valid(r?.start) &&
          valid(r?.end) &&
          same(day(r.start), shown.start) &&
          same(day(r.end), shown.end)
        );
      })
    : -1;
  const preset = presets[presetAt];

  const pick = (d: Date) => {
    if (draft.end) setDraft({ start: d, end: null });
    else {
      const r = order(draft.start, d);
      setDraft(r);
    }
    setHover(null);
    setFocus(d);
  };
  const choosePreset = (p: RangePreset) => {
    const r = p.range(today);
    if (!valid(r?.start) || !valid(r?.end)) return;
    const next = {
      start: clamp(day(r.start), minDay, maxDay),
      end: clamp(day(r.end), minDay, maxDay),
    };
    setDraft(next);
    setHover(null);
    setFocus(next.end);
    const left = addMonths(next.end, -1);
    if (left.getTime() !== month.getTime()) {
      setDir(left > month ? 1 : -1);
      setMonth(left);
    }
  };
  const shift = (n: number) => {
    setDir(n > 0 ? 1 : -1);
    setMonth((m) => addMonths(m, n));
  };
  const browseMonth = (delta: number) => {
    const left = addMonths(month, delta);
    const right = endOfMonth(addMonths(left, 1));
    keyboard.current = false;
    setFocus(clamp(clamp(focus, left, right), minDay, maxDay));
    shift(delta);
  };
  const apply = () => {
    const r = draft.end ? order(draft.start, draft.end) : { start: draft.start, end: draft.start };
    if (!value) setOwn(r);
    setAppliedMode(mode);
    onChange?.(r, compare ? compareRange(r, mode) : null, mode);
    close();
  };

  const disabled = (d: Date) => d > maxDay || (!!minDay && d < minDay);

  const onGridKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const side = rtl ? -1 : 1;
    const moves: Record<string, number> = {
      ArrowLeft: -side,
      ArrowRight: side,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    let next: Date | null = null;
    if (e.key in moves) next = addDays(focus, moves[e.key]);
    else if (e.key === "PageUp")
      next = new Date(focus.getFullYear(), focus.getMonth() - 1, Math.min(focus.getDate(), 28));
    else if (e.key === "PageDown")
      next = new Date(focus.getFullYear(), focus.getMonth() + 1, Math.min(focus.getDate(), 28));
    else if (e.key === "Home") next = addDays(focus, -((focus.getDay() - wso + 7) % 7));
    else if (e.key === "End") next = addDays(focus, 6 - ((focus.getDay() - wso + 7) % 7));
    if (!next) return;
    e.preventDefault();
    keyboard.current = true;
    next = clamp(next, minDay, maxDay);
    setFocus(next);
    if (!draft.end) setHover(next);

    const right = endOfMonth(addMonths(month, 1));
    if (next < month) shift(-1);
    else if (next > right) shift(1);
  };

  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat("en-US", { weekday: "short" })
      .format(new Date(2026, 0, 4 + wso + i))
      .slice(0, 2),
  );
  const months = [month, addMonths(month, 1)];
  const rows = Math.max(...months.map((m) => weeks(m, wso).length));
  const length = span(shown.start, shown.end);

  const inRange = (d: Date, r: DateRange | null) => !!r && d >= r.start && d <= r.end;
  if (cmp) lastCompare.current = cmp;

  const scrolled = useRef(false);
  useEffect(() => {
    if (!open) {
      scrolled.current = false;
      return;
    }
    const list = presetList.current;
    const active = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!list || !active || list.scrollWidth <= list.clientWidth) return;
    const left = Math.max(0, active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2);
    list.scrollTo({ left, behavior: scrolled.current ? "smooth" : "auto" });
    scrolled.current = true;
  }, [open, presetAt]);

  useLayoutEffect(() => {
    const box = panel.current;
    const inner = panelInner.current;
    if (!open || !box || !inner || typeof ResizeObserver === "undefined") return;
    const set = () => (box.style.height = `${inner.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [open]);

  useLayoutEffect(() => {
    const box = trigger.current;
    const inner = triggerInner.current;
    if (!box || !inner || typeof ResizeObserver === "undefined") return;
    const set = () => (box.style.width = `${inner.offsetWidth + 18}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={root}
      data-slot="date-range-picker"
      data-open={open || undefined}
      className={cn(
        "relative inline-block max-w-full font-sans text-[13px] leading-5 font-normal text-foreground antialiased",
        className,
      )}
    >
      <Popover.Root
        open={open}
        modal={false}
        onOpenChange={(next, details) => {
          if (next) openPanel();
          else close(details.reason === "escape-key" || details.reason === "trigger-press");
        }}
      >
        <Popover.Trigger
          ref={trigger}
          type="button"
          data-slot="date-range-picker-trigger"
          className="m-0 inline-flex h-8 max-w-full cursor-pointer items-center overflow-hidden rounded-md border border-border/80 bg-card px-2 text-start shadow-xs [-webkit-tap-highlight-color:transparent] [transition:border-color_160ms_ease,box-shadow_160ms_ease,width_320ms_var(--ui-ease)] hover:border-input focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none forced-colors:border-[ButtonBorder] [@media(hover:none)_and_(pointer:coarse)]:h-10"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={`${uid}-panel`}
        >
          <span
            ref={triggerInner}
            className="inline-flex max-w-[min(calc(100vw-56px),calc(100cqw-18px))] flex-none items-center gap-2 text-muted-foreground"
          >
            <Glyph d={icons.calendar} />
            <span
              className="flex min-w-0 items-baseline gap-1.5 whitespace-nowrap motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-240 motion-safe:fill-mode-both"
              key={`${formatRange(applied)}-${appliedMode}`}
            >
              <span className="max-w-full flex-none overflow-hidden font-medium text-ellipsis text-foreground">
                {formatRange(applied)}
              </span>
              {appliedCompare && (
                <span className="min-w-0 flex-[0_1_auto] overflow-hidden text-xs leading-4 text-ellipsis text-muted-foreground">
                  vs. {formatRange(appliedCompare)}
                </span>
              )}
            </span>
            <Glyph
              d={icons.chevron}
              className={cn(
                "transition-transform duration-260 ease-[var(--ui-ease)] motion-reduce:transition-none",
                open && "rotate-180",
              )}
            />
          </span>
        </Popover.Trigger>

        <Popover.Portal container={container}>
          <Popover.Positioner
            side="bottom"
            align="start"
            sideOffset={6}
            collisionPadding={8}
            className="z-70"
          >
            <Popover.Popup
              id={`${uid}-panel`}
              data-slot="date-range-picker-panel"
              role="dialog"
              aria-label="Choose a date range"
              initialFocus={false}
              finalFocus={false}
              className={cn(
                "@container w-[var(--ui-drpc-panel-width,min(652px,calc(100vw-32px)))] max-w-[min(var(--available-width,calc(100vw-1rem)),calc(100vw-1rem))] max-h-[min(var(--available-height),calc(100dvh_-_1rem))] overflow-x-hidden overflow-y-auto overscroll-contain rounded-lg border border-border bg-popover font-sans text-[13px] leading-5 font-normal text-popover-foreground antialiased shadow-float outline-none",
                animatedPanelOrigin,
              )}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.stopPropagation();
                  close();
                }
              }}
            >
              <div
                ref={panel}
                className="overflow-hidden transition-[height] duration-320 ease-[var(--ui-ease)] motion-reduce:transition-none"
              >
                <div
                  ref={panelInner}
                  className="grid grid-cols-[140px_1fr] @max-[600px]:grid-cols-1"
                >
                  <div
                    ref={presetList}
                    data-slot="date-range-picker-presets"
                    className="relative flex flex-col gap-0.5 border-e border-border/70 p-1 @max-[600px]:flex-row @max-[600px]:gap-1 @max-[600px]:overflow-x-auto @max-[600px]:border-e-0 @max-[600px]:border-b @max-[600px]:p-2 @max-[600px]:no-scrollbar"
                    role="listbox"
                    aria-label="Presets"
                  >
                    {presets.map((p, i) => {
                      const selected = presetAt === i;
                      return (
                        <button
                          key={`${p.id}-${i}`}
                          type="button"
                          role="option"
                          title={p.label}
                          dir="auto"
                          aria-selected={selected}
                          className={cn(
                            "m-0 flex h-7 max-w-full min-w-0 flex-none cursor-pointer items-center rounded-sm border-0 bg-transparent px-2.5 text-start font-medium whitespace-nowrap transition-[background-color,color] duration-120 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none @max-[600px]:h-auto @max-[600px]:border @max-[600px]:border-border/70 @max-[600px]:py-1 [@media(hover:none)_and_(pointer:coarse)]:h-9",
                            selected
                              ? "bg-foreground/[0.06] text-foreground dark:bg-foreground/[0.08]"
                              : "text-muted-foreground hover:bg-foreground/[0.03] hover:text-foreground dark:hover:bg-foreground/[0.04]",
                          )}
                          onClick={() => choosePreset(p)}
                        >
                          <span className="min-w-0 overflow-hidden text-ellipsis">{p.label}</span>
                        </button>
                      );
                    })}
                    <span
                      className={cn(
                        "mt-auto flex h-7 max-w-full min-w-0 flex-none cursor-default items-center rounded-sm px-2.5 text-start font-medium whitespace-nowrap @max-[600px]:hidden [@media(hover:none)_and_(pointer:coarse)]:h-9",
                        !preset
                          ? "bg-foreground/[0.06] text-foreground dark:bg-foreground/[0.08]"
                          : "text-muted-foreground/45",
                      )}
                      aria-hidden={!!preset}
                      data-active={!preset || undefined}
                    >
                      Custom
                    </span>
                  </div>

                  <div className="relative overflow-hidden px-3 py-2.5 @max-[340px]:px-2">
                    <div className="pointer-events-none absolute top-2.5 right-3 left-3 z-1 flex justify-between @max-[340px]:right-2 @max-[340px]:left-2">
                      <button
                        type="button"
                        className="pointer-events-auto m-0 grid size-7 cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color] duration-120 [-webkit-tap-highlight-color:transparent] hover:bg-foreground/[0.04] hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:size-9"
                        aria-label="Previous month"
                        disabled={!!minDay && endOfMonth(month) < minDay}
                        onClick={() => browseMonth(-1)}
                      >
                        <Glyph d={icons.left} className="[&:dir(rtl)]:-scale-x-100" />
                      </button>
                      <button
                        type="button"
                        className="pointer-events-auto m-0 grid size-7 cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color] duration-120 [-webkit-tap-highlight-color:transparent] hover:bg-foreground/[0.04] hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:size-9"
                        aria-label="Next month"
                        disabled={addMonths(month, 1) > maxDay}
                        onClick={() => browseMonth(1)}
                      >
                        <Glyph d={icons.right} className="[&:dir(rtl)]:-scale-x-100" />
                      </button>
                    </div>

                    <div
                      ref={grid}
                      className={cn(
                        "grid grid-cols-[repeat(2,auto)] justify-center gap-6 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-300 motion-safe:fill-mode-both @max-[600px]:grid-cols-1 @max-[600px]:justify-items-center @max-[340px]:justify-items-stretch",
                        dir === 1
                          ? "motion-safe:slide-in-from-right-3"
                          : "motion-safe:slide-in-from-left-3",
                      )}
                      key={month.getTime()}
                      data-dir={dir}
                      onKeyDown={onGridKey}
                      onPointerLeave={() => !draft.end && setHover(null)}
                      onPointerDown={() => (keyboard.current = false)}
                    >
                      {months.map((m, mi) => (
                        <div
                          key={m.getTime()}
                          className={cn(mi === 0 && "@max-[600px]:hidden")}
                          data-second={mi === 1 || undefined}
                        >
                          <div
                            className="mb-1 h-7 text-center leading-7 font-medium text-foreground [@media(hover:none)_and_(pointer:coarse)]:h-9 [@media(hover:none)_and_(pointer:coarse)]:leading-9"
                            aria-live={mi === 0 ? "polite" : undefined}
                          >
                            {fmtMonth.format(m)}
                          </div>
                          <div role="grid" aria-label={fmtMonth.format(m)} className="grid gap-0.5">
                            <div
                              role="row"
                              className="grid grid-cols-[repeat(7,32px)] @max-[340px]:grid-cols-7 [@media(hover:none)_and_(pointer:coarse)]:grid-cols-[repeat(7,minmax(0,40px))]"
                            >
                              {weekdays.map((w) => (
                                <span
                                  key={w}
                                  role="columnheader"
                                  className="h-6 text-center text-[10px] leading-6 font-medium tracking-[0.5px] text-muted-foreground uppercase"
                                >
                                  {w}
                                </span>
                              ))}
                            </div>
                            {Array.from(
                              { length: rows },
                              (_, ri) => weeks(m, wso)[ri] ?? Array(7).fill(null),
                            ).map((week, wi) => (
                              <div
                                role="row"
                                key={wi}
                                className="grid grid-cols-[repeat(7,32px)] @max-[340px]:grid-cols-7 [@media(hover:none)_and_(pointer:coarse)]:grid-cols-[repeat(7,minmax(0,40px))]"
                              >
                                {week.map((d, di) => {
                                  if (!d) {
                                    return (
                                      <span
                                        key={di}
                                        className="relative grid h-8 [@media(hover:none)_and_(pointer:coarse)]:h-10"
                                        role="gridcell"
                                      />
                                    );
                                  }
                                  const isStart = same(d, shown.start);
                                  const isEnd = same(d, shown.end);
                                  const inMain = inRange(d, range);
                                  const isPreview = !draft.end && inMain;
                                  const inCmp = !inMain && inRange(d, cmp);
                                  const isCmpStart = !!(cmp && same(d, cmp.start));
                                  const isCmpEnd = !!(cmp && same(d, cmp.end));
                                  const isRowStart = di === 0 || d.getDate() === 1;
                                  const isRowEnd = di === 6 || same(d, endOfMonth(d));
                                  const isEndpoint = isStart || isEnd;
                                  const isToday = same(d, today);
                                  const off = disabled(d);
                                  const bandStart = isStart || isCmpStart || isRowStart;
                                  const bandEnd = isEnd || isCmpEnd || isRowEnd;
                                  return (
                                    <span
                                      key={di}
                                      role="gridcell"
                                      aria-selected={inMain || isStart || undefined}
                                      className={cn(
                                        "relative grid h-8 before:pointer-events-none before:absolute before:inset-x-0 before:inset-y-0.5 before:transition-[background-color,border-radius,inset] before:duration-200 before:ease-[var(--ui-ease)] before:content-[''] motion-reduce:before:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-10",
                                        inMain &&
                                          (isPreview
                                            ? "before:bg-foreground/[0.04] dark:before:bg-foreground/[0.05]"
                                            : "before:bg-foreground/[0.06] dark:before:bg-foreground/[0.08]"),
                                        inCmp && "before:bg-info/10 dark:before:bg-info/15",
                                        bandStart && "before:start-0.5 before:rounded-s-sm",
                                        bandEnd && "before:end-0.5 before:rounded-e-sm",
                                      )}
                                      data-range={inMain || undefined}
                                      data-start={isStart || undefined}
                                      data-end={isEnd || undefined}
                                      data-preview={isPreview || undefined}
                                      data-compare={inCmp || undefined}
                                      data-compare-start={isCmpStart || undefined}
                                      data-compare-end={isCmpEnd || undefined}
                                      data-row-start={isRowStart || undefined}
                                      data-row-end={isRowEnd || undefined}
                                    >
                                      <button
                                        type="button"
                                        data-slot="date-range-picker-day"
                                        data-day={d.getTime()}
                                        tabIndex={same(d, focus) ? 0 : -1}
                                        disabled={off}
                                        aria-label={fmtLong.format(d)}
                                        aria-current={isToday ? "date" : undefined}
                                        className={cn(
                                          "relative m-0.5 rounded-sm border-0 bg-transparent p-0 text-[13px] leading-5 tabular-nums transition-[background-color,color,box-shadow,transform] duration-120 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-default disabled:text-muted-foreground/45 motion-reduce:transition-none",
                                          !off && "cursor-pointer active:scale-94",
                                          !off &&
                                            !isEndpoint &&
                                            "hover:bg-foreground/[0.06] dark:hover:bg-foreground/[0.08]",
                                          !off && !isEndpoint && !isToday && "text-foreground",
                                          (isCmpStart || isCmpEnd) &&
                                            !isEndpoint &&
                                            "ring-1 ring-info/45 ring-inset dark:ring-info/55",
                                          isToday &&
                                            !isEndpoint &&
                                            "font-medium text-info after:absolute after:bottom-[3px] after:left-1/2 after:-ml-0.5 after:size-1 after:rounded-full after:bg-info after:content-['']",
                                          isEndpoint &&
                                            "bg-primary font-medium text-primary-foreground shadow-none forced-colors:border forced-colors:border-[Highlight]",
                                          isEndpoint &&
                                            !(isPreview && isEnd) &&
                                            "motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-200 motion-safe:fill-mode-both",
                                          isEndpoint &&
                                            isToday &&
                                            "after:absolute after:bottom-[3px] after:left-1/2 after:-ml-0.5 after:size-1 after:rounded-full after:bg-info-soft after:content-[''] dark:after:bg-info-foreground",
                                        )}
                                        onClick={() => pick(d)}
                                        onPointerEnter={() => !draft.end && setHover(d)}
                                        onFocus={() => setFocus(d)}
                                      >
                                        {d.getDate()}
                                      </button>
                                    </span>
                                  );
                                })}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div
                data-slot="date-range-picker-footer"
                className="flex items-end justify-between gap-3 border-t border-border/70 py-2.5 ps-3.5 pe-2.5 @max-[600px]:flex-col @max-[600px]:items-stretch @max-[600px]:ps-3"
              >
                <div className="grid min-w-0 gap-2">
                  <div className="flex min-w-0 items-baseline gap-2 font-medium whitespace-nowrap text-foreground">
                    <span
                      key={`${shown.start.getTime()}-${shown.end.getTime()}`}
                      className="min-w-0 overflow-hidden text-ellipsis motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-240 motion-safe:fill-mode-both"
                    >
                      {draft.end || hover
                        ? formatRange(shown)
                        : `${fmtDayYear.format(draft.start)} – pick an end`}
                    </span>
                    <span
                      className="flex-none text-xs leading-4 font-normal tabular-nums text-muted-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-240 motion-safe:fill-mode-both"
                      key={length}
                    >
                      {count.format(length)} {length === 1 ? "day" : "days"}
                    </span>
                  </div>
                  {compare && (
                    <div className="flex items-center gap-2 @max-[600px]:flex-wrap">
                      <span className="text-xs leading-4 text-muted-foreground">Compare</span>
                      <div
                        className="inline-flex flex-wrap gap-1"
                        role="radiogroup"
                        aria-label="Compare to"
                      >
                        {COMPARE.map((c) => {
                          const checked = mode === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              role="radio"
                              aria-checked={checked}
                              className={cn(
                                "m-0 cursor-pointer rounded-sm border border-border/70 bg-transparent px-2.5 py-1 font-medium whitespace-nowrap transition-[background-color,color] duration-120 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:px-3 [@media(hover:none)_and_(pointer:coarse)]:py-2",
                                checked
                                  ? "bg-foreground/[0.06] text-foreground dark:bg-foreground/[0.08]"
                                  : "text-muted-foreground hover:bg-foreground/[0.03] hover:text-foreground dark:hover:bg-foreground/[0.04]",
                              )}
                              onClick={() => setMode(c.id)}
                            >
                              {c.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  {compare && (
                    <div
                      className={cn(
                        "grid transition-[grid-template-rows,opacity,margin-top] duration-300 ease-[var(--ui-ease)] motion-reduce:transition-none",
                        cmp
                          ? "mt-0 grid-rows-[1fr] opacity-100"
                          : "-mt-2 grid-rows-[0fr] opacity-0",
                      )}
                      data-open={!!cmp || undefined}
                    >
                      <div className="min-h-0 overflow-hidden">
                        {lastCompare.current && (
                          <div
                            className="flex items-center gap-1.5 text-xs leading-4 text-muted-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-220 motion-safe:fill-mode-both before:h-2 before:w-3.5 before:flex-none before:rounded-[3px] before:border before:border-info/45 before:bg-info/10 before:content-[''] dark:before:border-info/55 dark:before:bg-info/15"
                            key={`${lastCompare.current.start.getTime()}-${lastCompare.current.end.getTime()}`}
                          >
                            vs. {formatRange(lastCompare.current)}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex flex-none gap-2 @max-[600px]:justify-end">
                  <button
                    type="button"
                    data-slot="date-range-picker-cancel"
                    className="m-0 inline-flex h-7 cursor-pointer items-center rounded-sm border border-border/80 bg-card px-2.5 font-medium text-foreground shadow-xs transition-[background-color,border-color,box-shadow,opacity,transform] duration-140 [-webkit-tap-highlight-color:transparent] hover:border-input active:scale-97 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-9 [@media(hover:none)_and_(pointer:coarse)]:px-3.5"
                    onClick={() => close()}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    data-slot="date-range-picker-apply"
                    className="m-0 inline-flex h-7 cursor-pointer items-center rounded-sm border-0 bg-primary px-2.5 font-medium text-primary-foreground shadow-none transition-[background-color,opacity,transform] duration-140 [-webkit-tap-highlight-color:transparent] hover:enabled:bg-primary/90 active:enabled:scale-97 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-default disabled:opacity-35 motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-9 [@media(hover:none)_and_(pointer:coarse)]:px-3.5"
                    disabled={!draft.end}
                    onClick={apply}
                  >
                    Apply
                  </button>
                </div>
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
