"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { cancelMotionFrame, scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { isReducedMotion as reduced } from "../internal/reduced-motion";

/*
 * Metering Chart – daily usage bars with rolling totals and interactive breakdown tags.
 *   · the bars drift through a quiet palette from left to right – light blue, lilac, mauve – each fading out toward its foot
 *   · the last bar can be live: deep indigo, growing as new events arrive, with a slow sheen running across it
 *   · a header with title, a "Real-time" badge and the period; a row of totals that roll to their new values
 *   · hover, touch or the arrow keys pick a day: the other bars fade and a small inverted tag shows its value –
 *     with a breakdown, the tag opens beside the bar and lists what the day was made of, in percent
 *   · on first view the bars rise from the left in a wave; when values change, bars and axis ease to their new size
 */

export type MeteringPart = {
  /** What this part is, e.g. a tool, model or endpoint */
  label: string;
  value: number;
  /** A small mark before the label, e.g. the tool's or company's logo as an <svg> or <img> */
  logo?: ReactNode;
};

export type MeteringDay = {
  /** Short label for the axis, e.g. "Sep 7" */
  label: string;
  value: number;
  /** What the day is made of – shown as shares in the tag, largest first */
  breakdown?: MeteringPart[];
};

export type MeteringTotal = {
  label: string;
  value: number;
  /** Formats this total, e.g. as money – falls back to the chart's format */
  format?: (n: number) => string;
};

export type MeteringChartProps = {
  title: string;
  /** One entry per day, oldest first */
  data: MeteringDay[];
  /** Small figures under the title, e.g. Total volume and Total events – they roll when they change */
  totals?: MeteringTotal[];
  /** The span on the right, e.g. "Sep 1 – Sep 21" */
  period?: string;
  /** The last bar is today and still counting: indigo, with a sheen, and a turning spinner in the badge */
  live?: boolean;
  /** Text of the badge next to the title – "Real-time" when live; leave empty for none */
  badge?: string;
  /** Formats values in the tag and the totals */
  format?: (n: number) => string;
  /** Formats the value axis – falls back to format */
  axisFormat?: (n: number) => string;
  /** Colors the bars drift through from left to right – any CSS colors */
  colors?: string[];
  /** Color of the live bar */
  accent?: string;
  /** Height of the plot in px */
  height?: number;
  /** Quiet text when there is nothing to draw */
  emptyText?: string;
  /** How many parts of a breakdown the tag lists – the rest fold into one row */
  breakdownLimit?: number;
  /** Label of the row the smaller parts fold into */
  otherLabel?: string;
  className?: string;
};

type Share = {
  label: string;
  logo?: ReactNode;
  pct: number;
  text: string;
};

/** Light blue → periwinkle → lilac → mauve → back to a cool lavender */
const PALETTE = ["#b9dafa", "#c6d2f5", "#d4cbf3", "#dccff1", "#e8dfec", "#dcdcef", "#d2d7f3"];

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

const easeOut = (t: number) => 1 - (1 - t) ** 4;

const plain = (n: number) =>
  new Intl.NumberFormat("en-US", {
    maximumFractionDigits: Math.abs(n) < 10 ? 2 : 0,
  }).format(n);

const safe = (format: (n: number) => string, n: number) => {
  try {
    const s = format(n);
    return s == null || s === "" ? plain(n) : String(s);
  } catch {
    return plain(n);
  }
};

/** The top of the axis: a round value that splits into three clean steps – 4,500 → 3,000 → 1,500 → 0 */
function niceTop(max: number) {
  if (!finite(max) || max <= 0) return 3;
  const raw = max / 3;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s * pow >= raw) ?? 10;
  return step * pow * 3;
}

/** A color between the palette's stops, t from 0 (first bar) to 1 (last) */
function colorAt(colors: string[], t: number) {
  if (colors.length === 0) return "#c6d2f5";
  if (colors.length === 1) return colors[0];
  const at = Math.min(1, Math.max(0, t)) * (colors.length - 1);
  const i = Math.floor(at);
  const f = Math.round((at - i) * 100);
  return f === 0 || i >= colors.length - 1
    ? colors[Math.min(i, colors.length - 1)]
    : `color-mix(in srgb, ${colors[i + 1]} ${f}%, ${colors[i]})`;
}

