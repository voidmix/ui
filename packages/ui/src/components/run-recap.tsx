"use client";

import { LocaleContext } from "../internal/locale";
import { cva } from "class-variance-authority";
import { useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { getActiveElement } from "../lib/dom";
import { cn } from "../lib/utils";

export type RecapKind = "needs" | "failed" | "done";

export type RecapEvent = {
  id: string;
  at: Date | string | number;
  kind: RecapKind;
  title: string;
  detail?: string;
  logo?: ReactNode;
  count?: number;
  action?: string;
  doneLabel?: string;
};

export type RunRecapProps = {
  events: RecapEvent[];
  since: Date | string | number;
  until?: Date | string | number;
  title?: string;
  onAction?: (event: RecapEvent, action: "primary" | "review") => void | Promise<unknown>;
  onUndo?: (event: RecapEvent) => void;
  onRedo?: (event: RecapEvent) => void;
  limit?: number;
  board?: boolean;
  replay?: number;
  locale?: string;
  onHover?: (event: RecapEvent | null) => void;
  className?: string;
};

type State = "open" | "working" | "resolved" | "undone";

const ms = (v: Date | string | number) =>
  v instanceof Date ? v.getTime() : typeof v === "number" ? v : new Date(v).getTime();
const span = (a: number, b: number) => {
  const m = Math.max(0, Math.round((b - a) / 60000));
  const h = Math.floor(m / 60);
  return h ? `${h}h ${m % 60 ? `${m % 60}m` : ""}`.trim() : `${m}m`;
};

const EMPTY: Record<RecapKind, string> = {
  needs: "Nothing needs you",
  failed: "Nothing failed",
  done: "Nothing done yet",
};
const LANES: { kind: RecapKind; label: string }[] = [
  { kind: "needs", label: "Needs you" },
  { kind: "failed", label: "Failed" },
  { kind: "done", label: "Done" },
];

const DOT_BG: Record<RecapKind, string> = {
  done: "bg-foreground/55 dark:bg-foreground/65",
  needs: "bg-warning",
  failed: "bg-destructive",
};

const recapButtonVariants = cva(
  "m-0 inline-flex h-6 cursor-pointer items-center gap-[5px] rounded-sm font-[inherit] text-xs font-medium whitespace-nowrap transition-[background-color,color,box-shadow,border-color,transform,opacity] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:not-disabled:scale-[0.97] disabled:cursor-default disabled:opacity-60 motion-reduce:transition-none [@media(pointer:coarse)]:min-h-8 forced-colors:border forced-colors:border-[ButtonText] forced-colors:focus-visible:outline-[Highlight] [-webkit-tap-highlight-color:transparent]",
  {
    variants: {
      variant: {
        ghost:
          "flex-none border-0 bg-transparent px-2 text-muted-foreground hover:not-disabled:bg-foreground/[0.04] dark:hover:not-disabled:bg-foreground/[0.06] hover:not-disabled:text-foreground",
        main: "min-w-0 max-w-[70%] flex-[0_1_auto] border-0 bg-card px-[9px] text-foreground shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_2px_0_rgb(0_0_0/0.4)] hover:not-disabled:shadow-[0_0_0_0.5px_var(--input),0_1px_3px_rgb(0_0_0/0.08)]",
      },
    },
    defaultVariants: {
      variant: "ghost",
    },
  },
);

const W = 1000;
const H = 100;
const TOP = 14;
const SAMPLES = 120;
const WIDTH = 0.022;
const CARD_H = 90;
const weight = (e: RecapEvent) =>
  e.kind === "done" ? 0.7 + Math.log10((e.count ?? 1) + 1) * 0.45 : 1.05;

function curve(points: { t: number; w: number }[]) {
  const at = (x: number) =>
    points.reduce((s, p) => s + p.w * Math.exp(-((x - p.t) ** 2) / (2 * WIDTH * WIDTH)), 0) + 0.04;
  const ys = Array.from({ length: SAMPLES + 1 }, (_, i) => at(i / SAMPLES));
  const max = Math.max(...ys, 0.2);
  const y = (v: number) => H - 2 - (v / max) * (H - TOP - 2);

  const pts = ys.map((v, i) => [(i / SAMPLES) * W, y(v)] as const);
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    d += ` C ${x1 + (x2 - p0[0]) / 6} ${y1 + (y2 - p0[1]) / 6}, ${x2 - (p3[0] - x1) / 6} ${y2 - (p3[1] - y1) / 6}, ${x2} ${y2}`;
  }
  return { line: d, area: `${d} L ${W} ${H} L 0 ${H} Z`, yAt: (t: number) => y(at(t)) / H };
}

