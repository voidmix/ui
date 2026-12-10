"use client";

import { nonNegativeNumber as num } from "../internal/values";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type UsageMetric = "tokens" | "cost" | "requests";
type Amount = Partial<Record<UsageMetric, number>>;

export type UsageModel = {
  id: string;
  name: string;
  usage: Amount;
  tasks?: Record<string, Amount>;
};

export type UsageCompany = {
  id: string;
  name: string;
  logo?: ReactNode;
  color?: string;
  models: UsageModel[];
};

export type ModelUsageProps = {
  companies: UsageCompany[];
  metrics?: UsageMetric[];
  defaultMetric?: UsageMetric;
  title?: string;
  previous?: Amount;
  since?: string;
  kinds?: Record<string, { label: string; color: string; icon?: ReactNode }>;
  className?: string;
};

const PALETTE = [
  "var(--destructive)",
  "var(--chart-4)",
  "var(--success)",
  "var(--info)",
  "var(--chart-5)",
  "var(--ui-teal)",
  "var(--ui-pink)",
  "var(--ui-cyan)",
];

const SHADES = [1, 0.5, 0.26, 0.14, 0.08];
const LABEL: Record<UsageMetric, string> = { tokens: "Tokens", cost: "Cost", requests: "Requests" };

const Icon = ({ d }: { d: string }) => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="block flex-none"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);

const KINDS: Record<string, { label: string; color: string; icon?: ReactNode }> = {
  search: {
    label: "Search",
    color: "var(--destructive)",
    icon: <Icon d="M17 17l4 4M19 11a8 8 0 1 0-16 0 8 8 0 0 0 16 0Z" />,
  },
  analyze: {
    label: "Analyze",
    color: "var(--chart-4)",
    icon: <Icon d="M3 3v15a3 3 0 0 0 3 3h15M8 16v-4M12.5 16V8M17 16v-6" />,
  },
  code: {
    label: "Code",
    color: "var(--success)",
    icon: <Icon d="M7.5 7.5 3 12l4.5 4.5M16.5 7.5 21 12l-4.5 4.5M14 4l-4 16" />,
  },
  test: {
    label: "Test",
    color: "var(--info)",
    icon: (
      <Icon d="M9 3h6M10 3v6.5L4.6 18.4A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.4-2.6L14 9.5V3M7 15h10" />
    ),
  },
  plan: {
    label: "Plan",
    color: "var(--chart-5)",
    icon: <Icon d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />,
  },
  read: {
    label: "Read",
    color: "var(--ui-teal)",
    icon: (
      <Icon d="M12 6.5C10.5 5 8 4.5 3 4.5v14c5 0 7.5.5 9 2 1.5-1.5 4-2 9-2v-14c-5 0-7.5.5-9 2Zm0 0v14" />
    ),
  },
  write: {
    label: "Write",
    color: "var(--ui-cyan)",
    icon: (
      <Icon d="M15.2 5.3 18.7 8.8M4 20l1-4.5L16.1 4.4a2.5 2.5 0 0 1 3.5 3.5L8.5 19 4 20ZM13 20h7" />
    ),
  },
  check: {
    label: "Check",
    color: "var(--ui-pink)",
    icon: <Icon d="M8 12.5 10.5 15 16 9M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />,
  },
};

const compact = (n: number) => {
  if (n >= 1e12) return `${+(n / 1e12).toFixed(n >= 1e13 ? 0 : 1)}T`;
  if (n >= 1e9) return `${+(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)}B`;
  if (n >= 1e6) return `${+(n / 1e6).toFixed(n >= 1e7 ? 1 : 2)}M`;
  if (n >= 1e3) return `${+(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}k`;
  return String(n < 10 ? +n.toFixed(1) : Math.round(n));
};
const fmt = (n: number, m: UsageMetric, short = false) => {
  if (m === "cost")
    return short || n >= 1e5
      ? `$${compact(n)}`
      : n >= 1000
        ? `$${Math.round(n).toLocaleString("en-US")}`
        : `$${n.toFixed(2)}`;
  if (m === "tokens") return compact(n);
  return short || n >= 1e6 ? compact(n) : Math.round(n).toLocaleString("en-US");
};

