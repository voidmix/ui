"use client";

import { cva } from "class-variance-authority";
import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type KpiSeries = {
  label: string;
  color: string;
  values: number[];
};

export type KpiChartProps = {
  title: string;
  value: string;
  delta?: number;
  labels: string[];
  tooltipLabels?: string[];
  series: KpiSeries[];
  format?: (n: number) => string;
  footer?: string;
  defaultIndex?: number;
  emptyText?: string;
  className?: string;
};

const deltaVariants = cva(
  "inline-flex h-5 flex-none items-center rounded-[5px] px-1.5 text-xs leading-4 font-medium tracking-normal whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      trend: {
        up: "bg-success-soft text-success",
        down: "bg-destructive-soft text-destructive",
      },
    },
  },
);

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

const percentScale = (format: (n: number) => string) => {
  try {
    const one = String(format(1));
    if (!/%\s*$/.test(one) || !/%\s*$/.test(String(format(50)))) return 0;
    return Math.abs(parseFloat(one.replace(/[^\d.]/g, "")) - 100) < 1e-6 ? 1 : 100;
  } catch {
    return 0;
  }
};

const compact = (n: number) => {
  const a = Math.abs(n);
  if (a >= 1e9) return `${+(n / 1e9).toFixed(a >= 1e10 ? 0 : 1)}B`;
  if (a >= 1e6) return `${+(n / 1e6).toFixed(a >= 1e7 ? 0 : 1)}M`;
  if (a >= 1000) return `${+(n / 1000).toFixed(a >= 10000 ? 0 : 1)}k`;
  if (a > 0 && a < 1) return `${+n.toPrecision(2)}`;
  return `${Math.round(n)}`;
};

function niceMax(max: number) {
  if (!finite(max) || max < 0) max = 0;
  const half = max / 2 || 1;
  const pow = 10 ** Math.floor(Math.log10(half));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s * pow >= half) ?? 10;
  return step * pow * 2;
}

