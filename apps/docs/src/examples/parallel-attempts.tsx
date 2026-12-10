import { ParallelAttempts, type Attempt } from "@voidmix/ui/components/parallel-attempts";
import { DemoGlyph } from "./demo-glyph";
import { usePreviewSteps } from "./use-preview-steps";

const attempts = [
  {
    id: "retry",
    name: "Opus 5.5",
    icon: <DemoGlyph name="Claude" />,
    approach: "Retry with backoff",
    file: "checkout.spec.ts",
    ticks: 9,
    score: 7.2,
    cost: 0.042,
    note: "The retry still masks a race in the test.",
  },
  {
    id: "mock",
    name: "GPT-6 Sol",
    icon: <DemoGlyph name="OpenAI" />,
    approach: "Mock the payment API",
    file: "payment.ts",
    ticks: 12,
    score: 8.6,
    cost: 0.031,
    note: "All tests passed with the mock payment service.",
  },
  {
    id: "network",
    name: "Gemini 3.8 Pro",
    icon: <DemoGlyph name="Gemini" />,
    approach: "Wait for the checkout request",
    file: "checkout.ts",
    ticks: 15,
    score: 9.6,
    cost: 0.036,
    note: "50 consecutive runs passed against the test service.",
  },
];

export default function Example() {
  const { ref, step } = usePreviewSteps(Math.max(...attempts.map((a) => a.ticks)), 800);
  const visible = attempts.map<Attempt>(
    ({ id, name, icon, approach, ticks, score, cost, note, file }) => {
      const done = step >= ticks;
      const progress = Math.min(1, step / ticks);
      return {
        id,
        name,
        icon,
        approach,
        status: done ? "done" : "running",
        progress: Math.max(0.03, progress),
        step:
          progress < 0.35
            ? `Reading ${file}`
            : progress < 0.7
              ? "Updating the test"
              : "Running checkout tests",
        score: done ? score : undefined,
        note: done ? note : undefined,
        took: Math.min(step, ticks) * 800,
        cost: cost * progress,
      };
    },
  );
  return (
    <div ref={ref} className="mx-auto w-full max-w-[720px]">
      <ParallelAttempts title="Best of 3" task="Fix the flaky checkout test" attempts={visible} />
    </div>
  );
}
