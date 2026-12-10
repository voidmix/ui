import { useState } from "react";
import { TrendChart } from "@voidmix/ui/components/trend-chart";

const LABELS_7D = ["Nov 15", "Nov 16", "Nov 17", "Nov 18", "Nov 19", "Nov 20", "Nov 21"];
const LABELS_30D = ["Oct 23", "Oct 28", "Nov 2", "Nov 7", "Nov 12", "Nov 17", "Nov 21"];

const MAIN_DATA = {
  "7d": {
    labels: LABELS_7D,
    current: [0, 16, 52, 4, 0, 75, 63],
    previous: [8, 14, 25, 20, 13, 42, 34],
    reels: [0, 2, 9, 1, 0, 5, 7],
    cues: [4, 34, 128, 12, 0, 186, 154],
    holds: [7, 8, 6, 6, 6, 4, 3],
  },
  "30d": {
    labels: LABELS_30D,
    current: [39, 80, 47, 0, 95, 52, 142],
    previous: [40, 52, 45, 59, 62, 86, 90],
    reels: [7, 14, 11, 0, 16, 9, 23],
    cues: [96, 215, 84, 12, 351, 218, 442],
    holds: [9, 8, 12, 10, 6, 7, 3],
  },
};

const formatMinutes = (value: number) => `${Math.round(value)} min`;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export default function Example() {
  const [variant, setVariant] = useState<"line" | "area" | "bar">("bar");
  const [range, setRange] = useState<"7d" | "30d">("7d");
  const d = MAIN_DATA[range];
  const minutes = sum(d.current);
  const previousMinutes = sum(d.previous);
  const delta = Math.round(((minutes - previousMinutes) / previousMinutes) * 100);

  return (
    <div className="mx-auto flex w-full max-w-[580px] flex-col gap-3">
      <div className="rounded-xl border border-border/70 bg-card p-4 shadow-xs">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="text-xs text-muted-foreground">Footage restored</div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-xl font-semibold tracking-tight text-foreground tabular-nums">
                {formatMinutes(minutes)}
              </span>
              <span className="text-xs font-medium text-success tabular-nums">+{delta}%</span>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <div className="inline-flex rounded-md bg-muted/60 p-0.5">
              {(["line", "area", "bar"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVariant(v)}
                  className={
                    variant === v
                      ? "cursor-pointer rounded-[5px] bg-card px-2 py-0.5 font-medium capitalize text-foreground shadow-xs"
                      : "cursor-pointer rounded-[5px] px-2 py-0.5 capitalize text-muted-foreground hover:text-foreground"
                  }
                >
                  {v}
                </button>
              ))}
            </div>
            <div className="inline-flex rounded-md bg-muted/60 p-0.5">
              {(["7d", "30d"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={
                    range === r
                      ? "cursor-pointer rounded-[5px] bg-card px-2 py-0.5 font-medium uppercase text-foreground shadow-xs"
                      : "cursor-pointer rounded-[5px] px-2 py-0.5 uppercase text-muted-foreground hover:text-foreground"
                  }
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>
        <TrendChart
          variant={variant}
          height={170}
          labels={d.labels}
          format={formatMinutes}
          axisFormat={formatMinutes}
          series={[
            { label: "This period", values: d.current, color: "var(--info)" },
            { label: "Previous", values: d.previous, previous: true },
          ]}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { label: "Reels scanned", value: sum(d.reels), values: d.reels },
          { label: "Cues verified", value: sum(d.cues), values: d.cues },
          { label: "Rights holds", value: d.holds.at(-1), values: d.holds },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-border/70 bg-card p-3.5 shadow-xs"
          >
            <div className="text-xs text-muted-foreground">{item.label}</div>
            <div className="mt-0.5 mb-2 text-base font-semibold text-foreground tabular-nums">
              {item.value?.toLocaleString("en-US")}
            </div>
            <TrendChart
              variant="sparkline"
              height={34}
              labels={d.labels}
              series={[{ label: item.label, values: item.values, color: "var(--info)" }]}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
