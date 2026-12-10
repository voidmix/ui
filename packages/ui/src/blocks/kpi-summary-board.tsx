"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { getEventTarget } from "../lib/dom";
import { TrendChart } from "../components/trend-chart";
import { StatCard } from "../components/stat-card";
import { cn } from "../lib/utils";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type KpiStat = {
  id: string;
  label: string;

  kind?: "money" | "count";

  labels: string[];
  values: number[];

  previous?: number;

  lowerIsBetter?: boolean;
};

export type KpiSummaryBoardData = {
  stats: KpiStat[];
  overview: {
    title: string;
    labels: string[];
    current: number[];
    previous: number[];

    segments?: Record<string, { current: number[]; previous: number[] }>;
  };
  focus: {
    title: string;
    note?: string;

    metric: string;

    unit?: string;

    unitOne?: string;
    labels: string[];
    values: number[];

    previous: number;
  };
};

export type KpiSummaryBoardProps = {
  data: Record<string, KpiSummaryBoardData>;
  ranges: { id: string; label: string }[];

  range?: string;
  defaultRange?: string;
  onRangeChange?: (id: string) => void;

  segments?: { id: string; label: string }[];
  segment?: string;
  defaultSegment?: string;
  onSegmentChange?: (id: string) => void;

  compareLabel?: string;

  currentLabel?: string;
  previousLabel?: string;
  formatMoney?: (value: number) => string;

  icon?: ReactNode;

  title?: string;

  setup?: { label: string; onClick: () => void };

  action?: { label: string; onClick: () => void };
  className?: string;
};

const sum = (a: number[]) => a.reduce((x, y) => x + (Number.isFinite(y) ? y : 0), 0);
const whole = (n: number) =>
  Number.isFinite(n)
    ? new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(n))
    : "—";
const money = (n: number) =>
  `${n < 0 ? "−" : ""}$${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: Math.abs(n) < 10000 ? 2 : 0,
    maximumFractionDigits: Math.abs(n) < 10000 ? 2 : 0,
  }).format(Math.abs(n))}`;

const percent = (n: number, digits: number) =>
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Math.abs(n));

const changeOf = (now: number, before: number | undefined) =>
  before && Number.isFinite(before) ? ((now - before) / before) * 100 : undefined;
const ease = (t: number) => 1 - Math.pow(1 - t, 4);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function useBlend<T>(value: T, key: string, duration = 760) {
  const from = useRef<T | null>(null);
  const to = useRef(value);
  const shownKey = useRef<string | null>(null);
  const [state, setState] = useState<{ key: string | null; t: number }>({ key: null, t: 0 });
  if (shownKey.current !== key) {
    if (shownKey.current !== null) from.current = to.current;
    shownKey.current = key;
  }
  to.current = value;
  useEffect(() => {
    if (reduced()) return setState({ key, t: 1 });
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setState({ key, t: ease(p) });
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [key, duration]);
  return { from: from.current, t: state.key === key ? state.t : 0 };
}

const NO_DATA: KpiSummaryBoardData = {
  stats: [],
  overview: { title: "", labels: [], current: [], previous: [] },
  focus: { title: "", metric: "", labels: [], values: [], previous: 0 },
};

const SERIES_ACCENT = "var(--info)";
const SERIES_SOFT = "color-mix(in srgb, var(--info) 38%, transparent)";

const riseClass =
  "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:animation-duration-[620ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none";

const ChevronIcon = ({ open }: { open: boolean }) => (
  <svg
    width="10"
    height="10"
    viewBox="0 0 10 10"
    fill="none"
    aria-hidden="true"
    className={cn(
      "block flex-none text-muted-foreground transition-transform duration-[240ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
      open && "rotate-180",
    )}
  >
    <path
      d="m2.5 3.8 2.5 2.5 2.5-2.5"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
const CheckIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 12 12"
    fill="none"
    aria-hidden="true"
    className="block flex-none text-muted-foreground"
  >
    <path
      d="m2.6 6.3 2.2 2.2 4.6-5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
const GearIcon = () => (
  <svg
    width="13"
    height="13"
    viewBox="0 0 14 14"
    fill="none"
    aria-hidden="true"
    className="block flex-none text-muted-foreground"
  >
    <path
      d="M2 4.2h5.2M10.2 4.2H12M2 9.8h1.8M6.8 9.8H12"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
    />
    <circle cx="8.7" cy="4.2" r="1.5" stroke="currentColor" strokeWidth="1.3" />
    <circle cx="5.3" cy="9.8" r="1.5" stroke="currentColor" strokeWidth="1.3" />
  </svg>
);
const BoxIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M8 1.9 13.3 4.8v6.4L8 14.1 2.7 11.2V4.8L8 1.9Z"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
    <path
      d="M2.9 4.9 8 7.7l5.1-2.8M8 7.7V14"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
  </svg>
);

const CalendarIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 14 14"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <rect x="2" y="2.8" width="10" height="9.2" rx="2" stroke="currentColor" strokeWidth="1.2" />
    <path
      d="M2 5.8h10M4.8 1.6v2.2M9.2 1.6v2.2"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
  </svg>
);
const FilterIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 14 14"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M2.2 3.5h9.6M3.9 7h6.2M5.6 10.5h2.8"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
  </svg>
);

