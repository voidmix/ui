"use client";

import { AnimateIcon } from "@animate-ui/react/icons";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import ArrowUpRight01Icon from "@hugeicons/core-free-icons/ArrowUpRight01Icon";
import ChartLineData02Icon from "@hugeicons/core-free-icons/ChartLineData02Icon";
import Download04Icon from "@hugeicons/core-free-icons/Download04Icon";
import ThumbsUpIcon from "@hugeicons/core-free-icons/ThumbsUpIcon";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { useCopyFeedback } from "../hooks/use-copy-feedback";
import { getEventTarget } from "../lib/dom";
import { ChatComposer } from "../components/chat-composer";
import { EmptyState } from "../components/empty-state";
import { ModelUsage } from "../components/model-usage";
import { Loading, Skeleton } from "../components/skeleton";
import { TrendChart } from "../components/trend-chart";
import { Copy01 } from "../icons/copy-01";
import { Refresh } from "../icons/refresh";
import { cn } from "../lib/utils";
import { WAVE, AGENT_CELLS as CELLS } from "../internal/pixel-pattern";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";
import {
  answerAbout,
  createRevenueSamples,
  describe,
  pctText,
  seriesOf,
  usd,
  type ChartFocus,
  type ChatTurn,
  type ForecastChart,
  type LineChart,
  type RevenueChart,
} from "../internal/revenue-chart";

const Icon = ({ icon, size = 16 }: { icon: IconSvgElement; size?: number }) => (
  <HugeiconsIcon icon={icon} size={size} strokeWidth={1.9} color="currentColor" aria-hidden />
);

export type {
  LineChart,
  SplitChart,
  ForecastChart,
  RevenueChart,
  Kpi,
  ChartFocus,
  ChatTurn,
} from "../internal/revenue-chart";
export { answerAbout };

const TITLE = "Q3 revenue review";
export const { trendAnswer, splitAnswer, forecastAnswer, sampleTurns, sampleReplies } =
  createRevenueSamples();

const iconButtonClass =
  "relative grid size-7 cursor-pointer place-items-center rounded-[7px] border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color] duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:size-9 after:pointer-events-none after:absolute after:top-[calc(100%+6px)] after:left-1/2 after:z-[3] after:-translate-x-1/2 after:-translate-y-0.5 after:rounded-[6px] after:bg-foreground after:px-[7px] after:py-[3px] after:text-[12px] after:leading-4 after:whitespace-nowrap after:text-card after:opacity-0 after:transition-[opacity,translate] after:duration-120 after:ease-out after:content-[attr(data-tip)] hover:after:translate-y-0 hover:after:opacity-100 hover:after:delay-[400ms] focus-visible:after:translate-y-0 focus-visible:after:opacity-100 motion-reduce:after:transition-none";

const nextButtonClass =
  "inline-flex max-w-full min-h-[30px] cursor-pointer items-center gap-1.5 rounded-[9px] border-0 bg-card py-[5px] pr-2.5 pl-3 text-left text-[13px] leading-5 wrap-anywhere text-foreground/80 shadow-[0_0_0_0.5px_var(--border),0_1px_2px_rgba(0,0,0,0.05)] transition-[background-color,color,box-shadow] duration-150 ease-out hover:text-foreground hover:shadow-[0_0_0_0.5px_var(--input),0_2px_5px_-1px_rgba(0,0,0,0.08)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[360ms] motion-safe:delay-300 motion-safe:[animation-timing-function:cubic-bezier(0.23,1,0.32,1)] motion-safe:fill-mode-both motion-reduce:transition-none [@media(pointer:coarse)]:min-h-9 [&_svg]:shrink-0 [&_svg]:text-muted-foreground/65";

function AgentMark({ busy, className }: { busy?: boolean; className?: string }) {
  return (
    <span
      data-slot="revenue-chat-mark"
      className={cn(
        "grid size-4 flex-none grid-cols-[repeat(3,3px)] auto-rows-[3px] place-content-center gap-[1.5px]",
        className,
      )}
      data-busy={busy || undefined}
      aria-hidden="true"
    >
      {CELLS.map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] bg-info/80 dark:bg-info/85",
            on ? "opacity-100" : busy ? "opacity-16" : "opacity-0",
            busy && "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]",
          )}
          style={{ animationDelay: `${WAVE[i]}ms` }}
        />
      ))}
    </span>
  );
}

