"use client";

import "./commerce-analytics.css";
import { useState, type CSSProperties } from "react";
import Analytics01Icon from "@hugeicons/core-free-icons/Analytics01Icon";
import Calendar03Icon from "@hugeicons/core-free-icons/Calendar03Icon";
import Download04Icon from "@hugeicons/core-free-icons/Download04Icon";
import Home01Icon from "@hugeicons/core-free-icons/Home01Icon";
import Invoice01Icon from "@hugeicons/core-free-icons/Invoice01Icon";
import Store01Icon from "@hugeicons/core-free-icons/Store01Icon";
import ShoppingBag01Icon from "@hugeicons/core-free-icons/ShoppingBag01Icon";
import UserMultipleIcon from "@hugeicons/core-free-icons/UserMultipleIcon";
import Wallet01Icon from "@hugeicons/core-free-icons/Wallet01Icon";
import RepeatIcon from "@hugeicons/core-free-icons/RepeatIcon";
import { Button } from "@voidmix/ui/components/button";
import { KpiChart, type KpiSeries } from "@voidmix/ui/components/kpi-chart";
import {
  WorkspaceShellScreen,
  Icon,
  MenuButton,
  useToast,
  type WorkspaceShellScreenProps,
  type ShellGroup,
  type ShellNavItem,
} from "./workspace-shell";

const nav: ShellNavItem[] = [
  { label: "Home", icon: Home01Icon },
  { label: "Revenue", icon: Analytics01Icon },
  { label: "Invoices", icon: Invoice01Icon, count: 12 },
  { label: "Payouts", icon: Wallet01Icon },
  { label: "Customers", icon: UserMultipleIcon },
];
const groups: ShellGroup[] = [
  {
    label: "Channels",
    items: [
      { label: "Online store", icon: Store01Icon },
      { label: "Marketplace", icon: ShoppingBag01Icon },
      { label: "Wholesale", icon: Wallet01Icon },
      { label: "Subscriptions", icon: RepeatIcon },
    ],
  },
];

const labels = ["Sep 14", "Sep 15", "Sep 16", "Sep 17", "Sep 18", "Sep 19", "Sep 20"];
const tooltipLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
  (day, index) => `${day}, ${labels[index]}`,
);
const series: KpiSeries[] = [
  { label: "Partner shops", color: "#276358", values: [480, 810, 740, 860, 950, 1600, 1210] },
  { label: "Online shop", color: "#2f6bff", values: [460, 530, 580, 630, 750, 920, 820] },
  { label: "Workshop desks", color: "#9e5b33", values: [230, 250, 300, 400, 500, 710, 400] },
];
const sampleRevenue = 14_130;

const money = (n: number) =>
  !Number.isFinite(n)
    ? "$0"
    : n >= 1e6
      ? `$${(n / 1e6).toLocaleString("en-US", { maximumFractionDigits: 1 })}M`
      : n >= 1000
        ? `$${+(n / 1000).toFixed(1)}k`
        : `$${+n.toFixed(n < 10 ? 1 : 0)}`;

const compare = (a: number[], b: number[]): KpiSeries[] => [
  { label: "This week", color: "#2f6bff", values: a },
  { label: "Last week", color: "#a5c0ff", values: b },
];
const sessions = compare([520, 610, 540, 680, 740, 1200, 910], [460, 520, 490, 510, 570, 690, 760]);
const sessionTotal = 5_200;
const sessionIncrease = 1_200;
const orderValue = compare([36, 38, 37, 42, 41, 48, 46], [34, 35, 34, 36, 35, 40, 38]);

export type AnalyticsStat = {
  label: string;
  value: string;
  delta: string;
  bars: number[];

  good?: "up" | "down";
};
export type AnalyticsLine = {
  label: string;
  value: string;
  spark: number[];
  tone?: "up" | "down" | "flat";
};
export type AnalyticsProduct = { label: string; value: string; share: number };

const stats: AnalyticsStat[] = [
  { label: "Gross revenue", value: "$14,540", delta: "+23.6%", bars: [4, 5, 5, 7, 8, 10, 9] },
  { label: "Active customers", value: "327", delta: "+18.5%", bars: [2, 3, 3, 5, 6, 9, 8] },
  { label: "Conversion", value: "4.60%", delta: "+0.8%", bars: [7, 5, 6, 8, 6, 7, 8] },
  {
    label: "Refund rate",
    value: "1.2%",
    delta: "-0.4%",
    good: "down",
    bars: [9, 8, 8, 6, 7, 5, 4],
  },
];

const breakdown: AnalyticsLine[] = [
  { label: "Gross sales", value: "$14,540", spark: [3, 5, 4, 6, 5, 7, 8] },
  { label: "Discounts", value: "−$250", spark: [4, 3, 5, 4, 3, 4, 3], tone: "down" },
  { label: "Refunds", value: "−$160", spark: [5, 4, 4, 3, 3, 2, 2], tone: "down" },
  { label: "Shipping", value: "$480", spark: [2, 3, 3, 4, 3, 4, 5] },
  { label: "Taxes", value: "$724", spark: [4, 4, 4, 4, 4, 4, 4], tone: "flat" },
  {
    label: "Net revenue",
    value: `$${sampleRevenue.toLocaleString("en-US")}`,
    spark: [3, 4, 4, 5, 6, 6, 8],
  },
];

