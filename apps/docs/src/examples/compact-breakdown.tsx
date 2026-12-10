import { useState } from "react";
import { CompactBreakdown, type BreakdownItem } from "@voidmix/ui/components/compact-breakdown";

const DATA_BY_PERIOD: Record<string, { delta: number; items: BreakdownItem[] }> = {
  "7d": {
    delta: 34.6,
    items: [
      { id: "sixteen", label: "16 mm", value: 94 },
      { id: "tape", label: "Tape", value: 68 },
      { id: "thirtyfive", label: "35 mm", value: 31 },
      { id: "super8", label: "Super 8", value: 17 },
    ],
  },
  "30d": {
    delta: 4.8,
    items: [
      { id: "tape", label: "Tape", value: 184 },
      { id: "sixteen", label: "16 mm", value: 157 },
      { id: "thirtyfive", label: "35 mm", value: 39 },
      { id: "super8", label: "Super 8", value: 75 },
    ],
  },
  "90d": {
    delta: 21.2,
    items: [
      { id: "tape", label: "Tape", value: 784 },
      { id: "sixteen", label: "16 mm", value: 421 },
      { id: "thirtyfive", label: "35 mm", value: 295 },
      { id: "super8", label: "Super 8", value: 188 },
    ],
  },
};

const formatMinutes = (value: number) => `${value.toLocaleString("en-US")} min`;

export default function Example() {
  const [period, setPeriod] = useState("7d");
  const current = DATA_BY_PERIOD[period] ?? DATA_BY_PERIOD["7d"];
  const largest = [...current.items].sort((a, b) => b.value - a.value)[0];

  return (
    <div className="mx-auto w-full max-w-[360px]">
      <CompactBreakdown
        title="Footage by format"
        totalLabel="Restored footage"
        items={current.items}
        delta={current.delta}
        format={formatMinutes}
        periods={[
          { id: "7d", label: "Last 7 days" },
          { id: "30d", label: "Last 30 days" },
          { id: "90d", label: "Last 90 days" },
        ]}
        period={period}
        onPeriodChange={setPeriod}
        footer={
          <span>
            Largest: <strong className="font-medium text-foreground">{largest?.label}</strong>
          </span>
        }
      />
    </div>
  );
}