const BLUE = "var(--info)";
const GREEN = "var(--success)";
const REGION_COLORS = [
  "var(--ui-blue, #0190fe)",
  "var(--ui-purple, #a651f0)",
  "var(--ui-teal, #13b3a0)",
  "var(--ui-amber, #e8b000)",
  "var(--ui-pink, #ee3e9e)",
];

function ChartView({
  chart,
  caption,
  onAsk,
}: {
  chart: RevenueChart;
  caption?: string;
  onAsk: (q: string, f: ChartFocus) => void;
}) {
  if (chart.kind === "split")
    return (
      <div
        data-slot="revenue-chat-usage-wrap"
        className="-ml-7 grid gap-2 @max-[560px]/rcb:ml-0 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[420ms] motion-safe:delay-[120ms] motion-safe:[animation-timing-function:cubic-bezier(0.23,1,0.32,1)] motion-safe:fill-mode-both"
      >
        <Askable chart={chart} onAsk={onAsk}>
          <ModelUsage
            className="rounded-panel shadow-[inset_0_0_0_0.5px_var(--border)]"
            title={chart.title}
            previous={chart.previous !== undefined ? { cost: chart.previous } : undefined}
            since={chart.since}
            metrics={["cost"]}
            companies={chart.groups.map((g, i) => ({
              id: g.name,
              name: g.name,
              color: REGION_COLORS[i % REGION_COLORS.length],
              models: g.parts.map((p) => ({ id: p.name, name: p.name, usage: { cost: p.value } })),
            }))}
          />
        </Askable>
        <p
          data-slot="revenue-chat-hint"
          className="m-0 pl-0.5 text-[12px] text-muted-foreground/70"
        >
          <span
            data-slot="revenue-chat-hint-mouse"
            className="[@media(hover:none)_and_(pointer:coarse)]:hidden"
          >
            Click
          </span>
          <span
            data-slot="revenue-chat-hint-touch"
            className="hidden [@media(hover:none)_and_(pointer:coarse)]:inline"
          >
            Tap
          </span>{" "}
          a bar to ask about it
        </p>
      </div>
    );
  return <LineView chart={chart} caption={caption} onAsk={onAsk} />;
}

function LineView({
  chart,
  caption,
  onAsk,
}: {
  chart: LineChart | ForecastChart;
  caption?: string;
  onAsk: (q: string, f: ChartFocus) => void;
}) {
  const [active, setActive] = useState<number | null>(null);
  const series = seriesOf(chart, BLUE, GREEN);
  return (
    <figure
      data-slot="revenue-chat-figure"
      className="m-0 -ml-7 grid gap-2.5 rounded-panel bg-card px-3.5 pt-3.5 pb-2.5 shadow-[inset_0_0_0_0.5px_var(--border)] @max-[560px]/rcb:ml-0 @max-[560px]/rcb:px-2.5 @max-[560px]/rcb:pt-3 @max-[560px]/rcb:pb-2 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[420ms] motion-safe:delay-[120ms] motion-safe:[animation-timing-function:cubic-bezier(0.23,1,0.32,1)] motion-safe:fill-mode-both [&:has([data-slot=trend-chart]_:focus-visible)_[data-slot=revenue-chat-hint-keys]]:inline"
    >
      <figcaption
        data-slot="revenue-chat-figure-head"
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[12.5px] text-muted-foreground"
      >
        <span>{caption}</span>
        <span
          data-slot="revenue-chat-legend"
          className="flex flex-wrap gap-3 text-[12px] text-muted-foreground"
        >
          {series.map((s) => (
            <span key={s.label} className="inline-flex items-center gap-1.5">
              <i
                className="h-[3px] w-2.5 rounded-[2px] data-[dashed]:[mask-image:repeating-linear-gradient(90deg,#000_0_3px,transparent_3px_5px)]"
                style={{
                  background: s.color ?? "color-mix(in srgb, var(--foreground) 28%, transparent)",
                }}
                data-dashed={s.previous || undefined}
              />
              {s.label}
            </span>
          ))}
        </span>
      </figcaption>
      <Askable chart={chart} onAsk={onAsk} active={active}>
        <TrendChart
          onIndexChange={setActive}
          labels={chart.labels}
          series={series}
          variant={chart.kind === "trend" ? "area" : "line"}
          format={usd}
          height={190}
          zero={false}
          defaultIndex={chart.kind === "trend" ? chart.mark?.at : chart.actual.length - 1}
          label={caption ?? "Revenue"}
        />
      </Askable>
      <p data-slot="revenue-chat-hint" className="m-0 text-[12px] text-muted-foreground/70">
        <span
          data-slot="revenue-chat-hint-mouse"
          className="[@media(hover:none)_and_(pointer:coarse)]:hidden"
        >
          Drag across
        </span>
        <span
          data-slot="revenue-chat-hint-touch"
          className="hidden [@media(hover:none)_and_(pointer:coarse)]:inline"
        >
          Slide a finger across
        </span>{" "}
        the chart to ask about those {chart.kind === "trend" ? "weeks" : "months"}
        <span data-slot="revenue-chat-hint-keys" className="hidden">
          {" "}
          – or press Enter, move with ← →, then Enter again
        </span>
      </p>
    </figure>
  );
}

