"use client";

import { glide } from "../internal/layout";
import { cva } from "class-variance-authority";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type UsageItem = {
  label: string;
  value: number;
  color?: string;
};

export type UsageLimit = {
  label: string;
  used: number;
  total?: number | null;
  unit?: string;
  decimals?: number;
};

export type UsageDay = {
  label: string;
  value: number | null;
};

export type UsagePeriod = { id: string; label: string };

export type UsageState = "ok" | "warn" | "limit";

export type UsageMeterProps = {
  total: number;
  used: UsageItem[];
  limits?: UsageLimit[];
  periods?: UsagePeriod[];
  period?: string;
  defaultPeriod?: string;
  onPeriodChange?: (id: string) => void;
  resetAt?: Date | string | number;
  daily?: UsageDay[];
  onUpgrade?: (state: UsageState) => void;
  title?: string;
  plan?: string;
  unit?: string;
  warnAt?: number;
  upgradeLabel?: string;
  topUpLabel?: string;
  className?: string;
};

const fmt = (n: number, digits = 0) =>
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n);

const withUnit = (text: string, unit?: string) => (unit ? `${text}\u00A0${unit}` : text);
const fmtDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const fmtFar = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const num = (n: number | null | undefined) => (typeof n === "number" && Number.isFinite(n) ? n : 0);

const fmtSome = (n: number, shown: number) => (n > 0 && n < 1 ? "<1" : fmt(shown));

function resetText(at: Date) {
  const days = Math.ceil((at.getTime() - Date.now()) / 864e5);
  if (days <= 0) return "Resets today";
  if (days === 1) return "Resets tomorrow";
  if (days > 60) return `Resets ${fmtFar.format(at)}`;
  return `Resets in ${days}\u00A0days`;
}

const PALETTE = [
  "var(--info)",
  "color-mix(in srgb, var(--info) 65%, var(--card))",
  "color-mix(in srgb, var(--info) 40%, var(--card))",
  "color-mix(in srgb, var(--info) 22%, var(--card))",
  "color-mix(in srgb, var(--foreground) 16%, var(--card))",
];
const ease = (t: number) => 1 - Math.pow(1 - t, 4);

const pctBadgeVariants = cva(
  "inline-flex h-5 flex-none items-center gap-[5px] rounded-[5px] px-1.5 text-xs leading-4 font-medium tabular-nums transition-[color,background-color] duration-[260ms] ease-in-out motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      state: {
        ok: "bg-muted text-muted-foreground",
        warn: "bg-warning-soft text-warning",
        limit: "bg-destructive-soft text-destructive",
      },
    },
    defaultVariants: {
      state: "ok",
    },
  },
);

const statusDotVariants = cva(
  "inline-block size-1.5 flex-none rounded-full animate-in fade-in-0 zoom-in-75 duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] fill-mode-both motion-reduce:animate-none",
  {
    variants: {
      state: {
        ok: "bg-warning",
        warn: "bg-warning",
        limit: "bg-destructive",
      },
    },
    defaultVariants: {
      state: "warn",
    },
  },
);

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

    const live = Object.values(to).some((v) => v !== 0);
    const duration = live && !started.current ? first : then;
    if (live) started.current = true;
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
  return (key: string) => shown[key] ?? 0;
}

type Row = UsageItem & { color: string; leaving?: boolean };

function merge(prev: Row[], next: Row[]) {
  const out = [...next];
  prev.forEach((p, i) => {
    if (next.some((n) => n.label === p.label)) return;
    out.splice(Math.min(i, out.length), 0, { ...p, value: 0, leaving: true });
  });
  return out;
}