export function RunRecap({
  events,
  since,
  until,
  title = "While you were away",
  onAction,
  onUndo,
  onRedo,
  limit = 3,
  board = true,
  replay = 1800,
  locale: customLocale,
  onHover,
  className,
}: RunRecapProps) {
  const id = "rcp-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const settings = useContext(LocaleContext);
  const locale = customLocale ?? settings.locale;
  const timeZone = settings.timeZone;
  const [opened] = useState(() => Date.now());
  const startTime = ms(since);
  const endTime = until === undefined ? opened : ms(until);
  const end = Number.isFinite(new Date(endTime).getTime()) ? endTime : opened;
  const start = Number.isFinite(new Date(startTime).getTime()) ? startTime : end;
  const total = Math.max(1, end - start);
  const time = useMemo(
    () => new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone }),
    [locale, timeZone],
  );

  const list = useMemo(
    () =>
      events
        .filter((e) => Number.isFinite(ms(e.at)))
        .map((e) => ({ e, t: Math.min(1, Math.max(0, (ms(e.at) - start) / total)) }))
        .sort((a, b) => a.t - b.t),
    [events, start, total],
  );
  const chart = useMemo(() => curve(list.map(({ e, t }) => ({ t, w: weight(e) }))), [list]);

  const [head, setHead] = useState(replay > 0 ? 0 : 1);
  useEffect(() => {
    if (replay <= 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return setHead(1);
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / replay);
      setHead(1 - Math.pow(1 - p, 3));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const done = window.setTimeout(() => setHead(1), replay + 150);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(done);
    };
  }, [replay]);

  const [state, setState] = useState<Record<string, State>>({});
  const [hot, setHot] = useState<string | null>(null);
  const hover = useRef(onHover);
  hover.current = onHover;
  useEffect(() => {
    hover.current?.(hot ? (events.find((e) => e.id === hot) ?? null) : null);
  }, [hot]);
  const [cursor, setCursor] = useState<number | null>(null);
  const stateOf = (key: string): State => state[key] ?? "open";
  const set = (key: string, s: State) => setState((x) => ({ ...x, [key]: s }));

  const root = useRef<HTMLElement>(null);

  const byKey = useRef(false);
  const focusNext = useRef<{ id: string; to: "main" | "undo" | "redo" } | null>(null);
  const [said, setSaid] = useState("");
  const after = (e: RecapEvent, s: State, to: "main" | "undo" | "redo", message: string) => {
    focusNext.current = byKey.current ? { id: e.id, to } : null;
    set(e.id, s);
    setSaid(message);
  };
  useEffect(() => {
    const next = focusNext.current;
    const el = root.current;
    if (!next || !el) return;
    const target = el.querySelector<HTMLElement>(
      `[data-card-id="${CSS.escape(next.id)}"] [data-focus="${next.to}"]`,
    );
    if (!target) return;
    focusNext.current = null;

    const active = getActiveElement();
    if (!active || active === document.body || el.contains(active)) target.focus();
  });
  const actionOf = (e: RecapEvent) => (e.kind === "failed" ? "Retry" : (e.action ?? "Approve"));
  const doneText = (e: RecapEvent) => (e.kind === "failed" ? "Fixed" : (e.doneLabel ?? "Done"));

  const act = (e: RecapEvent, action: "primary" | "review") => {
    if (action === "review") return void onAction?.(e, "review");
    const out = onAction?.(e, "primary");
    if (out && typeof (out as Promise<unknown>).then === "function") {
      focusNext.current = null;
      set(e.id, "working");
      setSaid(`${e.kind === "failed" ? "Retrying" : "Working on"}: ${e.title}`);
      (out as Promise<unknown>).then(
        () => after(e, "resolved", "undo", `${doneText(e)}: ${e.title}`),
        () => after(e, "open", "main", `Didn't work: ${e.title}`),
      );
    } else after(e, "resolved", "undo", `${doneText(e)}: ${e.title}`);
  };
  const undo = (e: RecapEvent) => {
    after(
      e,
      e.kind === "done" ? "undone" : "open",
      e.kind === "done" ? "redo" : "main",
      `Undone: ${e.title}`,
    );
    onUndo?.(e);
  };
  const redo = (e: RecapEvent) => {
    after(e, "open", "undo", `Redone: ${e.title}`);
    onRedo?.(e);
  };

  const seen = (t: number) => t <= head + 0.0001;
  const passed = list.filter((x) => seen(x.t));
  const open = (k: RecapKind) =>
    passed.filter((x) => x.e.kind === k && stateOf(x.e.id) !== "resolved").length;
  const count = {
    done: passed.filter(
      (x) =>
        (x.e.kind === "done" && stateOf(x.e.id) !== "undone") || stateOf(x.e.id) === "resolved",
    ).length,
    needs: open("needs"),
    failed: open("failed"),
  };

  const hotItem = hot ? list.find((x) => x.e.id === hot) : undefined;
  const hotEdge = hotItem
    ? hotItem.t < 0.15
      ? "start"
      : hotItem.t > 0.85
        ? "end"
        : undefined
    : undefined;

  // Keep hourly divisions for short runs and bound the SVG size for historical ranges.
  const gridLines = useMemo(() => {
    const hour = 3_600_000;
    const step = Math.ceil(total / (24 * hour)) * hour;
    const first = (Math.floor(start / step) + 1) * step;
    const lines: number[] = [];
    for (let tick = first; tick < end; tick += step) lines.push((tick - start) / total);
    return lines;
  }, [start, end, total]);

  return (
    <section
      ref={root}
      data-slot="agent-recap"
      onKeyDownCapture={() => (byKey.current = true)}
      onPointerDownCapture={() => (byKey.current = false)}
      className={cn(
        "@container box-border w-full min-w-0 rounded-panel bg-card px-4 pt-4 pb-3 font-sans text-[13px] leading-5 text-start text-muted-foreground shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_2px_0_rgb(0_0_0/0.4)] antialiased",
        className,
      )}
      aria-label={title}
    >
      <p className="sr-only" aria-live="polite">
        {said}
      </p>

      <header
        data-slot="agent-recap-head"
        className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2"
      >
        <div>
          <h2
            data-slot="agent-recap-title"
            className="m-0 text-[15px] leading-6 font-medium text-foreground"
          >
            {title}
          </h2>
          <p className="m-0 mt-0.5 flex items-center gap-1.5 text-xs leading-[18px] tabular-nums text-muted-foreground">
            Since {time.format(start)}
            <span className="rounded-[5px] bg-foreground/[0.05] dark:bg-foreground/[0.08] px-1.5 text-[11.5px] leading-[18px] font-medium text-foreground/80">
              {span(start, end)}
            </span>
          </p>
        </div>
        <ul
          data-slot="agent-recap-counts"
          className="m-0 flex min-w-0 flex-wrap gap-x-3 gap-y-1 p-0 pt-1 list-none text-xs leading-4 whitespace-nowrap text-muted-foreground"
          aria-label="Summary"
        >
          {(["done", "needs", "failed"] as const).map((k) => (
            <li key={k} data-kind={k} className="inline-flex items-center gap-[5px]">
              <KindIcon kind={k} />
              <b className="font-medium tabular-nums text-foreground">{count[k]}</b>{" "}
              {k === "needs" ? "need you" : k}
            </li>
          ))}
        </ul>
      </header>

      <div
        data-slot="agent-recap-chart"
        className="relative mt-3.5 h-24 cursor-crosshair"
        aria-hidden="true"
        onPointerMove={(ev) => {
          const r = ev.currentTarget.getBoundingClientRect();
          const x = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
          const near = list.reduce<{ id: string; t: number } | null>(
            (best, { e, t }) =>
              Math.abs(t - x) < 0.025 && (!best || Math.abs(t - x) < Math.abs(best.t - x))
                ? { id: e.id, t }
                : best,
            null,
          );
          setCursor(near ? near.t : x);
          setHot(near ? near.id : null);
        }}
        onPointerLeave={() => {
          setCursor(null);
          setHot(null);
        }}
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="block size-full overflow-hidden"
        >
          <defs>
            <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--foreground)" stopOpacity="0.08" />
              <stop offset="1" stopColor="var(--foreground)" stopOpacity="0" />
            </linearGradient>
            <clipPath id={`${id}-clip`}>
              <rect x="0" y="0" width={head * W} height={H} />
            </clipPath>
          </defs>
          <g className="[&_line]:stroke-foreground/[0.06] [&_line]:[stroke-width:1] dark:[&_line]:stroke-foreground/[0.07]">
            {[0.25, 0.5, 0.75].map((y) => (
              <line key={y} x1="0" x2={W} y1={y * H} y2={y * H} vectorEffect="non-scaling-stroke" />
            ))}
            {gridLines.map((x) => (
              <line key={x} x1={x * W} x2={x * W} y1="0" y2={H} vectorEffect="non-scaling-stroke" />
            ))}
          </g>
          <g clipPath={`url(#${id}-clip)`}>
            <path d={chart.area} fill={`url(#${id}-fade)`} />
            <path
              className="fill-none stroke-foreground/45 [stroke-linejoin:round] [stroke-width:1.5] dark:stroke-foreground/50 forced-colors:stroke-[CanvasText]"
              d={chart.line}
              vectorEffect="non-scaling-stroke"
            />
          </g>
        </svg>
        <span className="pointer-events-none absolute inset-0 border-y border-foreground/[0.06] dark:border-foreground/[0.07]" />
        {cursor !== null && (
          <span
            className="pointer-events-none absolute inset-y-0 -ml-[0.5px] w-px bg-foreground/25 dark:bg-foreground/30"
            style={{ left: `${cursor * 100}%` }}
          />
        )}
        {list.map(({ e, t }, i) => {
          const dotKind: RecapKind = stateOf(e.id) === "resolved" ? "done" : e.kind;
          const isOn = seen(t);
          const isHot = hot === e.id;
          return (
            <span
              key={`${e.id}:${i}`}
              className={cn(
                "absolute size-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[0_0_0_1.5px_var(--card)] transition-[scale,transform,background-color] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] after:absolute after:-inset-1.5 after:rounded-full after:content-[''] motion-reduce:transition-none forced-colors:bg-[CanvasText]",
                DOT_BG[dotKind],
                isHot ? "scale-[1.6]" : isOn ? "scale-100 starting:scale-0" : "scale-0",
              )}
              data-kind={dotKind}
              data-on={isOn || undefined}
              data-hot={isHot || undefined}
              style={{ left: `${t * 100}%`, top: `${chart.yAt(t) * 100}%` }}
              onPointerEnter={() => setHot(e.id)}
              onPointerLeave={() => setHot(null)}
            />
          );
        })}
        {hotItem && (
          <span
            className={cn(
              "pointer-events-none absolute z-2 -mt-3 max-w-[280px] -translate-y-full truncate rounded-sm bg-foreground px-2 py-[3px] text-[11.5px] leading-4 text-background shadow-float motion-safe:animate-[fade-in_140ms_ease_both] motion-reduce:animate-none",
              hotEdge === "start"
                ? "-translate-x-3"
                : hotEdge === "end"
                  ? "translate-x-[calc(-100%+12px)]"
                  : "-translate-x-1/2",
            )}
            style={{ left: `${hotItem.t * 100}%`, top: `${chart.yAt(hotItem.t) * 100}%` }}
            data-edge={hotEdge}
          >
            {time.format(ms(hotItem.e.at))} · {hotItem.e.title}
          </span>
        )}
      </div>
      <div
        className="mt-1 flex justify-between text-[10.5px] leading-[14px] tabular-nums text-muted-foreground"
        aria-hidden="true"
      >
        <span>{time.format(start)}</span>
        <span>{time.format(end)}</span>
      </div>

      {board && (
        <div
          data-slot="agent-recap-board"
          className="mt-3.5 grid grid-cols-3 items-stretch gap-2 @max-[640px]:grid-cols-1"
        >
          {LANES.map(({ kind, label }) => {
            const all = list.filter((x) => x.e.kind === kind);
            const rows = all.slice(0, limit);
            const left = all.filter(
              (x) => !["resolved", "undone"].includes(stateOf(x.e.id)),
            ).length;
            return (
              <div
                key={kind}
                data-slot="agent-recap-lane"
                className="rounded-panel bg-foreground/[0.035] p-1 dark:bg-foreground/[0.04]"
                data-kind={kind}
              >
                <h3
                  data-slot="agent-recap-lane-head"
                  className="m-0 flex h-8 items-center justify-between ps-[9px] pe-2.5 text-[11.5px] leading-4 font-medium text-muted-foreground"
                >
                  <span className="inline-flex items-center gap-2">
                    <KindIcon kind={kind} className="h-3.5 w-[18px]" />
                    {label}
                  </span>
                  <span
                    className="grid h-[18px] min-w-5 place-items-center rounded-sm bg-foreground/[0.06] px-[5px] text-[11px] tabular-nums text-foreground/75 dark:bg-foreground/10"
                    title={
                      all.length > rows.length
                        ? `Showing ${rows.length} of ${all.length}`
                        : undefined
                    }
                  >
                    {left}
                  </span>
                </h3>
                <ul
                  data-slot="agent-recap-cards"
                  className="relative m-0 grid list-none auto-rows-[minmax(90px,auto)] content-start gap-1 p-0"
                  style={{ minHeight: `${limit * CARD_H + Math.max(0, limit - 1) * 4}px` }}
                >
                  {rows.length === 0 && (
                    <li className="absolute inset-0 grid place-items-center text-xs text-muted-foreground">
                      {EMPTY[kind]}
                    </li>
                  )}
                  {rows.map(({ e, t }, i) => {
                    const s = stateOf(e.id);
                    const isSeen = seen(t);
                    const isHot = hot === e.id;
                    return (
                      <li
                        key={`${e.id}:${i}`}
                        data-slot="agent-recap-card"
                        className={cn(
                          "grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-0.5 rounded-lg bg-card py-[9px] ps-[9px] pe-2.5 shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_2px_0_rgb(0_0_0/0.4)] transition-[opacity,filter,transform,box-shadow,background-color] duration-300 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                          isSeen
                            ? "translate-y-0 opacity-100 blur-none"
                            : "translate-y-1 opacity-0 blur-[2px]",
                          isHot &&
                            "bg-foreground/[0.02] shadow-[0_0_0_0.5px_var(--input),0_2px_6px_-2px_rgb(0_0_0/0.12)] dark:bg-popover",
                        )}
                        data-card-id={e.id}
                        onFocus={() => setHot(e.id)}
                        onBlur={(ev) =>
                          !ev.currentTarget.contains(ev.relatedTarget as Node | null) &&
                          setHot(null)
                        }
                        data-kind={kind}
                        data-state={s}
                        data-seen={isSeen || undefined}
                        data-hot={isHot || undefined}
                        onPointerEnter={() => setHot(e.id)}
                        onPointerLeave={() => setHot(null)}
                      >
                        <span className="flex min-h-5 min-w-0 items-start gap-2">
                          <span
                            className={cn(
                              "grid size-[18px] flex-none place-items-center overflow-hidden rounded-[5px] text-[10px] font-medium transition-colors duration-200 motion-reduce:transition-none [&>svg]:block [&>svg]:size-[11px] [&>svg]:flex-none",
                              s === "resolved"
                                ? "bg-success-soft text-success"
                                : "bg-card text-foreground shadow-[0_0_0_0.5px_var(--border),0_1px_1px_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.12),0_1px_1px_rgb(0_0_0/0.35)]",
                            )}
                            aria-hidden="true"
                          >
                            {s === "resolved" ? (
                              <TickIcon />
                            ) : (
                              (e.logo ?? Array.from(e.title.trim())[0]?.toUpperCase())
                            )}
                          </span>
                          <span
                            className={cn(
                              "min-w-0 flex-1 wrap-anywhere font-medium",
                              s === "resolved" || s === "undone"
                                ? "text-muted-foreground"
                                : "text-foreground",
                            )}
                            title={e.title}
                          >
                            {e.title}
                          </span>
                        </span>
                        <span className="flex min-h-[18px] min-w-0 items-start gap-2 ps-[26px]">
                          <span
                            className={cn(
                              "min-w-0 flex-1 wrap-anywhere text-xs leading-4",
                              kind === "failed" && s === "open"
                                ? "text-destructive"
                                : "text-muted-foreground",
                            )}
                            title={e.detail}
                          >
                            {e.detail}
                          </span>
                          {kind === "done" && e.count !== undefined && (
                            <span
                              className="flex-none rounded-[4px] bg-foreground/[0.05] dark:bg-foreground/[0.08] px-[5px] text-[10.5px] leading-4 font-medium tabular-nums text-foreground/75"
                              title={e.count >= 10000 ? e.count.toLocaleString(locale) : undefined}
                            >
                              {new Intl.NumberFormat(
                                locale,
                                e.count >= 10000
                                  ? { notation: "compact", maximumFractionDigits: 1 }
                                  : {},
                              ).format(e.count)}
                            </span>
                          )}
                          <time
                            className="flex-none text-[11px] whitespace-nowrap tabular-nums text-muted-foreground"
                            dateTime={new Date(ms(e.at)).toISOString()}
                          >
                            {time.format(ms(e.at))}
                          </time>
                        </span>
                        {kind === "done" ? (
                          <span className="mt-1.5 flex h-6 items-center justify-end gap-1">
                            <span className="flex min-w-0 flex-1 overflow-hidden text-xs whitespace-nowrap text-ellipsis text-muted-foreground">
                              <span
                                className={cn(
                                  "rounded-[5px] px-1.5 text-[11.5px] leading-5 font-medium forced-colors:border forced-colors:border-[CanvasText]",
                                  s === "undone"
                                    ? "bg-foreground/[0.05] dark:bg-foreground/[0.08] text-muted-foreground"
                                    : "bg-success-soft text-success",
                                )}
                                data-off={s === "undone" || undefined}
                              >
                                {s === "undone" ? "Undone" : "Done"}
                              </span>
                            </span>
                            <button
                              type="button"
                              className={recapButtonVariants({ variant: "ghost" })}
                              data-focus={s === "undone" ? "redo" : "undo"}
                              aria-label={`${s === "undone" ? "Redo" : "Undo"}: ${e.title}`}
                              onClick={() => (s === "undone" ? redo(e) : undo(e))}
                            >
                              {s === "undone" ? "Redo" : "Undo"}
                            </button>
                          </span>
                        ) : (
                          <span className="mt-1.5 flex h-6 items-center justify-end gap-1">
                            {s === "resolved" ? (
                              <>
                                <span className="flex min-w-0 flex-1 overflow-hidden text-xs whitespace-nowrap text-ellipsis text-muted-foreground">
                                  <span className="rounded-[5px] bg-success-soft px-1.5 text-[11.5px] leading-5 font-medium text-success forced-colors:border forced-colors:border-[CanvasText]">
                                    {doneText(e)}
                                  </span>
                                </span>
                                <button
                                  type="button"
                                  className={recapButtonVariants({ variant: "ghost" })}
                                  data-focus="undo"
                                  aria-label={`Undo: ${e.title}`}
                                  onClick={() => undo(e)}
                                >
                                  Undo
                                </button>
                              </>
                            ) : (
                              <>
                                <span
                                  className="flex min-w-0 flex-1 overflow-hidden text-xs whitespace-nowrap text-ellipsis text-muted-foreground"
                                  data-working={s === "working" || undefined}
                                >
                                  {s === "working"
                                    ? kind === "failed"
                                      ? "Retrying…"
                                      : "Working…"
                                    : ""}
                                </span>
                                {kind === "needs" && (
                                  <button
                                    type="button"
                                    className={recapButtonVariants({ variant: "ghost" })}
                                    disabled={s === "working"}
                                    aria-label={`Review: ${e.title}`}
                                    onClick={() => act(e, "review")}
                                  >
                                    Review
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className={recapButtonVariants({ variant: "main" })}
                                  data-focus="main"
                                  disabled={s === "working"}
                                  aria-label={`${actionOf(e)}: ${e.title}`}
                                  onClick={() => act(e, "primary")}
                                >
                                  {s === "working" && (
                                    <span
                                      className="size-[11px] flex-none rounded-full border-[1.5px] border-current border-e-transparent motion-safe:animate-spin motion-safe:[animation-duration:700ms] motion-reduce:animate-none"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span className="truncate">{actionOf(e)}</span>
                                </button>
                              </>
                            )}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function KindIcon({ kind, className }: { kind: RecapKind; className?: string }) {
  return (
    <svg
      className={cn("block size-3.5 flex-none text-muted-foreground", className)}
      data-kind={kind}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {kind === "needs" && (
        <>
          <circle cx="8" cy="5.25" r="2.5" />
          <path d="M3.25 13.25c.6-2.35 2.45-3.75 4.75-3.75s4.15 1.4 4.75 3.75" />
        </>
      )}
      {kind === "failed" && (
        <>
          <path d="M7.13 2.75a1 1 0 0 1 1.74 0l5.2 9.25a1 1 0 0 1-.87 1.5H2.8a1 1 0 0 1-.87-1.5z" />
          <path d="M8 6.5v2.75M8 11.25v.01" />
        </>
      )}
      {kind === "done" && (
        <>
          <circle cx="8" cy="8" r="5.75" />
          <path d="m5.6 8.2 1.6 1.6 3.2-3.4" />
        </>
      )}
    </svg>
  );
}

function TickIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m4 8.25 2.75 2.75L12 5.5" />
    </svg>
  );
}