function Askable({
  chart,
  children,
  onAsk,
  active = null,
}: {
  chart: RevenueChart;
  children: ReactNode;
  onAsk: (question: string, focus: ChartFocus) => void;
  active?: number | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const drag = useRef<{ start: number; plot: DOMRect } | null>(null);
  const [pick, setPick] = useState<{
    from: number;
    to: number;
    rect: { left: number; top: number; width: number; height: number };
    done: boolean;
  } | null>(null);
  const [q, setQ] = useState("");

  const anchor = useRef<number | null>(null);
  const close = (back = false) => {
    setPick(null);
    setQ("");
    anchor.current = null;

    if (back)
      box.current
        ?.querySelector<HTMLElement>(
          "[data-slot='model-usage-col'][data-on], [data-slot='model-usage-col'][tabindex='0'], [tabindex='0']",
        )
        ?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!pick?.done) return;
    const away = (e: PointerEvent) => !box.current?.contains(getEventTarget(e) as Node) && close();
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [pick?.done]);
  useEffect(() => {
    if (pick?.done) field.current?.focus({ preventScroll: true });
  }, [pick?.done]);

  const n = chart.kind === "split" ? chart.groups.length : chart.labels.length;

  const band = (from: number, to: number, plot: DOMRect) => {
    const b = box.current!.getBoundingClientRect();
    const step = plot.width / Math.max(1, n - 1);
    const l = Math.max(plot.left, plot.left + from * step - step / 2);
    const r = Math.min(plot.right, plot.left + to * step + step / 2);
    return {
      left: l - b.left,
      top: plot.top - b.top,
      width: Math.max(4, r - l),
      height: plot.height,
    };
  };
  const plotRect = () =>
    box.current?.querySelector('[data-slot="trend-chart-plot"]')?.getBoundingClientRect();

  useEffect(() => {
    const a = anchor.current;
    const plot = plotRect();
    if (a === null || active === null || !plot || pick?.done) return;
    const from = Math.min(a, active);
    const to = Math.max(a, active);
    setPick({ from, to, rect: band(from, to, plot), done: false });
  }, [active]);
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (
      chart.kind === "split" ||
      (getEventTarget(e.nativeEvent) as Element).closest('[data-slot="revenue-chat-ask"]')
    )
      return;
    if (e.key === "Escape" && pick) {
      e.preventDefault();
      e.stopPropagation();
      return close(true);
    }
    if (e.key !== "Enter" || active === null) return;
    const plot = plotRect();
    if (!plot) return;
    e.preventDefault();
    if (anchor.current === null) {
      anchor.current = active;
      setPick({ from: active, to: active, rect: band(active, active, plot), done: false });
    } else setPick((p) => (p ? { ...p, done: true } : p));
  };
  const indexAt = (x: number, plot: DOMRect) =>
    Math.max(0, Math.min(n - 1, Math.round(((x - plot.left) / Math.max(1, plot.width)) * (n - 1))));

  const lineHandlers =
    chart.kind === "split"
      ? {}
      : {
          onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
            const plotEl = (getEventTarget(e.nativeEvent) as Element).closest(
              '[data-slot="trend-chart-plot"]',
            );
            if (!plotEl || e.button !== 0) return;
            const plot = plotEl.getBoundingClientRect();
            const i = indexAt(e.clientX, plot);
            drag.current = { start: i, plot };
            anchor.current = null;
            e.currentTarget.setPointerCapture(e.pointerId);
            setPick({ from: i, to: i, rect: band(i, i, plot), done: false });
            e.preventDefault();
          },
          onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
            const d = drag.current;
            if (!d) return;
            const i = indexAt(e.clientX, d.plot);
            const from = Math.min(d.start, i);
            const to = Math.max(d.start, i);
            setPick({ from, to, rect: band(from, to, d.plot), done: false });
          },
          onPointerUp: () => {
            if (!drag.current) return;
            drag.current = null;
            setPick((p) => (p ? { ...p, done: true } : p));
          },
        };

  const onClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (chart.kind !== "split") return;
    const col = (getEventTarget(e.nativeEvent) as Element).closest('[data-slot="model-usage-col"]');
    if (!col || !box.current) return;
    const cols = [...box.current.querySelectorAll('[data-slot="model-usage-col"]')];
    const i = cols.indexOf(col);
    const stack = col.querySelector('[data-slot="model-usage-stack"]') ?? col;
    const r = stack.getBoundingClientRect();
    const b = box.current.getBoundingClientRect();
    setPick({
      from: i,
      to: i,
      rect: {
        left: r.left - b.left - 6,
        top: r.top - b.top - 6,
        width: r.width + 12,
        height: r.height + 12,
      },
      done: true,
    });
  };

  const what = pick ? describe(chart, pick.from, pick.to) : null;
  const send = (text: string) => {
    if (!pick || !what) return;
    onAsk(text.trim(), {
      chart,
      from: pick.from,
      to: pick.to,
      label: what.label,
      detail: what.detail,
    });
    close();
  };
  const bw = box.current?.clientWidth ?? 0;
  const center = pick ? pick.rect.left + pick.rect.width / 2 : 0;

  return (
    <div
      ref={box}
      data-slot="revenue-chat-askable"
      className={cn(
        "relative",
        chart.kind !== "split" && "cursor-crosshair touch-pan-y select-none",
        pick && !pick.done && "[&_*]:!cursor-crosshair",
        "[&:has([data-slot=revenue-chat-pick])_[data-slot=trend-chart-tooltip]]:!opacity-0",
        "[&:has([data-slot=revenue-chat-pick])_[data-slot=trend-chart-guide]]:!opacity-0",
        "[&:has([data-slot=revenue-chat-pick])_[data-slot=trend-chart-point]]:!opacity-0",
        "[&:has([data-slot=revenue-chat-pick])_[data-slot=trend-chart-marker]]:!opacity-0",
        "[&:has([data-slot=revenue-chat-pick])_[data-slot=model-usage-tooltip]]:!opacity-0",
      )}
      data-kind={chart.kind}
      data-dragging={(pick && !pick.done) || undefined}
      onClick={onClick}
      onKeyDown={onKeyDown}
      {...lineHandlers}
    >
      {children}
      {pick && (
        <span
          data-slot="revenue-chat-pick"
          className={cn(
            "pointer-events-none absolute z-[1]",
            chart.kind === "split"
              ? "rounded-[10px] shadow-[0_0_0_1.5px_var(--info)]"
              : "bg-info/10 shadow-[inset_1px_0_0_color-mix(in_srgb,var(--info)_55%,transparent),inset_-1px_0_0_color-mix(in_srgb,var(--info)_55%,transparent)]",
          )}
          data-bar={chart.kind === "split" || undefined}
          style={{
            left: pick.rect.left,
            top: pick.rect.top,
            width: pick.rect.width,
            height: pick.rect.height,
          }}
          aria-hidden="true"
        />
      )}
      {pick?.done && what && (
        <div
          data-slot="revenue-chat-ask"
          className="absolute z-[5] grid w-[280px] -translate-x-1/2 translate-y-[calc(-100%-10px)] cursor-auto rounded-[12px] bg-popover px-3.5 py-0 shadow-[0_0_0_0.5px_var(--border),0_12px_32px_-10px_rgba(0,0,0,0.25)] select-text motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:[animation-timing-function:cubic-bezier(0.23,1,0.32,1)] motion-safe:fill-mode-both"
          role="dialog"
          aria-label={`Ask about ${what.label}`}
          style={{ left: Math.max(150, Math.min(bw - 150, center)), top: pick.rect.top }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) =>
            e.key === "Escape" && (e.preventDefault(), e.stopPropagation(), close(true))
          }
        >
          <form
            data-slot="revenue-chat-ask-field"
            className="flex h-11 items-center"
            onSubmit={(e) => {
              e.preventDefault();
              if (q.trim()) send(q);
            }}
          >
            <input
              ref={field}
              className="min-w-0 flex-1 border-0 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground/70 [@media(hover:none)_and_(pointer:coarse)]:text-base"
              value={q}
              placeholder={`Ask about ${what.label}…`}
              aria-label={`Ask about ${what.label} – ${what.detail}`}
              dir="auto"
              enterKeyHint="send"
              onChange={(e) => setQ(e.currentTarget.value)}
            />
          </form>
        </div>
      )}
    </div>
  );
}