export function UsageMeter({
  total,
  used,
  limits = [],
  periods,
  period,
  defaultPeriod,
  onPeriodChange,
  resetAt,
  daily,
  onUpgrade,
  title = "Usage",
  plan,
  unit = "credits",
  warnAt = 0.8,
  upgradeLabel = "Upgrade",
  topUpLabel = "Add credits",
  className,
}: UsageMeterProps) {
  const uid = useId();
  const root = useRef<HTMLElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const switchRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const actionRef = useRef<HTMLButtonElement>(null);
  const actionInner = useRef<HTMLSpanElement>(null);

  const [ownPeriod, setOwnPeriod] = useState(defaultPeriod ?? periods?.[0]?.id);
  const activePeriod = period ?? ownPeriod;
  const [visible, setVisible] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [tipLabel, setTipLabel] = useState<string | null>(null);
  const [day, setDay] = useState<number | null>(null);
  const [announce, setAnnounce] = useState("");

  const colors = useRef(new Map<string, string>());
  const colorOf = (item: UsageItem) => {
    if (item.color) return item.color;
    if (!colors.current.has(item.label))
      colors.current.set(item.label, PALETTE[colors.current.size % PALETTE.length]);
    return colors.current.get(item.label)!;
  };
  const incoming: Row[] = used.map((u) => ({ ...u, color: colorOf(u) }));

  const [rows, setRows] = useState<Row[]>(incoming);
  const usedKey = used.map((u) => `${u.label}:${u.value}:${u.color ?? ""}`).join("|");
  const firstRows = useRef(true);
  useLayoutEffect(() => {
    if (firstRows.current) {
      firstRows.current = false;
      return;
    }
    setRows((prev) =>
      merge(
        prev.filter((p) => !p.leaving),
        incoming,
      ),
    );
    const t = window.setTimeout(() => setRows((list) => list.filter((r) => !r.leaving)), 460);
    return () => clearTimeout(t);
  }, [usedKey]);

  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  total = Math.max(0, num(total));
  const sum = used.reduce((s, u) => s + Math.max(0, num(u.value)), 0);

  const share = total > 0 ? sum / total : sum > 0 ? Infinity : 0;
  const state: UsageState = share >= 1 ? "limit" : share >= warnAt ? "warn" : "ok";

  const scale = Math.max(total, sum) || 1;

  const target: Record<string, number> = {
    used: sum,
    left: Math.max(0, total - sum),
    pct: Math.min(share * 100, 1000),
  };
  rows.forEach((r) => (target[`r:${r.label}`] = r.leaving ? 0 : Math.max(0, num(r.value))));
  limits.forEach((l) => (target[`l:${l.label}`] = num(l.used)));
  daily?.forEach((d, i) => (target[`d:${i}`] = num(d.value)));
  if (!visible) for (const k in target) target[k] = 0;
  const tween = useTween(target, 1200, 650);

  let cursor = 0;
  const segments = rows.map((r) => {
    const width = (tween(`r:${r.label}`) / scale) * 100;
    const seg = { ...r, left: cursor, width };
    cursor += width;
    return seg;
  });
  const activeRow = rows.find((r) => r.label === active && !r.leaving);
  const tipRow = rows.find((r) => r.label === tipLabel);
  const tipSeg = segments.find((s) => s.label === tipLabel);
  const tipCenter = tipSeg ? Math.min(100, Math.max(0, tipSeg.left + tipSeg.width / 2)) : 50;

  const highlight = (label: string | null) => {
    setActive(label);
    if (label) setTipLabel(label);
  };

  const segmentAt = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * 100;
    return (
      segments.find((s) => !s.leaving && s.width > 0 && x >= s.left && x <= s.left + s.width)
        ?.label ?? null
    );
  };
  const onBarKey = (e: KeyboardEvent) => {
    const list = rows.filter((r) => !r.leaving && r.value > 0);
    if (!list.length) return;
    const i = list.findIndex((r) => r.label === active);
    if (e.key === "ArrowRight") highlight(list[(i + 1) % list.length].label);
    else if (e.key === "ArrowLeft") highlight(list[(i - 1 + list.length) % list.length].label);
    else if (e.key === "Escape") highlight(null);
    else return;
    e.preventDefault();
  };

  const days = daily ?? [];
  const dayMax = Math.max(1, ...days.map((d) => num(d.value)));
  const past = days.filter((d) => d.value !== null);
  const average = past.length ? past.reduce((s, d) => s + num(d.value), 0) / past.length : 0;
  const dayAt = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) / box.width) * days.length);
    return Math.min(days.length - 1, Math.max(0, i));
  };
  const onSparkKey = (e: KeyboardEvent) => {
    if (!days.length) return;
    if (e.key === "ArrowRight") setDay((d) => Math.min(days.length - 1, d === null ? 0 : d + 1));
    else if (e.key === "ArrowLeft")
      setDay((d) => Math.max(0, d === null ? days.length - 1 : d - 1));
    else if (e.key === "Escape") setDay(null);
    else return;
    e.preventDefault();
  };
  const hoveredDay = day !== null ? days[day] : undefined;

  const lastLength = useRef(days.length);
  const regrow = useRef(false);
  if (lastLength.current !== days.length) {
    lastLength.current = days.length;
    regrow.current = true;
  }

  const choose = (id: string) => {
    if (id === activePeriod) return;
    if (period === undefined) setOwnPeriod(id);
    onPeriodChange?.(id);
    setActive(null);
    setDay(null);
  };
  const onSwitchKey = (e: KeyboardEvent) => {
    if (!periods?.length) return;
    const i = periods.findIndex((p) => p.id === activePeriod);
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % periods.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp")
      next = (i - 1 + periods.length) % periods.length;
    if (next < 0) return;
    e.preventDefault();
    choose(periods[next].id);
    switchRef.current?.querySelectorAll<HTMLButtonElement>("[role=radio]")[next]?.focus();
  };

  useLayoutEffect(() => {
    glide(switchRef.current, pillRef.current, '[aria-checked="true"]');
  });
  useLayoutEffect(() => {
    const list = switchRef.current;
    if (!list) return;
    const ro = new ResizeObserver(() => glide(list, pillRef.current, '[aria-checked="true"]'));
    ro.observe(list);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const card = cardRef.current;
    const inner = innerRef.current;
    if (!card || !inner) return;
    const set = () => (card.style.height = `${inner.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const box = actionRef.current;
    const inner = actionInner.current;
    if (!box || !inner) return;
    const set = () => (box.style.width = `${inner.offsetWidth}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  const lastState = useRef(state);
  useEffect(() => {
    if (lastState.current === state) return;
    lastState.current = state;
    setAnnounce(
      state === "limit"
        ? `${title}: limit reached, ${fmt(sum)} of ${fmt(total)} ${unit} used`
        : state === "warn"
          ? `${title}: running low, ${Math.round(share * 100)}% of ${unit} used`
          : `${title}: ${fmt(sum)} of ${fmt(total)} ${unit} used`,
    );
  }, [state]);

  const resetDate = resetAt !== undefined ? new Date(resetAt) : null;
  const reset = resetDate && !Number.isNaN(resetDate.getTime()) ? resetDate : null;
  const strong = state !== "ok";
  const pct = tween("pct");

  return (
    <section
      ref={root}
      data-slot="usage-meter"
      className={cn(
        "@container relative box-border grid w-full max-w-[460px] grid-cols-[minmax(0,1fr)] rounded-lg border border-border/70 bg-card text-start font-sans text-[13px] leading-5 font-normal text-foreground antialiased shadow-xs forced-colors:border-[CanvasText]",
        className,
      )}
      aria-labelledby={`${uid}-title`}
      data-state={state}
    >
      <div
        ref={cardRef}
        data-slot="usage-meter-card"
        className="overflow-hidden rounded-t-lg transition-[height] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
      >
        <div
          ref={innerRef}
          data-slot="usage-meter-inner"
          className="flow-root p-4 @max-[400px]:p-3.5"
        >
          <header
            data-slot="usage-meter-head"
            className="flex min-w-0 flex-wrap items-start gap-x-2 gap-y-2.5"
          >
            <div data-slot="usage-meter-heading" className="min-w-0 max-w-full grow shrink-0">
              <h3
                id={`${uid}-title`}
                data-slot="usage-meter-title"
                className="m-0 text-[15px] leading-6 font-medium wrap-anywhere text-foreground"
                title={title}
                dir="auto"
              >
                {title}
              </h3>
              {(plan || reset) && (
                <p
                  data-slot="usage-meter-sub"
                  className="m-0 text-xs leading-4 wrap-anywhere text-muted-foreground"
                  title={[plan, reset && resetText(reset)].filter(Boolean).join(" · ")}
                >
                  {plan}
                  {plan && reset && <span className="mx-1.5 text-muted-foreground/50">·</span>}
                  {reset && (
                    <time
                      dateTime={reset.toISOString()}
                      title={`Resets on ${fmtDate.format(reset)}`}
                    >
                      {resetText(reset)}
                    </time>
                  )}
                </p>
              )}
            </div>
            {periods && periods.length > 1 && (
              <div
                ref={switchRef}
                data-slot="usage-meter-switch"
                className="relative flex max-w-full flex-none flex-wrap gap-1.5 @max-[400px]:gap-1"
                role="radiogroup"
                aria-label="Period"
                onKeyDown={onSwitchKey}
              >
                <span
                  ref={pillRef}
                  data-slot="usage-meter-pill"
                  className="pointer-events-none absolute top-0 left-0 rounded-sm bg-muted opacity-0 transition-[transform,width,height,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none forced-colors:border forced-colors:border-[Highlight]"
                  aria-hidden="true"
                />
                {periods.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={p.id === activePeriod}
                    tabIndex={p.id === activePeriod ? 0 : -1}
                    data-slot="usage-meter-option"
                    className="relative z-[1] m-0 min-h-7 max-w-full flex-none cursor-pointer rounded-sm border-0 bg-transparent px-2.5 py-1 font-[inherit] text-[13px] leading-5 font-medium wrap-anywhere text-muted-foreground ring-1 ring-border/70 ring-inset [-webkit-tap-highlight-color:transparent] transition-[color,background-color] duration-200 ease-in-out focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-checked:text-foreground motion-reduce:transition-none @max-[400px]:px-2 @max-[300px]:px-1.5 [@media(hover:hover)]:aria-[checked=false]:hover:bg-muted/50 [@media(hover:hover)]:aria-[checked=false]:hover:text-foreground [@media(hover:none)_and_(pointer:coarse)]:min-h-[34px] [@media(hover:none)_and_(pointer:coarse)]:px-2.5 [@media(hover:none)_and_(pointer:coarse)]:py-[7px] forced-colors:border forced-colors:border-[ButtonText] forced-colors:aria-checked:bg-[Highlight] forced-colors:aria-checked:text-[HighlightText]"
                    title={p.label}
                    onClick={() => choose(p.id)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
          </header>

          <div
            data-slot="usage-meter-figure"
            className="mt-3.5 flex items-center justify-between gap-3"
          >
            <p className="m-0 flex min-w-0 flex-wrap items-baseline gap-x-2">
              <span
                data-slot="usage-meter-big"
                className="text-2xl leading-8 font-medium tracking-[-0.24px] text-foreground tabular-nums"
              >
                {fmt(tween("used"))}
              </span>
              <span
                data-slot="usage-meter-of"
                className="text-xs leading-4 whitespace-nowrap text-muted-foreground tabular-nums"
              >
                of {withUnit(fmt(total), unit)}
              </span>
            </p>
            <span
              data-slot="usage-meter-pct"
              className={pctBadgeVariants({ state })}
              data-state={state}
            >
              {strong && (
                <span
                  data-slot="usage-meter-dot"
                  className={statusDotVariants({ state })}
                  aria-hidden="true"
                />
              )}
              {pct > 999 ? ">999" : fmt(pct)}%
            </span>
          </div>

          <div
            data-slot="usage-meter-bar"
            className="relative mt-2.5 cursor-default rounded-[4px] py-1 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(hover:none)_and_(pointer:coarse)]:mt-1 [@media(hover:none)_and_(pointer:coarse)]:py-2.5"
            tabIndex={0}
            role="group"
            aria-label={`${fmt(sum)} of ${fmt(total)} ${unit} used – arrow keys read each category`}
            data-active={activeRow ? "" : undefined}
            onPointerMove={(e) => e.pointerType === "mouse" && highlight(segmentAt(e))}
            onPointerLeave={(e) => e.pointerType === "mouse" && highlight(null)}
            onPointerUp={(e) => {
              if (e.pointerType === "mouse") return;
              const label = segmentAt(e);
              highlight(label === active ? null : label);
            }}
            onKeyDown={onBarKey}
            onBlur={() => highlight(null)}
          >
            <div
              data-slot="usage-meter-track"
              className="flex h-2 overflow-hidden rounded-[4px] bg-muted forced-colors:border forced-colors:border-[CanvasText]"
              role="meter"
              aria-labelledby={`${uid}-title`}
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={Math.min(sum, total)}
              aria-valuetext={`${fmt(sum)} of ${fmt(total)} ${unit}`}
            >
              {segments.map((s) => (
                <span
                  key={s.label}
                  data-slot="usage-meter-segment"
                  className={cn(
                    "relative h-full flex-none overflow-hidden transition-opacity duration-200 ease-in-out after:absolute after:inset-y-0 after:end-0 after:w-0.5 after:bg-card after:content-[''] motion-reduce:transition-none",
                    activeRow && s.label !== active && "opacity-30",
                  )}
                  data-active={s.label === active || undefined}
                  style={{ width: `${s.width}%`, background: s.color }}
                />
              ))}
            </div>
            <div
              data-slot="usage-meter-tooltip"
              className="pointer-events-none absolute bottom-[calc(100%+6px)] z-[2] grid max-w-full gap-0.5 rounded-md border border-border/70 bg-popover px-2.5 pt-1.5 pb-[7px] whitespace-nowrap opacity-0 shadow-float [transform:translate(var(--ui-umc-tip-x),4px)_scale(0.97)] transition-[left,transform,opacity] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-[open]:opacity-100 data-[open]:[transform:translate(var(--ui-umc-tip-x),0)_scale(1)] motion-reduce:transition-none forced-colors:border-[CanvasText]"
              data-open={activeRow ? "" : undefined}
              style={{ left: `${tipCenter}%`, ["--ui-umc-tip-x" as string]: `${-tipCenter}%` }}
              aria-live="polite"
            >
              {tipRow && (
                <>
                  <span className="flex items-center gap-1.5 text-xs leading-4 text-muted-foreground">
                    <span
                      className="size-2 flex-none rounded-[2px]"
                      style={{ background: tipRow.color }}
                    />
                    <span className="min-w-0 truncate" dir="auto">
                      {tipRow.label}
                    </span>
                  </span>
                  <span className="text-[13px] leading-5 font-medium text-foreground tabular-nums">
                    {withUnit(fmtSome(num(tipRow.value), num(tipRow.value)), unit)}
                    <span className="font-normal text-muted-foreground">
                      {" "}
                      · {fmt(sum ? (num(tipRow.value) / sum) * 100 : 0)}%
                    </span>
                  </span>
                </>
              )}
            </div>
          </div>

          <ul
            data-slot="usage-meter-legend"
            className="m-0 mt-2.5 grid list-none p-0"
            aria-label="By category"
            data-active={activeRow ? "" : undefined}
          >
            {rows.map((r) => {
              const v = tween(`r:${r.label}`);
              return (
                <li
                  key={r.label}
                  data-slot="usage-meter-row"
                  className="grid grid-rows-[1fr] transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] animate-in fade-in-0 slide-in-from-top-1 fill-mode-both data-[leaving]:pointer-events-none data-[leaving]:grid-rows-[0fr] data-[leaving]:opacity-0 data-[leaving]:[transition-delay:80ms] motion-reduce:animate-none motion-reduce:transition-none"
                  data-leaving={r.leaving || undefined}
                >
                  <div
                    data-slot="usage-meter-item"
                    className={cn(
                      "-mx-2 flex h-8 min-h-0 items-center gap-2.5 overflow-hidden rounded-sm px-2 transition-[background-color,opacity] duration-200 ease-out motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-9",
                      !r.leaving && r.label === active && "bg-muted/60",
                      activeRow && r.label !== active && "opacity-45",
                    )}
                    data-active={r.label === active || undefined}
                    onPointerEnter={(e) =>
                      e.pointerType === "mouse" && !r.leaving && highlight(r.label)
                    }
                    onPointerLeave={(e) => e.pointerType === "mouse" && highlight(null)}
                    onPointerUp={(e) =>
                      e.pointerType !== "mouse" &&
                      !r.leaving &&
                      highlight(r.label === active ? null : r.label)
                    }
                  >
                    <span
                      className="size-2 flex-none rounded-[2px]"
                      style={{ background: r.color }}
                    />
                    <span
                      className="min-w-0 flex-1 truncate text-foreground"
                      title={r.label}
                      dir="auto"
                    >
                      {r.label}
                    </span>
                    <span className="font-medium text-foreground tabular-nums">
                      {fmtSome(num(r.value), v)}
                    </span>
                    <span className="w-10 text-end text-xs leading-4 text-muted-foreground tabular-nums @max-[300px]:w-[34px]">
                      {fmt(tween("used") ? (v / tween("used")) * 100 : 0)}%
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>

          {days.length > 0 && (
            <div data-slot="usage-meter-daily" className="mt-3.5">
              <div
                data-slot="usage-meter-daily-head"
                className="flex items-center justify-between gap-3 text-xs leading-4 whitespace-nowrap text-muted-foreground"
              >
                <span className="text-[10px] leading-4 font-medium tracking-[0.5px] uppercase">
                  Per day
                </span>
                <span
                  data-slot="usage-meter-daily-read"
                  className="tabular-nums animate-in fade-in-0 slide-in-from-bottom-1 blur-in-2 duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] fill-mode-both motion-reduce:animate-none [&_b]:font-medium [&_b]:text-foreground"
                  key={hoveredDay ? `d${day}` : "avg"}
                >
                  {hoveredDay ? (
                    <>
                      {hoveredDay.label} ·{" "}
                      <b>
                        {hoveredDay.value === null ? "–" : withUnit(fmt(hoveredDay.value), unit)}
                      </b>
                    </>
                  ) : (
                    <>
                      Avg <b>{fmt(average)}</b> / day
                    </>
                  )}
                </span>
              </div>
              <div
                data-slot="usage-meter-spark"
                className={cn(
                  "mt-2 flex h-8 cursor-default items-stretch rounded-[4px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
                  days.length > 120
                    ? "gap-0"
                    : days.length > 45
                      ? "gap-px"
                      : days.length <= 14
                        ? "gap-[5px]"
                        : "gap-0.5",
                )}
                key={days.length}
                tabIndex={0}
                role="img"
                aria-label={`${title} per day, ${fmt(average)} ${unit} on average – arrow keys read each day`}
                data-hover={day !== null || undefined}
                data-regrow={regrow.current || undefined}
                data-few={days.length <= 14 || undefined}
                data-many={days.length > 45 ? (days.length > 120 ? "dense" : "") : undefined}
                onPointerMove={(e) => setDay(dayAt(e))}
                onPointerDown={(e) => setDay(dayAt(e))}
                onPointerLeave={(e) => e.pointerType === "mouse" && setDay(null)}
                onKeyDown={onSparkKey}
                onBlur={() => setDay(null)}
              >
                {days.map((d, i) => (
                  <span
                    key={i}
                    data-slot="usage-meter-day"
                    className="flex min-w-0 flex-1 items-end"
                    data-future={d.value === null || undefined}
                    data-active={i === day || undefined}
                    style={{ ["--i" as string]: i }}
                  >
                    <span
                      className={cn(
                        "w-full origin-bottom rounded-[2px] transition-[background-color,opacity] duration-150 ease-in-out motion-reduce:transition-none",
                        d.value === null
                          ? "h-0.5 bg-muted"
                          : i === day
                            ? "bg-info forced-colors:bg-[Highlight]"
                            : "bg-foreground/15 dark:bg-foreground/20 forced-colors:bg-[CanvasText]",
                        day !== null && i !== day && "opacity-60",
                        regrow.current &&
                          "animate-[scale-y_520ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none",
                      )}
                      style={{
                        height:
                          d.value === null
                            ? undefined
                            : `${Math.max(4, (tween(`d:${i}`) / dayMax) * 100)}%`,
                        animationDelay: regrow.current ? `${i * 18}ms` : undefined,
                      }}
                    />
                  </span>
                ))}
              </div>
            </div>
          )}

          {limits.length > 0 && (
            <ul
              data-slot="usage-meter-limits"
              className="m-0 mt-4 grid list-none grid-cols-[repeat(var(--n,3),minmax(0,1fr))] gap-x-[18px] gap-y-3 border-t border-border/70 p-0 pt-3.5 @max-[400px]:grid-cols-[minmax(0,1fr)] @max-[400px]:gap-3"
              aria-label="Plan limits"
              style={{ ["--n" as string]: Math.min(3, limits.length) }}
            >
              {limits.map((l) => {
                const unlimited = l.total == null || !isFinite(l.total);
                const digits =
                  l.decimals ??
                  (Number.isInteger(num(l.used)) && (unlimited || Number.isInteger(l.total))
                    ? 0
                    : 1);
                const lused = num(l.used);
                const ratio = unlimited ? 0 : lused / Math.max(l.total!, 1e-9);
                const lstate: UsageState = unlimited
                  ? "ok"
                  : ratio >= 1
                    ? "limit"
                    : ratio >= warnAt
                      ? "warn"
                      : "ok";
                const shownUsed = tween(`l:${l.label}`);
                const totalText = unlimited
                  ? "∞"
                  : fmt(l.total!, Number.isInteger(l.total) ? 0 : digits);
                return (
                  <li
                    key={l.label}
                    data-slot="usage-meter-limit"
                    className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start @max-[400px]:grid-cols-[minmax(0,1fr)_fit-content(60%)] @max-[400px]:gap-x-3"
                    data-state={lstate}
                  >
                    <span className="flex min-w-0 items-center gap-1.5 overflow-hidden text-xs leading-4 whitespace-nowrap text-muted-foreground">
                      <span className="min-w-0 truncate" title={l.label} dir="auto">
                        {l.label}
                      </span>
                      {lstate !== "ok" && (
                        <span
                          data-slot="usage-meter-dot"
                          className={statusDotVariants({ state: lstate })}
                          role="img"
                          aria-label={lstate === "limit" ? "At the limit" : "Close to the limit"}
                        />
                      )}
                    </span>
                    <span className="wrap-anywhere font-medium text-foreground tabular-nums @max-[400px]:text-end @max-[400px]:text-xs @max-[400px]:leading-4">
                      {fmt(shownUsed, digits)}
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        of {withUnit(totalText, unlimited ? undefined : l.unit)}
                      </span>
                    </span>
                    {unlimited ? (
                      <span
                        data-slot="usage-meter-thin"
                        className="relative mt-1.5 block h-1 overflow-hidden rounded-[2px] bg-[repeating-linear-gradient(-45deg,var(--border)_0_3px,transparent_3px_6px)] @max-[400px]:col-span-full forced-colors:border forced-colors:border-[CanvasText]"
                        data-unlimited=""
                        aria-label={`${l.label}: ${fmt(lused, digits)}, unlimited`}
                        role="img"
                      />
                    ) : (
                      <span
                        data-slot="usage-meter-thin"
                        className="relative mt-1.5 block h-1 overflow-hidden rounded-[2px] bg-muted @max-[400px]:col-span-full forced-colors:border forced-colors:border-[CanvasText]"
                        role="meter"
                        aria-label={l.label}
                        aria-valuemin={0}
                        aria-valuemax={l.total!}
                        aria-valuenow={Math.min(lused, l.total!)}
                        aria-valuetext={`${fmt(lused, digits)} of ${withUnit(totalText, l.unit)}`}
                      >
                        <span
                          className={cn(
                            "absolute inset-y-0 start-0 rounded-[inherit] transition-colors duration-[260ms] ease-in-out motion-reduce:transition-none forced-colors:bg-[Highlight]",
                            lstate === "limit"
                              ? "bg-destructive"
                              : lstate === "warn"
                                ? "bg-warning"
                                : "bg-info",
                          )}
                          style={{
                            width: `${Math.min(100, (shownUsed / Math.max(l.total!, 1e-9)) * 100)}%`,
                          }}
                        />
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <div
        data-slot="usage-meter-foot"
        className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-border/70 py-1.5 ps-4 pe-2 text-xs leading-4 text-muted-foreground @max-[400px]:ps-3.5 [@media(hover:none)_and_(pointer:coarse)]:min-h-[52px]"
      >
        <span
          data-slot="usage-meter-status"
          className="flex min-w-0 items-center gap-1.5 overflow-hidden whitespace-nowrap tabular-nums animate-in fade-in-0 slide-in-from-bottom-1 blur-in-2 duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] fill-mode-both motion-reduce:animate-none [&_b]:font-medium [&_b]:text-foreground [&>:last-child]:truncate"
          key={state}
        >
          {strong && (
            <span
              data-slot="usage-meter-dot"
              className={statusDotVariants({ state })}
              aria-hidden="true"
            />
          )}
          {state === "limit" ? (
            <>
              <b>Limit reached</b>
              {sum > total && (
                <span className="text-muted-foreground">{withUnit(fmt(sum - total), "over")}</span>
              )}
            </>
          ) : (
            <>
              {state === "warn" && <b>Running low</b>}
              <span className={state === "warn" ? "text-muted-foreground" : undefined}>
                {withUnit(fmt(tween("left")), unit)} left
              </span>
            </>
          )}
        </span>
        <button
          ref={actionRef}
          type="button"
          data-slot="usage-meter-action"
          className="m-0 ms-auto inline-flex h-7 max-w-full flex-none cursor-pointer justify-center overflow-hidden rounded-sm border border-border/80 bg-card p-0 font-[inherit] text-[13px] leading-5 font-medium text-foreground shadow-xs [-webkit-tap-highlight-color:transparent] transition-[background-color,color,border-color,box-shadow,width,transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-muted/60 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring data-[strong]:border-transparent data-[strong]:bg-primary data-[strong]:text-primary-foreground data-[strong]:shadow-xs data-[strong]:animate-in data-[strong]:zoom-in-95 data-[strong]:duration-300 data-[strong]:ease-[cubic-bezier(0.34,1.56,0.64,1)] data-[strong]:hover:bg-primary/90 motion-reduce:animate-none motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-9 forced-colors:border-[ButtonText]"
          data-strong={strong || undefined}
          onClick={() => onUpgrade?.(state)}
        >
          <span
            ref={actionInner}
            data-slot="usage-meter-action-inner"
            className="inline-flex h-full flex-none items-center px-2.5 whitespace-nowrap"
          >
            <span
              key={strong ? "top-up" : "upgrade"}
              data-slot="usage-meter-action-text"
              className="animate-in fade-in-0 slide-in-from-bottom-1 blur-in-2 duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] fill-mode-both motion-reduce:animate-none"
            >
              {strong ? topUpLabel : upgradeLabel}
            </span>
          </span>
        </button>
      </div>

      <span className="sr-only" aria-live="polite">
        {announce}
      </span>
    </section>
  );
}
