"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { TrendChart } from "../components/trend-chart";
import { StatCard } from "../components/stat-card";
import { cn } from "../lib/utils";

export type MetricKey = "revenue" | "orders" | "aov" | "refunds";
export type RangeKey = "7d" | "30d" | "90d";

export type MetricDashboardBlockProps = {
  title?: string;

  site?: string;

  defaultRange?: RangeKey;

  defaultMetric?: MetricKey;

  onExport?: (range: RangeKey, metric: MetricKey) => void;

  data?: MetricsDay[];

  products?: MetricsShare[];

  channels?: MetricsShare[];

  currency?: string;
  className?: string;
};

export type MetricsDay = { date: Date; revenue: number; orders: number; refunded: number };
export type MetricsShare = { name: string; share: number };

const RANGES: { key: RangeKey; label: string; days: number }[] = [
  { key: "7d", label: "Week", days: 7 },
  { key: "30d", label: "Month", days: 30 },
  { key: "90d", label: "Quarter", days: 90 },
];

type MetricMeta = {
  key: MetricKey;
  label: string;

  kind: "count" | "money" | "rate";

  zoom: boolean;
  goodWhen: "up" | "down";
};

const METRICS: MetricMeta[] = [
  { key: "revenue", label: "Revenue", kind: "money", zoom: false, goodWhen: "up" },
  { key: "orders", label: "Orders", kind: "count", zoom: false, goodWhen: "up" },
  { key: "aov", label: "Avg. order", kind: "money", zoom: true, goodWhen: "up" },
  { key: "refunds", label: "Refund rate", kind: "rate", zoom: true, goodWhen: "down" },
];

const PRODUCTS: MetricsShare[] = [
  { name: "Linen overshirt", share: 0.22 },
  { name: "Everyday tote", share: 0.16 },
  { name: "Merino crew", share: 0.13 },
  { name: "Canvas sneaker", share: 0.09 },
  { name: "Wool beanie", share: 0.06 },
];
const CHANNELS: MetricsShare[] = [
  { name: "Online store", share: 0.46 },
  { name: "Instagram", share: 0.21 },
  { name: "Marketplace", share: 0.14 },
  { name: "Wholesale", share: 0.11 },
  { name: "Pop-up", share: 0.05 },
];

type Day = MetricsDay;

function sampleDays(): Day[] {
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  return Array.from({ length: 180 }, (_, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (179 - i));
    const trend = 92 + i * 0.32;

    const week = [1.22, 0.82, 0.86, 0.9, 0.96, 1.1, 1.3][date.getDay()];
    const orders = Math.round(trend * week * (0.88 + rand() * 0.24));
    const aov = 61 + i * 0.03 + (rand() - 0.5) * 8;
    const revenue = Math.round(orders * aov);
    const refunded = Math.round(orders * (0.026 - i * 0.00003 + (rand() - 0.5) * 0.012));
    return { date, revenue, orders, refunded };
  });
}

type Point = { label: string; tip: string; value: number; previous: number | null };

const fin = (n: number) => (Number.isFinite(n) ? n : 0);

function aggregate(days: Day[], key: MetricKey) {
  const revenue = days.reduce((s, d) => s + fin(d.revenue), 0);
  const orders = days.reduce((a, d) => a + fin(d.orders), 0);
  const refunded = days.reduce((a, d) => a + fin(d.refunded), 0);
  if (key === "revenue") return revenue;
  if (key === "orders") return orders;
  if (key === "aov") return orders ? revenue / orders : 0;
  return orders ? (refunded / orders) * 100 : 0;
}

const dayLabel = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
const longDay = (d: Date) =>
  d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

function seriesFor(all: Day[], days: number, key: MetricKey): Point[] {
  const current = all.slice(-days);
  const previous = all.slice(-days * 2, -days);
  const bucket = days > 31 ? 7 : 1;
  const out: Point[] = [];
  for (let i = 0; i < current.length; i += bucket) {
    const cur = current.slice(i, i + bucket);
    const prev = previous.slice(i, i + bucket);
    const date = cur[0].date;
    out.push({
      label: dayLabel(date),
      tip: bucket > 1 ? `Week of ${dayLabel(date)}` : longDay(date),
      value: aggregate(cur, key),
      previous: prev.length ? aggregate(prev, key) : null,
    });
  }
  return out;
}

const formats = new Map<
  string,
  Record<
    "money" | "cents" | "count" | "tick" | "moneyTick" | "short" | "moneyShort",
    Intl.NumberFormat
  >
