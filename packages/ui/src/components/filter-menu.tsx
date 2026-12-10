"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { useSmoothHeight } from "../internal/use-smooth-height";

export type FilterOption = { id: string; label: string };

export type FilterGroup = {
  id: string;
  label: string;
  options: FilterOption[];
  chipPrefix?: string;
};

export type FilterValue = Record<string, string[]>;

export type FilterMenuProps = {
  groups: FilterGroup[];
  value?: FilterValue;
  defaultValue?: FilterValue;
  onChange?: (value: FilterValue) => void;
  defaultOpen?: string[];
  title?: string;
  hints?: boolean;
  className?: string;
};

type Row =
  | { kind: "group"; group: FilterGroup; gi: number }
  | { kind: "option"; group: FilterGroup; option: FilterOption; gi: number; oi: number };

const CHIP_GAP = 4;

const chipBaseClass =
  "inline-flex h-6 flex-none items-center gap-0.5 rounded-sm bg-muted ps-2 pe-[3px] text-xs leading-4 font-medium whitespace-nowrap text-foreground forced-colors:border forced-colors:border-[CanvasText] [@media(hover:none)_and_(pointer:coarse)]:h-8";

const chipEnterClass =
  "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-250 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both";

const chipLabelClass = "min-w-0 max-w-[180px] truncate @max-[320px]:max-w-[132px]";

const chipRemoveBaseClass =
  "grid size-[18px] flex-none place-items-center rounded-[4px] [@media(hover:none)_and_(pointer:coarse)]:size-[26px]";

const moreChipClass =
  "inline-flex h-6 flex-none cursor-default items-center rounded-sm bg-muted px-2 text-xs leading-4 font-medium whitespace-nowrap text-muted-foreground tabular-nums forced-colors:border forced-colors:border-[CanvasText] [@media(hover:none)_and_(pointer:coarse)]:h-8";

const rollClass =
  "inline-block motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both";

const hintKbdClass =
  "inline-grid h-4 min-w-4 place-items-center rounded-[4px] border border-border/80 bg-card px-1 font-sans text-[10px] leading-4 font-medium text-muted-foreground shadow-xs";