export function KpiChart({
  title,
  value,
  delta,
  labels = [],
  tooltipLabels,
  series = [],
  format = compact,
  footer,
  defaultIndex,
  emptyText = "No data yet",
  className,
}: KpiChartProps) {
  const count = labels.length;

  const clamp = (i: number | null | undefined) =>
    i == null || !finite(i) || count === 0 ? null : Math.min(count - 1, Math.max(0, Math.round(i)));
  const [hover, setHover] = useState<number | null>(null);

  const vals = useMemo(
    () => series.map((s) => (s.values ?? []).slice(0, count).map((v) => (finite(v) ? v : null))),
    [series, count],
  );
  const all = vals.flat().filter(finite);
  const percent = percentScale(format);

  const empty = all.length === 0 || (!percent && all.every((v) => v === 0));
  const active = empty ? null : (hover ?? clamp(defaultIndex));

  const [shown, setShown] = useState(active ?? 0);
  if (active !== null && active !== shown) setShown(active);
  const cur = Math.min(shown, Math.max(0, count - 1));

  const top = Math.max(0, ...all);
  const max = !percent ? niceMax(top) : top === 0 ? percent : niceMax(Math.max(top, percent / 10));

  const low = Math.min(0, ...all);
  const min = low < 0 ? -niceMax(-low) : 0;
  const x = (i: number) => (count > 1 ? (i / (count - 1)) * 100 : 50);
  const y = (v: number) => ((max - v) / (max - min)) * 100;

  const paths = useMemo(
    () =>
      vals.map((vs) => {
        let d = "";
        vs.forEach((v, i) => {
          if (v === null) return;
          d += `${d && vs[i - 1] !== null ? "L" : "M"}${x(i)},${y(v)}`;
        });
        return d;
      }),
    [vals, max, min, count],
  );

  const lone = vals.flatMap((vs, k) =>
    vs.flatMap((v, i) =>
      v !== null && (vs[i - 1] ?? null) === null && (vs[i + 1] ?? null) === null
        ? [{ k, i, v }]
        : [],
    ),
  );

  const indexAt = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    return clamp(ratio * (count - 1));
  };

  const onKey = (e: KeyboardEvent) => {
    if (count === 0 || empty) return;
    const from = active ?? (e.key === "ArrowLeft" ? count : -1);
    if (e.key === "ArrowRight") setHover(Math.min(count - 1, from + 1));
    else if (e.key === "ArrowLeft") setHover(Math.max(0, from - 1));
    else if (e.key === "Escape") setHover(null);
    else return;
    e.preventDefault();
  };

  const rows = series
    .map((s, k) => ({ ...s, key: k, value: vals[k][cur] ?? null }))
    .sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity));
  const flip = x(cur) > 50;

  const rootRef = useRef<HTMLElement>(null);
  const plotRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [nudge, setNudge] = useState(0);
  useLayoutEffect(() => {
    const root = rootRef.current;
    const plot = plotRef.current;
    const tip = tipRef.current;
    if (!root || !plot || !tip) return;
    const card = root.getBoundingClientRect();
    const box = plot.getBoundingClientRect();
    const w = tip.offsetWidth;
    const anchor = box.left + (x(cur) / 100) * box.width;
    const left = flip ? anchor - 14 - w : anchor + 14;
    const lo = card.left + 8;
    const hi = card.right - 8 - w;
    setNudge(Math.round(left < lo ? lo - left : left > hi ? Math.max(lo, hi) - left : 0));
  });
  const axis = [0, Math.round(count / 2 - 0.5), count - 1].filter((v, i, a) => a.indexOf(v) === i);

  return (
    <section
      data-slot="kpi-chart"
      className={cn(
        "@container box-border w-full max-w-[460px] rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-foreground tabular-nums antialiased shadow-xs forced-colors:border-[CanvasText]",
        className,
      )}
      ref={rootRef}
    >
      <div
        data-slot="kpi-chart-body"
        className="px-4 pt-3.5 pb-3 @max-[360px]:px-3 @max-[360px]:pt-3 @max-[360px]:pb-2.5"
      >
        <h3
          data-slot="kpi-chart-title"
          className="m-0 wrap-anywhere text-[15px] leading-6 font-medium text-foreground"
          title={title}
          dir="auto"
        >
          {title}
        </h3>
        <p
          data-slot="kpi-chart-value"
          className="mt-1.5 mb-0 flex flex-wrap items-center gap-2 text-[24px] leading-8 font-medium tracking-[-0.02em] text-foreground"
        >
          <span data-slot="kpi-chart-amount" className="min-w-0 wrap-anywhere">
            {value}
          </span>
          {finite(delta) && delta !== 0 && (
            <span
              data-slot="kpi-chart-delta"
              className={deltaVariants({ trend: delta > 0 ? "up" : "down" })}
              data-trend={delta > 0 ? "up" : "down"}
            >
              {delta > 0 ? "+" : "−"}
              {format(Math.abs(delta))}
            </span>
          )}
        </p>

        <div
          data-slot="kpi-chart-chart"
          className="mt-5 grid grid-cols-[auto_1fr] grid-rows-[124px_16px] gap-x-2.5 gap-y-2 @max-[360px]:grid-rows-[112px_16px] @max-[360px]:gap-x-2"
        >
          <div
            data-slot="kpi-chart-yaxis"
            className="-my-2 flex flex-col justify-between text-end text-[11px] leading-4 text-muted-foreground"
            aria-hidden="true"
          >
            {!empty && (
              <>
                <span>{format(max)}</span>
                <span>{format((max + min) / 2)}</span>
                <span>{format(min)}</span>
              </>
            )}
          </div>

          <div
            data-slot="kpi-chart-plot"
            className="relative cursor-crosshair touch-pan-y outline-none focus-visible:rounded-[4px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring data-[empty]:cursor-default [&[data-empty]>*:not([data-slot=kpi-chart-grid]):not([data-slot=kpi-chart-empty])]:hidden"
            tabIndex={empty ? undefined : 0}
            role="group"
            aria-label={
              empty
                ? `${title} chart – ${emptyText}`
                : `${title} chart – use the arrow keys to read the values per day`
            }
            data-empty={empty || undefined}
            ref={plotRef}
            onPointerMove={(e) => setHover(indexAt(e))}
            onPointerDown={(e) => setHover(indexAt(e))}
            onPointerLeave={() => setHover(null)}
            onBlur={() => setHover(null)}
            onKeyDown={onKey}
          >
            <span
              data-slot="kpi-chart-grid"
              className="absolute inset-x-0 h-0 border-t-[0.5px] border-border/80 forced-colors:border-[GrayText]"
              style={{ top: "0%" }}
            />
            <span
              data-slot="kpi-chart-grid"
              className="absolute inset-x-0 h-0 border-t-[0.5px] border-border/80 forced-colors:border-[GrayText]"
              style={{ top: "50%" }}
            />
            <span
              data-slot="kpi-chart-grid"
              className="absolute inset-x-0 h-0 border-t-[0.5px] border-border/80 forced-colors:border-[GrayText]"
              style={{ top: "100%" }}
            />

            {empty && (
              <p
                data-slot="kpi-chart-empty"
                className="absolute top-1/2 left-1/2 m-0 max-w-full -translate-x-1/2 -translate-y-1/2 truncate bg-card px-2.5 text-center text-xs leading-4 text-muted-foreground"
                title={emptyText}
              >
                {emptyText}
              </p>
            )}

            <svg
              data-slot="kpi-chart-lines"
              className="absolute inset-0 h-full w-full overflow-visible motion-safe:animate-[clip-reveal_1100ms_cubic-bezier(0.22,1,0.36,1)_backwards] [&_path]:fill-none [&_path]:[stroke-linecap:round] [&_path]:[stroke-linejoin:round] [&_path]:[stroke-width:1.5]"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {series.map((s, k) => (
                <path key={k} d={paths[k]} stroke={s.color} vectorEffect="non-scaling-stroke" />
              ))}
            </svg>
            {lone.map((p) => (
              <span
                key={`${p.k}-${p.i}`}
                data-slot="kpi-chart-point"
                className="pointer-events-none absolute -mt-[3px] -ml-[3px] size-1.5 rounded-full shadow-[0_0_0_2px_var(--card)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-50 motion-safe:duration-400 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
                style={{ left: `${x(p.i)}%`, top: `${y(p.v)}%`, background: series[p.k].color }}
                aria-hidden="true"
              />
            ))}

            <div
              data-slot="kpi-chart-marker"
              className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-[140ms] ease-in-out data-[open]:opacity-100 motion-reduce:transition-none"
              data-open={active !== null || undefined}
              aria-hidden="true"
            >
              <span
                data-slot="kpi-chart-guide"
                className="absolute -top-1 bottom-0 -ml-[0.5px] w-0 border-l border-foreground/15 [transition:left_90ms_ease-out,top_90ms_ease-out] motion-reduce:transition-none forced-colors:border-[CanvasText]"
                style={{ left: `${x(cur)}%` }}
              />
              {series.map((s, k) =>
                vals[k][cur] === null ? null : (
                  <span
                    key={k}
                    data-slot="kpi-chart-dot"
                    className="absolute -mt-1 -ml-1 size-2 rounded-full shadow-[0_0_0_2px_var(--card)] [transition:left_90ms_ease-out,top_90ms_ease-out] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
                    style={{
                      left: `${x(cur)}%`,
                      top: `${y(vals[k][cur] ?? 0)}%`,
                      background: s.color,
                    }}
                  />
                ),
              )}
            </div>

            <div
              data-slot="kpi-chart-tooltip"
              className="pointer-events-none absolute -top-2 z-2 min-w-[160px] max-w-[calc(100cqw-16px)] rounded-lg border border-border/70 bg-popover px-2.5 pt-1.5 pb-2 opacity-0 shadow-float [transform:translateX(calc(var(--tip-shift)+var(--tip-nudge,0px)))_scale(0.98)] [transition:left_90ms_ease-out,opacity_140ms_ease,transform_180ms_cubic-bezier(0.22,1,0.36,1)] data-[open]:opacity-100 data-[open]:[transform:translateX(calc(var(--tip-shift)+var(--tip-nudge,0px)))] data-[side=left]:origin-top-right data-[side=left]:[--tip-shift:calc(-100%-14px)] data-[side=right]:origin-top-left data-[side=right]:[--tip-shift:14px] motion-reduce:transition-none @max-[360px]:min-w-[144px] forced-colors:border-[CanvasText]"
              data-open={active !== null || undefined}
              data-side={flip ? "left" : "right"}
              ref={tipRef}
              style={{ left: `${x(cur)}%`, ["--tip-nudge" as string]: `${nudge}px` }}
              role="status"
              aria-live="polite"
            >
              <p
                data-slot="kpi-chart-date"
                className="m-0 truncate text-[13px] leading-5 font-medium text-popover-foreground"
              >
                {(tooltipLabels ?? labels)[cur]}
              </p>
              <ul className="mt-1 mb-0 grid list-none grid-cols-[minmax(0,1fr)] gap-0 border-t-[0.5px] border-border/80 px-0 pt-1">
                {rows.map((r) => (
                  <li
                    key={r.key}
                    className="flex items-center gap-2 text-xs leading-5 text-muted-foreground"
                  >
                    <span
                      data-slot="kpi-chart-swatch"
                      className="size-2 flex-none rounded-[2px] forced-colors:border forced-colors:border-[CanvasText]"
                      style={{ background: r.color }}
                    />
                    <span
                      data-slot="kpi-chart-label"
                      className="min-w-0 flex-1 truncate"
                      dir="auto"
                    >
                      {r.label}
                    </span>
                    <span
                      data-slot="kpi-chart-num"
                      className="flex-none ps-4 text-popover-foreground @max-[360px]:ps-3"
                    >
                      {r.value === null ? "—" : format(r.value)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div
            data-slot="kpi-chart-xaxis"
            className="relative col-start-2 text-[11px] leading-4 text-muted-foreground"
            aria-hidden="true"
          >
            {axis.map((i) => (
              <span
                key={i}
                className="absolute top-0 max-w-[34%] -translate-x-1/2 truncate data-[edge=end]:-translate-x-full data-[edge=start]:translate-x-0"
                style={{ left: `${x(i)}%` }}
                data-edge={i === 0 ? "start" : i === count - 1 ? "end" : undefined}
              >
                {labels[i]}
              </span>
            ))}
          </div>
        </div>
      </div>

      {footer && (
        <p
          data-slot="kpi-chart-footer"
          className="m-0 border-t-[0.5px] border-border/80 px-4 py-2.5 text-xs leading-4 text-muted-foreground wrap-anywhere @max-[360px]:px-3"
          dir="auto"
        >
          {footer}
        </p>
      )}
    </section>
  );
}