function Answer({
  turn,
  live,
  onAsk,
  onCopy,
}: {
  turn: Extract<ChatTurn, { role: "assistant" }>;
  live: boolean;
  onAsk: (q: string, focus?: ChartFocus) => void;
  onCopy: (t: string) => void;
}) {
  const words = turn.text.split(" ");
  const [shown, setShown] = useState(live && !reduced() ? 0 : words.length);
  useEffect(() => {
    if (shown >= words.length) return;
    const t = window.setTimeout(() => setShown((n) => n + 1), 28);
    return () => window.clearTimeout(t);
  }, [shown, words.length]);
  const done = shown >= words.length;
  const hasRichOut = Boolean(turn.kpis?.length || turn.chart);
  return (
    <article
      data-slot="revenue-chat-answer"
      className="flex min-w-0 gap-3 @max-[560px]/rcb:gap-0"
      aria-busy={!done || undefined}
    >
      <AgentMark busy={!done} className="mt-[3px] @max-[560px]/rcb:hidden" />
      <div data-slot="revenue-chat-answer-body" className="grid min-w-0 flex-1 gap-4">
        <p
          data-slot="revenue-chat-text"
          className="m-0 wrap-anywhere text-[14px] leading-[22px] text-foreground"
        >
          {words.slice(0, shown).join(" ")}
          {!done && (
            <span
              data-slot="revenue-chat-caret"
              className="ml-0.5 inline-block h-3.5 w-[7px] rounded-[2px] bg-info align-[-2px] motion-safe:animate-caret-blink"
              aria-hidden="true"
            />
          )}
        </p>
        {done && (
          <div data-slot="revenue-chat-out" className="grid min-w-0 gap-4">
            {turn.kpis && (
              <div
                data-slot="revenue-chat-kpis"
                className="-ml-7 grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-2.5 @max-[560px]/rcb:ml-0 @max-[560px]/rcb:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
              >
                {turn.kpis.map((k, i) => (
                  <div
                    key={k.label}
                    data-slot="revenue-chat-kpi"
                    className="grid min-w-0 gap-0.5 rounded-[12px] bg-card px-3.5 py-3 shadow-[inset_0_0_0_0.5px_var(--border)] @max-[560px]/rcb:[&:first-child:nth-last-child(3)]:col-span-full motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[420ms] motion-safe:[animation-timing-function:cubic-bezier(0.23,1,0.32,1)] motion-safe:fill-mode-both"
                    style={{ animationDelay: `${i * 70}ms` } as CSSProperties}
                  >
                    <span
                      data-slot="revenue-chat-kpi-label"
                      className="text-[12px] leading-4 text-muted-foreground"
                    >
                      {k.label}
                    </span>
                    <span
                      data-slot="revenue-chat-kpi-value"
                      className="truncate text-[20px] leading-7 font-medium text-foreground tabular-nums"
                      title={k.value}
                    >
                      {k.value}
                    </span>
                    {k.change !== undefined && (
                      <span
                        data-slot="revenue-chat-kpi-change"
                        className="text-[12px] leading-4 text-destructive tabular-nums data-[good]:text-success"
                        data-good={(k.label === "Churn" ? k.change < 0 : k.change > 0) || undefined}
                      >
                        {pctText(k.change)} vs. last {k.label.includes("Q4") ? "quarter" : "year"}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
            {turn.chart && <ChartView chart={turn.chart} caption={turn.caption} onAsk={onAsk} />}
            <div
              data-slot="revenue-chat-foot"
              className={cn(
                "flex flex-wrap items-center justify-between gap-2",
                hasRichOut && "-ml-7 @max-[560px]/rcb:ml-0",
              )}
            >
              {turn.sources && (
                <span
                  data-slot="revenue-chat-sources"
                  className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted-foreground"
                >
                  From
                  {turn.sources.map((s) => (
                    <span
                      key={s}
                      data-slot="revenue-chat-source"
                      className="rounded-[6px] bg-muted px-[7px] text-[12px] leading-5 text-foreground/80"
                    >
                      {s}
                    </span>
                  ))}
                </span>
              )}
              <span data-slot="revenue-chat-acts" className="ml-auto flex gap-0.5">
                <AnimateIcon animateOnHover animateOnTap asChild>
                  <button
                    type="button"
                    data-slot="revenue-chat-icon"
                    className={iconButtonClass}
                    aria-label="Copy answer"
                    data-tip="Copy"
                    onClick={() => onCopy(turn.text)}
                  >
                    <Copy01 size={14} strokeWidth={1.9} aria-hidden="true" />
                  </button>
                </AnimateIcon>
                {turn.chart && (
                  <button
                    type="button"
                    data-slot="revenue-chat-icon"
                    className={iconButtonClass}
                    aria-label="Download chart"
                    data-tip="Download"
                  >
                    <Icon icon={Download04Icon} size={14} />
                  </button>
                )}
                <button
                  type="button"
                  data-slot="revenue-chat-icon"
                  className={iconButtonClass}
                  aria-label="Good answer"
                  data-tip="Good answer"
                >
                  <Icon icon={ThumbsUpIcon} size={14} />
                </button>
                <AnimateIcon animateOnHover animateOnTap asChild>
                  <button
                    type="button"
                    data-slot="revenue-chat-icon"
                    className={iconButtonClass}
                    aria-label="Try again"
                    data-tip="Try again"
                  >
                    <Refresh size={14} strokeWidth={1.9} aria-hidden="true" />
                  </button>
                </AnimateIcon>
              </span>
            </div>
            {turn.next?.length ? (
              <div
                data-slot="revenue-chat-next"
                className={cn(
                  "flex flex-wrap gap-1.5",
                  hasRichOut && "-ml-7 @max-[560px]/rcb:ml-0",
                )}
                aria-label="Ask next"
              >
                {turn.next.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className={nextButtonClass}
                    onClick={() => onAsk(q)}
                  >
                    {q}
                    <Icon icon={ArrowUpRight01Icon} size={13} />
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </article>
  );
}

export type RevenueConversationPanelProps = {
  turns?: ChatTurn[];
  onAsk?: (
    question: string,
    focus?: ChartFocus,
  ) =>
    | Omit<Extract<ChatTurn, { role: "assistant" }>, "id">
    | Promise<Omit<Extract<ChatTurn, { role: "assistant" }>, "id">>;
  className?: string;
  loading?: boolean;
  empty?: boolean;
};

async function sampleAnswer(text: string, focus?: ChartFocus) {
  if (!reduced()) await new Promise((resolve) => window.setTimeout(resolve, 1400));
  return focus
    ? answerAbout(text, focus)
    : (sampleReplies[text] ?? {
        role: "assistant" as const,
        text: "Connect your revenue data to ask a question outside this demo.",
        next: Object.keys(sampleReplies),
      });
}

export function RevenueConversationPanel({
  turns: first = sampleTurns,
  onAsk,
  loading,
  empty,
  className,
}: RevenueConversationPanelProps) {
  const [turns, setTurns] = useState<ChatTurn[]>(first);
  const request = useRef(0);
  const [failed, setFailed] = useState(false);
  const [thinking, setThinking] = useState<string | null>(null);
  const [live, setLive] = useState<string | null>(null);
  useEffect(() => {
    setTurns(first);
    setThinking(null);
    setFailed(false);
    setLive(null);
    return () => {
      request.current++;
    };
  }, [first]);
  const { copied, copy } = useCopyFeedback(1400);
  const thread = useRef<HTMLDivElement>(null);
  const shown = empty ? [] : turns;

  useEffect(() => {
    const el = thread.current;
    if (!el || !live) return;
    const t = window.setInterval(
      () => el.scrollTo({ top: el.scrollHeight, behavior: reduced() ? "auto" : "smooth" }),
      400,
    );
    const stop = window.setTimeout(() => window.clearInterval(t), 5000);
    return () => (window.clearInterval(t), window.clearTimeout(stop));
  }, [live]);

  useEffect(() => {
    if (!thinking) return;
    const timer = window.setTimeout(() => {
      const el = thread.current;
      el?.scrollTo({ top: el.scrollHeight, behavior: reduced() ? "auto" : "smooth" });
    }, 30);
    return () => window.clearTimeout(timer);
  }, [thinking]);

  const ask = async (q: string, focus?: ChartFocus) => {
    const text = q.trim();
    if (!text || thinking) return;
    const uid = `u${Date.now()}`;
    setTurns((l) => [
      ...l,
      {
        id: uid,
        role: "user",
        text,
        quote: focus ? `${focus.label} · ${focus.detail}` : undefined,
      },
    ]);
    const generation = ++request.current;
    setFailed(false);
    setThinking(text);

    try {
      const reply = onAsk ? await onAsk(text, focus) : await sampleAnswer(text, focus);
      if (generation !== request.current) return;
      const id = "a" + generation + "-" + Date.now();
      setLive(id);
      setTurns((l) => [...l, { ...reply, id }]);
    } catch {
      if (generation === request.current) setFailed(true);
    } finally {
      if (generation === request.current) setThinking(null);
    }
  };

  return (
    <div
      data-slot="revenue-chat"
      data-simulated={!onAsk || undefined}
      className={cn(
        "@container/rcb relative flex h-full min-h-0 flex-col font-sans text-foreground antialiased [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-ring [&_input:focus-visible]:outline-none [&_textarea:focus-visible]:outline-none",
        className,
      )}
    >
      <h2 className="sr-only">{empty ? "New chat" : TITLE}</h2>
      <div ref={thread} data-slot="revenue-chat-thread" className="min-h-0 flex-1 overflow-y-auto">
        <div
          data-slot="revenue-chat-col"
          className="mx-auto w-[min(760px,calc(100%-48px))] pt-8 pb-6 @max-[560px]/rcb:w-[calc(100%-24px)] @max-[560px]/rcb:pt-5"
        >
          {loading ? (
            <Loading label="Loading the chat" className="flex flex-col gap-7">
              <div
                data-slot="revenue-chat-user"
                className="m-0 flex h-[39px] max-w-[80%] items-center self-end rounded-[16px] bg-muted px-3.5 py-[9px] text-[14px] leading-[21px] wrap-anywhere text-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[320ms] motion-safe:[animation-timing-function:cubic-bezier(0.23,1,0.32,1)] motion-safe:fill-mode-both"
              >
                <Skeleton width={220} height={10} />
              </div>
              <div
                data-slot="revenue-chat-answer"
                className="flex min-w-0 gap-3 @max-[560px]/rcb:gap-0"
              >
                <Skeleton width={16} height={16} radius={4} />
                <div data-slot="revenue-chat-answer-body" className="grid min-w-0 flex-1 gap-4">
                  <Skeleton width="96%" height={10} />
                  <Skeleton width="80%" height={10} />
                  <div
                    data-slot="revenue-chat-kpis"
                    className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-2.5 @max-[560px]/rcb:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
                  >
                    {[0, 1, 2].map((i) => (
                      <Skeleton key={i} width="100%" height={84} radius={12} />
                    ))}
                  </div>
                  <Skeleton width="100%" height={268} radius={14} />
                </div>
              </div>
            </Loading>
          ) : shown.length === 0 ? (
            <div data-slot="revenue-chat-start" className="grid min-h-[52vh] place-items-center">
              <EmptyState
                bare
                title="Ask about your revenue"
                text="Answers come with charts – trends, splits and forecasts from your Stripe and HubSpot data."
                action={
                  <div
                    data-slot="revenue-chat-next"
                    className="mt-1 flex flex-wrap justify-center gap-1.5"
                  >
                    {["How did revenue develop last quarter?", ...Object.keys(sampleReplies)].map(
                      (q) => (
                        <button
                          key={q}
                          type="button"
                          className={nextButtonClass}
                          onClick={() =>
                            onAsk || q in sampleReplies
                              ? ask(q)
                              : (setTurns(sampleTurns), setLive("a1"))
                          }
                        >
                          {q}
                          <Icon icon={ArrowUpRight01Icon} size={13} />
                        </button>
                      ),
                    )}
                  </div>
                }
              />
            </div>
          ) : (
            <div data-slot="revenue-chat-turns" className="flex flex-col gap-7">
              {shown.map((t) =>
                t.role === "user" ? (
                  <div
                    key={t.id}
                    data-slot="revenue-chat-user-wrap"
                    className="flex flex-col items-end gap-1"
                  >
                    {t.quote && (
                      <p
                        data-slot="revenue-chat-quote"
                        className="m-0 inline-flex max-w-[80%] items-center gap-1.5 rounded-[8px] bg-info/7 py-[3px] pr-2.5 pl-2 text-[12.5px] leading-[18px] text-foreground/80 shadow-[inset_2px_0_0_var(--info)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[320ms] motion-safe:[animation-timing-function:cubic-bezier(0.23,1,0.32,1)] motion-safe:fill-mode-both [&_svg]:shrink-0 [&_svg]:text-info"
                        dir="auto"
                      >
                        <Icon icon={ChartLineData02Icon} size={12} />
                        {t.quote}
                      </p>
                    )}
                    <p
                      data-slot="revenue-chat-user"
                      className="m-0 max-w-[80%] self-auto rounded-[16px] bg-muted px-3.5 py-[9px] text-[14px] leading-[21px] wrap-anywhere text-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[320ms] motion-safe:[animation-timing-function:cubic-bezier(0.23,1,0.32,1)] motion-safe:fill-mode-both"
                      dir="auto"
                    >
                      {t.text}
                    </p>
                  </div>
                ) : (
                  <Answer key={t.id} turn={t} live={live === t.id} onAsk={ask} onCopy={copy} />
                ),
              )}
              {thinking && (
                <div
                  data-slot="revenue-chat-answer"
                  className="flex min-w-0 items-center gap-3 @max-[560px]/rcb:gap-0"
                  role="status"
                >
                  <AgentMark busy className="@max-[560px]/rcb:hidden" />
                  <span
                    data-slot="revenue-chat-thinking"
                    className="bg-[linear-gradient(90deg,var(--muted-foreground)_0%,var(--muted-foreground)_40%,var(--foreground)_50%,var(--muted-foreground)_60%,var(--muted-foreground)_100%)] bg-size-[300%_100%] bg-clip-text text-[13px] text-transparent motion-safe:animate-[shimmer_1.6s_linear_infinite]"
                  >
                    Reading Stripe and HubSpot…
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <div
        data-slot="revenue-chat-composer"
        className="mx-auto mb-5 w-[min(760px,calc(100%-48px))] flex-none @max-[560px]/rcb:w-[calc(100%-24px)] [&>*]:max-w-none [&_[data-slot=chat-composer]]:max-w-none"
      >
        {failed && (
          <p role="alert" className="text-sm text-destructive">
            Could not load the answer. Try again.
          </p>
        )}
        <ChatComposer
          placeholder="Ask about revenue, customers or plans…"
          tray={false}
          sendDisabled={Boolean(thinking)}
          onSend={(text) => ask(text)}
        />
      </div>
      <span className="sr-only" aria-live="polite">
        {copied ? "Copied" : thinking ? "Working on it" : ""}
      </span>
    </div>
  );
}
