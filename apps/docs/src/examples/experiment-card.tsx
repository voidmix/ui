import { useState } from "react";
import {
  ExperimentCard,
  type ExperimentMetric,
  type ExperimentVariant,
} from "@voidmix/ui/components/experiment-card";
const METRICS: ExperimentMetric[] = [
  { id: "conv", label: "Conversion", format: (v) => `${v.toFixed(1)}%` },
  { id: "arpu", label: "ARPU", format: (v) => `$${v.toFixed(0)}` },
  { id: "bounce", label: "Bounce", format: (v) => `${v.toFixed(1)}%`, lowerIsBetter: true },
];

const VARIANTS: ExperimentVariant[] = [
  {
    id: "control",
    key: "A",
    name: "Control",
    control: true,
    visitors: 14_280,
    values: { conv: 4.2, arpu: 34, bounce: 31.4 },
    confidence: { conv: 0.5, arpu: 0.5, bounce: 0.5 },
  },
  {
    id: "annual-first",
    key: "B",
    name: "Annual toggle default",
    visitors: 14_410,
    values: { conv: 5.1, arpu: 42, bounce: 26.8 },
    confidence: { conv: 0.97, arpu: 0.99, bounce: 0.94 },
  },
  {
    id: "seat-slider",
    key: "C",
    name: "Interactive seat slider",
    visitors: 14_190,
    values: { conv: 4.8, arpu: 39, bounce: 28.1 },
    confidence: { conv: 0.91, arpu: 0.93, bounce: 0.88 },
  },
];

export default function Example() {
  const [winner, setWinner] = useState<string | null>("annual-first");

  return (
    <div className="mx-auto w-full max-w-[460px]">
      <ExperimentCard
        title="Pricing page checkout flow"
        status={{ label: "97% confident", tone: "green" }}
        note="14 days · 42,880 visitors"
        variants={VARIANTS}
        metrics={METRICS}
        defaultOpen
        winner={winner}
        onWinnerChange={setWinner}
        action={{
          label: (v: ExperimentVariant) => `Ship ${v.key}`,
          onClick: (v: ExperimentVariant) => console.log(`Rolled out variant ${v.key}: ${v.name}`),
        }}
      />
    </div>
  );
}
