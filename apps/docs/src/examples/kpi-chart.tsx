import { KpiChart, type KpiSeries } from "@voidmix/ui/components/kpi-chart";

const LABELS = ["Nov 1", "Nov 4", "Nov 7", "Nov 10", "Nov 13", "Nov 16", "Nov 19", "Nov 21"];
const SERIES: KpiSeries[] = [
  { label: "Cleared", color: "var(--info)", values: [42, 44, 48, 48, 52, 53, 60, 63] },
  { label: "In review", color: "var(--chart-2)", values: [18, 30, 17, 25, 12, 23, 11, 16] },
  { label: "Rights hold", color: "var(--warning)", values: [12, 8, 11, 10, 15, 13, 11, 9] },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[460px]">
      <KpiChart
        title="Reels in the catalog"
        value="88"
        delta={22.2}
        labels={LABELS}
        series={SERIES}
        footer="November intake · 63 cleared for screening"
      />
    </div>
  );
}
