"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { isReducedMotion as reduced } from "../internal/reduced-motion";

export type TrendSeries = {
  label: string;
  values: (number | null)[];
  color?: string;
  previous?: boolean;
};

export type TrendChartProps = {
  labels: string[];
  tooltipLabels?: string[];
  series: TrendSeries[];
  variant?: "line" | "area" | "bar" | "sparkline";
  fill?: { opacity?: number; fade?: number };
  format?: (n: number) => string;
  axisFormat?: (n: number) => string;
  height?: number;
  axis?: boolean | "x";
  tooltip?: boolean;
  zero?: boolean;
  index?: number | null;
  onIndexChange?: (index: number | null) => void;
  defaultIndex?: number;
  label?: string;
  emptyText?: string;
  className?: string;
};

const PALETTE = [
  "var(--chart-2)",
  "var(--chart-5)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-1)",
  "var(--info)",
];

const PREVIOUS_COLOR = "color-mix(in srgb, var(--muted-foreground) 55%, transparent)";

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

const easeOut = (t: number) => 1 - (1 - t) ** 4;

const compact = (n: number) => {
  const a = Math.abs(n);
  if (a >= 1e12) return `${+(n / 1e12).toFixed(a >= 1e13 ? 0 : 1)}T`;
  if (a >= 1e9) return `${+(n / 1e9).toFixed(a >= 1e10 ? 0 : 1)}B`;
  if (a >= 1e6) return `${+(n / 1e6).toFixed(a >= 1e7 ? 0 : 1)}M`;
  if (a >= 1000) return `${+(n / 1000).toFixed(a >= 10000 ? 0 : 1)}k`;
  if (a > 0 && a < 1) return `${+n.toPrecision(2)}`;
  return `${Math.round(n)}`;
};

const safe = (format: (n: number) => string, n: number) => {
  try {
    const s = format(n);
    return s == null || s === "" ? compact(n) : String(s);
  } catch {
    return compact(n);
  }
};

function niceMax(max: number) {
  if (!finite(max) || max <= 0) return 1;
  const half = max / 2;
  const pow = 10 ** Math.floor(Math.log10(half));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s * pow >= half) ?? 10;
  return step * pow * 2;
}

function niceRange(lo: number, hi: number): [number, number] {
  const span = hi - lo || Math.abs(hi) || 1;
  let a = lo - span * 0.2;
  const b = hi + span * 0.2;
  if (lo >= 0 && a < 0) a = 0;
  const raw = (b - a) / 2;
  const pow = 10 ** Math.floor(Math.log10(raw));
  for (const f of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 15, 20]) {
    const step = f * pow;
    const from = Math.floor(a / step) * step;
    if (from + 2 * step >= b) return [from, from + 2 * step];
  }
  return [a, b];
}

type Geo = { ys: (number | null)[][]; zero: number };