>();
function formatsFor(currency: string) {
  let f = formats.get(currency);
  if (!f) {
    const money = (o: Intl.NumberFormatOptions) => {
      try {
        return new Intl.NumberFormat("en-US", { style: "currency", currency, ...o });
      } catch {
        return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", ...o });
      }
    };
    f = {
      money: money({ maximumFractionDigits: 0, minimumFractionDigits: 0 }),
      cents: money({ minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      count: new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }),
      tick: new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }),
      moneyTick: money({ notation: "compact", maximumFractionDigits: 1, minimumFractionDigits: 0 }),
      short: new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }),
      moneyShort: money({
        notation: "compact",
        maximumFractionDigits: 2,
        minimumFractionDigits: 0,
      }),
    };
    formats.set(currency, f);
  }
  return f;
}

const fmt = (key: MetricKey, n: number, currency = "USD") => {
  if (!Number.isFinite(n)) return "—";
  const f = formatsFor(currency);
  return key === "refunds"
    ? `${n.toFixed(1)}%`
    : key === "aov"
      ? f.cents.format(n)
      : key === "revenue"
        ? f.money.format(Math.round(n))
        : f.count.format(Math.round(n));
};

const isBig = (key: MetricKey, n: number) => key !== "refunds" && Math.abs(n) >= 1e6;
const short = (key: MetricKey, n: number, currency = "USD") => {
  const f = formatsFor(currency);
  return key === "orders" ? f.short.format(n) : f.moneyShort.format(n);
};

const oneDecimal = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function moveChoice<T extends string>(
  e: KeyboardEvent<HTMLElement>,
  keys: readonly T[],
  current: T,
  set: (key: T) => void,
) {
  const i = keys.indexOf(current);
  const n = keys.length;
  const next =
    e.key === "ArrowRight" || e.key === "ArrowDown"
      ? (i + 1) % n
      : e.key === "ArrowLeft" || e.key === "ArrowUp"
        ? (i - 1 + n) % n
        : e.key === "Home"
          ? 0
          : e.key === "End"
            ? n - 1
            : -1;
  if (next < 0) return;
  e.preventDefault();
  set(keys[next]);
  e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"], [role="tab"]')[next]?.focus();
}

const tickLabel = (key: MetricKey, n: number, currency = "USD") => {
  const f = formatsFor(currency);
  const v = Math.abs(n) < 10 ? Math.round(n * 10) / 10 : Math.round(n);
  if (key === "refunds") return `${f.tick.format(v)}%`;
  return key === "revenue" || key === "aov" ? f.moneyTick.format(v) : f.tick.format(v);
};

function useCountUp(target: number, ms = 600) {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      from.current = target;
      setValue(target);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = a + (target - a) * eased;
      from.current = v;
      setValue(v);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return value;
}

const segButtonClass =
  "relative m-0 grid h-6 cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 font-inherit text-[13px] leading-5 font-medium text-muted-foreground transition-colors duration-200 hover:text-foreground/85 aria-checked:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-8 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]";

