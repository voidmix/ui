import { DecisionTree, type Decision } from "@voidmix/ui/components/decision-tree";
import { DemoGlyph } from "./demo-glyph";
const DECISIONS: Decision[] = [
  {
    id: "inc-482",
    agent: "Incident agent",
    model: "Opus 5.5",
    icon: <DemoGlyph name="Claude" />,
    risk: "high",
    question: "Checkout errors jumped to 18% after deploy #482 – what should I do?",
    context: "2,140 errors in 12 minutes · about $3.2k in orders an hour at risk.",
    options: [
      {
        label: "Roll back to #481",
        icon: <DemoGlyph name="Vercel" />,
        pick: true,
        effects: [
          "Restores checkout within 40 seconds across all regions",
          [
            "Pauses ",
            {
              text: "EUR seat proration",
              note: "12 pending upgrades will retry after re-deploy",
              source: "Stripe",
            },
            " until the fix lands",
          ],
        ],
        apps: [<DemoGlyph key="vc" name="Vercel" />, <DemoGlyph key="sl" name="Slack" />],
        next: {
          question: "Notify #incidents and keep deploy #482 blocked?",
          options: [
            {
              label: "Roll back & post update",
              pick: true,
              effects: ["Posts timeline in #incidents"],
            },
            { label: "Roll back silently", effects: ["Reverts production alias only"] },
          ],
        },
      },
      {
        label: "Ship a hotfix",
        icon: <DemoGlyph name="GitHub" />,
        effects: [
          "Keeps EUR proration live without reverting #482",
          [
            "Takes ~9 minutes through CI while ",
            {
              text: "18% of checkouts fail",
              note: "Estimated $480 in lost orders during build",
              source: "Stripe",
            },
          ],
        ],
        apps: [<DemoGlyph key="gh" name="GitHub" />, <DemoGlyph key="vc" name="Vercel" />],
      },
    ],
  },
  {
    id: "vat-renewals",
    agent: "Billing agent",
    model: "Sonnet 5.5",
    icon: <DemoGlyph name="Claude" />,
    risk: "medium",
    question: "340 EU annual renewals have stale VAT rates – pause auto-charge?",
    context: "Scheduled billing batch runs in 22 minutes.",
    options: [
      {
        label: "Pause batch & refresh VAT",
        icon: <DemoGlyph name="Stripe" />,
        pick: true,
        effects: [
          "Prevents 340 credit notes and invoice re-issues",
          "Delays collection by ~35 minutes",
        ],
        apps: [<DemoGlyph key="st" name="Stripe" />],
      },
      {
        label: "Charge now and credit diff",
        icon: <DemoGlyph name="Gmail" />,
        effects: ["Keeps revenue recognition on schedule", "Sends follow-up adjustment emails"],
        apps: [<DemoGlyph key="st" name="Stripe" />, <DemoGlyph key="gm" name="Gmail" />],
      },
    ],
  },
  {
    id: "canary-eu",
    agent: "Release agent",
    model: "GPT-6 Sol",
    icon: <DemoGlyph name="OpenAI" />,
    risk: "low",
    question: "Promote v2.4 canary from 10% to 50% of EU traffic?",
    context: "Zero 5xx regressions across 48,000 requests over 2 hours.",
    options: [
      {
        label: "Promote to 50%",
        icon: <DemoGlyph name="Vercel" />,
        pick: true,
        effects: ["Ramps EU edge nodes over 5 minutes", "Auto-reverts if p95 latency > 220ms"],
      },
      {
        label: "Hold at 10% overnight",
        icon: <DemoGlyph name="Slack" />,
        effects: ["Waits for US morning traffic before ramp"],
      },
    ],
  },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[740px]">
      <DecisionTree
        title="Decisions"
        decisions={DECISIONS}
        allowOther
        onChoose={(decision: Decision) => {
          console.log(`Resolved: ${decision.question}`);
          return "Done — executing your chosen path.";
        }}
      />
    </div>
  );
}