function useGlide(target: Geo, key: string, duration = 640): Geo {
  const shown = useRef<Geo | null>(null);
  const from = useRef<Geo | null>(null);
  const last = useRef<string | null>(null);
  const [state, setState] = useState<{ key: string; t: number }>({ key, t: 1 });
  if (last.current !== key) {
    from.current = last.current === null ? null : shown.current;
    last.current = key;
  }
  useEffect(() => {
    if (!from.current || reduced()) return setState({ key, t: 1 });
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setState({ key, t: easeOut(p) });
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [key, duration]);

  const t = state.key === key ? state.t : from.current ? 0 : 1;
  const prev = from.current;
  const geo: Geo =
    t >= 1 || !prev
      ? target
      : {
          zero: prev.zero + (target.zero - prev.zero) * t,
          ys: target.ys.map((row, k) =>
            row.map((to, i) => {
              if (to === null) return null;
              const old = prev.ys[k];
              const j =
                old && old.length > 1 && row.length > 1
                  ? Math.round((i / (row.length - 1)) * (old.length - 1))
                  : 0;
              const a = old?.[j] ?? prev.zero;
              return a + (to - a) * t;
            }),
          ),
        };
  shown.current = geo;
  return geo;
}

export function TrendChart({
  labels = [],
  tooltipLabels,
  series = [],
  variant = "line",
  fill,
  format = compact,
  axisFormat,
  height,
  axis,
  tooltip = true,
  zero = true,
  index,
  onIndexChange,
  defaultIndex,
  label = "Chart",
  emptyText = "No data yet",
  className,
}: TrendChartProps) {
  const uid = useId().replace(/:/g, "");
  const spark = variant === "sparkline";
  const bars = variant === "bar";
  const showY = axis === undefined ? !spark : axis === true;
  const showX = axis === undefined ? !spark : axis === true || axis === "x";
  const tagged = spark || (!showX && !showY);
  const count = labels.length;
  const fmt = (n: number) => safe(format, n);
  const axisFmt = (n: number) => safe(axisFormat ?? format, n);

  const vals = useMemo(
    () =>
      series.map((s) =>
        Array.from({ length: count }, (_, i) =>
          finite(s.values?.[i]) ? (s.values[i] as number) : null,
        ),
      ),
    [series, count],
  );
  const colors = useMemo(() => {
    let n = 0;
    return series.map(
      (s) => s.color || (s.previous ? PREVIOUS_COLOR : PALETTE[n++ % PALETTE.length]),
    );
  }, [series]);
  const all = vals.flat().filter(finite);
  const empty = all.length === 0 || (!spark && all.every((v) => v === 0));

  const top = Math.max(0, ...all);
  const low = Math.min(0, ...all);
  const both = top > 0 && low < 0 ? Math.max(niceMax(top), niceMax(-low)) : 0;
  const sLo = all.length ? Math.min(...all) : 0;
  const sHi = all.length ? Math.max(...all) : 1;

  const zoom = !zero && !bars && !spark && all.length > 0 ? niceRange(sLo, sHi) : null;
  const max = zoom ? zoom[1] : both || (top > 0 || low === 0 ? niceMax(top) : 0);
  const min = zoom ? zoom[0] : both ? -both : low < 0 ? -niceMax(-low) : 0;
  const y = (v: number) =>
    spark
      ? sHi === sLo
        ? 50
        : 10 + ((sHi - v) / (sHi - sLo)) * 80
      : ((max - v) / (max - min)) * 100;
  const x = (i: number) =>
    bars ? ((i + 0.5) / Math.max(1, count)) * 100 : count > 1 ? (i / (count - 1)) * 100 : 50;

  const target: Geo = {
    ys: vals.map((vs) => vs.map((v) => (v === null ? null : y(v)))),
    zero: spark ? 100 : Math.min(100, Math.max(0, y(0))),
  };
  const key = JSON.stringify([variant, count, vals, max, min]);
  const geo = useGlide(target, key);

  const clamp = (i: number | null | undefined) =>
    i == null || !finite(i) || count === 0 ? null : Math.min(count - 1, Math.max(0, Math.round(i)));
  const [hover, setHoverState] = useState<number | null>(null);
  const controlled = index !== undefined;
  const setHover = (i: number | null) => {
    if (!controlled) setHoverState(i);
    if (i !== (controlled ? clamp(index) : hover)) onIndexChange?.(i);
  };
  const active = empty ? null : controlled ? clamp(index) : (hover ?? clamp(defaultIndex));

  const [shownIndex, setShownIndex] = useState(active ?? 0);
  if (active !== null && active !== shownIndex) setShownIndex(active);
  const cur = Math.min(shownIndex, Math.max(0, count - 1));

  const indexAt = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - box.left) / (box.width || 1)));
    return clamp(bars ? Math.min(count - 1, Math.floor(ratio * count)) : ratio * (count - 1));
  };

  const onKey = (e: KeyboardEvent) => {
    if (count === 0 || empty) return;
    const from = active ?? (e.key === "ArrowLeft" ? count : -1);
    if (e.key === "ArrowRight") setHover(Math.min(count - 1, from + 1));
    else if (e.key === "ArrowLeft") setHover(Math.max(0, from - 1));
    else if (e.key === "Home") setHover(0);
    else if (e.key === "End") setHover(count - 1);
    else if (e.key === "Escape") setHover(null);
    else return;
    e.preventDefault();
  };

  const shapes = geo.ys.map((ys) => {
    const runs: [number, number][][] = [];
    ys.forEach((v, i) => {
      if (v === null) return;
      if (i === 0 || ys[i - 1] === null || !runs.length) runs.push([]);
      runs[runs.length - 1].push([x(i), v]);
    });
    const line = runs
      .map((r) =>
        r.map(([px, py], j) => `${j ? "L" : "M"}${px.toFixed(2)},${py.toFixed(2)}`).join(""),
      )
      .join("");
    const area = runs
      .filter((r) => r.length > 1)
      .map(
        (r) =>
          `${r.map(([px, py], j) => `${j ? "L" : "M"}${px.toFixed(2)},${py.toFixed(2)}`).join("")}L${r[r.length - 1][0].toFixed(2)},${geo.zero.toFixed(2)}L${r[0][0].toFixed(2)},${geo.zero.toFixed(2)}Z`,
      )
      .join("");
    const lone = runs.filter((r) => r.length === 1).map((r) => r[0]);
    return { line, area, lone };
  });

  const slot = 100 / Math.max(1, count);
  const group = slot * (count > 24 ? 0.72 : count > 12 ? 0.62 : 0.5);
  const each = group / Math.max(1, series.length);
  const barW = `min(${each}%, 28px)`;

  const rows = series
    .map((s, k) => ({
      label: s.label,
      previous: !!s.previous,
      color: colors[k],
      key: k,
      value: vals[k][cur] ?? null,
    }))
    .sort(
      (a, b) =>
        Number(a.previous) - Number(b.previous) || (b.value ?? -Infinity) - (a.value ?? -Infinity),
    );
  const lead =
    rows.find((r) => !r.previous && r.value !== null) ?? rows.find((r) => r.value !== null);
  const flip = x(cur) > 50;

  const rootRef = useRef<HTMLDivElement>(null);
  const plotRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [nudge, setNudge] = useState(0);
  useLayoutEffect(() => {
    const root = rootRef.current;
    const plot = plotRef.current;
    const tip = tipRef.current;
    if (!root || !plot || !tip) return;
    const edge = root.getBoundingClientRect();
    const box = plot.getBoundingClientRect();
    const w = tip.offsetWidth;
    const anchor = box.left + (x(cur) / 100) * box.width;
    const gap = tagged ? 8 : 14;
    const left = flip ? anchor - gap - w : anchor + gap;
    const lo = edge.left + (tagged ? 0 : 4);
    const hi = edge.right - (tagged ? 0 : 4) - w;
    const next = Math.round(left < lo ? lo - left : left > hi ? Math.max(lo, hi) - left : 0);
    if (next !== nudge) setNudge(next);
  });

  const axisPoints = [0, Math.round(count / 2 - 0.5), count - 1].filter(
    (v, i, a) => v >= 0 && a.indexOf(v) === i,
  );
  const head = (tooltipLabels ?? labels)[cur] ?? labels[cur] ?? "";
  const open = active !== null || undefined;

  return (
    <div
      data-slot="trend-chart"
      className={cn(
        "@container relative box-border grid w-full min-w-0 font-sans text-[13px] leading-5 font-normal text-foreground tabular-nums antialiased",
        showY
          ? "grid-cols-[auto_minmax(0,1fr)] gap-x-2.5 gap-y-2 @max-[320px]:gap-x-2"
          : showX
            ? "grid-cols-[minmax(0,1fr)] gap-y-2"
            : "grid-cols-[minmax(0,1fr)]",
        showX || showY
          ? spark
            ? "grid-rows-[var(--ui-trc-h,40px)_16px]"
            : "grid-rows-[var(--ui-trc-h,152px)_16px]"
          : spark
            ? "grid-rows-[var(--ui-trc-h,40px)]"
            : "grid-rows-[var(--ui-trc-h,152px)]",
        className,
      )}
      data-variant={variant}
      data-axis={showY ? "both" : showX ? "x" : undefined}
      style={height ? { ["--ui-trc-h" as string]: `${Math.max(16, height)}px` } : undefined}
      ref={rootRef}
    >
      {showY && (
        <div
          data-slot="trend-chart-yaxis"
          className="-my-2 flex min-w-0 flex-col justify-between text-end text-[11px] leading-4 text-muted-foreground [&>span]:whitespace-nowrap"
          aria-hidden="true"
        >
          {!empty && (
            <>
              <span>{axisFmt(max)}</span>
              <span>{axisFmt((max + min) / 2)}</span>
              <span>{axisFmt(min)}</span>
            </>
          )}
        </div>
      )}

      <div
        data-slot="trend-chart-plot"
        className="relative min-w-0 cursor-crosshair touch-pan-y rounded-[4px] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[empty]:cursor-default [&[data-empty]>*:not([data-slot=trend-chart-grid]):not([data-slot=trend-chart-empty])]:hidden"
        tabIndex={empty ? undefined : 0}
        role="group"
        aria-label={
          empty ? `${label} – ${emptyText}` : `${label} – use the arrow keys to read the values`
        }
        data-empty={empty || undefined}
        ref={plotRef}
        onPointerMove={(e) => setHover(indexAt(e))}
        onPointerDown={(e) => setHover(indexAt(e))}
        onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}
        onBlur={() => setHover(null)}
        onKeyDown={onKey}
      >
        {!spark && (showX || showY) && (
          <>
            <span
              data-slot="trend-chart-grid"
              className="absolute inset-x-0 h-0 border-t-[0.5px] border-border/80 forced-colors:border-[GrayText]"
              style={{ top: "0%" }}
            />
            <span
              data-slot="trend-chart-grid"
              className="absolute inset-x-0 h-0 border-t-[0.5px] border-border/80 forced-colors:border-[GrayText]"
              style={{ top: "50%" }}
            />
            <span
              data-slot="trend-chart-grid"
              className="absolute inset-x-0 h-0 border-t-[0.5px] border-border/80 forced-colors:border-[GrayText]"
              style={{ top: "100%" }}
            />
          </>
        )}
        {!spark && min < 0 && max > 0 && (
          <span
            data-slot="trend-chart-grid"
            className="absolute inset-x-0 h-0 border-t-[0.5px] border-border/80 data-[zero]:border-foreground/20 forced-colors:border-[GrayText] forced-colors:data-[zero]:border-[CanvasText]"
            data-zero=""
            style={{ top: `${geo.zero}%` }}
          />
        )}

        {empty && (
          <p
            data-slot="trend-chart-empty"
            className="absolute top-1/2 left-1/2 m-0 max-w-full -translate-x-1/2 -translate-y-1/2 truncate bg-card px-2.5 text-center text-xs leading-4 text-muted-foreground"
            title={emptyText}
          >
            {emptyText}
          </p>
        )}

        {bars ? (
          <div data-slot="trend-chart-bars" className="absolute inset-0" aria-hidden="true">
            {geo.ys.map((ys, k) =>
              ys.map((v, i) =>
                v === null ? null : (
                  <span
                    key={`${k}-${i}`}
                    data-slot="trend-chart-bar"
                    className="absolute min-h-px origin-bottom rounded-[3px_3px_1px_1px] transition-opacity duration-[160ms] ease-in-out motion-safe:animate-[scale-y_700ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:transition-none data-[dim]:opacity-[0.38] data-[neg]:origin-top data-[neg]:rounded-[1px_1px_3px_3px] data-[previous]:opacity-[0.32] data-[previous]:data-[dim]:opacity-[0.14] forced-colors:border forced-colors:border-[CanvasText]"
                    data-previous={series[k].previous || undefined}
                    data-neg={v > geo.zero || undefined}
                    data-dim={(active !== null && active !== i) || undefined}
                    style={{
                      left: `calc(${(i + 0.5) * slot}% + ${k - series.length / 2} * ${barW} + 1px)`,
                      width: `calc(${barW} - 2px)`,
                      top: `${Math.min(v, geo.zero)}%`,
                      height: `${Math.abs(geo.zero - v)}%`,
                      background: colors[k],
                      animationDelay: `${Math.min(i, 30) * 18}ms`,
                    }}
                  />
                ),
              ),
            )}
          </div>
        ) : (
          <svg
            data-slot="trend-chart-lines"
            className="absolute inset-0 h-full w-full overflow-visible motion-safe:animate-[clip-reveal_1100ms_cubic-bezier(0.22,1,0.36,1)_backwards]"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {(variant === "area" || spark) && (
              <defs>
                {series.map((_, k) => (
                  <linearGradient key={k} id={`${uid}-f${k}`} x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0"
                      stopColor={colors[k]}
                      stopOpacity={fill?.opacity ?? (spark ? 0.16 : 0.2)}
                    />
                    <stop
                      offset={Math.min(1, Math.max(0.05, fill?.fade ?? 1))}
                      stopColor={colors[k]}
                      stopOpacity="0"
                    />
                  </linearGradient>
                ))}
              </defs>
            )}
            {(variant === "area" || spark) &&
              series.map((s, k) =>
                s.previous ? null : (
                  <path
                    key={`a${k}`}
                    data-slot="trend-chart-fill"
                    className="stroke-none"
                    d={shapes[k].area}
                    fill={`url(#${uid}-f${k})`}
                  />
                ),
              )}
            {series.map((s, k) => (
              <path
                key={k}
                data-slot="trend-chart-line"
                className="fill-none [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.5] data-[previous]:[stroke-dasharray:3_3] data-[previous]:[stroke-width:1.25]"
                data-previous={s.previous || undefined}
                d={shapes[k].line}
                stroke={colors[k]}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
        )}

        {!bars &&
          shapes.flatMap((s, k) =>
            s.lone.map(([px, py]) => (
              <span
                key={`p${k}-${px}`}
                data-slot="trend-chart-point"
                className="pointer-events-none absolute -mt-[3px] -ml-[3px] size-1.5 rounded-full shadow-[0_0_0_2px_var(--card)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-50 motion-safe:duration-400 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
                style={{ left: `${px}%`, top: `${py}%`, background: colors[k] }}
                aria-hidden="true"
              />
            )),
          )}

        {!bars && (
          <div
            data-slot="trend-chart-marker"
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-[140ms] ease-in-out data-[open]:opacity-100 motion-reduce:transition-none"
            data-open={open}
            aria-hidden="true"
          >
            {!spark && (
              <span
                data-slot="trend-chart-guide"
                className="absolute -top-1 bottom-0 -ml-[0.5px] w-0 border-l border-foreground/15 [transition:left_90ms_ease-out,top_90ms_ease-out] motion-reduce:transition-none forced-colors:border-[CanvasText]"
                style={{ left: `${x(cur)}%` }}
              />
            )}
            {series.map((s, k) =>
              geo.ys[k][cur] == null ? null : (
                <span
                  key={k}
                  data-slot="trend-chart-dot"
                  className={cn(
                    "absolute rounded-full [transition:left_90ms_ease-out,top_90ms_ease-out] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                    spark
                      ? "-mt-[3px] -ml-[3px] size-1.5 shadow-[0_0_0_1.5px_var(--card)]"
                      : "-mt-1 -ml-1 size-2 shadow-[0_0_0_2px_var(--card)] data-[previous]:-mt-[3px] data-[previous]:-ml-[3px] data-[previous]:size-1.5",
                  )}
                  data-previous={s.previous || undefined}
                  style={{ left: `${x(cur)}%`, top: `${geo.ys[k][cur]}%`, background: colors[k] }}
                />
              ),
            )}
          </div>
        )}

        {!tooltip ? null : tagged ? (
          <div
            data-slot="trend-chart-tag"
            className="pointer-events-none absolute z-2 flex w-max max-w-[100cqw] items-baseline gap-1.5 rounded-sm bg-primary px-[7px] py-0.5 text-[11px] leading-4 whitespace-nowrap text-primary-foreground opacity-0 [transform:translate(calc(var(--tip-shift)+var(--tip-nudge,0px)),-50%)_scale(0.96)] [transition:left_90ms_ease-out,top_90ms_ease-out,opacity_140ms_ease,transform_180ms_cubic-bezier(0.22,1,0.36,1)] data-[open]:opacity-100 data-[open]:[transform:translate(calc(var(--tip-shift)+var(--tip-nudge,0px)),-50%)] data-[side=left]:origin-right data-[side=left]:[--tip-shift:calc(-100%-8px)] data-[side=right]:origin-left data-[side=right]:[--tip-shift:8px] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
            data-open={open}
            data-side={flip ? "left" : "right"}
            ref={tipRef}
            style={{
              left: `${x(cur)}%`,
              top: `${lead && geo.ys[lead.key][cur] != null ? geo.ys[lead.key][cur] : 50}%`,
              ["--tip-nudge" as string]: `${nudge}px`,
            }}
            role="status"
            aria-live="polite"
          >
            {lead && lead.value !== null && <b className="font-medium">{fmt(lead.value)}</b>}
            <span className="min-w-0 truncate opacity-66" dir="auto">
              {head}
            </span>
          </div>
        ) : (
          <div
            data-slot="trend-chart-tooltip"
            className="pointer-events-none absolute -top-2 z-2 w-max min-w-[152px] max-w-[min(340px,calc(100cqw-8px))] rounded-lg border border-border/70 bg-popover px-2.5 pt-1.5 pb-2 opacity-0 shadow-float [transform:translateX(calc(var(--tip-shift)+var(--tip-nudge,0px)))_scale(0.98)] [transition:left_90ms_ease-out,opacity_140ms_ease,transform_180ms_cubic-bezier(0.22,1,0.36,1)] data-[open]:opacity-100 data-[open]:[transform:translateX(calc(var(--tip-shift)+var(--tip-nudge,0px)))] data-[side=left]:origin-top-right data-[side=left]:[--tip-shift:calc(-100%-14px)] data-[side=right]:origin-top-left data-[side=right]:[--tip-shift:14px] motion-reduce:transition-none @max-[320px]:min-w-[136px] forced-colors:border-[CanvasText]"
            data-open={open}
            data-side={flip ? "left" : "right"}
            ref={tipRef}
            style={{ left: `${x(cur)}%`, ["--tip-nudge" as string]: `${nudge}px` }}
            role="status"
            aria-live="polite"
          >
            <p
              data-slot="trend-chart-date"
              className="m-0 truncate text-[13px] leading-5 font-medium text-popover-foreground"
              dir="auto"
            >
              {head}
            </p>
            <ul className="mt-1 mb-0 grid list-none grid-cols-[minmax(0,1fr)] border-t-[0.5px] border-border/80 px-0 pt-1">
              {rows.map((r) => (
                <li
                  key={r.key}
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-2 text-xs leading-5 text-muted-foreground @max-[240px]:grid-cols-[auto_minmax(0,1fr)]"
                >
                  <span
                    data-slot="trend-chart-swatch"
                    className="mt-1.5 size-2 flex-none rounded-[2px] data-[previous]:h-0 data-[previous]:rounded-none data-[previous]:border-t-[1.5px] data-[previous]:border-dashed data-[previous]:bg-transparent forced-colors:border forced-colors:border-[CanvasText]"
                    data-previous={r.previous || undefined}
                    style={r.previous ? { borderTopColor: r.color } : { background: r.color }}
                  />
                  <span
                    data-slot="trend-chart-label"
                    className="line-clamp-2 min-w-[min(64px,30%)] break-words"
                    dir="auto"
                  >
                    {r.label}
                  </span>
                  <span
                    data-slot="trend-chart-num"
                    className="flex-none ps-4 text-popover-foreground @max-[240px]:col-start-2 @max-[240px]:ps-0"
                  >
                    {r.value === null ? "—" : fmt(r.value)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {showX && (
        <div
          data-slot="trend-chart-xaxis"
          className={cn(
            "relative min-w-0 text-[11px] leading-4 text-muted-foreground",
            showY ? "col-start-2" : "col-start-1",
          )}
          aria-hidden="true"
        >
          {axisPoints.map((i) => (
            <span
              key={i}
              className="absolute top-0 max-w-[34%] -translate-x-1/2 truncate data-[edge=end]:-translate-x-full data-[edge=start]:translate-x-0 @max-[320px]:max-w-[48%] @max-[320px]:data-[mid]:hidden"
              style={{ left: `${x(i)}%` }}
              data-edge={
                !bars && count > 1
                  ? i === 0
                    ? "start"
                    : i === count - 1
                      ? "end"
                      : undefined
                  : undefined
              }
              data-mid={(i !== 0 && i !== count - 1) || undefined}
            >
              {labels[i]}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