const products: AnalyticsProduct[] = [
  { label: "Field Repair Kit", value: "$6,120", share: 100 },
  { label: "Workshop passes", value: "$4,380", share: 72 },
  { label: "Refill packs", value: "$2,500", share: 41 },
  { label: "Travel pouches", value: "$1,130", share: 18 },
];

function statValue(label: string, f: number) {
  if (label === "Gross revenue") return usd(14540 * f);
  if (label === "Active customers") return Math.round(327 * Math.sqrt(f)).toLocaleString("en-US");
  if (label === "Conversion") return `${(4.6 + (f - 1) * 0.012).toFixed(2)}%`;
  if (label === "Refund rate") return `${(1.2 + (f - 1) * 0.008).toFixed(1)}%`;
  return "";
}

function deltaTone(delta: string, good: "up" | "down" = "up") {
  const n = parseFloat(delta.replace(/[^\d.]/g, ""));
  if (!Number.isFinite(n) || n === 0) return "flat";
  return /^\s*[-−]/.test(delta) === (good === "down") ? "good" : "bad";
}

const barHeight = (b: number) => (Number.isFinite(b) ? Math.min(100, Math.max(0, b * 10)) : 0);

function Spark({ values: raw, tone = "up" }: { values: number[]; tone?: "up" | "down" | "flat" }) {
  const values = raw.filter(Number.isFinite);
  const max = Math.max(...values);
  const min = Math.min(...values);
  const pts =
    values.length < 2
      ? values.length
        ? "0,7 40,7"
        : ""
      : values
          .map(
            (v, i) =>
              `${(i / (values.length - 1)) * 40},${tone === "flat" ? 7 : 13 - ((v - min) / (max - min || 1)) * 12}`,
          )
          .join(" ");
  return (
    <svg
      className={"ui-as-rev__spark w-10 h-3.5 overflow-visible"}
      data-tone={tone}
      viewBox="0 0 40 14"
      aria-hidden="true"
    >
      <polyline points={pts} />
    </svg>
  );
}

type Period = "7d" | "30d" | "90d";
const periods: { value: Period; label: string }[] = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
];

const span: Record<Period, { labels: string[]; factor: number }> = {
  "7d": { labels, factor: 1 },
  "30d": {
    labels: ["Aug 22", "Aug 27", "Sep 1", "Sep 6", "Sep 11", "Sep 16", "Sep 20"],
    factor: 4.3,
  },
  "90d": {
    labels: ["Jun 23", "Jul 8", "Jul 23", "Aug 7", "Aug 22", "Sep 6", "Sep 20"],
    factor: 12.9,
  },
};

const scaleSeries = (list: KpiSeries[], period: Period): KpiSeries[] =>
  list.map((s, k) => ({
    ...s,
    values: s.values.map((v, i) =>
      Math.round(
        v * span[period].factor * (period === "7d" ? 1 : 1 + 0.09 * Math.sin(i * 1.7 + k)),
      ),
    ),
  }));
const usd = (n: number) => "$" + Math.round(n).toLocaleString("en-US");

export type CommerceAnalyticsScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "workspace" | "user" | "className"
> & {
  stats?: AnalyticsStat[];

  breakdown?: AnalyticsLine[];

  products?: AnalyticsProduct[];

  channels?: KpiSeries[];
};

