import { useEffect, useState } from "react";
import {
  PlannedActualTimeline,
  type PlanStep,
} from "@voidmix/ui/components/planned-actual-timeline";
import { DemoGlyph } from "./demo-glyph";
const SEC = 1_000;

const STEPS: PlanStep[] = [
  {
    id: "brief",
    title: "Read the brief",
    plan: 10 * SEC,
    start: 0,
    end: 8 * SEC,
    planCost: 0.04,
    cost: 0.03,
    icon: <DemoGlyph name="Notion" />,
  },
  {
    id: "copy",
    title: "Draft the copy",
    plan: 40 * SEC,
    deps: ["brief"],
    start: 8 * SEC,
    end: 46 * SEC,
    planCost: 0.16,
    cost: 0.15,
    icon: <DemoGlyph name="Claude" />,
  },
  {
    id: "layout",
    title: "Build the layout",
    plan: 60 * SEC,
    deps: ["brief"],
    start: 8 * SEC,
    end: 82 * SEC,
    planCost: 0.28,
    cost: 0.36,
    icon: <DemoGlyph name="GitHub" />,
  },
  {
    id: "tests",
    title: "Write the tests",
    plan: 30 * SEC,
    deps: ["copy"],
    start: 46 * SEC,
    end: 78 * SEC,
    planCost: 0.12,
    cost: 0.11,
    icon: <DemoGlyph name="Terminal" />,
  },
  {
    id: "stripe",
    title: "Wire up Stripe",
    plan: 45 * SEC,
    deps: ["layout"],
    start: 82 * SEC,
    end: 132 * SEC,
    planCost: 0.21,
    cost: 0.24,
    icon: <DemoGlyph name="Stripe" />,
  },
  {
    id: "fix",
    title: "Run tests and fix",
    plan: 35 * SEC,
    deps: ["tests", "stripe"],
    start: 132 * SEC,
    planCost: 0.14,
    cost: 0.09,
    icon: <DemoGlyph name="Chrome" />,
  },
  {
    id: "pr",
    title: "Open the pull request",
    plan: 15 * SEC,
    deps: ["fix"],
    planCost: 0.08,
    icon: <DemoGlyph name="GitHub" />,
  },
];

export default function Example() {
  const [now, setNow] = useState(148 * SEC);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow((t) => (t >= 175 * SEC ? 40 * SEC : t + 4 * SEC));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const liveSteps = STEPS.map((s) => {
    if (s.start === undefined || s.start > now)
      return { ...s, start: undefined, end: undefined, cost: undefined };
    if (s.end !== undefined && s.end > now) return { ...s, end: undefined };
    return s;
  });

  return (
    <div className="mx-auto w-full max-w-[680px]">
      <PlannedActualTimeline
        title="Plan vs actual"
        task="Ship the pricing page"
        steps={liveSteps}
        now={now}
      />
    </div>
  );
}
