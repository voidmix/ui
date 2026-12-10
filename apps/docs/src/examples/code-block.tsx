import { CodeBlock } from "@voidmix/ui/components/code-block";
const SAMPLE_CODE = `import { createAgent, tool } from "@voidmix/sdk";

export const billingAgent = createAgent({
  id: "atlas-billing",
  model: "claude-sonnet-4",
  guardrails: { maxRefundUsd: 250, requireApprovalAbove: 100 },
  tools: [
    tool("stripe.refund_charge", async ({ chargeId, amount }) => {
      return await stripe.refunds.create({ charge: chargeId, amount });
    }),
  ],
});`;

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[600px]">
      <CodeBlock
        filename="src/agents/billing.ts"
        language="typescript"
        code={SAMPLE_CODE}
        showLineNumbers
        highlightLines={[5, 6]}
        onCopy={() => console.log("Copied snippet to clipboard")}
      />
    </div>
  );
}