const pct = (v: number, of: number) => {
  if (!of || v <= 0) return "0%";
  const p = Math.round((v / of) * 100);
  return p < 1 ? "<1%" : `${p}%`;
};

const niceMax = (n: number) => {
  if (n <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(n));
  for (const f of [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10]) if (f * p >= n) return f * p;
  return 10 * p;
};

export function ModelUsage({
  companies,
  metrics = ["tokens", "cost", "requests"],
  defaultMetric,
  title,
  previous,
  since = "last week",
  kinds,
  className,
}: ModelUsageProps) {
  const [metric, setMetric] = useState<UsageMetric>(
    defaultMetric && metrics.includes(defaultMetric) ? defaultMetric : (metrics[0] ?? "tokens"),
  );

  const [over, setOver] = useState<number | null>(null);
  const [at, setAt] = useState(0);
  const tipId = useId();

  const kindOf = (k: string) =>
    kinds?.[k] ??
    KINDS[k] ?? { label: k.charAt(0).toUpperCase() + k.slice(1), color: "var(--muted-foreground)" };
  const colorOf = (i: number) => companies[i]?.color ?? PALETTE[i % PALETTE.length];
  const val = (m: UsageModel) => num(m.usage?.[metric]);

  const base = metrics[0] ?? "tokens";
  const sorted = useMemo(
    () =>
      companies.map((c) =>
        [...(c.models ?? [])].sort((a, b) => num(b.usage?.[base]) - num(a.usage?.[base])),
      ),
    [companies, base],
  );
  const totals = sorted.map((ms) => ms.reduce((t, m) => t + val(m), 0));
  const sum = totals.reduce((a, b) => a + b, 0);
  const max = niceMax(Math.max(metric === "cost" ? 0 : sum ? 2 : 0, ...totals));
  const empty = sum <= 0;
  const prev = num(previous?.[metric]);
  const change = prev ? Math.round(((sum - prev) / prev) * 100) : null;

  const order = useMemo(() => {
    const all = new Map<string, number>();
    for (const c of companies)
      for (const m of c.models ?? [])
        for (const [k, a] of Object.entries(m.tasks ?? {}))
          all.set(k, (all.get(k) ?? 0) + num(a?.[base]));
    return [...all].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  }, [companies, base]);
  const taskSum = (k: string, only: number | null) =>
    companies.reduce(
      (t, c, i) =>
        only !== null && i !== only
          ? t
          : t + (c.models ?? []).reduce((u, m) => u + num(m.tasks?.[k]?.[metric]), 0),
      0,
    );
  const taskTotal = order.reduce((t, k) => t + taskSum(k, over), 0);

  const cols = useRef<HTMLDivElement>(null);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const list = [...(cols.current?.querySelectorAll<HTMLButtonElement>(":scope > button") ?? [])];
    const i = list.indexOf(e.target as HTMLButtonElement);
    if (i < 0) return;
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    let n: number;
    if (e.key === "ArrowRight") n = i + (rtl ? -1 : 1);
    else if (e.key === "ArrowLeft") n = i + (rtl ? 1 : -1);
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = list.length - 1;
    else if (e.key === "Escape") return setOver(null);
    else return;
    e.preventDefault();
    n = Math.max(0, Math.min(list.length - 1, n));
    list[n].focus();
  };

  const grid = { gridTemplateColumns: `repeat(${Math.max(1, companies.length)}, minmax(0, 1fr))` };
  const tip = over !== null ? companies[over] : null;
  const side = over !== null && over >= companies.length / 2 ? "left" : "right";
  const canSwitchMetrics = metrics.length > 1;
  const heading = title?.trim();
  const period = heading?.toLowerCase();

  return (
    <section
      data-slot="model-usage"
      className={cn(
        "@container relative box-border grid w-full rounded-panel border border-border/70 bg-card px-5 pt-[18px] pb-3.5 text-start font-sans text-[13px] leading-5 text-muted-foreground tabular-nums antialiased shadow-card @max-[420px]:px-3.5 @max-[420px]:pt-4 @max-[420px]:pb-2.5 forced-colors:border-[CanvasText]",
        className,
      )}
      aria-label={heading ? `Model usage, ${heading}` : "Model usage"}
    >
      <div
        data-slot="model-usage-head"
        className={cn(
          "mb-[30px] min-w-0 @max-[420px]:mb-[22px]",
          canSwitchMetrics
            ? "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 @max-[420px]:grid-cols-1 @max-[420px]:gap-y-2"
            : "flex items-center justify-between gap-3 @max-[420px]:flex-col",
        )}
      >
        <div
          data-slot="model-usage-sum"
          className={
            canSwitchMetrics ? "contents" : "flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
          }
        >
          {heading && (
            <p
              data-slot="model-usage-title"
              className={cn(
                "m-0 min-w-0 wrap-anywhere",
                canSwitchMetrics && "col-start-1 row-start-1",
              )}
            >
              {heading}
            </p>
          )}
          <p
            data-slot="model-usage-total"
            className={cn(
              "m-0 flex flex-wrap items-center gap-x-2 gap-y-1",
              canSwitchMetrics && "min-h-6 min-w-0 @max-[230px]:flex-col @max-[230px]:items-start",
              canSwitchMetrics &&
                (heading ? "col-span-full row-start-2" : "col-start-1 row-start-1"),
            )}
          >
            <b className={cn("font-medium text-foreground", canSwitchMetrics && "min-w-[7ch]")}>
              <Roll text={fmt(sum, metric)} align="start" />
            </b>
            {change !== null ? (
              <span
                data-slot="model-usage-change"
                className="max-w-full rounded-sm bg-success-soft px-1.5 leading-[22px] wrap-anywhere text-success data-[down]:bg-destructive-soft data-[down]:text-destructive forced-colors:border forced-colors:border-[CanvasText]"
                data-down={change < 0 ? "" : undefined}
              >
                {change > 0 ? "+" : ""}
                <Roll text={`${change}%`} align="center" /> since {since}
              </span>
            ) : null}
          </p>
        </div>
        {canSwitchMetrics ? (
          <div
            data-slot="model-usage-tabs"
            className={cn(
              "col-start-2 row-start-1 flex max-w-full flex-wrap gap-0.5 justify-self-end @max-[420px]:col-start-1 @max-[420px]:justify-self-start",
              heading ? "@max-[420px]:row-start-3" : "@max-[420px]:row-start-2",
            )}
            role="group"
            aria-label="Measure"
          >
            {metrics.map((m) => (
              <button
                key={m}
                type="button"
                data-slot="model-usage-tab"
                className="m-0 h-[26px] cursor-pointer rounded-sm border-0 bg-transparent px-2.5 font-[inherit] text-muted-foreground outline-none [-webkit-tap-highlight-color:transparent] transition-[color,background-color] duration-150 ease-in-out hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-pressed:bg-muted aria-pressed:text-foreground motion-reduce:transition-none [@media(pointer:coarse)]:h-8 [@media(pointer:coarse)]:px-3 forced-colors:border forced-colors:border-[ButtonText] forced-colors:aria-pressed:bg-[Highlight] forced-colors:aria-pressed:text-[HighlightText]"
                aria-pressed={metric === m}
                onClick={() => setMetric(m)}
              >
                {LABEL[m]}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div data-slot="model-usage-chart" className="relative ms-11 h-[200px] @max-[420px]:ms-9">
        <div
          data-slot="model-usage-grid"
          className="pointer-events-none absolute inset-0"
          aria-hidden="true"
        >
          {[1, 0.5, 0].map((f) => (
            <span
              key={f}
              className="absolute inset-x-0 h-0 border-t border-border/70"
              style={{ bottom: `${f * 100}%` }}
            >
              <i className="absolute end-[calc(100%+10px)] -top-[9px] text-xs leading-[18px] whitespace-nowrap text-muted-foreground not-italic">
                {empty ? "" : <Roll text={fmt(max * f, metric, true)} />}
              </i>
            </span>
          ))}
        </div>
        {empty ? (
          <p
            data-slot="model-usage-empty"
            className="absolute top-1/2 left-1/2 m-0 -translate-x-1/2 -translate-y-1/2 bg-card px-2.5 whitespace-nowrap text-muted-foreground"
          >
            No usage {period?.startsWith("this") ? period : "yet"}
          </p>
        ) : null}
        <div
          ref={cols}
          data-slot="model-usage-cols"
          className="relative grid h-full gap-3 px-2 @max-[420px]:gap-1.5 @max-[420px]:px-0.5"
          role="group"
          aria-label={`${LABEL[metric]} per company`}
          style={grid}
          onKeyDown={onKey}
          onPointerLeave={() => setOver(null)}
        >
          {companies.map((c, i) => {
            const t = totals[i];
            return (
              <button
                key={c.id}
                type="button"
                data-slot="model-usage-col"
                className="relative m-0 flex h-full min-w-0 cursor-default flex-col items-center justify-end rounded-sm border-0 bg-transparent p-0 outline-none transition-opacity duration-200 ease-in-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[dim]:opacity-35 motion-reduce:transition-none"
                tabIndex={i === Math.min(at, companies.length - 1) ? 0 : -1}
                aria-describedby={over === i ? tipId : undefined}
                aria-label={`${c.name}: ${fmt(t, metric)}`}
                data-on={over === i ? "" : undefined}
                data-dim={over !== null && over !== i ? "" : undefined}
                style={
                  { "--ui-muc-c": colorOf(i), "--ui-muc-h": `${(t / max) * 100}%` } as CSSProperties
                }
                onPointerEnter={() => setOver(i)}
                onFocus={() => {
                  setOver(i);
                  setAt(i);
                }}
                onBlur={() => setOver((x) => (x === i ? null : x))}
              >
                <span
                  data-slot="model-usage-value"
                  className={cn(
                    "absolute bottom-[calc(var(--ui-muc-h)+6px)] text-xs leading-4 whitespace-nowrap text-muted-foreground transition-[color,bottom] duration-[760ms] ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none",
                    over === i && "font-medium text-foreground",
                  )}
                >
                  <Roll text={fmt(t, metric, true)} align="center" />
                </span>
                <span
                  data-slot="model-usage-stack"
                  className="flex h-[var(--ui-muc-h)] min-h-0 w-[min(64px,62%)] origin-bottom flex-col-reverse gap-0.5 overflow-hidden rounded-t-[5px] animate-[scale-y_760ms_cubic-bezier(0.32,0.72,0.24,1)_both] transition-[height] duration-[760ms] ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:animate-none motion-reduce:transition-none"
                  style={{ animationDelay: `${i * 60}ms` }}
                >
                  {sorted[i].map((m, k) =>
                    val(m) > 0 ? (
                      <i
                        key={m.id}
                        className="min-h-[3px] shrink grow-0 bg-[color-mix(in_srgb,var(--ui-muc-c)_calc(var(--ui-muc-s)*100%),var(--card))] transition-[flex-basis] duration-[760ms] ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
                        style={
                          {
                            "--ui-muc-s": SHADES[Math.min(k, SHADES.length - 1)],
                            flexBasis: `${totals[i] ? (val(m) / totals[i]) * 100 : 0}%`,
                          } as CSSProperties
                        }
                      />
                    ) : null,
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <div
          id={tipId}
          role="tooltip"
          data-slot="model-usage-tooltip"
          className={cn(
            "pointer-events-none invisible absolute top-1/2 left-[var(--ui-muc-x,50%)] z-[2] w-max min-w-[200px] max-w-[260px] rounded-lg border border-border/70 bg-popover px-3 py-2.5 text-xs leading-[18px] opacity-0 shadow-float [transform:translate(var(--ui-muc-tx),-50%)_translateX(var(--ui-muc-nudge))] transition-[opacity,transform,visibility,left,right] duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none [&:dir(rtl)]:right-[var(--ui-muc-x,50%)] [&:dir(rtl)]:left-auto @max-[420px]:top-0 @max-[420px]:!right-0 @max-[420px]:!left-0 @max-[420px]:w-auto @max-[420px]:min-w-0 @max-[420px]:max-w-none forced-colors:border-[CanvasText]",
            side === "left"
              ? "[--ui-muc-tx:calc(-100%-44px)] [&:dir(rtl)]:[--ui-muc-tx:calc(100%+44px)]"
              : "[--ui-muc-tx:44px] [&:dir(rtl)]:[--ui-muc-tx:-44px]",
            tip
              ? "visible opacity-100 [--ui-muc-nudge:0px] @max-[420px]:[transform:none]"
              : side === "left"
                ? "[--ui-muc-nudge:4px] [&:dir(rtl)]:[--ui-muc-nudge:-4px] @max-[420px]:[transform:translateY(4px)]"
                : "[--ui-muc-nudge:-4px] [&:dir(rtl)]:[--ui-muc-nudge:4px] @max-[420px]:[transform:translateY(4px)]",
          )}
          data-open={tip ? "" : undefined}
          data-side={side}
          style={
            over !== null
              ? ({
                  "--ui-muc-x": `${((over + 0.5) / Math.max(1, companies.length)) * 100}%`,
                  "--ui-muc-c": colorOf(over),
                } as CSSProperties)
              : undefined
          }
        >
          {tip && over !== null ? (
            <>
              <p
                data-slot="model-usage-tip-head"
                className="m-0 mb-1.5 flex items-center gap-1.5 font-medium text-foreground"
              >
                {tip.logo ? (
                  <span className="grid size-3.5 place-items-center [&_svg]:block [&_svg]:size-[13px] [&_svg]:flex-none">
                    {tip.logo}
                  </span>
                ) : null}
                <span dir="auto">{tip.name}</span>
              </p>
              <ul className="m-0 grid list-none gap-0.5 p-0">
                {sorted[over].map((m, k) => {
                  const v = val(m);
                  return (
                    <li
                      key={m.id}
                      className="flex min-w-0 items-center gap-2"
                      style={
                        { "--ui-muc-s": SHADES[Math.min(k, SHADES.length - 1)] } as CSSProperties
                      }
                    >
                      <i
                        className="size-2 flex-none rounded-[2px] bg-[color-mix(in_srgb,var(--ui-muc-c)_calc(var(--ui-muc-s)*100%),var(--card))] ring-1 ring-border/70 ring-inset forced-colors:border forced-colors:border-[CanvasText]"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1 truncate" dir="auto">
                        {m.name}
                      </span>
                      <em className="flex-none text-muted-foreground not-italic">
                        {pct(v, totals[over])}
                      </em>
                      <b className="min-w-11 flex-none text-end font-medium text-foreground">
                        {fmt(v, metric)}
                      </b>
                    </li>
                  );
                })}
              </ul>
              <p
                data-slot="model-usage-tip-total"
                className="m-0 mt-1.5 flex justify-between border-t border-border/70 pt-1.5"
              >
                <span>Total</span>
                <b className="font-medium text-foreground">{fmt(totals[over], metric)}</b>
              </p>
            </>
          ) : null}
        </div>
      </div>

      <div
        data-slot="model-usage-axis"
        className="ms-11 mt-2.5 grid gap-3 px-2 text-xs leading-[18px] text-muted-foreground @max-[420px]:ms-9 @max-[420px]:gap-1.5 @max-[420px]:px-0.5"
        aria-hidden="true"
        style={grid}
      >
        {companies.map((c, i) => (
          <span
            key={c.id}
            className="flex min-w-0 items-center justify-center gap-[5px] transition-[color,opacity] duration-200 ease-in-out data-[dim]:opacity-50 data-[on]:font-medium data-[on]:text-foreground motion-reduce:transition-none"
            data-on={over === i ? "" : undefined}
            data-dim={over !== null && over !== i ? "" : undefined}
          >
            {c.logo ? (
              <span className="grid size-3.5 flex-none place-items-center @max-[420px]:size-4 [&_img]:size-[13px] [&_svg]:block [&_svg]:size-[13px] [&_svg]:flex-none">
                {c.logo}
              </span>
            ) : null}
            <span className="min-w-0 truncate @max-[420px]:hidden" title={c.name}>
              {c.name}
            </span>
          </span>
        ))}
      </div>

      {order.length ? (
        <div
          data-slot="model-usage-tasks-wrap"
          className="-mx-2 mt-[18px] grid gap-1.5 border-t border-border/70 pt-3"
        >
          <p
            data-slot="model-usage-tasks-title"
            className="m-0 flex min-w-0 items-center gap-1.5 overflow-hidden px-2 text-xs whitespace-nowrap text-muted-foreground [&_b]:min-w-0 [&_b]:truncate [&_b]:font-medium [&_b]:text-foreground"
          >
            {tip ? (
              <>
                Tasks
                {tip.logo ? (
                  <span className="ms-0.5 grid size-[13px] flex-none place-items-center [&_img]:size-3 [&_svg]:block [&_svg]:size-3 [&_svg]:flex-none">
                    {tip.logo}
                  </span>
                ) : null}
                <b>{tip.name}</b>
              </>
            ) : (
              "Tasks across all models"
            )}
          </p>
          <ul
            data-slot="model-usage-tasks"
            className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-0 p-0 @max-[420px]:grid-cols-[minmax(0,1fr)]"
            aria-label={tip ? `Tasks, ${tip.name}` : "Tasks across all models"}
          >
            {order.map((k) => {
              const v = taskSum(k, over);
              const share = pct(v, taskTotal);
              const kd = kindOf(k);
              return (
                <li
                  key={k}
                  data-slot="model-usage-task"
                  className="flex h-[30px] min-w-0 items-center gap-2 px-2 transition-opacity duration-200 ease-in-out data-[none]:opacity-40 motion-reduce:transition-none"
                  data-none={v <= 0 ? "" : undefined}
                  title={`${kd.label}: ${fmt(v, metric)}`}
                  style={{ "--ui-muc-k": kd.color } as CSSProperties}
                >
                  <span
                    data-slot="model-usage-task-icon"
                    className="grid size-5 flex-none place-items-center rounded-[5px] bg-[color-mix(in_srgb,var(--ui-muc-k)_12%,transparent)] text-[var(--ui-muc-k)] [&_svg]:block [&_svg]:size-[13px] [&_svg]:flex-none"
                    aria-hidden="true"
                  >
                    {kd.icon ?? <i className="size-2 rounded-[2px] bg-[var(--ui-muc-k)]" />}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{kd.label}</span>
                  <span
                    data-slot="model-usage-task-bar"
                    className="h-1 w-14 flex-none overflow-hidden rounded-[2px] bg-muted forced-colors:border forced-colors:border-[CanvasText]"
                    aria-hidden="true"
                  >
                    <i
                      className="block h-full rounded-[2px] bg-[var(--ui-muc-k)] transition-[width] duration-[760ms] ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none forced-colors:bg-[Highlight]"
                      style={{ width: `${taskTotal ? (v / taskTotal) * 100 : 0}%` }}
                    />
                  </span>
                  <span className="min-w-[34px] flex-none text-end text-foreground">
                    <Roll text={share} />
                  </span>
                  <span className="sr-only">{fmt(v, metric)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function Roll({ text, align = "end" }: { text: string; align?: "start" | "center" | "end" }) {
  const [items, setItems] = useState([{ t: text, k: 0, out: false }]);
  const n = useRef(0);
  const last = useRef(text);
  useLayoutEffect(() => {
    if (text === last.current) return;
    last.current = text;
    if (reduced()) return setItems([{ t: text, k: ++n.current, out: false }]);
    setItems((list) => [
      ...list.filter((i) => !i.out).map((i) => ({ ...i, out: true })),
      { t: text, k: ++n.current, out: false },
    ]);
  }, [text]);
  useEffect(() => {
    if (!items.some((i) => i.out)) return;
    const t = window.setTimeout(() => setItems((list) => list.filter((i) => !i.out)), 520);
    return () => window.clearTimeout(t);
  }, [items]);
  return (
    <span
      data-slot="model-usage-roll"
      className={cn(
        "inline-grid overflow-hidden align-bottom",
        align === "start"
          ? "justify-items-start"
          : align === "center"
            ? "justify-items-center"
            : "justify-items-end",
      )}
    >
      {items.map((i) => (
        <span
          key={i.k}
          className={cn(
            "col-start-1 row-start-1 whitespace-nowrap",
            i.k > 0 &&
              !i.out &&
              "animate-in fade-in-0 slide-in-from-bottom-2 blur-in-2 duration-500 ease-[cubic-bezier(0.65,0,0.35,1)] fill-mode-both motion-reduce:animate-none",
            i.out &&
              "animate-out fade-out-0 slide-out-to-top-2 blur-out-2 duration-500 ease-[cubic-bezier(0.65,0,0.35,1)] fill-mode-both motion-reduce:animate-none",
          )}
          data-out={i.out ? "" : undefined}
          data-in={i.k > 0 && !i.out ? "" : undefined}
          aria-hidden={i.out || undefined}
        >
          {i.t}
        </span>
      ))}
    </span>
  );
}

export default ModelUsage;
