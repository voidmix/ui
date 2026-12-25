"use client";

import "./revenue-investigation.css";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import ArrowUpRight01Icon from "@hugeicons/core-free-icons/ArrowUpRight01Icon";
import ChartLineData02Icon from "@hugeicons/core-free-icons/ChartLineData02Icon";
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import Download04Icon from "@hugeicons/core-free-icons/Download04Icon";
import RefreshIcon from "@hugeicons/core-free-icons/RefreshIcon";
import ThumbsUpIcon from "@hugeicons/core-free-icons/ThumbsUpIcon";
import { ChatComposer } from "@voidmix/ui/components/chat-composer";
import { TrendChart } from "@voidmix/ui/components/trend-chart";
import { ModelUsage } from "@voidmix/ui/components/model-usage";
import {
  WorkspaceShellScreen,
  EmptyState,
  Icon,
  Loading,
  Skeleton,
  type WorkspaceShellScreenProps,
  type ShellChat,
} from "./workspace-shell";
import { recentChats } from "./internal/recent-chats";
import { WAVE, AGENT_CELLS as CELLS } from "../../../../packages/ui/src/internal/pixel-pattern";
import { prefersReducedMotion as reduced } from "../../../../packages/ui/src/internal/reduced-motion";
import { getEventTarget } from "@voidmix/ui/lib/dom";
import {
  answerAbout,
  describe,
  pctText,
  seriesOf,
  usd,
  type ChartFocus,
  type ChatTurn,
  type ForecastChart,
  type LineChart,
  type RevenueChart,
} from "../../../../packages/ui/src/internal/revenue-chart";

export type {
  LineChart,
  SplitChart,
  ForecastChart,
  RevenueChart,
  Kpi,
  ChartFocus,
  ChatTurn,
} from "../../../../packages/ui/src/internal/revenue-chart";
export { answerAbout };

const TITLE = "Repair Studio sales review";
const QUESTION = "How did Repair Week affect sales?";
type Answer = Omit<Extract<ChatTurn, { role: "assistant" }>, "id">;

export const trendAnswer: Answer = {
  role: "assistant",
  text: "Quarterly sales reached $185K, up 27.6% from $145K. Repair Week brought the highest weekly total at $21K. The following two weeks stayed above the pre-event baseline.",
  kpis: [
    { label: "Recorded sales", value: "$185K", change: 27.6 },
    { label: "Repair Week sales", value: "$21K" },
    { label: "Following week", value: "$19K" },
  ],
  chart: {
    kind: "trend",
    labels: Array.from({ length: 13 }, (_, index) => `W${27 + index}`),
    current: [9, 12, 11, 13, 14, 15, 14, 21, 19, 16, 14, 15, 12],
    previous: [8, 9, 9, 10, 11, 10, 12, 13, 13, 13, 14, 12, 11],
    mark: { at: 7, text: "Repair Week · $21K" },
  },
  caption: "Weekly Repair Studio sales compared with the previous year",
  sources: ["Stripe", "Workshop register"],
  next: ["Split it by channel", "Forecast Q4"],
};

export const splitAnswer: Answer = {
  role: "assistant",
  text: "Partner shops accounted for $81K, followed by the online shop at $68K and workshop desks at $36K. Workshop passes made up most of the sales at the desks.",
  chart: {
    kind: "split",
    title: "Q3",
    previous: 145_000,
    groups: [
      {
        name: "Partner shops",
        parts: [
          { name: "Repair kits", value: 52_000 },
          { name: "Refill packs", value: 24_000 },
          { name: "Workshop passes", value: 5_000 },
        ],
      },
      {
        name: "Online shop",
        parts: [
          { name: "Repair kits", value: 39_000 },
          { name: "Refill packs", value: 20_000 },
          { name: "Workshop passes", value: 9_000 },
        ],
      },
      {
        name: "Workshop desks",
        parts: [
          { name: "Repair kits", value: 10_000 },
          { name: "Refill packs", value: 6_000 },
          { name: "Workshop passes", value: 20_000 },
        ],
      },
    ],
  },
  caption: "Sales channels and the product mix behind them",
  sources: ["Stripe", "Workshop register"],
  next: ["Forecast Q4"],
};

export const forecastAnswer: Answer = {
  role: "assistant",
  text: "The sample Q4 forecast is $211K. October stays near September at $64K, followed by a lift in November and December as the partner workshops open.",
  kpis: [
    { label: "Q4 forecast", value: "$211K", change: 14.1 },
    { label: "December forecast", value: "$77K" },
  ],
  chart: {
    kind: "forecast",
    labels: ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    actual: [52, 68, 65],
    forecast: [65, 64, 70, 77],
    target: 70,
  },
  caption: "Monthly sales against the sample Q4 forecast",
  sources: ["Stripe", "Workshop calendar"],
  next: ["Split it by channel"],
};

