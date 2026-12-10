import { useState } from "react";
import { RateLimitPlanner, type PlannedRun } from "@voidmix/ui/components/rate-limit-planner";
const INITIAL_RUNS: PlannedRun[] = [
  {
    id: "inbox",
    name: "Inbox triage",
    at: 540,
    peak: 46_000,
    rise: 20,
    halfLife: 35,
    days: "daily",
  },
  {
    id: "research",
    name: "Lead research",
    at: 660,
    peak: 82_000,
    rise: 25,
    halfLife: 50,
    days: "weekdays",
  },
  {
    id: "writer",
    name: "Report writer",
    at: 930,
    peak: 74_000,
    rise: 25,
    halfLife: 45,
    days: "weekdays",
  },
  {
    id: "review",
    name: "Code review",
    at: 1110,
    peak: 36_000,
    rise: 15,
    halfLife: 40,
    days: "daily",
  },
];

const ACTUAL = Array.from({ length: 180 }, (_, m) => {
  const peak = m > 55 && m < 130 ? Math.sin(((m - 55) / 75) * Math.PI) * 52_000 : 0;
  return Math.round(4_000 + peak + Math.sin(m * 0.25) * 2_200);
});

export default function Example() {
  const [runs, setRuns] = useState<PlannedRun[]>(INITIAL_RUNS);
  const [selected, setSelected] = useState<string>("research");

  return (
    <div className="mx-auto w-full max-w-[680px]">
      <RateLimitPlanner
        title="Rate limit"
        runs={runs}
        onRunsChange={setRuns}
        limit={120_000}
        buffer={0.8}
        startHour={8}
        now={630}
        checkpoint={{ at: 1380, label: "Nightly batch 23:00" }}
        actual={ACTUAL}
        selected={selected}
        onSelectedChange={setSelected}
      />
    </div>
  );
}