/** A day's parts as whole percentages, largest first: the smaller ones fold into one row and the rounding always adds up to 100 */
function shares(parts: MeteringPart[] | undefined, limit: number, other: string): Share[] {
  const list = (Array.isArray(parts) ? parts : [])
    .filter((p) => p && finite(p.value) && p.value > 0)
    .map((p) => ({
      label: String(p.label ?? "").trim() || "Unnamed",
      logo: p.logo,
      value: p.value as number,
    }))
    .sort((a, b) => b.value - a.value);
  const sum = list.reduce((n, p) => n + p.value, 0);
  if (!finite(sum) || sum <= 0) return [];
  const keep = Math.max(1, Math.floor(limit));
  const rows =
    list.length > keep + 1
      ? [
          ...list.slice(0, keep),
          {
            label: other,
            logo: undefined,
            value: list.slice(keep).reduce((n, p) => n + p.value, 0),
          },
        ]
      : list;
  // Largest remainder: floor every share, then hand the missing points to the biggest remainders
  const raw = rows.map((r) => (r.value / sum) * 100);
  const whole = raw.map(Math.floor);
  let left = 100 - whole.reduce((n, v) => n + v, 0);
  raw
    .map((v, i) => ({ i, rest: v - Math.floor(v) }))
    .sort((a, b) => b.rest - a.rest)
    .forEach(({ i }) => left-- > 0 && whole[i]++);
  return rows.map((r, i) => ({
    label: r.label,
    logo: r.logo,
    pct: raw[i],
    text: whole[i] === 0 ? "<1%" : `${whole[i]}%`,
  }));
}

/** Rolls a number to its new value – from zero on first view */
function useRoll(target: number, duration = 700) {
  const [shown, setShown] = useState(() => (reduced() ? target : 0));
  const now = useRef(shown);
  now.current = shown;
  useEffect(() => {
    if (reduced()) return setShown(target);
    const from = now.current;
    if (from === target) return;
    const start = performance.now();
    let frame = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      setShown(from + (target - from) * easeOut(p));
      if (p < 1) frame = scheduleMotionFrame(step);
    };
    frame = scheduleMotionFrame(step);
    return () => cancelMotionFrame(frame);
  }, [target, duration]);
  return shown;
}

function Total({ total, format }: { total: MeteringTotal; format: (n: number) => string }) {
  const value = finite(total.value) ? total.value : 0;
  const shown = useRoll(value);
  const fmt = total.format ?? format;
  return (
    <span className="inline-flex min-w-0 items-baseline gap-1.5">
      <span className="whitespace-nowrap text-muted-foreground" dir="auto">
        {total.label}
      </span>
      <b className="text-[15px] font-medium whitespace-nowrap text-foreground" aria-hidden="true">
        {finite(total.value) ? safe(fmt, shown) : "—"}
      </b>
      <span className="sr-only">{finite(total.value) ? safe(fmt, value) : "no data"}</span>
    </span>
  );
}

