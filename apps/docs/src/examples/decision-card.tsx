import { useState } from "react";
import {
  DecisionCard,
  type Decision,
  type DecisionAnswer,
} from "@voidmix/ui/components/decision-card";
const INITIAL_DECISIONS: Decision[] = [
  {
    id: "queue",
    task: "Ingest pipeline",
    kind: "decision",
    question: "Which queue should the ingest service use?",
    options: [
      {
        id: "kafka",
        title: "Kafka",
        summary: "A durable log – a day of events to replay after a bad deploy",
        recommended: true,
      },
      {
        id: "sqs",
        title: "SQS",
        summary: "Managed, nothing to run – but no replay",
      },
      {
        id: "pg",
        title: "Postgres queue",
        summary: "The database you already have – won't keep up with the bursts",
      },
      {
        id: "nats",
        title: "NATS JetStream",
        summary: "Light, with replay – a smaller community",
      },
    ],
  },
  {
    id: "layout",
    task: "Pricing page",
    kind: "pick",
    question: "Which card layout should we use for the Enterprise plan?",
    options: [
      {
        id: "split",
        title: "Split banner below tiers",
        summary: "Keeps the 3 self-serve plans symmetric above the fold",
        recommended: true,
        blocks: [
          { x: 4, y: 4, w: 28, h: 24, r: 3, tone: "soft" },
          { x: 36, y: 4, w: 28, h: 24, r: 3, tone: "mid" },
          { x: 68, y: 4, w: 28, h: 24, r: 3, tone: "soft" },
          { x: 4, y: 32, w: 92, h: 16, r: 3, tone: "ink" },
        ],
      },
      {
        id: "four-col",
        title: "Fourth column inline",
        summary: "Side-by-side comparison across all four plans",
        blocks: [
          { x: 4, y: 6, w: 21, h: 40, r: 3, tone: "soft" },
          { x: 28, y: 6, w: 21, h: 40, r: 3, tone: "mid" },
          { x: 52, y: 6, w: 21, h: 40, r: 3, tone: "soft" },
          { x: 76, y: 6, w: 20, h: 40, r: 3, tone: "ink" },
        ],
      },
    ],
  },
  {
    id: "migrate",
    task: "Database rollout",
    kind: "approval",
    question: "Apply migration 0042_split_users on production?",
    facts: [
      { label: "Target", value: "prod-eu-west (Postgres 17)" },
      { label: "Dry run", value: "Passed on staging in 1.4s" },
      { label: "Lock mode", value: "CREATE INDEX CONCURRENTLY (non-blocking)" },
    ],
  },
];

export default function Example() {
  const [decisions, setDecisions] = useState<Decision[]>(INITIAL_DECISIONS);

  const handleDecide = (id: string, answer: DecisionAnswer) => {
    const label =
      typeof answer === "string"
        ? answer
        : answer.text
          ? `"${answer.text}"`
          : (answer.option ?? "answered");
    console.log(`Recorded decision for ${id}: ${label}`);
    setDecisions((prev) => prev.filter((d) => d.id !== id));
  };

  return (
    <div className="mx-auto grid w-full max-w-[520px] gap-3">
      <DecisionCard decisions={decisions} onDecide={handleDecide} />
      {decisions.length === 0 && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setDecisions(INITIAL_DECISIONS)}
            className="text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            Reset 3 decisions
          </button>
        </div>
      )}
    </div>
  );
}