export const sampleTurns: ChatTurn[] = [
  { id: "u1", role: "user", text: QUESTION },
  { id: "a1", ...trendAnswer },
];

export const sampleReplies: Record<string, Answer> = {
  "Split it by channel": splitAnswer,
  "Forecast Q4": forecastAnswer,
};

function AgentMark({ busy }: { busy?: boolean }) {
  return (
    <span
      className={"ui-rva-mark grid flex-none gap-[1.5px] w-4 h-4"}
      data-busy={busy || undefined}
      aria-hidden="true"
    >
      {CELLS.map((on, i) => (
        <i key={i} data-on={on ? "" : undefined} style={{ animationDelay: `${WAVE[i]}ms` }} />
      ))}
    </span>
  );
}

const BLUE = "var(--rva-blue)";
const GREEN = "var(--rva-good)";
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
      <div className={"ui-rva-usage-wrap grid gap-2"}>
        <Askable chart={chart} onAsk={onAsk}>
          <ModelUsage
            className="ui-rva-usage"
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
        <p className={"ui-rva-hint m-0 text-[12px]"}>
          <span className="ui-rva-hint__mouse">Click</span>
          <span className={"ui-rva-hint__touch hidden"}>Tap</span> a bar to ask about it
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
    <figure className={"ui-rva-figure grid gap-2.5 m-0 rounded-[14px]"}>
      <figcaption
        className={"ui-rva-figure__head flex flex-wrap items-center justify-between text-[12.5px]"}
      >
        <span>{caption}</span>
        <span className={"ui-rva-legend flex flex-wrap gap-3 text-[12px]"}>
          {series.map((s) => (
            <span key={s.label}>
              <i
                style={{ background: s.color ?? "var(--rva-gray)" }}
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
      <p className={"ui-rva-hint m-0 text-[12px]"}>
        <span className="ui-rva-hint__mouse">Drag across</span>
        <span className={"ui-rva-hint__touch hidden"}>Slide a finger across</span> the chart to ask
        about those {chart.kind === "trend" ? "weeks" : "months"}
        <span className={"ui-rva-hint__keys hidden"}>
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
        ?.querySelector<HTMLElement>("[data-slot='model-usage-col'][data-on], [tabindex='0']")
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
    if (chart.kind === "split" || (getEventTarget(e.nativeEvent) as Element).closest(".ui-rva-ask"))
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

  const cancelDrag = () => {
    if (!drag.current) return;
    drag.current = null;
    setPick(null);
  };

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
          onLostPointerCapture: cancelDrag,
          onPointerCancel: cancelDrag,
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
      className={"ui-rva-askable relative"}
      data-kind={chart.kind}
      data-dragging={(pick && !pick.done) || undefined}
      onClick={onClick}
      onKeyDown={onKeyDown}
      {...lineHandlers}
    >
      {children}
      {pick && (
        <span
          className={"ui-rva-pick absolute z-1 pointer-events-none"}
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
          className={
            "ui-rva-ask absolute z-5 grid w-[280px] py-0 px-3.5 rounded-[12px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_0.5px_var(--rva-edge),_0_12px_32px_-10px_rgba(0,_0,_0,_0.25)] [transform:translate(-50%,_calc(-100%_-_10px))] cursor-auto select-text [animation:ui-rva-ask-in_200ms_var(--rva-out)_both]"
          }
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
            className={"ui-rva-ask__field flex items-center h-11"}
            onSubmit={(e) => {
              e.preventDefault();
              if (q.trim()) send(q);
            }}
          >
            <input
              ref={field}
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
  return (
    <article className={"ui-rva-answer flex gap-3 min-w-0"} aria-busy={!done || undefined}>
      <AgentMark busy={!done} />
      <div className={"ui-rva-answer__body grid flex-1 gap-4 min-w-0"}>
        <p className={"ui-rva-text m-0 text-[14px] leading-[22px] wrap-anywhere"}>
          {words.slice(0, shown).join(" ")}
          {!done && (
            <span
              className={"ui-rva-caret inline-block w-[7px] h-3.5 ml-0.5 rounded-[2px]"}
              aria-hidden="true"
            />
          )}
        </p>
        {done && (
          <div className={"ui-rva-out grid gap-4 min-w-0"}>
            {turn.kpis && (
              <div className={"ui-rva-kpis grid gap-2.5"}>
                {turn.kpis.map((k, i) => (
                  <div
                    key={k.label}
                    className={"ui-rva-kpi grid gap-0.5 min-w-0 rounded-[12px]"}
                    style={{ animationDelay: `${i * 70}ms` } as CSSProperties}
                  >
                    <span className={"ui-rva-kpi__label text-[12px] leading-4"}>{k.label}</span>
                    <span
                      className={
                        "ui-rva-kpi__value overflow-hidden text-[20px] font-medium leading-7 whitespace-nowrap text-ellipsis tabular-nums"
                      }
                      title={k.value}
                    >
                      {k.value}
                    </span>
                    {k.change !== undefined && (
                      <span
                        className={"ui-rva-kpi__change text-[12px] leading-4 tabular-nums"}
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
            <div className={"ui-rva-foot flex flex-wrap items-center justify-between gap-2"}>
              {turn.sources && (
                <span className={"ui-rva-sources flex flex-wrap items-center gap-1.5 text-[12px]"}>
                  From
                  {turn.sources.map((s) => (
                    <span key={s} className={"ui-rva-source rounded-[6px] text-[12px] leading-5"}>
                      {s}
                    </span>
                  ))}
                </span>
              )}
              <span className={"ui-rva-acts flex gap-0.5 ml-auto"}>
                <button
                  type="button"
                  className={"ui-rva-icon relative grid place-items-center w-7 h-7 rounded-[7px]"}
                  aria-label="Copy answer"
                  data-tip="Copy"
                  onClick={() => onCopy(turn.text)}
                >
                  <Icon icon={Copy01Icon} size={14} />
                </button>
                {turn.chart && (
                  <button
                    type="button"
                    className={"ui-rva-icon relative grid place-items-center w-7 h-7 rounded-[7px]"}
                    aria-label="Download chart"
                    data-tip="Download"
                  >
                    <Icon icon={Download04Icon} size={14} />
                  </button>
                )}
                <button
                  type="button"
                  className={"ui-rva-icon relative grid place-items-center w-7 h-7 rounded-[7px]"}
                  aria-label="Good answer"
                  data-tip="Good answer"
                >
                  <Icon icon={ThumbsUpIcon} size={14} />
                </button>
                <button
                  type="button"
                  className={"ui-rva-icon relative grid place-items-center w-7 h-7 rounded-[7px]"}
                  aria-label="Try again"
                  data-tip="Try again"
                >
                  <Icon icon={RefreshIcon} size={14} />
                </button>
              </span>
            </div>
            {turn.next?.length ? (
              <div className={"ui-rva-next flex flex-wrap gap-1.5"} aria-label="Ask next">
                {turn.next.map((q) => (
                  <button key={q} type="button" onClick={() => onAsk(q)}>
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

export type RevenueInvestigationScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  turns?: ChatTurn[];

  onAsk?: (
    question: string,
    focus?: ChartFocus,
  ) =>
    | Omit<Extract<ChatTurn, { role: "assistant" }>, "id">
    | Promise<Omit<Extract<ChatTurn, { role: "assistant" }>, "id">>;

  chats?: ShellChat[];
  loading?: boolean;

  empty?: boolean;
};

export function RevenueInvestigationScreen({
  turns: first = sampleTurns,
  onAsk,
  chats,
  loading,
  empty,
  ...props
}: RevenueInvestigationScreenProps) {
  const [turns, setTurns] = useState<ChatTurn[]>(first);
  useEffect(() => setTurns(first), [first]);
  const [thinking, setThinking] = useState<string | null>(null);
  const [live, setLive] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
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
    setThinking(text);
    window.setTimeout(
      () => thread.current?.scrollTo({ top: thread.current.scrollHeight, behavior: "smooth" }),
      30,
    );
    const fallback = focus
      ? answerAbout(text, focus)
      : (sampleReplies[text] ?? {
          role: "assistant" as const,
          text: "I can only answer the sample questions here – connect your revenue data to ask anything.",
          next: Object.keys(sampleReplies),
        });
    const [reply] = await Promise.all([
      Promise.resolve(onAsk ? onAsk(text, focus) : fallback),
      new Promise((r) => window.setTimeout(r, reduced() ? 0 : 1400)),
    ]);
    const id = `a${Date.now()}`;
    setThinking(null);
    setLive(id);
    setTurns((l) => [...l, { id, ...reply }]);
  };
  const copy = (t: string) => {
    navigator.clipboard?.writeText(t).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <WorkspaceShellScreen
      active={empty ? undefined : TITLE}
      chats={
        chats ??
        (empty
          ? recentChats
          : [{ id: "c-revenue", title: TITLE, folder: "Repair Studio" }, ...recentChats])
      }
      sideCards={false}
      defaultCollapsed
      {...props}
    >
      <div className={"ui-rva relative flex flex-col h-full min-h-0"}>
        <h1 className={"ui-rva-sr absolute w-px h-px overflow-hidden whitespace-nowrap"}>
          {empty ? "New chat" : TITLE}
        </h1>
        <div ref={thread} className={"ui-rva-thread flex-1 min-h-0 overflow-y-auto"}>
          <div className={"ui-rva-col"}>
            {loading ? (
              <Loading label="Loading the chat" className={"ui-rva-turns flex flex-col gap-7"}>
                <div
                  className={
                    "ui-rva-user self-end max-w-[80%] m-0 [padding:9px_14px] rounded-[16px] [background:var(--ui-shell-chip)] text-[14px] leading-[21px] [color:var(--ui-shell-ink)] wrap-anywhere [animation:ui-rva-rise_320ms_var(--rva-out)_both] ui-rva-user--skel"
                  }
                >
                  <Skeleton width={220} height={10} />
                </div>
                <div className={"ui-rva-answer flex gap-3 min-w-0"}>
                  <Skeleton width={16} height={16} radius={4} />
                  <div className={"ui-rva-answer__body grid flex-1 gap-4 min-w-0"}>
                    <Skeleton width="96%" height={10} />
                    <Skeleton width="80%" height={10} />
                    <div className={"ui-rva-kpis grid gap-2.5"}>
                      {[0, 1, 2].map((i) => (
                        <Skeleton key={i} width="100%" height={84} radius={12} />
                      ))}
                    </div>
                    <Skeleton width="100%" height={268} radius={14} />
                  </div>
                </div>
              </Loading>
            ) : shown.length === 0 ? (
              <div className={"ui-rva-start grid min-h-[52vh] place-items-center"}>
                <EmptyState
                  bare
                  title="Ask about your revenue"
                  text="Answers come with charts – trends, splits and forecasts from your Stripe and the workshop register."
                  action={
                    <div className={"ui-rva-next flex flex-wrap gap-1.5 ui-rva-next--start"}>
                      {[QUESTION, ...Object.keys(sampleReplies)].map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() =>
                            q in sampleReplies ? ask(q) : (setTurns(sampleTurns), setLive("a1"))
                          }
                        >
                          {q}
                          <Icon icon={ArrowUpRight01Icon} size={13} />
                        </button>
                      ))}
                    </div>
                  }
                />
              </div>
            ) : (
              <div className={"ui-rva-turns flex flex-col gap-7"}>
                {shown.map((t) =>
                  t.role === "user" ? (
                    <div key={t.id} className={"ui-rva-user-wrap flex flex-col items-end gap-1"}>
                      {t.quote && (
                        <p
                          className={
                            "ui-rva-quote inline-flex items-center gap-1.5 max-w-[80%] m-0 rounded-[8px] text-[12.5px] leading-[18px]"
                          }
                          dir="auto"
                        >
                          <Icon icon={ChartLineData02Icon} size={12} />
                          {t.quote}
                        </p>
                      )}
                      <p
                        className={
                          "ui-rva-user self-end max-w-[80%] m-0 [padding:9px_14px] rounded-[16px] [background:var(--ui-shell-chip)] text-[14px] leading-[21px] [color:var(--ui-shell-ink)] wrap-anywhere [animation:ui-rva-rise_320ms_var(--rva-out)_both]"
                        }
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
                    className={"ui-rva-answer flex gap-3 min-w-0 ui-rva-answer--thinking"}
                    role="status"
                  >
                    <AgentMark busy />
                    <span className={"ui-rva-thinking text-[13px]"}>
                      Reading sales and workshop entries…
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        <div className={"ui-rva-composer flex-none"}>
          <ChatComposer
            placeholder="Ask about revenue, customers or plans…"
            tray={false}
            sendDisabled={Boolean(thinking)}
            onSend={(text) => ask(text)}
          />
        </div>
        <span
          className={"ui-rva-sr absolute w-px h-px overflow-hidden whitespace-nowrap"}
          aria-live="polite"
        >
          {copied ? "Copied" : thinking ? "Working on it" : ""}
        </span>
      </div>
    </WorkspaceShellScreen>
  );
}
