"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { useSmoothHeight } from "../internal/use-smooth-height";

export type Dimension = {
  key: string;
  label: string;
  values: string[];
  colors?: Record<string, string>;
  icons?: Record<string, ReactNode>;
};

export type Measure = {
  key: string;
  label: string;
  unit: string;
  field?: string;
};

export type BreakdownRecord = Record<string, string | number>;

export type BreakdownChartProps = {
  records: BreakdownRecord[];
  dimensions: Dimension[];
  measures: Measure[];
  title?: string;
  defaultMeasure?: string;
  defaultSlice?: string;
  defaultSegment?: string;
  className?: string;
};

const palette = [
  "var(--chart-2)",
  "var(--chart-5)",
  "var(--info)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-1)",
  "var(--ui-teal)",
];

function niceMax(max: number) {
  if (max <= 0) return 5;
  const raw = max / 5;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * pow >= raw)! * pow;
  return step * 5;
}

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const fmt = (n: number) => (n > 0 && n < 0.05 ? "<0.1" : whole.format(n));
const fmtTick = (n: number) => compact.format(n);
const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export function BreakdownChart({
  records,
  dimensions,
  measures,
  title = "Workload",
  defaultMeasure,
  defaultSlice,
  defaultSegment,
  className,
}: BreakdownChartProps) {
  const [measureKey, setMeasure] = useState(defaultMeasure ?? measures[0]?.key ?? "");
  const [sliceKey, setSlice] = useState(defaultSlice ?? dimensions[0]?.key ?? "");
  const [segmentKey, setSegment] = useState(defaultSegment ?? dimensions[1]?.key ?? "none");
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [hover, setHover] = useState<string | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const morphRef = useSmoothHeight(tableRef);
  const plotRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);

  const measure = measures.find((m) => m.key === measureKey) ?? measures[0];
  const slice = dimensions.find((d) => d.key === sliceKey) ?? dimensions[0];
  const segment =
    segmentKey === "none"
      ? null
      : (dimensions.find((d) => d.key === segmentKey && d.key !== slice?.key) ?? null);
  const segValues = segment ? segment.values : ["All"];
  const color = (v: string, i: number) =>
    segment?.colors?.[v] ?? (segment ? palette[i % palette.length] : palette[0]);

  useEffect(() => setHidden(new Set()), [segmentKey]);

  const table = useMemo(() => {
    if (!slice || !measure) return [];
    const rows = slice.values.map((sv) => {
      const cells: Record<string, number> = {};
      for (const seg of segValues) cells[seg] = 0;
      for (const r of records) {
        if (String(r[slice.key]) !== sv) continue;
        const seg = segment ? String(r[segment.key]) : "All";
        if (!(seg in cells)) continue;
        cells[seg] += measure.field ? num(r[measure.field]) : 1;
      }
      const total = segValues.reduce((sum, seg) => sum + (hidden.has(seg) ? 0 : cells[seg]), 0);
      return { value: sv, cells, total };
    });
    return rows;
  }, [records, slice, segment, segValues, measure, hidden]);

  const grand = table.reduce((s, r) => s + r.total, 0);
  const max = niceMax(Math.max(0, ...table.map((r) => r.total)));
  const ticks = [5, 4, 3, 2, 1, 0].map((i) => (max / 5) * i);
  const hovered = table.find((r) => r.value === hover) ?? null;
  const hoverIndex = hovered ? table.indexOf(hovered) : -1;

  useLayoutEffect(() => {
    const plot = plotRef.current;
    const tip = tipRef.current;
    if (!plot || hoverIndex < 0) return;
    const card = plot.closest("section")!.getBoundingClientRect();
    const box = plot.getBoundingClientRect();
    const at = ((hoverIndex + 0.5) / table.length) * box.width;
    if (tip) {
      const w = tip.offsetWidth;
      const x = (hoverIndex + 0.5) / table.length > 0.5 ? at - 18 - w : at + 18;
      tip.style.left = `${Math.max(card.left - box.left + 4, Math.min(x, card.right - box.left - 4 - w))}px`;
    }
    const pill = plot.parentElement?.querySelector<HTMLElement>(
      '[data-slot="breakdown-chart-xlabel"][data-active] [data-slot="breakdown-chart-pill"]',
    );
    if (pill) {
      const half = pill.offsetWidth / 2;
      const center = box.left + at;
      const shift = Math.max(
        card.left + 4 + half - center,
        Math.min(0, card.right - 4 - half - center),
      );
      pill.style.marginLeft = `${shift}px`;
    }
  });

  const toggle = (seg: string) =>
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(seg)) next.delete(seg);
      else if (next.size < segValues.length - 1) next.add(seg);
      return next;
    });

  const dimensionOptions = dimensions.map((d) => ({ value: d.key, label: d.label }));

  if (!measure || !slice) return null;

  return (
    <section
      data-slot="breakdown-chart"
      className={cn(
        "@container relative box-border w-full max-w-[560px] rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-foreground tabular-nums antialiased shadow-xs forced-colors:border-[CanvasText]",
        className,
      )}
      aria-label={title}
    >
      <header
        data-slot="breakdown-chart-head"
        className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-4 pt-3.5 @max-[420px]:px-3 @max-[420px]:pt-3"
      >
        <span
          data-slot="breakdown-chart-title"
          className="min-w-[min(120px,100%)] flex-1 truncate text-[15px] leading-6 font-medium text-foreground"
          dir="auto"
          title={title}
        >
          {title}
        </span>
        <span
          data-slot="breakdown-chart-total"
          className="max-w-full flex-none text-xs leading-4 text-muted-foreground [&_strong]:text-[15px] [&_strong]:leading-6 [&_strong]:font-medium [&_strong]:whitespace-nowrap [&_strong]:text-foreground"
        >
          <strong>{fmt(grand)}</strong> {measure.unit}
        </span>
      </header>

      <div
        data-slot="breakdown-chart-controls"
        className="grid grid-cols-3 gap-2 px-4 pt-3 @max-[420px]:gap-1.5 @max-[420px]:px-3 @max-[420px]:pt-2.5"
      >
        <Select
          label="Measure"
          value={measure.key}
          onChange={setMeasure}
          options={measures.map((m) => ({ value: m.key, label: m.label }))}
        />
        <Select
          label="Slice"
          value={slice.key}
          onChange={(v) => {
            setSlice(v);
            if (v === segmentKey) setSegment("none");
          }}
          options={dimensionOptions}
        />
        <Select
          label="Segment"
          value={segment?.key ?? "none"}
          onChange={setSegment}
          options={[
            { value: "none", label: "None" },
            ...dimensionOptions.filter((o) => o.value !== sliceKey),
          ]}
        />
      </div>

      <div
        data-slot="breakdown-chart-chart"
        className="px-4 pt-5 pb-2.5 @max-[420px]:px-3 @max-[420px]:pt-[18px] @max-[420px]:pb-2"
        onPointerLeave={() => setHover(null)}
      >
        <div
          data-slot="breakdown-chart-plot"
          className="relative me-7 h-[196px] @max-[420px]:h-[168px]"
          ref={plotRef}
        >
          {ticks.map((t) => (
            <span
              key={t}
              data-slot="breakdown-chart-grid"
              className="absolute inset-x-0 h-0 border-t-[0.5px] border-border/80 data-[zero]:border-foreground/15 forced-colors:border-[GrayText] forced-colors:data-[zero]:border-[CanvasText]"
              style={{ bottom: `${(t / max) * 100}%` }}
              data-zero={t === 0 || undefined}
            >
              <span
                data-slot="breakdown-chart-tick"
                className="absolute -end-7 -top-2 w-6 text-end text-[11px] leading-4 text-muted-foreground"
              >
                {fmtTick(t)}
              </span>
            </span>
          ))}
          <div
            data-slot="breakdown-chart-bars"
            className="absolute inset-0 grid gap-1"
            style={{ gridTemplateColumns: `repeat(${table.length}, minmax(0, 1fr))` }}
          >
            {table.map((row, ri) => (
              <button
                key={ri}
                type="button"
                data-slot="breakdown-chart-col"
                className="group/col relative m-0 flex h-full cursor-pointer items-end justify-center border-0 bg-transparent p-0 transition-opacity duration-200 ease-in-out focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring data-[dim]:opacity-35 motion-reduce:transition-none"
                data-dim={(hover && hover !== row.value) || undefined}
                data-active={hover === row.value || undefined}
                aria-label={`${row.value}: ${fmt(row.total)} ${measure.unit}`}
                onPointerEnter={() => setHover(row.value)}
                onFocus={() => setHover(row.value)}
                onBlur={() => setHover(null)}
              >
                <span
                  data-slot="breakdown-chart-rest"
                  className="absolute top-0 left-1/2 w-[min(12px,100%)] -translate-x-1/2 rounded-t-[3px] bg-foreground/[0.04] opacity-0 [transition:opacity_180ms_ease,bottom_520ms_cubic-bezier(0.22,1,0.36,1)] group-data-[active]/col:opacity-100 motion-reduce:transition-none @max-[420px]:w-[min(10px,100%)] dark:bg-foreground/[0.06] forced-colors:border forced-colors:border-[GrayText]"
                  style={{ bottom: `${(Math.max(0, row.total) / max) * 100}%` }}
                />
                <span
                  data-slot="breakdown-chart-bar"
                  className="relative flex min-h-0 w-[min(12px,100%)] flex-col-reverse gap-px overflow-hidden rounded-t-[3px] transition-[height] duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none @max-[420px]:w-[min(10px,100%)]"
                  style={{ height: `${(Math.max(0, row.total) / max) * 100}%` }}
                >
                  {segValues.map((seg, i) =>
                    hidden.has(seg) || !(row.cells[seg] > 0) ? null : (
                      <span
                        key={i}
                        data-slot="breakdown-chart-seg"
                        className="min-h-0.5 basis-0 [transition:flex-grow_520ms_cubic-bezier(0.22,1,0.36,1),background-color_300ms_ease] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
                        style={{ flexGrow: row.cells[seg], background: color(seg, i) }}
                      />
                    ),
                  )}
                </span>
              </button>
            ))}
          </div>

          {hovered && (
            <div
              ref={tipRef}
              data-slot="breakdown-chart-tooltip"
              className="pointer-events-none absolute top-0 z-4 min-w-[152px] max-w-[min(260px,100%)] rounded-lg border border-border/70 bg-popover px-2.5 pt-1.5 pb-2 shadow-float transition-[left] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:animate-[fade-in_160ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none forced-colors:border-[CanvasText]"
              role="status"
              data-side={(hoverIndex + 0.5) / table.length > 0.5 ? "left" : "right"}
            >
              <p
                data-slot="breakdown-chart-tip-head"
                className="m-0 flex items-center justify-between gap-4 text-[13px] leading-5 font-medium text-popover-foreground [&_strong]:flex-none [&_strong]:font-medium"
              >
                <span
                  data-slot="breakdown-chart-tip-label"
                  className="inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap [&>span]:min-w-0 [&>span]:truncate [&_svg]:block [&_svg]:flex-none"
                >
                  {slice.icons?.[hovered.value]}
                  <span dir="auto">{hovered.value}</span>
                </span>
                <strong>{fmt(hovered.total)}</strong>
              </p>
              {segment && (
                <ul className="mt-1 mb-0 grid list-none grid-cols-[minmax(0,1fr)] gap-0 border-t-[0.5px] border-border/80 px-0 pt-1">
                  {segValues
                    .map((seg, i) => ({ seg, i, v: hovered.cells[seg] }))
                    .filter((x) => x.v && !hidden.has(x.seg))
                    .sort((a, b) => b.v - a.v)
                    .map((x) => (
                      <li
                        key={x.i}
                        className="flex items-center gap-2 text-xs leading-5 text-muted-foreground"
                      >
                        <span
                          data-slot="breakdown-chart-swatch"
                          className="size-2 flex-none rounded-[2px] forced-colors:border forced-colors:border-[CanvasText]"
                          style={{ background: color(x.seg, x.i) }}
                        />
                        <span
                          data-slot="breakdown-chart-tip-seg"
                          className="min-w-0 flex-1 truncate"
                          dir="auto"
                        >
                          {x.seg}
                        </span>
                        <span
                          data-slot="breakdown-chart-tip-num"
                          className="flex-none text-popover-foreground"
                        >
                          {fmt(x.v)}
                        </span>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          )}
        </div>
        <div
          data-slot="breakdown-chart-xaxis"
          className="mt-2 me-7 grid gap-1"
          style={{ gridTemplateColumns: `repeat(${table.length}, minmax(0, 1fr))` }}
        >
          {table.map((row, ri) => (
            <span
              key={ri}
              data-slot="breakdown-chart-xlabel"
              className="relative grid h-6 min-w-0 place-items-center overflow-visible text-muted-foreground [&_svg]:block [&_svg]:flex-none"
              data-active={hover === row.value || undefined}
              title={row.value}
            >
              {hover === row.value ? (
                <span
                  data-slot="breakdown-chart-pill"
                  className="absolute top-1/2 left-1/2 z-2 inline-flex h-6 max-w-[min(220px,80cqw)] -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-sm border border-border/70 bg-popover ps-1.5 pe-2 text-xs leading-4 font-medium whitespace-nowrap text-popover-foreground shadow-xs motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both forced-colors:border-[CanvasText] [&>span]:min-w-0 [&>span]:truncate [&_svg]:block [&_svg]:flex-none"
                >
                  {slice.icons?.[row.value]}
                  <span dir="auto">{row.value}</span>
                </span>
              ) : (
                (slice.icons?.[row.value] ?? (
                  <span
                    data-slot="breakdown-chart-xtext"
                    className="max-w-full truncate text-[11px] leading-4 text-muted-foreground"
                    dir="auto"
                  >
                    {row.value}
                  </span>
                ))
              )}
            </span>
          ))}
        </div>
      </div>

      <div
        data-slot="breakdown-chart-morph"
        className="overflow-hidden data-[smooth]:transition-[height] data-[smooth]:duration-[380ms] data-[smooth]:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:data-[smooth]:transition-none"
        ref={morphRef}
      >
        <div
          data-slot="breakdown-chart-table-wrap"
          role="region"
          aria-label={`${title} data table`}
          tabIndex={0}
          className="overflow-x-auto border-t-[0.5px] border-border/80 [scrollbar-width:thin] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          ref={tableRef}
        >
          <table
            data-slot="breakdown-chart-table"
            className="w-full border-collapse text-[13px] leading-5"
          >
            <thead>
              <tr>
                <th
                  scope="col"
                  className="h-8 border-t-0 bg-card px-2.5 text-start text-[10px] leading-4 font-medium tracking-[0.5px] whitespace-nowrap text-muted-foreground uppercase first:ps-4 last:pe-4 @max-[420px]:first:ps-3 @max-[420px]:last:pe-3"
                >
                  {slice.label}
                </th>
                <th
                  scope="col"
                  data-num
                  className="h-8 border-t-0 bg-card px-2.5 text-end text-[10px] leading-4 font-medium tracking-[0.5px] whitespace-nowrap text-muted-foreground uppercase first:ps-4 last:pe-4 @max-[420px]:first:ps-3 @max-[420px]:last:pe-3"
                >
                  {measure.label}
                </th>
                {segment &&
                  segValues.map((seg, i) => (
                    <th
                      key={i}
                      scope="col"
                      data-num
                      data-hidden={hidden.has(seg) || undefined}
                      className="h-8 border-t-0 bg-card px-2.5 text-end text-[10px] leading-4 font-medium tracking-[0.5px] whitespace-nowrap text-muted-foreground uppercase first:ps-4 last:pe-4 data-[hidden]:opacity-35 @max-[420px]:first:ps-3 @max-[420px]:last:pe-3"
                    >
                      <span
                        data-slot="breakdown-chart-th-seg"
                        className="inline-flex max-w-[160px] items-center gap-1.5 [&>span:last-child]:min-w-0 [&>span:last-child]:truncate"
                        title={seg}
                      >
                        <span
                          data-slot="breakdown-chart-swatch"
                          className="size-2 flex-none rounded-[2px] forced-colors:border forced-colors:border-[CanvasText]"
                          style={{ background: color(seg, i) }}
                        />
                        <span dir="auto">{seg}</span>
                      </span>
                    </th>
                  ))}
              </tr>
            </thead>
            <tbody>
              {table.map((row, ri) => (
                <tr
                  key={ri}
                  className="group/row"
                  data-active={hover === row.value || undefined}
                  onPointerEnter={() => setHover(row.value)}
                  onPointerLeave={() => setHover(null)}
                >
                  <th
                    scope="row"
                    className="sticky start-0 z-1 h-9 border-t-[0.5px] border-border/80 bg-card px-2.5 text-start font-normal whitespace-nowrap text-foreground first:ps-4 last:pe-4 group-data-[active]/row:bg-[color-mix(in_srgb,var(--muted)_55%,var(--card))] @max-[420px]:first:ps-3 @max-[420px]:last:pe-3"
                  >
                    <span
                      data-slot="breakdown-chart-row-label"
                      className="inline-flex max-w-[220px] items-center gap-2 [&>span]:min-w-0 [&>span]:truncate [&_svg]:block [&_svg]:flex-none [&_svg]:text-muted-foreground"
                      title={row.value}
                    >
                      {slice.icons?.[row.value]}
                      <span dir="auto">{row.value}</span>
                    </span>
                  </th>
                  <td
                    data-num
                    data-total
                    className="h-9 border-t-[0.5px] border-border/80 bg-card px-2.5 text-end whitespace-nowrap text-foreground first:ps-4 last:pe-4 group-data-[active]/row:bg-[color-mix(in_srgb,var(--muted)_55%,var(--card))] @max-[420px]:first:ps-3 @max-[420px]:last:pe-3"
                  >
                    {fmt(row.total)}
                  </td>
                  {segment &&
                    segValues.map((seg, i) => (
                      <td
                        key={i}
                        data-num
                        data-hidden={hidden.has(seg) || undefined}
                        className="h-9 border-t-[0.5px] border-border/80 bg-card px-2.5 text-end whitespace-nowrap text-muted-foreground first:ps-4 last:pe-4 group-data-[active]/row:bg-[color-mix(in_srgb,var(--muted)_55%,var(--card))] data-[hidden]:opacity-35 @max-[420px]:first:ps-3 @max-[420px]:last:pe-3"
                      >
                        {fmt(row.cells[seg])}
                      </td>
                    ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <footer
        data-slot="breakdown-chart-foot"
        className="flex min-h-11 items-center justify-between gap-2 border-t-[0.5px] border-border/80 p-2 @max-[420px]:p-1.5"
      >
        {segment ? (
          <div
            data-slot="breakdown-chart-legend"
            className="no-scrollbar flex min-w-0 flex-nowrap gap-0.5 overflow-x-auto @max-[420px]:gap-0 [&::-webkit-scrollbar]:hidden"
            role="group"
            aria-label={`${segment.label} – click to show or hide`}
          >
            {segValues.map((seg, i) => (
              <button
                key={i}
                type="button"
                data-slot="breakdown-chart-chip"
                className="m-0 inline-flex h-7 max-w-[220px] flex-none cursor-pointer items-center gap-1.5 rounded-sm border-0 bg-transparent px-2 text-xs leading-4 font-medium whitespace-nowrap text-muted-foreground [transition:background-color_140ms_ease,color_140ms_ease,opacity_160ms_ease] hover:bg-muted/50 hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[pressed=false]:line-through aria-[pressed=false]:decoration-muted-foreground/50 aria-[pressed=false]:opacity-45 motion-reduce:transition-none @max-[420px]:gap-[5px] @max-[420px]:px-1.5 [@media(hover:none)_and_(pointer:coarse)]:h-9 forced-colors:border forced-colors:border-[ButtonText] [&>span:last-child]:min-w-0 [&>span:last-child]:truncate"
                aria-pressed={!hidden.has(seg)}
                title={seg}
                onClick={() => toggle(seg)}
              >
                <span
                  data-slot="breakdown-chart-swatch"
                  className="size-2 flex-none rounded-[2px] forced-colors:border forced-colors:border-[CanvasText]"
                  style={{ background: color(seg, i) }}
                />
                <span dir="auto">{seg}</span>
              </button>
            ))}
          </div>
        ) : (
          <span
            data-slot="breakdown-chart-hint"
            className="ps-2 text-xs leading-4 text-muted-foreground"
          >
            Pick a segment to split the bars
          </span>
        )}
        {hidden.size > 0 && (
          <button
            type="button"
            data-slot="breakdown-chart-reset"
            className="m-0 h-7 flex-none cursor-pointer rounded-sm border-0 bg-transparent px-2.5 text-[13px] leading-5 font-medium text-foreground transition-colors duration-[140ms] ease-in-out hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-safe:animate-[fade-in_160ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-9 forced-colors:border forced-colors:border-[ButtonText]"
            onClick={() => setHidden(new Set())}
          >
            Show all
          </button>
        )}
      </footer>
    </section>
  );
}

function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) =>
      !ref.current?.contains(getEventTarget(e) as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);
  const current = options.find((o) => o.value === value)?.label ?? value;
  return (
    <div
      data-slot="breakdown-chart-select"
      className="relative grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1"
      ref={ref}
    >
      <span
        data-slot="breakdown-chart-select-label"
        className="ps-0.5 text-xs leading-4 text-muted-foreground"
        id={id}
      >
        {label}
      </span>
      <button
        type="button"
        data-slot="breakdown-chart-select-btn"
        className="m-0 flex h-7 cursor-pointer items-center justify-between gap-1.5 rounded-sm border border-border/70 bg-card ps-2.5 pe-1.5 text-start text-[13px] leading-5 font-medium text-foreground shadow-xs transition-[border-color,box-shadow] duration-[160ms] ease-in-out hover:border-input focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none @max-[420px]:ps-2 @max-[420px]:pe-1 dark:bg-popover [@media(hover:none)_and_(pointer:coarse)]:h-9 forced-colors:border-[ButtonText] [&>span]:truncate [&[aria-expanded=true]_svg]:rotate-180 [&_svg]:block [&_svg]:flex-none [&_svg]:text-muted-foreground [&_svg]:transition-transform [&_svg]:duration-[220ms] [&_svg]:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:[&_svg]:transition-none"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${id} ${id}-value`}
        title={current}
        onClick={() => setOpen((o) => !o)}
      >
        <span id={`${id}-value`} dir="auto">
          {current}
        </span>
        <ChevronIcon />
      </button>
      {open && (
        <div
          data-slot="breakdown-chart-menu"
          className="absolute inset-x-0 top-[calc(100%+4px)] z-6 grid min-w-[140px] origin-top gap-0 rounded-lg border border-border/70 bg-popover p-1 shadow-float motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:duration-[180ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] forced-colors:border-[CanvasText]"
          role="listbox"
          aria-labelledby={id}
        >
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={o.value === value}
              data-slot="breakdown-chart-option"
              className="m-0 flex h-7 cursor-pointer items-center justify-between gap-2 rounded-sm border-0 bg-transparent ps-2 pe-1.5 text-start text-[13px] leading-5 whitespace-nowrap text-popover-foreground hover:bg-muted focus-visible:bg-muted focus-visible:outline-none [@media(hover:none)_and_(pointer:coarse)]:h-10 [&>span]:min-w-0 [&>span]:truncate [&_svg]:block [&_svg]:flex-none [&_svg]:text-info"
              autoFocus={o.value === value}
              onClick={() => {
                onChange(o.value);
                setOpen(false);
              }}
              onKeyDown={(e) => {
                const items = [
                  ...(e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                    "button",
                  ) ?? []),
                ];
                const i = items.indexOf(e.currentTarget);
                if (e.key === "ArrowDown") items[Math.min(items.length - 1, i + 1)]?.focus();
                if (e.key === "ArrowUp") items[Math.max(0, i - 1)]?.focus();
                if (e.key.startsWith("Arrow")) e.preventDefault();
              }}
            >
              <span dir="auto" title={o.label}>
                {o.label}
              </span>
              {o.value === value && <CheckIcon />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const ChevronIcon = () => (
  <svg
    viewBox="0 0 16 16"
    width="16"
    height="16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="m4.5 6.25 3.5 3.5 3.5-3.5" />
  </svg>
);

const CheckIcon = () => (
  <svg
    viewBox="0 0 16 16"
    width="16"
    height="16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.3"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="m3.5 8.5 3 3 6-7" />
  </svg>
);

export const StatusIcon = ({
  kind,
  color = "currentColor",
}: {
  kind: "backlog" | "todo" | "progress" | "review" | "done" | "canceled";
  color?: string;
}) => (
  <svg
    viewBox="0 0 16 16"
    width="16"
    height="16"
    fill="none"
    stroke={color}
    strokeWidth="1.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {kind === "backlog" && (
      <path d="M2.5 9.5 4 3.5h8l1.5 6M2.5 9.5v3h11v-3M2.5 9.5H6l.8 1.5h2.4l.8-1.5h3.5" />
    )}
    {kind === "todo" && <rect x="3" y="3" width="10" height="10" rx="2.5" />}
    {kind === "progress" && (
      <>
        <circle cx="8" cy="8" r="5.5" />
        <path d="M8 5v3l2 1.5" />
      </>
    )}
    {kind === "review" && (
      <>
        <path d="M1.8 8S4 3.8 8 3.8 14.2 8 14.2 8 12 12.2 8 12.2 1.8 8 1.8 8Z" />
        <circle cx="8" cy="8" r="1.8" />
      </>
    )}
    {kind === "done" && (
      <>
        <rect x="2.5" y="2.5" width="11" height="11" rx="3" fill={color} stroke="none" />
        <path d="m5.5 8.2 1.8 1.8 3.3-3.6" stroke="#fff" strokeWidth="1.3" />
      </>
    )}
    {kind === "canceled" && (
      <>
        <circle cx="8" cy="8" r="5.5" />
        <path d="m4.2 11.8 7.6-7.6" />
      </>
    )}
  </svg>
);
