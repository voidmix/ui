"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { getEventTarget } from "../lib/dom";
import { cn } from "../lib/utils";
import { Select } from "./select";
import { useSmoothHeight } from "../internal/use-smooth-height";

export type Repeat = "once" | "monthly" | "quarterly" | "yearly";
export type Timing = "advance" | "arrears";

export type ScheduleLine =
  | { id: string; kind: "product"; name: string; repeat: Repeat; price: number; timing: Timing }
  | { id: string; kind: "discount"; name: string; percent: number }
  | { id: string; kind: "minimum"; name: string; amount: number };

export type CatalogItem = { name: string; repeat: Repeat; price: number };

export type BillingScheduleProps = {
  title?: string;
  phase?: string;
  currency?: string;
  catalog?: CatalogItem[];
  defaultLines?: ScheduleLine[];
  defaultStart?: string;
  onChange?: (schedule: {
    phase: string;
    start: string;
    duration: string;
    lines: ScheduleLine[];
  }) => void;
  className?: string;
};

const DURATIONS = [
  { id: "milestone", label: "Milestone", months: 0 },
  { id: "1m", label: "1 month", months: 1 },
  { id: "3m", label: "3 months", months: 3 },
  { id: "6m", label: "6 months", months: 6 },
  { id: "12m", label: "12 months", months: 12 },
];

const REPEATS: { id: Repeat; label: string; perYear: number }[] = [
  { id: "once", label: "Once", perYear: 0 },
  { id: "monthly", label: "Monthly", perYear: 12 },
  { id: "quarterly", label: "Quarterly", perYear: 4 },
  { id: "yearly", label: "Yearly", perYear: 1 },
];

const repeatOptions = REPEATS.map(({ id, label }) => ({ value: id, label }));
const timingOptions: { value: Timing; label: string }[] = [
  { value: "advance", label: "Billed in advance" },
  { value: "arrears", label: "Billed in arrears" },
];

const actionButtonClassName =
  "m-0 inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md border border-border/80 bg-card px-3 py-1.5 font-[inherit] font-medium whitespace-nowrap text-foreground shadow-xs [-webkit-tap-highlight-color:transparent] transition-[border-color,box-shadow,opacity,transform] duration-150 ease-in-out enabled:hover:border-input enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-default disabled:opacity-40 motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:min-h-9 forced-colors:border-[ButtonText] [&_svg]:text-muted-foreground";

const selectTriggerClassName =
  "relative m-0 flex h-8 w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-border/80 bg-card ps-2.5 pe-2 text-start font-[inherit] text-foreground shadow-xs [-webkit-tap-highlight-color:transparent] transition-[border-color,box-shadow] duration-150 ease-in-out hover:border-input focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-10 forced-colors:border-[ButtonText] [&>svg]:text-muted-foreground [&>svg]:transition-transform [&>svg]:duration-200 [&>svg]:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:[&>svg]:transition-none [&[aria-expanded=true]>svg]:rotate-180";

const menuOptionClassName =
  "m-0 flex min-h-7 cursor-pointer items-center justify-between gap-2.5 rounded-sm border-0 bg-transparent px-2 py-1 text-start font-[inherit] wrap-anywhere text-foreground [-webkit-tap-highlight-color:transparent] transition-colors duration-100 ease-out hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:min-h-10 [&_small]:block [&_small]:text-xs [&_small]:leading-4 [&_small]:text-muted-foreground [&_svg]:text-info forced-colors:aria-selected:bg-[Highlight] forced-colors:aria-selected:text-[HighlightText]";

const defaultCatalog: CatalogItem[] = [
  { name: "Set-up fee", repeat: "once", price: 4999 },
  { name: "Platform licence", repeat: "monthly", price: 1200 },
  { name: "Premium support", repeat: "monthly", price: 350 },
  { name: "Extra seats (10)", repeat: "monthly", price: 240 },
  { name: "Onboarding workshop", repeat: "once", price: 1500 },
];

const repeatOf = (id: string) => REPEATS.find((r) => r.id === id) ?? REPEATS[0];

const num = (n: number) => (Number.isFinite(n) ? n : 0);

let uid = 0;
const nextId = () => `l${++uid}`;

