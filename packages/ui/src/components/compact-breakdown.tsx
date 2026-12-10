"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type BreakdownItem = {
  id?: string;
  label: string;
  value: number;
  color?: string;
};

export type BreakdownPeriod = { id: string; label: string };

export type CompactBreakdownProps = {
  title?: string;
  items: BreakdownItem[];
  periods?: BreakdownPeriod[];
  period?: string;
  defaultPeriod?: string;
  onPeriodChange?: (id: string) => void;
  delta?: number;
  format?: (value: number) => string;
  totalLabel?: string;
  footer?: ReactNode;
  className?: string;
};

const defaultFormat = (n: number) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n);
const PALETTE = [
  "var(--chart-2)",
  "color-mix(in srgb, var(--chart-2) 66%, transparent)",
  "color-mix(in srgb, var(--chart-2) 42%, transparent)",
  "color-mix(in srgb, var(--chart-2) 24%, transparent)",
  "color-mix(in srgb, var(--muted-foreground) 26%, transparent)",
];
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const ease = (t: number) => 1 - Math.pow(1 - t, 4);

const keyOf = (item: BreakdownItem) => item.id ?? item.label;
const num = (n: number) => (Number.isFinite(n) ? Math.max(0, n) : 0);
const pct = (v: number) =>
  v > 0 && v < 1 ? "<1%" : v > 99 && v < 100 ? ">99%" : `${Math.round(v)}%`;

