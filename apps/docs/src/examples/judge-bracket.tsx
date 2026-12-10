import { JudgeBracket, type Contender, type Verdict } from "@voidmix/ui/components/judge-bracket";
import { DemoGlyph } from "./demo-glyph";
const CONTENDERS: Contender[] = [
  {
    id: "opus",
    name: "Claude Opus 5.5",
    icon: <DemoGlyph name="Claude" />,
    meta: "1.9s · $0.014",
    output:
      "Use integer minor units for all EUR proration math and round only at the final invoice line item. Adds 3 edge-case unit tests covering leap-year cycles.",
  },
  {
    id: "gpt",
    name: "GPT-6 Sol",
    icon: <DemoGlyph name="OpenAI" />,
    meta: "1.4s · $0.009",
    output:
      "Switch proration helper to Decimal.js with HALF_EVEN rounding and migrate existing subtotal helpers across checkout and invoice PDFs.",
  },
  {
    id: "gemini",
    name: "Gemini 3.8 Pro",
    icon: <DemoGlyph name="Gemini" />,
    meta: "0.8s · $0.004",
    output:
      "Convert prices to cents at API ingress, compute exact daily share via BigInt, and keep Stripe payload fields backward compatible.",
  },
  {
    id: "sonnet",
    name: "Claude Sonnet 5.5",
    icon: <DemoGlyph name="Claude" />,
    meta: "1.1s · $0.006",
    output:
      "Fix floating-point drift in computeTotal() with Math.round(price * 100) and guard empty carts with HTTP 422 before tax estimation.",
  },
];

const VERDICTS: Record<string, Verdict> = {
  "0-0": {
    winner: "opus",
    scores: [9.4, 8.6],
    reason: "Zero external dependency needed and preserves exact Stripe minor-unit invariants.",
  },
  "0-1": {
    winner: "gemini",
    scores: [8.9, 8.4],
    reason: "Handles large enterprise totals cleanly with BigInt without losing cent precision.",
  },
  "1-0": {
    winner: "opus",
    scores: [9.5, 8.9],
    reason:
      "Clearer diff, includes leap-year cycle regression tests, and keeps API types unchanged.",
  },
};

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[700px]">
      <JudgeBracket
        title="Judge bracket"
        task="Fix EUR invoice proration rounding"
        judge="Opus 5.5 Judge"
        contenders={CONTENDERS}
        verdicts={VERDICTS}
        onPick={(w: Contender) => console.log(`Picked winner: ${w.name}`)}
      />
    </div>
  );
}