export function BillingSchedule({
  title = "Create a billing schedule",
  phase: phaseDefault = "Build-out phase",
  currency = "$",
  catalog = defaultCatalog,
  defaultLines = [
    {
      id: "seed-1",
      kind: "product",
      name: "Set-up fee",
      repeat: "once",
      price: 4999,
      timing: "advance",
    },
  ],
  defaultStart = "2026-01-01",
  onChange,
  className,
}: BillingScheduleProps) {
  const durationLabelId = useId();
  const [phase, setPhase] = useState(phaseDefault);
  const [start, setStart] = useState(defaultStart);
  const [duration, setDuration] = useState("milestone");
  const [lines, setLines] = useState<ScheduleLine[]>(defaultLines);
  const [menu, setMenu] = useState<null | "duration" | "product">(null);
  const rowsInner = useRef<HTMLDivElement>(null);
  const rowsOuter = useSmoothHeight(rowsInner);

  useEffect(() => {
    onChange?.({ phase, start, duration, lines });
  }, [phase, start, duration, lines, onChange]);

  const money = (raw: number) => {
    const n = num(raw);
    if (n !== 0 && Math.abs(n) < 0.005) return `${n < 0 ? "-" : ""}<${currency}0.01`;
    return `${n < 0 ? "-" : ""}${currency}${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };
  const fmtDay = (d: Date) =>
    isNaN(d.getTime())
      ? "–"
      : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const fmtDate = (iso: string) => fmtDay(new Date(`${iso}T12:00:00`));
  const dur = DURATIONS.find((d) => d.id === duration)!;
  const end = (() => {
    if (!dur.months) return "Milestone";
    const d = new Date(`${start}T12:00:00`);
    if (isNaN(d.getTime())) return "–";
    d.setMonth(d.getMonth() + dur.months);
    d.setDate(d.getDate() - 1);
    return fmtDay(d);
  })();

  const update = (id: string, patch: Partial<ScheduleLine>) =>
    setLines((ls) => ls.map((l) => (l.id === id ? ({ ...l, ...patch } as ScheduleLine) : l)));
  const remove = (id: string) => setLines((ls) => ls.filter((l) => l.id !== id));
  const addProduct = (c: CatalogItem) => {
    setLines((ls) => [
      ...ls.filter((l) => l.kind === "product"),
      { id: nextId(), kind: "product", ...c, timing: "advance" },
      ...ls.filter((l) => l.kind !== "product"),
    ]);
    setMenu(null);
  };
  const hasDiscount = lines.some((l) => l.kind === "discount");
  const hasMinimum = lines.some((l) => l.kind === "minimum");

  const products = lines.filter(
    (l): l is Extract<ScheduleLine, { kind: "product" }> => l.kind === "product",
  );
  const discount = lines.find(
    (l): l is Extract<ScheduleLine, { kind: "discount" }> => l.kind === "discount",
  );
  const minimum = lines.find(
    (l): l is Extract<ScheduleLine, { kind: "minimum" }> => l.kind === "minimum",
  );
  const off = 1 - Math.min(100, Math.max(0, num(discount?.percent ?? 0))) / 100;
  const firstInvoice =
    products.filter((p) => p.timing === "advance").reduce((s, p) => s + num(p.price), 0) * off;
  const months = dur.months || 1;
  const phaseTotal =
    products.reduce((s, p) => {
      const per = repeatOf(p.repeat).perYear;
      return s + (per ? num(p.price) * Math.max(1, Math.round((per * months) / 12)) : num(p.price));
    }, 0) * off;
  const minAmount = num(minimum?.amount ?? 0);
  const total = Math.max(phaseTotal, minAmount);

  return (
    <div
      data-slot="billing-schedule"
      className={cn(
        "@container relative box-border w-full max-w-[560px] rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-foreground antialiased shadow-xs forced-colors:border-[CanvasText]",
        className,
      )}
    >
      <div data-slot="billing-schedule-head" className="grid gap-0.5 px-3.5 pt-3.5 pb-3">
        <p
          data-slot="billing-schedule-title"
          className="m-0 wrap-anywhere text-[15px] leading-6 font-medium text-foreground"
          dir="auto"
        >
          {title}
        </p>
        <div
          data-slot="billing-schedule-summary"
          className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-muted-foreground @max-[500px]:flex-wrap @max-[500px]:gap-y-0"
        >
          <input
            data-slot="billing-schedule-phase"
            className="-ms-1 min-w-0 max-w-full rounded-[5px] border-0 bg-transparent px-1 font-[inherit] font-medium text-ellipsis text-foreground outline-none [field-sizing:content] transition-[background-color,box-shadow] duration-150 ease-in-out hover:bg-muted/60 focus:bg-info-soft/70 focus:ring-1 focus:ring-info/40 focus:ring-inset focus-visible:outline-none motion-reduce:transition-none"
            value={phase}
            onChange={(e) => setPhase(e.target.value)}
            aria-label="Phase name"
            title={phase}
            dir="auto"
            size={Math.max(6, Math.min(40, phase.length))}
          />
          <span
            data-slot="billing-schedule-dot"
            className="text-muted-foreground/50"
            aria-hidden="true"
          >
            ·
          </span>
          <span data-slot="billing-schedule-date" className="tabular-nums">
            {fmtDate(start)}
          </span>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="block size-3.5 flex-none text-muted-foreground/50 [&:dir(rtl)]:scale-x-[-1]"
            aria-hidden="true"
          >
            <path d="M5 12h14m0 0-5-5m5 5-5 5" />
          </svg>
          <span
            key={end}
            data-slot="billing-schedule-end"
            className="animate-[fade-in_260ms_ease_both] tabular-nums motion-reduce:animate-none"
          >
            {end}
          </span>
        </div>
      </div>

      <div
        data-slot="billing-schedule-fields"
        className="grid grid-cols-2 gap-2.5 px-3.5 pb-3.5 @max-[500px]:grid-cols-1"
      >
        <label data-slot="billing-schedule-field" className="grid min-w-0 gap-1.5">
          <span
            data-slot="billing-schedule-label"
            className="text-xs leading-4 text-muted-foreground"
          >
            Start date
          </span>
          <span
            data-slot="billing-schedule-date-input"
            className="relative flex h-8 w-full items-center justify-between gap-2 rounded-md border border-border/80 bg-card ps-2.5 pe-2 text-start text-foreground shadow-xs transition-[border-color,box-shadow] duration-150 ease-in-out hover:border-input focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-10 forced-colors:border-[CanvasText]"
          >
            <input
              type="date"
              className="m-0 h-full min-w-0 flex-1 border-0 bg-transparent p-0 font-[inherit] text-inherit tabular-nums outline-none focus-visible:outline-none dark:[color-scheme:dark] [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-auto [&::-webkit-calendar-picker-indicator]:w-auto [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
            <Icon
              className="pointer-events-none text-muted-foreground"
              d="M7 4v3M17 4v3M4.5 9.5h15M6 6h12a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 18 20H6a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 6 6Z"
            />
          </span>
        </label>
        <div data-slot="billing-schedule-field" className="grid min-w-0 gap-1.5">
          <span
            data-slot="billing-schedule-label"
            className="text-xs leading-4 text-muted-foreground"
            id={durationLabelId}
          >
            Duration
          </span>
          <Dropdown
            open={menu === "duration"}
            onOpenChange={(o) => setMenu(o ? "duration" : null)}
            label={dur.label}
            labelledBy={durationLabelId}
          >
            {DURATIONS.map((d) => (
              <button
                key={d.id}
                type="button"
                role="option"
                aria-selected={d.id === duration}
                data-slot="billing-schedule-option"
                className={menuOptionClassName}
                onClick={() => (setDuration(d.id), setMenu(null))}
              >
                {d.label}
                {d.id === duration && <Icon d="m6 12.5 4 4 8-9" />}
              </button>
            ))}
          </Dropdown>
        </div>
      </div>

      <div
        data-slot="billing-schedule-table"
        className="border-t border-border/70"
        role="table"
        aria-label="Billing lines"
      >
        <div
          data-slot="billing-schedule-header-row"
          className="grid min-h-8 [grid-template-columns:minmax(0,1.15fr)_minmax(0,0.85fr)_216px] items-center gap-3 border-b border-border/70 py-2 ps-3.5 pe-2.5 text-[10px] leading-4 font-medium tracking-[0.5px] text-muted-foreground uppercase @max-[500px]:hidden"
          role="row"
        >
          <span role="columnheader">Name</span>
          <span role="columnheader">Repeats</span>
          <span role="columnheader" className="pe-9 text-end">
            Price
          </span>
        </div>
        <div
          data-slot="billing-schedule-rows-outer"
          className="overflow-hidden data-[smooth]:transition-[height] data-[smooth]:duration-300 data-[smooth]:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:data-[smooth]:transition-none"
          ref={rowsOuter}
        >
          <div ref={rowsInner}>
            {lines.length === 0 && (
              <p
                data-slot="billing-schedule-empty"
                className="m-0 border-b border-border/70 p-3.5 text-muted-foreground"
              >
                No products yet – add one below.
              </p>
            )}
            {lines.map((l) => (
              <div
                key={l.id}
                data-slot="billing-schedule-row"
                className="group/row grid min-h-12 [grid-template-columns:minmax(0,1.15fr)_minmax(0,0.85fr)_216px] items-center gap-3 border-b border-border/70 py-1.5 ps-3.5 pe-2.5 transition-colors duration-150 ease-in-out animate-in fade-in-0 slide-in-from-top-1 fill-mode-both hover:bg-muted/50 motion-reduce:animate-none motion-reduce:transition-none @max-[500px]:grid-cols-[minmax(0,1fr)] @max-[500px]:gap-0.5 @max-[500px]:py-2.5 @max-[500px]:ps-3.5 @max-[500px]:pe-2"
                role="row"
                data-kind={l.kind}
              >
                <span
                  role="cell"
                  data-slot="billing-schedule-name"
                  className="flex min-w-0 items-center gap-2 font-medium text-foreground"
                >
                  {l.kind !== "product" && (
                    <span
                      data-slot="billing-schedule-tag"
                      className="grid size-5 flex-none place-items-center rounded-[5px] bg-muted text-muted-foreground [&_svg]:size-3.5"
                      aria-hidden="true"
                    >
                      <Icon d={l.kind === "discount" ? DISCOUNT : MINIMUM} />
                    </span>
                  )}
                  <span className="min-w-0 truncate" dir="auto" title={l.name}>
                    {l.name}
                  </span>
                </span>
                <div role="cell" className="@max-[500px]:hidden">
                  {l.kind === "product" ? (
                    <div
                      data-slot="billing-schedule-repeat"
                      className="relative inline-flex items-center gap-1 text-muted-foreground"
                    >
                      <Icon d={REPEAT} />
                      <Select
                        value={repeatOf(l.repeat).id}
                        options={repeatOptions}
                        aria-label={`${l.name} repeats`}
                        onChange={(next) => update(l.id, { repeat: repeatOf(next).id })}
                        size="sm"
                        triggerClassName="h-7 w-auto gap-1 rounded-control border-transparent bg-transparent px-1.5 text-xs text-foreground hover:bg-muted"
                      />
                    </div>
                  ) : (
                    <span className="text-xs leading-4 whitespace-nowrap text-muted-foreground">
                      {l.kind === "discount" ? "Whole phase" : "Per phase"}
                    </span>
                  )}
                </div>
                <div
                  role="cell"
                  data-slot="billing-schedule-price"
                  className="grid min-w-0 justify-items-end @max-[500px]:justify-items-stretch"
                >
                  <span
                    data-slot="billing-schedule-price-main"
                    className="flex items-center gap-1 whitespace-nowrap @max-[500px]:justify-start"
                  >
                    {l.kind === "product" && (
                      <>
                        <NumberField
                          value={l.price}
                          prefix={currency}
                          onChange={(v) => update(l.id, { price: v })}
                          label={`${l.name} price`}
                        />
                        <span className="text-xs leading-4 whitespace-nowrap text-muted-foreground">
                          /{" "}
                          {repeatOf(l.repeat).id === "once"
                            ? "once"
                            : repeatOf(l.repeat).label.toLowerCase().replace("ly", "")}
                        </span>
                      </>
                    )}
                    {l.kind === "discount" && (
                      <>
                        <NumberField
                          value={l.percent}
                          suffix="%"
                          max={100}
                          onChange={(v) => update(l.id, { percent: v })}
                          label="Discount percent"
                        />
                        <span className="text-xs leading-4 whitespace-nowrap text-muted-foreground">
                          off
                        </span>
                      </>
                    )}
                    {l.kind === "minimum" && (
                      <>
                        <NumberField
                          value={l.amount}
                          prefix={currency}
                          onChange={(v) => update(l.id, { amount: v })}
                          label="Minimum commitment"
                        />
                        <span className="text-xs leading-4 whitespace-nowrap text-muted-foreground">
                          minimum
                        </span>
                      </>
                    )}
                    <button
                      type="button"
                      data-slot="billing-schedule-remove"
                      className="m-0 ms-0.5 grid size-7 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground opacity-0 [-webkit-tap-highlight-color:transparent] transition-[opacity,background-color,color] duration-150 ease-in-out group-hover/row:opacity-100 hover:bg-muted/60 hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none @max-[500px]:ms-auto @max-[500px]:opacity-100 [@media(hover:none)_and_(pointer:coarse)]:size-9 [@media(hover:none)_and_(pointer:coarse)]:opacity-100 forced-colors:border forced-colors:border-[ButtonText] forced-colors:opacity-100"
                      aria-label={`Remove ${l.name}`}
                      onClick={() => remove(l.id)}
                    >
                      <Icon d="M7 7l10 10M17 7 7 17" />
                    </button>
                  </span>
                  {l.kind === "product" && (
                    <Select
                      className="me-7 justify-self-end @max-[500px]:me-0 @max-[500px]:justify-self-start"
                      value={l.timing}
                      options={timingOptions}
                      aria-label={`${l.name} billed`}
                      onChange={(next) => {
                        const timing = timingOptions.find((option) => option.value === next);
                        if (timing) update(l.id, { timing: timing.value });
                      }}
                      size="sm"
                      triggerClassName="h-6 w-auto gap-1 rounded-control border-transparent bg-transparent px-1.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div
        data-slot="billing-schedule-actions"
        className="flex items-center gap-2 px-3.5 pt-2.5 pb-3 @max-[500px]:flex-wrap"
      >
        <Dropdown
          open={menu === "product"}
          onOpenChange={(o) => setMenu(o ? "product" : null)}
          label={
            <>
              <Icon d="M12 5.5v13M5.5 12h13" />
              Add product
            </>
          }
          button
          up
        >
          {catalog.length === 0 && (
            <p
              data-slot="billing-schedule-menu-empty"
              className="m-0 px-2 py-1.5 text-muted-foreground"
            >
              No products to add
            </p>
          )}
          {catalog.map((c, i) => (
            <button
              key={`${c.name}-${i}`}
              type="button"
              role="option"
              aria-selected={false}
              data-slot="billing-schedule-option"
              className={menuOptionClassName}
              onClick={() => addProduct(c)}
            >
              <span>
                {c.name}
                <small>
                  {money(c.price)} · {repeatOf(c.repeat).label.toLowerCase()}
                </small>
              </span>
            </button>
          ))}
        </Dropdown>
        <span className="flex-1 @max-[500px]:hidden" />
        <button
          type="button"
          data-slot="billing-schedule-add-discount"
          className={actionButtonClassName}
          disabled={hasDiscount}
          onClick={() =>
            setLines((ls) => [
              ...ls,
              { id: nextId(), kind: "discount", name: "Discount", percent: 10 },
            ])
          }
        >
          <Icon d={DISCOUNT} />
          Add discount
        </button>
        <button
          type="button"
          data-slot="billing-schedule-add-minimum"
          className={actionButtonClassName}
          disabled={hasMinimum}
          onClick={() =>
            setLines((ls) => [
              ...ls,
              { id: nextId(), kind: "minimum", name: "Minimum commitment", amount: 10000 },
            ])
          }
        >
          <Icon d={MINIMUM} />
          Add minimum
        </button>
      </div>

      <div
        data-slot="billing-schedule-totals"
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-border/70 px-3.5 py-2.5 @max-[500px]:flex-col @max-[500px]:items-stretch"
        aria-live="polite"
      >
        <span
          data-slot="billing-schedule-total"
          className="inline-flex min-w-0 flex-wrap items-baseline gap-2 @max-[500px]:justify-between"
        >
          <span
            data-slot="billing-schedule-total-label"
            className="text-xs leading-4 whitespace-nowrap text-muted-foreground"
          >
            First invoice
          </span>
          <b className="text-[15px] leading-6 font-medium whitespace-nowrap text-foreground tabular-nums">
            {money(firstInvoice)}
          </b>
        </span>
        <span
          data-slot="billing-schedule-total"
          className="inline-flex min-w-0 flex-wrap items-baseline gap-2 @max-[500px]:justify-between"
        >
          {minimum && total === minAmount && phaseTotal < minAmount && (
            <em className="self-center rounded-[5px] bg-info-soft px-1.5 py-0.5 text-[11px] leading-4 font-medium text-info not-italic animate-[fade-in_220ms_ease_both] motion-reduce:animate-none forced-colors:border forced-colors:border-[CanvasText]">
              Minimum applies
            </em>
          )}
          <span
            data-slot="billing-schedule-total-label"
            className="text-xs leading-4 whitespace-nowrap text-muted-foreground @max-[500px]:-order-1 @max-[500px]:me-auto"
          >
            {dur.months ? `Phase total (${dur.label})` : "Phase total"}
          </span>
          <b className="text-[15px] leading-6 font-medium whitespace-nowrap text-foreground tabular-nums">
            {money(total)}
          </b>
        </span>
      </div>
    </div>
  );
}

const REPEAT =
  "M17 3.5 19.5 6 17 8.5M19.5 6H9a5 5 0 0 0-5 5M7 20.5 4.5 18 7 15.5M4.5 18H15a5 5 0 0 0 5-5";
const DISCOUNT =
  "M9 15 15 9M9.5 9.5h.01M14.5 14.5h.01M12 3l2.1 1.6 2.6-.2.9 2.5 2.3 1.2-.4 2.6L21 12.6l-1.5 2.1.4 2.6-2.3 1.2-.9 2.5-2.6-.2L12 21.4l-2.1-1.6-2.6.2-.9-2.5L4.1 16.3l.4-2.6L3 12l1.5-2.1-.4-2.6 2.3-1.2.9-2.5 2.6.2Z";
const MINIMUM = "M5 19.5h14M7 15.5h10M9 11.5h6M10 7.5h4M12 4v1";

const Icon = ({ d, className }: { d: string; className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.65}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={cn("block size-4 flex-none", className)}
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);

function NumberField({
  value,
  onChange,
  prefix,
  suffix,
  max,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  prefix?: string;
  suffix?: string;
  max?: number;
  label: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  const safe = Math.min(max ?? Infinity, Number.isFinite(value) ? value : 0);

  const neg = draft === null && safe < 0;
  const shown =
    draft ??
    Math.abs(safe).toLocaleString("en-US", {
      minimumFractionDigits: suffix ? 0 : 2,
      maximumFractionDigits: 2,
    });
  return (
    <span
      data-slot="billing-schedule-number"
      className="inline-flex items-center font-medium text-foreground tabular-nums @max-[500px]:-ms-0.5"
    >
      {neg && "-"}
      {prefix}
      <input
        className="m-0 h-6 min-w-[2ch] rounded-[5px] border-0 bg-transparent px-px text-end font-[inherit] font-medium text-inherit tabular-nums outline-none [field-sizing:content] transition-[background-color,box-shadow] duration-150 ease-in-out hover:bg-muted focus:bg-info-soft/70 focus:ring-1 focus:ring-info/40 focus:ring-inset focus-visible:outline-none motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-8"
        value={shown}
        inputMode="decimal"
        aria-label={label}
        size={Math.max(2, shown.length)}
        onFocus={() => setDraft(String(safe))}
        onChange={(e) => setDraft(e.target.value.replace(/[^\d.]/g, ""))}
        onBlur={() => {
          const v = Math.max(0, Math.min(max ?? Infinity, parseFloat(draft ?? "") || 0));
          onChange(v);
          setDraft(null);
        }}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      />
      {suffix}
    </span>
  );
}

function Dropdown({
  open,
  onOpenChange,
  label,
  labelledBy,
  accent,
  button,
  up,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  label: ReactNode;
  labelledBy?: string;
  accent?: boolean;
  button?: boolean;
  up?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const valueId = useId();
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) =>
      !ref.current?.contains(getEventTarget(e) as Node) && onOpenChange(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onOpenChange(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onOpenChange]);
  return (
    <div data-slot="billing-schedule-dropdown" className="relative" ref={ref}>
      <button
        type="button"
        className={
          button
            ? actionButtonClassName
            : accent
              ? cn(selectTriggerClassName, "border-info/40 bg-info-soft/70")
              : selectTriggerClassName
        }
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={labelledBy ? `${labelledBy} ${valueId}` : valueId}
        onClick={() => onOpenChange(!open)}
      >
        <span id={valueId} className="inline-flex min-w-0 items-center gap-1.5">
          {label}
        </span>
        {!button && <Icon d="m7 10 5 5 5-5" />}
      </button>
      {open && (
        <div
          data-slot="billing-schedule-menu"
          className={cn(
            "absolute z-[5] grid max-h-[min(320px,60vh)] min-w-[220px] max-w-[min(360px,calc(100vw-32px))] gap-px overflow-y-auto overscroll-contain rounded-lg border border-border/70 bg-popover p-1 shadow-float animate-in fade-in-0 zoom-in-95 duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] fill-mode-both motion-reduce:animate-none forced-colors:border-[CanvasText]",
            up
              ? "start-0 bottom-[calc(100%+6px)] origin-bottom-left slide-in-from-bottom-1 [&:dir(rtl)]:origin-bottom-right"
              : "inset-x-0 top-[calc(100%+6px)] origin-top slide-in-from-top-1",
          )}
          role="listbox"
          data-up={up ? "" : undefined}
        >
          {children}
        </div>
      )}
    </div>
  );
}