function useTween(target: Record<string, number>, first: number, then: number) {
  const [shown, setShown] = useState<Record<string, number>>(() =>
    Object.fromEntries(Object.keys(target).map((k) => [k, 0])),
  );
  const current = useRef(shown);
  const started = useRef(false);
  const signature = JSON.stringify(target);
  useEffect(() => {
    const to = JSON.parse(signature) as Record<string, number>;
    const from = { ...current.current };
    if (reduced()) {
      current.current = to;
      setShown(to);
      return;
    }
    const duration = started.current ? then : first;
    started.current = true;
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const e = ease(t);
      const next: Record<string, number> = {};
      for (const k in to) next[k] = (from[k] ?? 0) + (to[k] - (from[k] ?? 0)) * e;
      current.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [signature]);
  return shown;
}

export function CompactBreakdown({
  title = "Breakdown",
  items,
  periods,
  period,
  defaultPeriod,
  onPeriodChange,
  delta,
  format = defaultFormat,
  totalLabel = "Total",
  footer,
  className,
}: CompactBreakdownProps) {
  const uid = useId();
  const [innerPeriod, setInnerPeriod] = useState(defaultPeriod ?? periods?.[0]?.id);
  const activePeriod = period ?? innerPeriod;
  const [active, setActive] = useState<string | null>(null);

  const known = useRef<{ key: string; label: string; color: string }[]>([]);
  const counts = new Map<string, number>();
  const keyed = items.map((item) => {
    const base = keyOf(item);
    const n = counts.get(base) ?? 0;
    counts.set(base, n + 1);
    return { item, key: n ? `${base}#${n}` : base };
  });
  for (const { item, key } of keyed) {
    const seen = known.current.find((k) => k.key === key);
    if (seen) {
      seen.label = item.label;
      if (item.color) seen.color = item.color;
    } else {
      known.current.push({
        key,
        label: item.label,
        color: item.color ?? PALETTE[known.current.length] ?? PALETTE[PALETTE.length - 1],
      });
    }
  }

  const now = new Map(keyed.map(({ item, key }) => [key, num(item.value)]));
  const total = [...now.values()].reduce((a, b) => a + b, 0);
  const activeValid = active !== null && now.has(active) ? active : null;

  const target: Record<string, number> = {
    "#total": total,
    "#figure": activeValid ? (now.get(activeValid) ?? 0) : total,
  };
  for (const k of known.current) target[k.key] = now.get(k.key) ?? 0;
  const shown = useTween(target, 900, 620);
  const shownTotal = Math.max(shown["#total"] ?? 0, 0.0001);

  const rows = known.current
    .map((k) => ({ ...k, value: now.get(k.key) ?? 0, leaving: !now.has(k.key) }))
    .filter((r) => !r.leaving || (shown[r.key] ?? 0) > 0.5)
    .sort((a, b) => Number(a.leaving) - Number(b.leaving) || b.value - a.value);
  const order = rows.map((r) => r.key).join("|");
  const top = rows.find((r) => !r.leaving && r.value > 0);

  const rowEls = useRef(new Map<string, HTMLLIElement>());
  const tops = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const next = new Map<string, number>();
    rowEls.current.forEach((el, key) => next.set(key, el.offsetTop));
    if (!reduced()) {
      next.forEach((y, key) => {
        const before = tops.current.get(key);
        const el = rowEls.current.get(key);
        if (el && before !== undefined && before !== y) {
          el.animate([{ transform: `translateY(${before - y}px)` }, { transform: "none" }], {
            duration: 560,
            easing: EASE,
          });
        }
      });
    }
    tops.current = next;
  }, [order]);

  const switchRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);
  useLayoutEffect(() => {
    const box = switchRef.current;
    const pill = pillRef.current;
    const option = box?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!box || !pill || !option) return;
    const place = () => {
      if (!placed.current) pill.style.transition = "none";
      pill.style.width = `${option.offsetWidth}px`;
      pill.style.height = `${option.offsetHeight}px`;
      pill.style.transform = `translate(${option.offsetLeft}px, ${option.offsetTop}px)`;
      pill.style.opacity = "1";
      if (!placed.current) {
        void pill.offsetWidth;
        pill.style.transition = "";
        placed.current = true;
      }
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(box);
    return () => ro.disconnect();
  }, [activePeriod, periods?.length]);

  const choose = (id: string) => {
    if (period === undefined) setInnerPeriod(id);
    onPeriodChange?.(id);
  };
  const onSwitchKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!periods?.length) return;
    const i = periods.findIndex((p) => p.id === activePeriod);
    const to =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? i + 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? i - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? periods.length - 1
              : null;
    if (to === null) return;
    e.preventDefault();
    const next = periods[(to + periods.length) % periods.length];
    choose(next.id);
    requestAnimationFrame(() =>
      switchRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus(),
    );
  };

  const activeRow = activeValid ? rows.find((r) => r.key === activeValid) : undefined;
  const share = (key: string) => ((shown[key] ?? 0) / shownTotal) * 100;
  const hasDelta = delta !== undefined && Number.isFinite(delta);
  const up = (delta ?? 0) >= 0;

  return (
    <div
      data-slot="compact-breakdown"
      className={cn(
        "@container box-border grid w-full max-w-[360px] grid-cols-[minmax(0,1fr)] overflow-hidden rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-foreground antialiased shadow-xs forced-colors:border-[CanvasText] [&_b]:font-medium [&_b]:text-foreground",
        className,
      )}
      role="group"
      aria-labelledby={`${uid}-title`}
    >
      <div
        data-slot="compact-breakdown-body"
        className="px-4 pt-4 pb-2.5 @max-[320px]:px-3.5 @max-[320px]:pt-3.5 @max-[320px]:pb-2"
      >
        <header
          data-slot="compact-breakdown-head"
          className="flex min-h-7 flex-wrap items-center justify-between gap-x-3 gap-y-2"
        >
          <h3
            id={`${uid}-title`}
            data-slot="compact-breakdown-title"
            className="m-0 max-w-full min-w-0 wrap-anywhere text-[15px] leading-6 font-medium text-foreground"
            title={title}
            dir="auto"
          >
            {title}
          </h3>
          {periods && periods.length > 1 && (
            <div
              ref={switchRef}
              data-slot="compact-breakdown-switch"
              className="relative flex max-w-full min-w-0 flex-none flex-wrap gap-1 @max-[320px]:gap-0.5"
              role="radiogroup"
              aria-label="Period"
              onKeyDown={onSwitchKey}
            >
              <span
                ref={pillRef}
                data-slot="compact-breakdown-pill"
                className="pointer-events-none absolute top-0 left-0 rounded-sm bg-muted opacity-0 [transition:transform_200ms_cubic-bezier(0.25,0.9,0.3,1),width_200ms_cubic-bezier(0.25,0.9,0.3,1)] motion-reduce:transition-none forced-colors:border forced-colors:border-[Highlight]"
                aria-hidden="true"
              />
              {periods.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={p.id === activePeriod}
                  tabIndex={p.id === activePeriod ? 0 : -1}
                  data-slot="compact-breakdown-option"
                  className="relative z-1 m-0 min-h-7 max-w-full flex-none cursor-pointer wrap-anywhere rounded-sm border-0 bg-transparent px-2.5 py-1 text-[13px] leading-5 font-medium text-muted-foreground shadow-[inset_0_0_0_0.5px_var(--border)] [transition:color_90ms_ease,background-color_90ms_ease] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-[checked=true]:text-foreground motion-reduce:transition-none @max-[320px]:px-2 @max-[250px]:px-1.5 [@media(hover:hover)]:aria-[checked=false]:hover:bg-muted/50 [@media(hover:none)_and_(pointer:coarse)]:min-h-8 [@media(hover:none)_and_(pointer:coarse)]:px-2.5 [@media(hover:none)_and_(pointer:coarse)]:py-1.5 forced-colors:border forced-colors:border-[ButtonText] forced-colors:aria-[checked=true]:border-[Highlight]"
                  title={p.label}
                  onClick={() => choose(p.id)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}
        </header>

        <div data-slot="compact-breakdown-figure" className="mt-3.5 flex items-center gap-2">
          <p
            data-slot="compact-breakdown-big"
            className="m-0 text-[24px] leading-8 font-medium tracking-[-0.02em] text-foreground tabular-nums"
            aria-hidden="true"
          >
            {format(shown["#figure"] ?? 0)}
          </p>
          {hasDelta && !activeRow && (
            <span
              key={`${activePeriod}-${delta}`}
              data-slot="compact-breakdown-delta"
              className="inline-flex h-5 items-center gap-0.5 rounded-[5px] bg-destructive-soft ps-1 pe-1.5 text-xs leading-4 font-medium text-destructive tabular-nums data-[up]:bg-success-soft data-[up]:text-success motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:duration-[380ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
              data-up={up || undefined}
            >
              <svg
                viewBox="0 0 12 12"
                className="block size-3 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.3]"
                aria-hidden="true"
              >
                <path
                  d={up ? "M6 9.5v-7M2.8 5.6 6 2.4l3.2 3.2" : "M6 2.5v7M2.8 6.4 6 9.6l3.2-3.2"}
                />
              </svg>
              {Math.abs(delta ?? 0).toLocaleString("en-US", { maximumFractionDigits: 1 })}%
            </span>
          )}
        </div>
        <p
          data-slot="compact-breakdown-caption"
          className="m-0 h-4 overflow-hidden text-xs leading-4 text-muted-foreground tabular-nums"
          aria-hidden="true"
        >
          <span
            key={activeRow?.key ?? "#total"}
            data-slot="compact-breakdown-caption-in"
            className="inline-flex max-w-full items-center gap-1.5 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
          >
            {activeRow ? (
              <>
                <i
                  data-slot="compact-breakdown-swatch"
                  className="size-2 flex-none rounded-[2px] forced-colors:border forced-colors:border-[CanvasText]"
                  style={{ background: activeRow.color }}
                />
                <span
                  data-slot="compact-breakdown-caption-label"
                  className="min-w-0 truncate"
                  dir="auto"
                >
                  {activeRow.label}
                </span>
                <span data-slot="compact-breakdown-caption-share" className="flex-none">
                  · {pct(share(activeRow.key))}
                </span>
              </>
            ) : (
              totalLabel
            )}
          </span>
        </p>
        <p className="sr-only m-0">
          {totalLabel}: {format(total)}
          {hasDelta
            ? `, ${up ? "up" : "down"} ${Math.abs(delta ?? 0).toLocaleString("en-US", { maximumFractionDigits: 1 })}% against the previous period`
            : ""}
        </p>

        <div
          data-slot="compact-breakdown-bar"
          className="mt-4 flex h-1.5 gap-0.5 rounded-[3px] p-0"
          data-active={activeValid ? "" : undefined}
          aria-hidden="true"
          onPointerLeave={() => setActive(null)}
        >
          {known.current.map((k) => {
            const w = share(k.key);
            const isActive = k.key === activeValid;
            const isDimmed = activeValid !== null && !isActive;
            return w > 0.05 ? (
              <span
                key={k.key}
                data-slot="compact-breakdown-seg"
                className={cn(
                  "h-full min-w-0.5 shrink basis-0 rounded-[1.5px] first:rounded-s-[3px] last:rounded-e-[3px] [transition:opacity_160ms_ease,transform_200ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                  isActive && "scale-y-150",
                  isDimmed && "opacity-30",
                )}
                data-active={isActive || undefined}
                style={{ flexGrow: w, background: k.color }}
                onPointerEnter={() => now.has(k.key) && setActive(k.key)}
              />
            ) : null;
          })}
        </div>

        <ul
          data-slot="compact-breakdown-list"
          className="relative m-0 mt-2.5 grid list-none p-0"
          data-active={activeValid ? "" : undefined}
          onPointerLeave={() => setActive(null)}
        >
          {rows.map((r) => {
            const isActive = r.key === activeValid;
            const isDimmed = activeValid !== null && !isActive;
            return (
              <li
                key={r.key}
                ref={(el) => {
                  if (el) rowEls.current.set(r.key, el);
                  else rowEls.current.delete(r.key);
                }}
                data-slot="compact-breakdown-row"
                className="grid grid-rows-[1fr] [transition:grid-template-rows_320ms_cubic-bezier(0.22,1,0.36,1),opacity_200ms_ease] data-[leaving]:pointer-events-none data-[leaving]:grid-rows-[0fr] data-[leaving]:opacity-0 motion-reduce:transition-none"
                data-leaving={r.leaving || undefined}
              >
                <div
                  data-slot="compact-breakdown-item"
                  className={cn(
                    "-mx-2 flex h-8 min-h-0 cursor-default items-center gap-2.5 overflow-hidden rounded-sm px-2 [transition:background-color_90ms_ease-out,opacity_160ms_ease] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-10",
                    isActive && "bg-muted/50",
                    isDimmed && "opacity-45",
                  )}
                  tabIndex={r.leaving ? -1 : 0}
                  data-active={isActive || undefined}
                  onPointerEnter={() => !r.leaving && setActive(r.key)}
                  onFocus={() => !r.leaving && setActive(r.key)}
                  onBlur={() => setActive(null)}
                >
                  <i
                    data-slot="compact-breakdown-swatch"
                    className="size-2 flex-none rounded-[2px] forced-colors:border forced-colors:border-[CanvasText]"
                    style={{ background: r.color }}
                  />
                  <span
                    data-slot="compact-breakdown-label"
                    className="min-w-0 flex-1 truncate text-foreground"
                    title={r.label}
                    dir="auto"
                  >
                    {r.label}
                  </span>
                  <span
                    data-slot="compact-breakdown-value"
                    className="flex-none font-medium whitespace-nowrap text-foreground tabular-nums"
                  >
                    {format(shown[r.key] ?? 0)}
                  </span>
                  <span
                    data-slot="compact-breakdown-share"
                    className="w-[34px] flex-none text-end text-xs leading-4 whitespace-nowrap text-muted-foreground tabular-nums @max-[250px]:hidden"
                  >
                    {pct(share(r.key))}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {footer !== null && (
        <div
          data-slot="compact-breakdown-foot"
          className="flex min-h-10 items-center overflow-hidden border-t-[0.5px] border-border/80 px-4 text-xs leading-4 whitespace-nowrap text-muted-foreground @max-[320px]:px-3.5 [@media(hover:none)_and_(pointer:coarse)]:min-h-11"
        >
          {footer ??
            (top && (
              <span
                key={top.key}
                data-slot="compact-breakdown-foot-in"
                className="truncate motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:duration-[320ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
              >
                Largest:{" "}
                <b title={top.label} dir="auto">
                  {top.label}
                </b>
              </span>
            ))}
        </div>
      )}
    </div>
  );
}