export function MetricDashboardBlock({
  title = "Sales",
  site = "Northwind Store",
  defaultRange = "30d",
  defaultMetric = "revenue",
  onExport,
  data,
  products = PRODUCTS,
  channels = CHANNELS,
  currency = "USD",
  className,
}: MetricDashboardBlockProps) {
  const uid = "ui-mdc" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const sample = useMemo(sampleDays, []);
  const all = data ?? sample;
  const [range, setRange] = useState<RangeKey>(defaultRange);
  const [metric, setMetric] = useState<MetricKey>(defaultMetric);
  const [compare, setCompare] = useState(false);
  const [chart, setChart] = useState<"line" | "bars">("line");
  const [exported, setExported] = useState(false);

  const days = RANGES.find((r) => r.key === range)!.days;
  const current = all.slice(-days);
  const previous = all.slice(-days * 2, -days);
  const points = useMemo(() => seriesFor(all, days, metric), [all, days, metric]);
  const meta = METRICS.find((m) => m.key === metric)!;
  const revenueTotal = aggregate(current, "revenue");

  const comparable = previous.length > 0 && previous.length === current.length;

  const labels = useMemo(() => points.map((p) => p.label), [points]);
  const tips = useMemo(() => points.map((p) => p.tip), [points]);

  const series = useMemo(
    () => [
      ...(compare
        ? [{ label: "Previous period", values: points.map((p) => p.previous), previous: true }]
        : []),
      { label: meta.label, values: points.map((p) => p.value), color: "var(--info)" },
    ],
    [points, compare, meta.label],
  );

  const rangeIndex = RANGES.findIndex((r) => r.key === range);

  return (
    <div
      data-slot="metrics-dashboard"
      className={cn(
        "@container/mdc box-border grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-3 font-sans text-[13px] leading-5 font-normal text-start text-muted-foreground antialiased @max-[640px]/mdc:gap-2",
        className,
      )}
    >
      <div
        data-slot="metrics-dashboard-bar"
        className="flex min-w-0 items-center justify-between gap-3 @max-[460px]/mdc:flex-wrap"
      >
        <div data-slot="metrics-dashboard-heading" className="flex min-w-0 flex-col">
          <span
            className="truncate text-[15px] leading-6 font-medium text-foreground"
            title={title}
          >
            {title}
          </span>
          <span
            className="truncate text-xs leading-4 text-muted-foreground"
            title={site ? `${site} · Last ${days} days` : undefined}
          >
            {site ? `${site} · ` : ""}Last {days} days
          </span>
        </div>
        <div
          data-slot="metrics-dashboard-actions"
          className="flex flex-none items-center gap-2 @max-[460px]/mdc:w-full"
        >
          <div
            data-slot="metrics-dashboard-range"
            className="relative grid grid-cols-[repeat(3,64px)] rounded-md bg-muted p-0.5 @max-[460px]/mdc:flex-1 @max-[460px]/mdc:grid-cols-[repeat(3,minmax(0,1fr))]"
            role="radiogroup"
            aria-label="Period"
            onKeyDown={(e) =>
              moveChoice(
                e,
                RANGES.map((r) => r.key),
                range,
                setRange,
              )
            }
          >
            <span
              className="absolute inset-y-0.5 start-0.5 w-16 rounded-sm bg-card shadow-xs ring-1 ring-border/60 [transform:translateX(calc(var(--thumb-i)*100%))] transition-transform duration-[380ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] [&:dir(rtl)]:[transform:translateX(calc(var(--thumb-i)*-100%))] @max-[460px]/mdc:w-[calc((100%-4px)/3)] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
              aria-hidden="true"
              style={{ "--thumb-i": rangeIndex } as CSSProperties}
            />
            {RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                role="radio"
                aria-checked={range === r.key}
                tabIndex={range === r.key ? 0 : -1}
                className={segButtonClass}
                onClick={() => setRange(r.key)}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            data-slot="metrics-dashboard-export"
            className="m-0 inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border-0 bg-card ps-2 pe-2.5 font-inherit text-[13px] leading-5 font-medium whitespace-nowrap text-foreground shadow-xs ring-1 ring-border/70 transition-colors duration-[160ms] hover:bg-muted/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-9 [@media(pointer:coarse)]:ps-2.5 [@media(pointer:coarse)]:pe-3 motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText] [-webkit-tap-highlight-color:transparent]"
            onClick={() => {
              onExport?.(range, metric);
              setExported(true);
              window.setTimeout(() => setExported(false), 1600);
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="block flex-none fill-none stroke-muted-foreground [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.5]"
            >
              {exported ? (
                <path d="M5 13.5 9.5 18 19 6.5" />
              ) : (
                <path d="M12 14.5V3.5m0 11c-.7 0-2.03-1.94-2.5-2.5M12 14.5c.7 0 2.03-1.94 2.5-2.5M20.5 16.5c0 2.48-.52 3-3 3h-11c-2.48 0-3-.52-3-3" />
              )}
            </svg>
            <span className="min-w-[58px]" aria-live="polite">
              {exported ? "Exported" : "Export"}
            </span>
          </button>
        </div>
      </div>

      <div
        data-slot="metrics-dashboard-kpis"
        className="grid grid-cols-4 gap-3 @max-[640px]/mdc:grid-cols-2 @max-[640px]/mdc:gap-2"
        role="tablist"
        aria-label="Metric"
        onKeyDown={(e) =>
          moveChoice(
            e,
            METRICS.map((m) => m.key),
            metric,
            setMetric,
          )
        }
      >
        {METRICS.map((m) => {
          const value = aggregate(current, m.key);
          const before = comparable ? aggregate(previous, m.key) : null;
          const rate = m.kind === "rate";

          const change =
            before === null || (!rate && before === 0)
              ? undefined
              : rate
                ? value - before
                : ((value - before) / before) * 100;

          const big = isBig(m.key, value);
          const selected = metric === m.key;
          return (
            <StatCard
              key={m.key}
              label={m.label}
              value={value}
              format={(n) => (big ? short(m.key, n, currency) : fmt(m.key, n, currency))}
              change={change}
              changeFormat={rate ? (n) => `${oneDecimal.format(n)} pts` : undefined}
              lowerIsBetter={m.goodWhen === "down"}
              selected={selected}
              onClick={() => setMetric(m.key)}
              hitProps={{
                role: "tab",
                id: `${uid}-tab-${m.key}`,
                "aria-selected": selected,
                "aria-controls": `${uid}-chart`,
                tabIndex: selected ? 0 : -1,
              }}
            />
          );
        })}
      </div>

      <div
        data-slot="metrics-dashboard-card"
        className="min-w-0 rounded-xl bg-card shadow-card ring-1 ring-border/70 forced-colors:border forced-colors:border-[CanvasText]"
      >
        <div
          data-slot="metrics-dashboard-chart"
          className="p-4 @max-[460px]/mdc:p-3"
          id={`${uid}-chart`}
          role="tabpanel"
          aria-labelledby={`${uid}-tab-${metric}`}
        >
          <div
            data-slot="metrics-dashboard-chart-head"
            className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 @max-[460px]/mdc:mb-4"
          >
            <span
              data-slot="metrics-dashboard-legend"
              className="inline-flex min-w-0 items-center gap-2 text-[13px] leading-5 font-medium whitespace-nowrap text-foreground"
            >
              <i
                className="size-2 flex-none rounded-full border-[1.5px] border-info"
                aria-hidden="true"
              />
              {meta.label}
            </span>
            <div
              data-slot="metrics-dashboard-chart-tools"
              className="flex items-center gap-4 @max-[460px]/mdc:gap-3"
            >
              <div
                data-slot="metrics-dashboard-kind"
                className="relative grid grid-cols-[28px_28px] rounded-md bg-muted p-0.5 [@media(pointer:coarse)]:grid-cols-[32px_32px]"
                role="radiogroup"
                aria-label="Chart type"
                onKeyDown={(e) => moveChoice(e, ["line", "bars"] as const, chart, setChart)}
              >
                <span
                  className="absolute inset-y-0.5 start-0.5 w-7 rounded-sm bg-card shadow-xs ring-1 ring-border/60 [transform:translateX(calc(var(--thumb-i)*100%))] transition-transform duration-[380ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] [&:dir(rtl)]:[transform:translateX(calc(var(--thumb-i)*-100%))] [@media(pointer:coarse)]:w-8 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
                  aria-hidden="true"
                  style={{ "--thumb-i": chart === "bars" ? 1 : 0 } as CSSProperties}
                />
                <button
                  type="button"
                  role="radio"
                  aria-checked={chart === "line"}
                  tabIndex={chart === "line" ? 0 : -1}
                  aria-label="Line chart"
                  className={segButtonClass}
                  onClick={() => setChart("line")}
                >
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className="block size-4 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.5]"
                  >
                    <path d="M3.5 16.5 9 11l4 3.5 7.5-8" />
                    <circle cx="9" cy="11" r="1.6" className="fill-card" />
                    <circle cx="13" cy="14.5" r="1.6" className="fill-card" />
                  </svg>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={chart === "bars"}
                  tabIndex={chart === "bars" ? 0 : -1}
                  aria-label="Bar chart"
                  className={segButtonClass}
                  onClick={() => setChart("bars")}
                >
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className="block size-4 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.5]"
                  >
                    <path d="M5.5 19.5v-6M10 19.5V8M14.5 19.5v-9M19 19.5V5" />
                  </svg>
                </button>
              </div>
              <label
                data-slot="metrics-dashboard-compare"
                className="relative inline-flex min-h-7 cursor-pointer items-center gap-2 text-[13px] leading-5 whitespace-nowrap text-muted-foreground select-none [@media(pointer:coarse)]:min-h-9"
              >
                <input
                  type="checkbox"
                  role="switch"
                  className="peer pointer-events-none absolute opacity-0"
                  checked={compare}
                  onChange={(e) => setCompare(e.target.checked)}
                />
                <span
                  data-slot="metrics-dashboard-switch"
                  className="relative h-4 w-7 flex-none rounded-full bg-foreground/12 transition-colors duration-200 peer-checked:bg-info peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring after:absolute after:top-0.5 after:start-0.5 after:size-3 after:rounded-full after:bg-white after:shadow-[0_0_0_0.5px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.16)] after:transition-transform after:duration-300 after:ease-[cubic-bezier(0.32,0.72,0.24,1)] after:content-[''] peer-checked:after:translate-x-3 [&:dir(rtl)]:peer-checked:after:-translate-x-3 dark:bg-foreground/18 [@media(pointer:coarse)]:h-5 [@media(pointer:coarse)]:w-9 [@media(pointer:coarse)]:after:size-4 [@media(pointer:coarse)]:peer-checked:after:translate-x-4 [@media(pointer:coarse)]:[&:dir(rtl)]:peer-checked:after:-translate-x-4 motion-reduce:transition-none motion-reduce:after:transition-none forced-colors:border forced-colors:border-[CanvasText]"
                  aria-hidden="true"
                />
                <span className="@max-[640px]/mdc:hidden">Compare to previous period</span>
                <span className="hidden @max-[640px]/mdc:inline">Compare</span>
              </label>
            </div>
          </div>

          <TrendChart
            className="[--ui-trc-h:200px] @max-[460px]/mdc:[--ui-trc-h:168px]"
            variant={chart === "bars" ? "bar" : "area"}
            labels={labels}
            tooltipLabels={tips}
            series={series}
            format={(n) => fmt(metric, n, currency)}
            axisFormat={(n) => tickLabel(metric, n, currency)}
            zero={!meta.zoom}
            label={`${meta.label} over the last ${days} days`}
            emptyText="No data for this period"
          />
        </div>
      </div>

      <div
        data-slot="metrics-dashboard-lists"
        className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3 @max-[640px]/mdc:grid-cols-[minmax(0,1fr)] @max-[640px]/mdc:gap-2"
      >
        <List
          title="Top products"
          rows={products}
          total={revenueTotal}
          currency={currency}
          empty="No products yet"
        />
        <List
          title="Channels"
          rows={channels}
          total={revenueTotal}
          currency={currency}
          empty="No channels yet"
        />
      </div>
    </div>
  );
}

function List({
  title,
  rows,
  total,
  currency,
  empty,
}: {
  title: string;
  rows: MetricsShare[];
  total: number;
  currency: string;
  empty: string;
}) {
  const top = Math.max(0, ...rows.map((r) => fin(r.share)));
  return (
    <div
      data-slot="metrics-dashboard-list"
      className="min-w-0 rounded-xl bg-card px-3 pt-4 pb-3 shadow-card ring-1 ring-border/70 forced-colors:border forced-colors:border-[CanvasText]"
    >
      <div
        data-slot="metrics-dashboard-list-head"
        className="flex justify-between gap-3 px-2 pb-2 text-[13px] leading-5 font-medium text-foreground"
      >
        <span className="min-w-0 truncate">{title}</span>
        <span className="flex-none text-[10px] leading-5 tracking-[0.5px] uppercase text-muted-foreground">
          Revenue
        </span>
      </div>
      {rows.length === 0 ? (
        <p className="m-0 px-2 pt-1.5 pb-2 text-[13px] text-muted-foreground">{empty}</p>
      ) : (
        <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-1 p-0">
          {rows.map(({ name, share }, i) => (
            <ListRow
              key={`${i}-${name}`}
              name={name}
              value={total * fin(share)}
              width={top > 0 ? Math.min(100, Math.max(0, (fin(share) / top) * 100)) : 0}
              currency={currency}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function ListRow({
  name,
  value,
  width,
  currency,
}: {
  name: string;
  value: number;
  width: number;
  currency: string;
}) {
  const shown = useCountUp(value);
  return (
    <li
      data-slot="metrics-dashboard-row"
      className="relative flex min-h-8 items-center justify-between gap-3 px-2 py-1.5 text-[13px] leading-5 [@media(pointer:coarse)]:min-h-9 [@media(pointer:coarse)]:py-2"
    >
      <span
        className="absolute inset-y-0 start-0 rounded-sm bg-info/[0.08] transition-[width] duration-[600ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] dark:bg-info/[0.12] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
        style={{ width: `${width}%` }}
        aria-hidden="true"
      />
      <span
        className="relative line-clamp-2 min-w-0 [overflow-wrap:anywhere] text-foreground"
        title={name}
      >
        {name}
      </span>
      <span className="relative flex-none tabular-nums text-muted-foreground">
        {fmt("revenue", shown, currency)}
      </span>
    </li>
  );
}
