import { useState } from "react";
import {
  ConflictRadar,
  type RadarAgent,
  type RadarFile,
} from "@voidmix/ui/components/conflict-radar";
import { DemoGlyph } from "./demo-glyph";
const AGENTS: RadarAgent[] = [
  {
    id: "checkout",
    name: "Checkout",
    model: "Opus 5.5",
    avatar: <DemoGlyph name="Claude" />,
    status: "done",
  },
  {
    id: "stripe-v2",
    name: "Stripe v2",
    model: "GPT-6 Sol",
    avatar: <DemoGlyph name="OpenAI" />,
    status: "done",
  },
  {
    id: "retries",
    name: "Retries",
    model: "Gemini 3.8 Pro",
    avatar: <DemoGlyph name="Gemini" />,
    status: "done",
  },
];

const FILES: RadarFile[] = [
  {
    path: "src/checkout/payment.ts",
    edits: [
      {
        agentId: "checkout",
        lines: [42, 78],
        summary: "Guard empty carts and round EUR totals to minor units before intent creation.",
      },
      {
        agentId: "stripe-v2",
        lines: [60, 96],
        summary: "Upgrade paymentIntent call to Stripe API 2026-08 with automatic_payment_methods.",
      },
    ],
  },
  {
    path: "src/checkout/receipt.tsx",
    edits: [
      {
        agentId: "checkout",
        lines: [14, 38],
        summary: "Display localized VAT breakdown on receipt summary card.",
      },
    ],
  },
  {
    path: "tests/checkout.spec.ts",
    edits: [
      {
        agentId: "checkout",
        lines: [110, 148],
        summary: "Add multi-currency rounding regression specs.",
      },
      {
        agentId: "retries",
        lines: [190, 224],
        summary: "Verify idempotency header reuse across network retries.",
      },
    ],
  },
  {
    path: "src/lib/stripe.ts",
    edits: [
      {
        agentId: "stripe-v2",
        lines: [18, 52],
        summary: "Switch Stripe client constructor to pinned 2026-08 API version.",
      },
      {
        agentId: "retries",
        lines: [32, 66],
        summary: "Add exponential jitter backoff wrapper around Stripe SDK requests.",
      },
    ],
  },
  {
    path: "src/lib/retry.ts",
    edits: [
      {
        agentId: "retries",
        lines: [1, 48],
        summary: "Introduce reusable retryWithBackoff helper honoring Retry-After headers.",
      },
    ],
  },
  {
    path: "package.json",
    edits: [
      {
        agentId: "stripe-v2",
        lines: [24, 26],
        summary: "Bump stripe SDK to 18.2.0.",
      },
    ],
  },
];

export default function Example() {
  const [resolved, setResolved] = useState<Record<string, string>>({});

  return (
    <div className="mx-auto w-full max-w-[600px]">
      <ConflictRadar
        title="Parallel work"
        agents={AGENTS}
        files={FILES}
        resolved={resolved}
        onResolve={(path: string, agentId: string) =>
          setResolved((prev) => ({ ...prev, [path]: agentId }))
        }
        onMerge={() => console.log("Merged all 3 agent branches cleanly")}
      />
    </div>
  );
}