export function FilterMenu({
  groups: rawGroups,
  value,
  defaultValue = {},
  onChange,
  defaultOpen,
  title = "Filters",
  hints = true,
  className,
}: FilterMenuProps) {
  const groups = (Array.isArray(rawGroups) ? rawGroups : [])
    .filter((g): g is FilterGroup => !!g && typeof g === "object")
    .map((g) => ({
      ...g,
      label: String(g.label ?? ""),
      options: (Array.isArray(g.options) ? g.options : [])
        .filter((o): o is FilterOption => !!o && typeof o === "object")
        .map((o) => ({ ...o, label: String(o.label ?? "") })),
    }));
  const uid = useId();
  const [inner, setInner] = useState<FilterValue>(defaultValue);
  const picked = value ?? inner;
  const [open, setOpen] = useState<Set<string>>(
    () => new Set(defaultOpen ?? groups.slice(0, 1).map((g) => g.id)),
  );
  const [focus, setFocus] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const chipsInner = useRef<HTMLDivElement>(null);
  const chipsOuter = useSmoothHeight(chipsInner);
  const measure = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(Infinity);

  const commit = (next: FilterValue) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };

  const pickedIn = (g: string) => (Array.isArray(picked[g]) ? picked[g] : []);
  const isOn = (g: string, o: string) => pickedIn(g).includes(o);
  const toggle = (g: string, o: string) => {
    const cur = pickedIn(g);
    commit({ ...picked, [g]: cur.includes(o) ? cur.filter((x) => x !== o) : [...cur, o] });
  };
  const toggleGroup = (g: string) =>
    setOpen((s) => {
      const next = new Set(s);
      if (next.has(g)) next.delete(g);
      else next.add(g);
      return next;
    });

  const seen = new Set<string>();
  const chips = groups.flatMap((g) =>
    g.options
      .filter(
        (o) =>
          isOn(g.id, o.id) &&
          !seen.has(`${g.id}\u0000${o.id}`) &&
          !!seen.add(`${g.id}\u0000${o.id}`),
      )
      .map((o) => ({ group: g, option: o, label: `${g.chipPrefix ?? ""}${o.label}` })),
  );
  const chipKey = chips.map((c) => `${c.group.id}:${c.option.id}:${c.label}`).join("|");

  useLayoutEffect(() => {
    const row = chipsInner.current;
    const list = measure.current;
    if (!row || !list) return;
    const place = () => {
      const widths = [...list.children].map((el) => (el as HTMLElement).offsetWidth + CHIP_GAP);
      const more = widths.pop() ?? 0;
      const style = getComputedStyle(row);
      const room =
        row.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) + CHIP_GAP;
      let used = 0;
      let n = 0;
      for (; n < widths.length; n++) {
        const rest = n + 1 < widths.length ? more : 0;
        if (used + widths[n] + rest > room) break;
        used += widths[n];
      }
      setFit(n);
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(row);
    return () => ro.disconnect();
  }, [chipKey]);

  const shown = chips.slice(0, fit);
  const hidden = chips.slice(fit);

  const rows: Row[] = groups.flatMap((g, gi) => [
    { kind: "group", group: g, gi } as Row,
    ...(open.has(g.id)
      ? g.options.map((o, oi) => ({ kind: "option", group: g, option: o, gi, oi }) as Row)
      : []),
  ]);
  const keyOf = (r: Row) => (r.kind === "group" ? `g:${r.gi}` : `o:${r.gi}:${r.oi}`);

  const moveTo = (key: string) => {
    setFocus(key);
    listRef.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = rows.findIndex((r) => keyOf(r) === focus);
    const row = rows[i];
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next =
        rows[Math.max(0, Math.min(rows.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))] ??
        rows[0];
      moveTo(keyOf(next));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      moveTo(keyOf(rows[e.key === "Home" ? 0 : rows.length - 1]));
    } else if (row && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
      e.preventDefault();
      const g = row.group.id;
      if (e.key === "ArrowRight" && !open.has(g)) toggleGroup(g);
      if (e.key === "ArrowLeft") {
        if (open.has(g)) toggleGroup(g);
        moveTo(`g:${row.gi}`);
      }
    } else if (row && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      if (row.kind === "group") toggleGroup(row.group.id);
      else toggle(row.group.id, row.option.id);
    }
  };

  return (
    <div
      data-slot="filter-menu"
      className={cn(
        "@container box-border w-full max-w-[400px] overflow-hidden rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-foreground antialiased shadow-xs forced-colors:border-[CanvasText]",
        className,
      )}
    >
      <div
        data-slot="filter-menu-header"
        className="flex items-center justify-between gap-3 pt-3 ps-4 pe-2.5 pb-2 @max-[320px]:ps-3.5"
      >
        <span
          className="min-w-0 truncate text-start text-[15px] leading-6 font-medium text-foreground"
          dir="auto"
          title={title}
        >
          {title}
        </span>
        <button
          type="button"
          data-slot="filter-menu-clear"
          className="h-7 flex-none cursor-pointer rounded-sm border-0 bg-transparent px-2 text-start text-[13px] font-medium text-muted-foreground transition-colors duration-160 ease-out [-webkit-tap-highlight-color:transparent] hover:enabled:bg-muted/60 hover:enabled:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-default disabled:text-muted-foreground/45 motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-9"
          disabled={chips.length === 0}
          onClick={() => commit({})}
        >
          Clear all
        </button>
      </div>

      <div
        data-slot="filter-menu-chips-outer"
        className="overflow-hidden data-[smooth]:transition-[height] data-[smooth]:duration-320 data-[smooth]:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        ref={chipsOuter}
      >
        <div
          data-slot="filter-menu-chips"
          className="relative flex flex-nowrap gap-1 overflow-hidden px-4 pb-3 data-[empty]:pb-0 @max-[320px]:px-3.5"
          ref={chipsInner}
          data-empty={chips.length === 0 || undefined}
          aria-live="polite"
        >
          <div
            className="pointer-events-none invisible absolute top-0 left-0 flex w-max gap-1"
            ref={measure}
            aria-hidden="true"
          >
            {chips.map((c, i) => (
              <span key={i} className={chipBaseClass}>
                <span className={chipLabelClass}>{c.label}</span>
                <span className={chipRemoveBaseClass} />
              </span>
            ))}
            <span className={moreChipClass}>+99</span>
          </div>
          {shown.map((c, i) => (
            <span
              key={i}
              data-slot="filter-menu-chip"
              className={cn(chipBaseClass, chipEnterClass)}
            >
              <span className={chipLabelClass} dir="auto" title={c.label}>
                {c.label}
              </span>
              <button
                type="button"
                className={cn(
                  chipRemoveBaseClass,
                  "cursor-pointer border-0 bg-transparent p-0 text-muted-foreground transition-colors duration-140 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-foreground/10 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none",
                )}
                aria-label={`Remove ${c.label}`}
                onClick={() => toggle(c.group.id, c.option.id)}
              >
                <svg
                  viewBox="0 0 16 16"
                  className="block size-3 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-width:1.4]"
                  aria-hidden="true"
                >
                  <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
                </svg>
              </button>
            </span>
          ))}
          {hidden.length > 0 && (
            <span
              data-slot="filter-menu-more"
              className={cn(moreChipClass, chipEnterClass)}
              title={hidden.map((c) => c.label).join(", ")}
              aria-label={`${hidden.length} more: ${hidden.map((c) => c.label).join(", ")}`}
            >
              <span key={hidden.length} className={rollClass}>
                +{hidden.length}
              </span>
            </span>
          )}
        </div>
      </div>

      <div
        data-slot="filter-menu-groups"
        className="grid grid-cols-[minmax(0,1fr)] border-t border-border/70 p-1"
        ref={listRef}
        onKeyDown={onKeyDown}
      >
        {groups.map((g, gi) => {
          const isOpen = open.has(g.id);
          const count = new Set(pickedIn(g.id).filter((id) => g.options.some((o) => o.id === id)))
            .size;
          const gKey = `g:${gi}`;
          return (
            <section
              key={`${g.id}#${gi}`}
              data-slot="filter-menu-group"
              data-open={isOpen ? "" : undefined}
            >
              <button
                type="button"
                data-slot="filter-menu-group-head"
                className="flex h-8 w-full cursor-pointer items-center gap-2 rounded-sm border-0 bg-transparent px-2 text-start font-inherit text-inherit transition-colors duration-140 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-muted/60 hover:duration-90 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-11"
                data-key={gKey}
                tabIndex={focus === gKey || (focus === null && gi === 0) ? 0 : -1}
                aria-expanded={isOpen}
                aria-controls={`${uid}-${gi}`}
                onFocus={() => setFocus(gKey)}
                onClick={() => toggleGroup(g.id)}
              >
                <svg
                  className={cn(
                    "block size-4 flex-none fill-none stroke-muted-foreground [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.1] transition-transform duration-260 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                    !isOpen && "-rotate-90 [&:dir(rtl)]:rotate-90",
                  )}
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                >
                  <path d="M4.5 6.25 8 9.75l3.5-3.5" />
                </svg>
                <span
                  className="min-w-0 truncate text-start font-medium whitespace-nowrap text-foreground"
                  dir="auto"
                  title={g.label}
                >
                  {g.label}
                </span>
                <span className="flex-none text-xs leading-4 text-muted-foreground/55 tabular-nums">
                  {g.options.length.toLocaleString("en-US")}
                </span>
                <span
                  className="ms-auto inline-flex flex-none overflow-hidden text-xs leading-4 whitespace-nowrap text-muted-foreground tabular-nums"
                  aria-live="polite"
                >
                  {count > 0 && (
                    <span key={count} className={rollClass}>
                      {`${count} filter${count === 1 ? "" : "s"}`}
                    </span>
                  )}
                </span>
              </button>
              <div
                data-slot="filter-menu-panel"
                className={cn(
                  "grid transition-[grid-template-rows] duration-320 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                  isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                )}
                id={`${uid}-${gi}`}
                role="group"
                aria-label={g.label}
              >
                <div
                  className={cn(
                    "grid min-h-0 grid-cols-[minmax(0,1fr)] transition-[opacity,padding] duration-320 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                    isOpen
                      ? "max-h-[320px] overflow-x-hidden overflow-y-auto overscroll-contain pb-1 opacity-100"
                      : "overflow-hidden p-0 opacity-0",
                  )}
                >
                  {g.options.map((o, oi) => {
                    const key = `o:${gi}:${oi}`;
                    const on = isOn(g.id, o.id);
                    return (
                      <button
                        key={`${o.id}#${oi}`}
                        type="button"
                        data-slot="filter-menu-option"
                        role="checkbox"
                        aria-checked={on}
                        className="flex h-8 w-full cursor-pointer items-center gap-2 rounded-sm border-0 bg-transparent ps-8 pe-2 text-start font-inherit text-foreground transition-colors duration-140 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-muted/60 hover:duration-90 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-11"
                        data-key={key}
                        tabIndex={isOpen && focus === key ? 0 : -1}
                        onFocus={() => setFocus(key)}
                        onClick={() => toggle(g.id, o.id)}
                      >
                        <span
                          className={cn(
                            "grid size-3.5 flex-none place-items-center rounded-[4px] transition-[background-color,border-color,box-shadow] duration-160 ease-out motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:size-[18px] [@media(hover:none)_and_(pointer:coarse)]:rounded-[5px]",
                            on
                              ? "border border-transparent bg-primary shadow-none forced-colors:bg-[Highlight]"
                              : "border border-input bg-card shadow-xs forced-colors:border-[CanvasText]",
                          )}
                          aria-hidden="true"
                        >
                          <svg
                            viewBox="0 0 16 16"
                            className={cn(
                              "block size-3 flex-none fill-none stroke-primary-foreground [stroke-dasharray:12] [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.6] transition-[stroke-dashoffset] duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none forced-colors:stroke-[HighlightText] [@media(hover:none)_and_(pointer:coarse)]:size-3.5",
                              on
                                ? "[stroke-dashoffset:0] [transition-delay:40ms]"
                                : "[stroke-dashoffset:12]",
                            )}
                          >
                            <path d="m4.25 8.25 2.5 2.5 5-5.5" />
                          </svg>
                        </span>
                        <span className="min-w-0 truncate text-start" dir="auto" title={o.label}>
                          {o.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {hints && (
        <div
          data-slot="filter-menu-hints"
          className="flex h-8 items-center justify-between gap-3 border-t border-border/70 px-3 text-xs leading-4 text-muted-foreground [@media(hover:none)_and_(pointer:coarse)]:hidden"
          aria-hidden="true"
        >
          <span className="inline-flex items-center gap-0.5 whitespace-nowrap [&>span]:ms-1">
            <kbd className={hintKbdClass}>↑</kbd>
            <kbd className={hintKbdClass}>↓</kbd>
            <span>to navigate</span>
          </span>
          <span className="inline-flex items-center gap-0.5 whitespace-nowrap [&>span]:ms-1">
            <kbd className={hintKbdClass}>↵</kbd>
            <span>to select</span>
          </span>
        </div>
      )}
    </div>
  );
}