export function MeteringChart({
  title,
  data = [],
  totals = [],
  period,
  live = false,
  badge,
  format = plain,
  axisFormat,
  colors = PALETTE,
  accent = "var(--ui-indigo)",
  height = 168,
  emptyText = "No usage yet",
  breakdownLimit = 4,
  otherLabel = "Other",
  className,
}: MeteringChartProps) {
  const count = data.length;
  const values = data.map((d) => (finite(d.value) ? Math.max(0, d.value) : null));
  const known = values.filter(finite);
  const empty = known.length === 0 || known.every((v) => v === 0);
  const top = niceTop(Math.max(0, ...known));
  const steps = [top, (top * 2) / 3, top / 3, 0];
  const badgeText = badge ?? (live ? "Real-time" : "");
  const axisLabels = steps.map((v) => safe(axisFormat ?? format, v));

  // A few dates under the bars – every few days, so they never crowd
  const every = Math.max(1, Math.ceil(count / 3.5));
  const dated = (i: number) => count <= 4 || (i + 2) % every === 0;
  /** Which date this is, counted from the left – narrow cards keep only every other one */
  const dateNo = (i: number) => Array.from({ length: i }, (_, j) => j).filter(dated).length;

  const [hover, setHover] = useState<number | null>(null);
  const active = empty || hover === null ? null : Math.min(count - 1, hover);
  const [shownIndex, setShownIndex] = useState(0);
  if (active !== null && active !== shownIndex) setShownIndex(active);
  const cur = Math.min(shownIndex, Math.max(0, count - 1));
  const isLive = (i: number) => live && i === count - 1;

  const indexAt = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(0.9999, Math.max(0, (e.clientX - box.left) / (box.width || 1)));
    return Math.floor(ratio * count);
  };

  const onKey = (e: KeyboardEvent) => {
    if (empty) return;
    const from = active ?? (e.key === "ArrowLeft" ? count : -1);
    if (e.key === "ArrowRight") setHover(Math.min(count - 1, from + 1));
    else if (e.key === "ArrowLeft") setHover(Math.max(0, from - 1));
    else if (e.key === "Home") setHover(0);
    else if (e.key === "End") setHover(count - 1);
    else if (e.key === "Escape") setHover(null);
    else return;
    e.preventDefault();
  };

  const curValue = values[cur];
  const parts = curValue ? shares(data[cur]?.breakdown, breakdownLimit, otherLabel) : [];
  const wide = parts.length > 0;
  const withLogos = parts.some((p) => p.logo != null);
  const curColor = isLive(cur) ? accent : colorAt(colors, count > 1 ? cur / (count - 1) : 0);

  // The tag stays inside the plot. A plain tag sits above its bar and slides back in near the edges;
  // with a breakdown it opens beside the bar – right, or left when there is no room – centered on the chart's lines
  const plotRef = useRef<HTMLDivElement>(null);
  const tagRef = useRef<HTMLDivElement>(null);
  const [nudge, setNudge] = useState(0);
  const [place, setPlace] = useState({ x: 0, y: 0 });
  const center = count ? ((cur + 0.5) / count) * 100 : 50;

  useLayoutEffect(() => {
    const plot = plotRef.current;
    const tag = tagRef.current;
    if (!plot || !tag) return;
    const W = plot.clientWidth;
    const w = tag.offsetWidth;
    const cx = (center / 100) * W;
    if (!wide) {
      const left = cx - w / 2;
      const next = Math.round(left < 0 ? -left : left + w > W ? W - (left + w) : 0);
      if (next !== nudge) setNudge(next);
      return;
    }
    const gap = Math.min(W / Math.max(1, count) / 2, 6) + 8;
    const fitsRight = cx + gap + w <= W;
    const fitsLeft = cx - gap - w >= 0;
    const right = fitsRight || (!fitsLeft && W - cx >= cx);
    const x = Math.round(Math.max(0, Math.min(W - w, right ? cx + gap : cx - gap - w)));
    // Centered between the chart's top and bottom lines, whatever the bar's height
    const y = Math.round((plot.clientHeight - tag.offsetHeight) / 2);
    if (x !== place.x || y !== place.y) setPlace({ x, y });
  });

  return (
    <section
      data-slot="metering-chart"
      className={cn(
        "@container/mtrc box-border w-full min-w-0 rounded-lg bg-card px-4 pt-3.5 pb-3 font-sans text-[13px] leading-5 text-foreground antialiased tabular-nums shadow-card ring-1 ring-border/70 @max-[360px]/mtrc:px-3.5 @max-[360px]/mtrc:pt-3.5 @max-[360px]/mtrc:pb-2.5 forced-colors:border forced-colors:border-[CanvasText]",
        className,
      )}
      style={{ "--mtr-h": `${Math.max(48, height)}px` } as CSSProperties}
    >
      <header
        data-slot="metering-chart-head"
        className="flex items-start justify-between gap-3 @max-[360px]/mtrc:flex-wrap @max-[360px]/mtrc:gap-y-0.5"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <h3
            className="m-0 min-w-0 overflow-hidden text-[15px] leading-6 font-medium text-foreground whitespace-nowrap text-ellipsis"
            title={title}
            dir="auto"
          >
            {title}
          </h3>
          {badgeText && (
            <span
              data-slot="metering-chart-badge"
              className="inline-flex h-5 flex-none items-center gap-1.5 rounded-[5px] bg-[color-mix(in_srgb,var(--ui-pink)_10%,transparent)] px-1.5 text-[12px] leading-4 whitespace-nowrap text-[var(--ui-pink)] dark:bg-[color-mix(in_srgb,var(--ui-pink)_18%,transparent)] forced-colors:border forced-colors:border-[CanvasText]"
              data-live={live || undefined}
            >
              {live && (
                <svg
                  className="flex-none motion-safe:animate-[spin_900ms_linear_infinite]"
                  width="12"
                  height="12"
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                >
                  <circle
                    cx="8"
                    cy="8"
                    r="6"
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity="0.22"
                    strokeWidth="2"
                  />
                  <path
                    d="M8 2a6 6 0 0 1 6 6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              )}
              {badgeText}
            </span>
          )}
        </div>
        {period && (
          <span
            className="flex-none pt-1 text-[12px] leading-4 whitespace-nowrap text-muted-foreground @max-[360px]/mtrc:w-full @max-[360px]/mtrc:pt-0"
            dir="auto"
          >
            {period}
          </span>
        )}
      </header>

      {totals.length > 0 && (
        <p
          data-slot="metering-chart-totals"
          className="mt-1.5 mb-0 flex flex-wrap gap-x-5 gap-y-1 text-[13px] leading-6 @max-[360px]/mtrc:gap-x-3.5 @max-[360px]/mtrc:gap-y-0"
        >
          {totals.map((t, i) => (
            <Total key={`${t.label}-${i}`} total={t} format={format} />
          ))}
        </p>
      )}

      <div
        data-slot="metering-chart-body"
        className="mt-6 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 pb-[26px] @max-[360px]/mtrc:mt-[22px] @max-[360px]/mtrc:gap-x-2"
      >
        <div
          className="relative h-[var(--mtr-h)] min-w-6 text-[11px] leading-4 text-muted-foreground"
          aria-hidden="true"
        >
          <b className="invisible block h-0 overflow-hidden font-normal whitespace-nowrap">
            {empty ? "" : axisLabels.reduce((a, b) => (b.length > a.length ? b : a), "")}
          </b>
          {axisLabels.map((text, i) => (
            <span
              key={i}
              className="absolute right-0 block -translate-y-1/2 whitespace-nowrap"
              style={{ top: `${(i / 3) * 100}%` }}
            >
              {empty ? "" : text}
            </span>
          ))}
        </div>

        <div
          ref={plotRef}
          data-slot="metering-chart-plot"
          className={cn(
            "relative flex h-[var(--mtr-h)] touch-pan-y items-end rounded-[4px] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            empty ? "cursor-default" : "cursor-crosshair",
          )}
          tabIndex={empty ? undefined : 0}
          role="group"
          aria-label={
            empty
              ? `${title} – ${emptyText}`
              : `${title} per day – use the arrow keys to read the values`
          }
          data-empty={empty || undefined}
          data-picking={active !== null || undefined}
          onPointerMove={(e) => !empty && setHover(indexAt(e))}
          onPointerDown={(e) => !empty && setHover(indexAt(e))}
          onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}
          onBlur={() => setHover(null)}
          onKeyDown={onKey}
        >
          {steps.map((_, i) => (
            <span
              key={i}
              className="absolute right-0 left-0 h-0 border-t-[0.5px] border-dashed border-foreground/18 dark:border-foreground/14"
              style={{ top: `${(i / 3) * 100}%` }}
            />
          ))}
          {empty && (
            <p className="absolute top-1/2 left-1/2 m-0 max-w-full -translate-x-1/2 -translate-y-1/2 overflow-hidden bg-card px-2.5 text-[12px] leading-4 whitespace-nowrap text-ellipsis text-muted-foreground">
              {emptyText}
            </p>
          )}
          {!empty &&
            data.map((d, i) => {
              const v = values[i];
              const liveBar = isLive(i);
              const dim = active !== null && active !== i;
              return (
                <span
                  key={i}
                  className="relative flex h-full min-w-0 flex-1 items-end justify-center"
                  aria-hidden="true"
                >
                  {v !== null && (
                    <span
                      data-slot="metering-chart-bar"
                      className={cn(
                        "relative w-[min(11px,64%)] origin-bottom overflow-hidden rounded-[3.5px] transition-[height,opacity] duration-[600ms,180ms] ease-[cubic-bezier(0.22,1,0.36,1),ease] motion-safe:animate-[scale-y_900ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:transition-none forced-colors:bg-[Highlight]",
                        liveBar
                          ? "bg-[linear-gradient(to_bottom,var(--bar-c),color-mix(in_srgb,var(--bar-c)_58%,transparent))] after:pointer-events-none after:absolute after:inset-0 after:bg-[linear-gradient(120deg,transparent_20%,rgba(255,255,255,0.45)_50%,transparent_80%)] after:bg-[length:250%_100%] motion-safe:after:animate-[shimmer-sweep_2400ms_ease-in-out_900ms_infinite]"
                          : "bg-[linear-gradient(to_bottom,var(--bar-c),color-mix(in_srgb,var(--bar-c)_42%,transparent))] dark:bg-[linear-gradient(to_bottom,var(--bar-c),color-mix(in_srgb,var(--bar-c)_24%,transparent))] dark:saturate-[2.6] dark:brightness-[0.82]",
                        dim && "opacity-40 dark:opacity-30",
                      )}
                      data-live={liveBar || undefined}
                      data-dim={dim || undefined}
                      style={
                        {
                          height: `${Math.max(v > 0 ? 3 : 0, (v / top) * 100)}%`,
                          "--bar-c": liveBar
                            ? accent
                            : colorAt(colors, count > 1 ? i / (count - 1) : 0),
                          animationDelay: `${Math.min(i, 40) * 28}ms`,
                        } as CSSProperties
                      }
                    />
                  )}
                  {dated(i) && (
                    <span
                      className="absolute top-[calc(100%+10px)] left-1/2 -translate-x-1/2 text-[11px] leading-4 whitespace-nowrap text-muted-foreground @max-[280px]/mtrc:data-[odd]:hidden"
                      data-odd={dateNo(i) % 2 === 1 || undefined}
                    >
                      {d.label}
                    </span>
                  )}
                </span>
              );
            })}

          <div
            ref={tagRef}
            data-slot="metering-chart-tag"
            className={cn(
              "pointer-events-none absolute z-2 max-w-full bg-foreground text-[11px] leading-4 whitespace-nowrap text-background opacity-0 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
              wide
                ? "m-0 block w-[212px] translate-y-[3px] rounded-md px-2.5 pt-[7px] pb-2 transition-[left,top,opacity,transform] duration-[140ms,140ms,140ms,180ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-[open]:translate-y-0 data-[open]:opacity-100"
                : "mb-1.5 flex w-max items-baseline gap-1.5 rounded-[5px] px-[7px] py-0.5 [transform:translateX(calc(-50%+var(--mtr-nudge,0px)))_translateY(3px)] transition-[left,bottom,opacity,transform] duration-[110ms,110ms,140ms,180ms] ease-[ease-out,ease-out,ease,cubic-bezier(0.22,1,0.36,1)] data-[open]:opacity-100 data-[open]:[transform:translateX(calc(-50%+var(--mtr-nudge,0px)))]",
            )}
            data-open={active !== null || undefined}
            data-wide={wide || undefined}
            data-live={isLive(cur) || undefined}
            style={
              wide
                ? ({
                    left: `${place.x}px`,
                    top: `${place.y}px`,
                    "--bar-c": curColor,
                  } as CSSProperties)
                : ({
                    left: `${center}%`,
                    bottom: `${curValue === null || curValue === undefined ? 0 : (curValue / top) * 100}%`,
                    "--mtr-nudge": `${nudge}px`,
                  } as CSSProperties)
            }
            role="status"
            aria-live="polite"
          >
            <span className="flex min-w-0 items-baseline gap-1.5">
              <b className="font-medium">
                {curValue === null || curValue === undefined ? "—" : safe(format, curValue)}
              </b>
              <span className="overflow-hidden opacity-66 text-ellipsis" dir="auto">
                {isLive(cur) ? `${data[cur]?.label ?? ""} · live` : data[cur]?.label}
              </span>
            </span>
            {wide && (
              <span
                className="mt-1.5 grid gap-[3px] border-t-[0.5px] border-background/16 pt-1.5"
                data-logos={withLogos || undefined}
              >
                {parts.map((p, i) => (
                  <span
                    key={`${p.label}-${i}`}
                    className={cn(
                      "grid items-center gap-2",
                      withLogos
                        ? "grid-cols-[14px_minmax(0,1fr)_36px_30px]"
                        : "grid-cols-[minmax(0,1fr)_36px_30px]",
                    )}
                  >
                    {withLogos && (
                      <span
                        className="grid size-3.5 place-items-center [&_img]:block [&_img]:size-3 [&_img]:object-contain [&_svg]:block [&_svg]:size-3 [&_svg]:object-contain"
                        aria-hidden="true"
                      >
                        {p.logo ?? <i className="size-[5px] rounded-full bg-current opacity-40" />}
                      </span>
                    )}
                    <span
                      className="overflow-hidden opacity-72 text-ellipsis"
                      dir="auto"
                      title={p.label}
                    >
                      {p.label}
                    </span>
                    <span
                      className="h-1 overflow-hidden rounded-[2px] bg-background/16"
                      aria-hidden="true"
                    >
                      <span
                        className={cn(
                          "block h-full rounded-[inherit] bg-[var(--bar-c)] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                          !isLive(cur) && "dark:saturate-[2.6] dark:brightness-[0.82]",
                        )}
                        style={{ width: `${Math.max(4, p.pct)}%` }}
                      />
                    </span>
                    <span className="text-right font-medium">{p.text}</span>
                  </span>
                ))}
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
