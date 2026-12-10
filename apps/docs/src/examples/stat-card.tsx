import { useState } from "react";
import { StatCard } from "@voidmix/ui/components/stat-card";
import { TrendChart } from "@voidmix/ui/components/trend-chart";
const DAYS_7 = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAYS_30 = ["W1", "W2", "W3", "W4", "W5", "W6", "W7"];

const DATA = {
  "7d": {
    labels: DAYS_7,
    spend: { value: 2040, change: 16.5, series: [340, 320, 290, 250, 280, 310, 250] },
    tokens: { value: 194_900_000, change: 8.2, series: [28, 26, 29, 25, 27, 31, 29] },
    latency: { value: 0.89, change: -6.1, series: [1.04, 0.99, 0.93, 0.84, 0.85, 0.87, 0.92] },
    errors: { value: 0.27, change: 12.3, series: [0.24, 0.19, 0.21, 0.23, 0.29, 0.28, 0.27] },
    label: "vs last week",
  },
  "30d": {
    labels: DAYS_30,
    spend: { value: 8420, change: 11.2, series: [1100, 1180, 1240, 1190, 1260, 1210, 1240] },
    tokens: { value: 782_400_000, change: 14.6, series: [98, 106, 112, 108, 118, 121, 119] },
    latency: { value: 0.94, change: -9.4, series: [1.12, 1.08, 1.03, 0.98, 0.95, 0.92, 0.89] },
    errors: { value: 0.22, change: -4.8, series: [0.28, 0.26, 0.25, 0.23, 0.21, 0.22, 0.2] },
    label: "vs last month",
  },
};

export default function Example() {
  const [range, setRange] = useState<"7d" | "30d">("7d");
  const d = DATA[range];

  return (
    <div className="mx-auto flex w-full max-w-[580px] flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium text-foreground">Usage</span>
        <div className="inline-flex rounded-md bg-muted/60 p-0.5 text-xs">
          {(["7d", "30d"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={
                range === r
                  ? "cursor-pointer rounded-[5px] bg-card px-2 py-0.5 font-medium text-foreground shadow-xs"
                  : "cursor-pointer rounded-[5px] px-2 py-0.5 text-muted-foreground hover:text-foreground"
              }
            >
              {r.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatCard
          label="Spend"
          value={d.spend.value}
          format={(n) => `$${(n / 1000).toFixed(1)}k`}
          change={d.spend.change}
          changeLabel={d.label}
          onClick={() => console.log("Opened Spend details")}
          chart={
            <TrendChart
              variant="sparkline"
              height={42}
              labels={d.labels}
              series={[{ label: "Spend", values: d.spend.series, color: "var(--info)" }]}
            />
          }
        />
        <StatCard
          label="Tokens"
          value={d.tokens.value}
          format={(n) => `${(n / 1e6).toFixed(1)}M`}
          change={d.tokens.change}
          changeLabel={d.label}
          onClick={() => console.log("Opened Token details")}
          chart={
            <TrendChart
              variant="bar"
              axis={false}
              height={42}
              labels={d.labels}
              series={[{ label: "Tokens", values: d.tokens.series, color: "var(--info)" }]}
            />
          }
        />
        <StatCard
          label="Avg. latency"
          value={d.latency.value}
          format={(n) => `${n.toFixed(2)}s`}
          change={d.latency.change}
          changeLabel={d.label}
          lowerIsBetter
          onClick={() => console.log("Opened Latency details")}
          chart={
            <TrendChart
              variant="sparkline"
              height={42}
              labels={d.labels}
              series={[{ label: "Latency", values: d.latency.series, color: "var(--info)" }]}
            />
          }
        />
        <StatCard
          label="Error rate"
          value={d.errors.value}
          format={(n) => `${n.toFixed(2)}%`}
          change={d.errors.change}
          changeLabel={d.label}
          lowerIsBetter
          onClick={() => console.log("Opened Error rate details")}
          chart={
            <TrendChart
              variant="sparkline"
              height={42}
              labels={d.labels}
              series={[{ label: "Errors", values: d.errors.series, color: "var(--info)" }]}
            />
          }
        />
      </div>
    </div>
  );
}
