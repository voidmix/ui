import { useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { LatencyRange, type LatencyPoint } from "@voidmix/ui/components/latency-range";

const hours: LatencyPoint[] = [
  { label: "03", p50: 520, p95: 1280, runs: 78 },
  { label: "04", p50: 610, p95: 1450, runs: 91 },
  { label: "05", p50: 580, p95: 1270, runs: 103 },
  { label: "06", p50: 680, p95: 1560, runs: 85 },
  { label: "07", p50: 620, p95: 1420, runs: 114 },
  { label: "08", p50: 900, p95: 3900, runs: 164 },
  { label: "09", p50: 800, p95: 1980, runs: 152 },
  { label: "10", p50: 760, p95: 1740, runs: 139 },
  { label: "11", p50: 890, p95: 2200, runs: 156 },
  { label: "12", p50: 770, p95: 1900, runs: 146 },
  { label: "13", p50: 670, p95: 1610, runs: 142 },
  { label: "14", p50: 640, p95: 1670, runs: 128 },
  { label: "15", p50: 890, p95: 2160, runs: 160 },
  { label: "16", p50: 650, p95: 1520, runs: 132 },
];

export default function Example() {
  const [offset, setOffset] = useState(0);
  const isLast = offset === hours.length - 12;

  return (
    <div className="grid w-full max-w-xl min-w-0 justify-items-start gap-4">
      <LatencyRange
        points={hours.slice(offset, offset + 12)}
        target={1800}
        onAction={() => console.log("Opened latency breakdown")}
      />
      <Button
        variant="secondary"
        size="sm"
        onClick={() => setOffset((current) => (isLast ? 0 : current + 1))}
      >
        {isLast ? "Reset example" : "Next hour"}
      </Button>
    </div>
  );
}