function Change({ up, good, children }: { up: boolean; good: boolean; children: ReactNode }) {
  return (
    <span
      data-slot="kpi-board-change"
      className={cn(
        "inline-flex h-5 w-fit items-center gap-1 rounded-sm px-1.5 text-xs leading-4 font-medium tabular-nums forced-colors:border forced-colors:border-[CanvasText]",
        good ? "bg-success-soft text-success" : "bg-destructive-soft text-destructive",
      )}
      data-good={good ? "" : undefined}
    >
      <svg
        width="8"
        height="8"
        viewBox="0 0 8 8"
        aria-hidden="true"
        className={cn("block size-[7px] flex-none", !up && "-scale-y-100")}
      >
        <path d="M4 1.2 7.2 6.4H.8L4 1.2Z" fill="currentColor" />
      </svg>
      {children}
    </span>
  );
}

function Pick({
  label,
  value,
  options,
  icon,
  onChange,
  className,
}: {
  label: string;
  value: string;
  options: { id: string; label: string }[];
  icon: ReactNode;
  onChange: (id: string) => void;
  className?: string;
}) {
  const uid = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const selected = Math.max(
    0,
    options.findIndex((o) => o.id === value),
  );

  useEffect(() => {
    if (!open) return;
    const down = (e: globalThis.PointerEvent) => {
      if (!ref.current?.contains(getEventTarget(e) as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open]);

  const show = () => {
    setActive(selected);
    setOpen(true);
  };
  const choose = (index: number) => {
    setOpen(false);
    if (options[index] && options[index].id !== value) onChange(options[index].id);
    ref.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        show();
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setActive(e.key === "Home" ? 0 : options.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(active);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div
      ref={ref}
      data-slot="kpi-board-pick"
      className={cn("relative min-w-0 max-w-[60%] flex-[0_1_auto]", className)}
      data-open={open ? "" : undefined}
      onKeyDown={onKeyDown}
    >
      <button
        type="button"
        data-slot="kpi-board-pick-button"
        className={cn(
          "m-0 inline-flex h-7 max-w-full cursor-pointer items-center gap-1.5 rounded-md border-0 bg-card ps-[7px] pe-2 font-inherit text-[13px] font-medium whitespace-nowrap text-foreground shadow-xs ring-1 ring-border/70 transition-[background-color,box-shadow] duration-[160ms] ease-in-out hover:bg-muted/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-9 motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText] [-webkit-tap-highlight-color:transparent]",
          open && "bg-muted/70",
        )}
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${uid}-list`}
        aria-activedescendant={open ? `${uid}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyUp={(e) => e.key === " " && e.preventDefault()}
      >
        <span className="grid flex-none place-items-center text-muted-foreground">{icon}</span>
        <span className="min-w-0 truncate" title={options[selected]?.label}>
          {options[selected]?.label}
        </span>
        <ChevronIcon open={open} />
      </button>
      {open && (
        <ul
          id={`${uid}-list`}
          data-slot="kpi-board-menu"
          className="absolute end-0 top-[calc(100%+6px)] z-10 m-0 min-w-[max(100%,160px)] max-w-[min(320px,86vw)] origin-top-right list-none rounded-lg border border-border/70 bg-popover p-1 shadow-float [&:dir(rtl)]:origin-top-left motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[200ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none forced-colors:border-[CanvasText]"
          role="listbox"
          aria-label={label}
        >
          {options.map((o, i) => (
            <li
              key={o.id}
              id={`${uid}-${i}`}
              role="option"
              aria-selected={i === selected}
              data-slot="kpi-board-option"
              className="flex h-[30px] cursor-pointer items-center gap-2 rounded-sm px-2 text-[13px] whitespace-nowrap text-popover-foreground data-[active]:bg-muted [@media(pointer:coarse)]:h-[38px] forced-colors:data-[active]:outline forced-colors:data-[active]:outline-1 forced-colors:data-[active]:outline-[Highlight]"
              data-active={i === active ? "" : undefined}
              onPointerEnter={() => setActive(i)}
              onClick={() => choose(i)}
            >
              <span className="grid flex-none place-items-center text-muted-foreground">
                {icon}
              </span>
              <span className="min-w-0 flex-1 truncate" title={o.label}>
                {o.label}
              </span>
              {i === selected && <CheckIcon />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const singular = (unit?: string) =>
  unit && /[^s]s$/i.test(unit) && !/(us|is)$/i.test(unit) ? unit.slice(0, -1) : unit;

export function KpiSummaryBoard({
  data,
  ranges,
  range,
  defaultRange,
  onRangeChange,
  segments,
  segment,
  defaultSegment,
  onSegmentChange,
  compareLabel = "vs. last period",
  currentLabel = "This period",
  previousLabel = "Last period",
  formatMoney = money,
  icon,
  title,
  setup,
  action,
  className,
}: KpiSummaryBoardProps) {
  const [innerRange, setInnerRange] = useState(defaultRange ?? ranges[0]?.id);
  const rangeId = range ?? innerRange ?? ranges[0]?.id;
  const [innerSegment, setInnerSegment] = useState(defaultSegment ?? segments?.[0]?.id);
  const segmentId = segment ?? innerSegment;
  const d = data[rangeId] ?? Object.values(data)[0] ?? NO_DATA;

  const { from, t } = useBlend(d, rangeId);

  const ov = (segmentId && d.overview.segments?.[segmentId]) || d.overview;

  const roll = (pick: (data: KpiSummaryBoardData) => number) =>
    mix(from ? pick(from) : 0, pick(d), t);
  const show = (kind: KpiStat["kind"], n: number | undefined) =>
    n === undefined || !Number.isFinite(n) ? "—" : kind === "count" ? whole(n) : formatMoney(n);
  const showMoney = (n: number) => show("money", n);

  const [focusIndex, setFocusIndex] = useState<number | null>(null);

  const setRange = (id: string) => {
    setInnerRange(id);
    setFocusIndex(null);
    onRangeChange?.(id);
  };
  const setSegment = (id: string) => {
    setInnerSegment(id);
    onSegmentChange?.(id);
  };

  const fTotal = roll((x) => sum(x.focus.values));
  const fChange = changeOf(sum(d.focus.values), d.focus.previous) ?? null;
  const fIndex = focusIndex !== null && focusIndex < d.focus.values.length ? focusIndex : null;
  const fShown = fIndex === null ? fTotal : d.focus.values[fIndex];
  const unitFor = (n: number) =>
    Math.round(n) === 1 ? (d.focus.unitOne ?? singular(d.focus.unit)) : d.focus.unit;
  const fUnit = unitFor(fShown);

  return (
    <div
      data-slot="kpi-board"
      className={cn(
        "@container/kbc box-border grid w-full min-w-0 grid-cols-6 gap-3 font-sans text-[13px] leading-5 text-start text-muted-foreground antialiased @max-[600px]/kbc:gap-2",
        className,
      )}
    >
      <div
        data-slot="kpi-board-bar"
        className="col-span-full flex min-h-7 items-center justify-end gap-3"
      >
        {title && (
          <h2
            data-slot="kpi-board-heading"
            className="m-0 min-w-0 flex-1 truncate text-[15px] leading-6 font-medium text-foreground"
            title={title}
          >
            {title}
          </h2>
        )}
        {ranges.length > 0 && (
          <Pick
            label="Date range"
            value={rangeId}
            options={ranges}
            icon={<CalendarIcon />}
            onChange={setRange}
          />
        )}
      </div>

      {d.stats.map((s, i) => (
        <div
          key={s.id}
          data-slot="kpi-board-slot"
          className={cn(
            "col-span-2 flex min-w-0 flex-col @max-[600px]/kbc:col-span-6 [&>*]:flex-1",
            riseClass,
          )}
          style={{ animationDelay: `${i * 60}ms` }}
        >
          <StatCard
            label={s.label}
            value={sum(s.values)}
            format={(n) => show(s.kind, n)}
            change={changeOf(sum(s.values), s.previous)}
            changeLabel={compareLabel}
            lowerIsBetter={s.lowerIsBetter}
            chart={
              <TrendChart
                variant="sparkline"
                axis="x"
                height={56}
                labels={s.labels}
                series={[{ label: s.label, values: s.values, color: SERIES_ACCENT }]}
                format={(n) => show(s.kind, n)}
                label={`${s.label}, by day`}
              />
            }
          />
        </div>
      ))}

      <div
        data-slot="kpi-board-overview"
        className={cn(
          "col-span-4 flex min-w-0 flex-col @max-[820px]/kbc:col-span-6 [&>*]:flex-1",
          riseClass,
        )}
        style={{ animationDelay: "180ms" }}
      >
        <StatCard
          label={d.overview.title}
          value={sum(ov.current)}
          format={showMoney}
          change={changeOf(sum(ov.current), sum(ov.previous))}
          changeLabel={compareLabel}
          action={
            segments && segments.length > 0 && segmentId ? (
              <Pick
                label="Segment"
                value={segmentId}
                options={segments}
                icon={<FilterIcon />}
                onChange={setSegment}
                className="max-w-[220px]"
              />
            ) : undefined
          }
          chart={
            <TrendChart
              variant="area"
              axis="x"
              height={190}
              labels={d.overview.labels}
              series={[
                { label: currentLabel, values: ov.current, color: SERIES_ACCENT },
                { label: previousLabel, values: ov.previous, color: SERIES_SOFT, previous: true },
              ]}
              format={showMoney}
              label={`${d.overview.title || "Overview"}, ${currentLabel} against ${previousLabel}`}
            />
          }
        />
      </div>

      <section
        data-slot="kpi-board-focus"
        className={cn(
          "col-span-2 flex min-w-0 flex-col rounded-lg bg-card p-4 shadow-card ring-1 ring-border/70 @max-[820px]/kbc:col-span-6 forced-colors:border forced-colors:border-[CanvasText]",
          riseClass,
        )}
        aria-label={d.focus.title}
        style={{ animationDelay: "240ms" }}
      >
        <header
          data-slot="kpi-board-focus-head"
          className="mb-4 flex min-w-0 items-center justify-between gap-3 @max-[600px]/kbc:flex-wrap"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              data-slot="kpi-board-focus-icon"
              className="grid size-8 flex-none place-items-center rounded-md bg-card text-muted-foreground shadow-xs ring-1 ring-border/70"
            >
              {icon ?? <BoxIcon />}
            </span>
            <span className="grid min-w-0 grid-cols-[minmax(0,1fr)] tabular-nums">
              <b
                className="max-w-full truncate text-[13px] font-medium text-foreground"
                title={d.focus.title}
              >
                {d.focus.title}
              </b>
              {d.focus.note && (
                <span
                  className="max-w-full truncate text-xs leading-4 text-muted-foreground"
                  title={d.focus.note}
                >
                  {d.focus.note}
                </span>
              )}
            </span>
          </div>
          {setup && (
            <button
              type="button"
              data-slot="kpi-board-setup"
              className="m-0 inline-flex h-7 min-w-0 max-w-[50%] flex-[0_1_auto] cursor-pointer items-center gap-1.5 rounded-md border-0 bg-card ps-2 pe-2.5 font-inherit text-[13px] font-medium whitespace-nowrap text-foreground shadow-xs ring-1 ring-border/70 transition-colors duration-[160ms] hover:bg-muted/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-9 motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText] [-webkit-tap-highlight-color:transparent]"
              onClick={setup.onClick}
            >
              <GearIcon />
              <span className="block min-w-0 truncate" title={setup.label}>
                {setup.label}
              </span>
            </button>
          )}
        </header>
        <div
          data-slot="kpi-board-label"
          className="truncate text-xs leading-4 text-muted-foreground"
          title={d.focus.metric}
        >
          {d.focus.metric}
        </div>
        <div
          data-slot="kpi-board-figure"
          className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 tabular-nums"
        >
          <b className="text-[20px] leading-7 font-medium tracking-[-0.2px] text-foreground">
            {whole(fShown)}
            {fUnit ? ` ${fUnit}` : ""}
          </b>
          {fIndex === null ? (
            fChange !== null && (
              <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 text-xs leading-4 whitespace-nowrap text-muted-foreground">
                <Change up={fChange >= 0} good={fChange >= 0}>
                  {percent(fChange, 0)}%
                </Change>{" "}
                <span className="min-w-0 truncate" title={compareLabel}>
                  {compareLabel}
                </span>
              </span>
            )
          ) : (
            <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 text-xs leading-4 whitespace-nowrap text-muted-foreground">
              {d.focus.labels[fIndex]}
            </span>
          )}
        </div>
        <span className="sr-only" role="status">
          {fIndex === null
            ? ""
            : `${d.focus.labels[fIndex] ?? ""}: ${whole(d.focus.values[fIndex])}${d.focus.unit ? ` ${unitFor(d.focus.values[fIndex])}` : ""}`}
        </span>
        <div
          data-slot="kpi-board-trend"
          className="mt-4 grid min-h-16 flex-1 grid-rows-[minmax(0,1fr)] [&>[data-slot=trend-chart]]:[--ui-trc-h:minmax(64px,1fr)]"
        >
          <TrendChart
            variant="sparkline"
            axis={false}
            tooltip={false}
            labels={d.focus.labels}
            series={[
              {
                label: d.focus.metric || d.focus.title,
                values: d.focus.values,
                color: SERIES_ACCENT,
              },
            ]}
            format={whole}
            index={fIndex}
            onIndexChange={setFocusIndex}
            label={`${d.focus.metric || d.focus.title}, by day`}
          />
        </div>
        <div
          data-slot="kpi-board-legend"
          className="mt-3 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-xs leading-4 whitespace-nowrap tabular-nums text-muted-foreground"
        >
          <span>{previousLabel}</span>
          <b className="me-2 text-xs font-medium text-muted-foreground" data-soft="">
            {whole(roll((x) => x.focus.previous))}
          </b>
          <span>{currentLabel}</span>
          <b className="me-2 text-xs font-medium text-foreground">{whole(fTotal)}</b>
        </div>
        {action && (
          <button
            type="button"
            data-slot="kpi-board-action"
            className="mt-4 h-8 min-w-0 cursor-pointer rounded-md border-0 bg-card px-3 font-inherit text-[13px] font-medium text-foreground shadow-xs ring-1 ring-border/70 transition-colors duration-[160ms] hover:bg-muted/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-[38px] motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText] [-webkit-tap-highlight-color:transparent]"
            onClick={action.onClick}
          >
            <span className="block min-w-0 truncate" title={action.label}>
              {action.label}
            </span>
          </button>
        )}
      </section>
    </div>
  );
}