export function CommerceAnalyticsScreen({
  stats: statList = stats,
  breakdown: lines = breakdown,
  products: productList = products,
  channels = series,
  ...props
}: CommerceAnalyticsScreenProps) {
  const [period, setPeriod] = useState<Period>("7d");
  const [toast, showToast] = useToast();
  const f = span[period].factor;
  const axis = span[period].labels;
  const tips = period === "7d" ? tooltipLabels : axis;

  const sampleChannels = channels === series;
  const channelSeries = sampleChannels ? scaleSeries(channels, period) : channels;
  const channelTotal = channelSeries.reduce(
    (n, s) => n + s.values.reduce((m, v) => m + (Number.isFinite(v) ? v : 0), 0),
    0,
  );
  const k = (n: number) => usd(n * f);
  const share = (n: number) => (Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0);

  return (
    <WorkspaceShellScreen
      active="Revenue"
      nav={nav}
      groups={groups}
      workspace="Repair Studio"
      {...props}
    >
      <div className={"ui-as-rev flex flex-col min-h-full"}>
        <header className="ui-as-rev__head">
          <h1>
            <Icon icon={Analytics01Icon} size={17} />
            Revenue
          </h1>
          <div className={"ui-as-rev__actions flex items-center gap-1.5"}>
            <MenuButton
              value={period}
              options={periods}
              onChange={setPeriod}
              icon={Calendar03Icon}
              className={"ui-as-rev__period rounded-[9px]"}
            />
            <Button variant="secondary" size="sm" icon={<Icon icon={Download04Icon} size={14} />}>
              Export
            </Button>
            <Button size="sm" onClick={() => showToast("Saved to Reports")}>
              Save as report
            </Button>
          </div>
        </header>

        <div className={"ui-as-rev__content flex gap-3"} key={period}>
          {statList.length > 0 && (
            <div className={"ui-as-rev__stats grid grid-cols-4 gap-3"}>
              {statList.map((s, i) => (
                <div
                  key={s.label}
                  className={
                    "ui-as-rev__card py-3.5 px-4 rounded-[14px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_1px_var(--ui-shell-line),_var(--ui-shell-shadow)] ui-as-rev__stat flex flex-col gap-3.5 ui-as-rise"
                  }
                  style={{ "--i": i } as CSSProperties}
                >
                  <span className={"ui-as-rev__cap self-start text-[13px]"} title={s.label}>
                    {s.label}
                  </span>
                  <div className={"ui-as-rev__stat-row flex items-end justify-between"}>
                    <strong>
                      {(statList === stats && statValue(s.label, f)) || s.value}
                      {s.delta && <em data-tone={deltaTone(s.delta, s.good)}>{s.delta}</em>}
                    </strong>
                    <span className="ui-as-rev__minibars" aria-hidden="true">
                      {s.bars.map((b, i) => (
                        <i key={i} style={{ height: `${barHeight(b)}%` }} />
                      ))}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div
            className={
              "ui-as-rev__row grid [grid-template-columns:minmax(0,_1fr)_340px] gap-3 items-stretch ui-as-rev__row--main"
            }
          >
            <KpiChart
              className="ui-as-rev__chart ui-as-rev__chart--tall"
              title="Revenue by channel"
              value={sampleChannels ? money(96400 * f) : money(channelTotal)}
              delta={sampleChannels ? Math.round(7900 * f) : undefined}
              format={money}
              labels={axis}
              tooltipLabels={tips}
              series={channelSeries}
              footer={
                channelSeries.length
                  ? `Top ${channelSeries.length} ${channelSeries.length === 1 ? "channel" : "channels"}`
                  : undefined
              }
            />
            <div
              className={
                "ui-as-rev__card py-3.5 px-4 rounded-[14px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_1px_var(--ui-shell-line),_var(--ui-shell-shadow)] ui-as-rev__breakdown flex flex-col"
              }
            >
              <span className={"ui-as-rev__cap self-start text-[13px]"}>Revenue breakdown</span>
              {lines.length === 0 && (
                <p className={"ui-as-rev__empty text-[13px]"}>No revenue in this period</p>
              )}
              <ul>
                {lines.map((r) => (
                  <li key={r.label}>
                    <span title={r.label}>{r.label}</span>
                    <b>
                      {lines === breakdown
                        ? (r.value.startsWith("−") ? "−" : "") + k(+r.value.replace(/[^\d]/g, ""))
                        : r.value}
                    </b>
                    <Spark values={r.spark} tone={r.tone} />
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div
            className={
              "ui-as-rev__row grid [grid-template-columns:minmax(0,_1fr)_340px] gap-3 items-stretch ui-as-rev__row--3"
            }
          >
            <div
              className={
                "ui-as-rev__card py-3.5 px-4 rounded-[14px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_1px_var(--ui-shell-line),_var(--ui-shell-shadow)] ui-as-rev__products flex flex-col gap-3.5"
              }
            >
              <span className={"ui-as-rev__cap self-start text-[13px]"}>Top products</span>
              {productList.length === 0 && (
                <p className={"ui-as-rev__empty text-[13px]"}>No sales in this period</p>
              )}
              {productList.map((p) => (
                <div key={p.label} className={"ui-as-rev__product flex flex-col gap-[7px]"}>
                  <span>
                    <span
                      className={
                        "ui-as-rev__product-name min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                      }
                      title={p.label}
                    >
                      {p.label}
                    </span>
                    <b>{productList === products ? k(+p.value.replace(/[^\d]/g, "")) : p.value}</b>
                  </span>
                  <i style={{ width: `${share(p.share)}%` }} />
                </div>
              ))}
            </div>
            <KpiChart
              className="ui-as-rev__chart"
              title="Sessions over time"
              value={`${+((sessionTotal / 1000) * f).toFixed(1)}k`}
              delta={Math.round(sessionIncrease * f)}
              labels={axis}
              tooltipLabels={tips}
              series={scaleSeries(sessions, period)}
              footer={
                period === "7d" ? "This week vs. last week" : "This period vs. the one before"
              }
            />
            <KpiChart
              className="ui-as-rev__chart"
              title="Average order value"
              value="$46"
              delta={8}
              format={(n) => `$${Math.round(n)}`}
              labels={axis}
              tooltipLabels={tips}
              series={orderValue}
              footer={
                period === "7d" ? "This week vs. last week" : "This period vs. the one before"
              }
            />
          </div>
        </div>
      </div>
      {toast}
    </WorkspaceShellScreen>
  );
}
