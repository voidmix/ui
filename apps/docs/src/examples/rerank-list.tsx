import { RerankList, type RerankQuery } from "@voidmix/ui/components/rerank-list";
import { DemoGlyph } from "./demo-glyph";
const QUERIES: RerankQuery[] = [
  {
    id: "rotate",
    query: "How do I rotate an API key without downtime?",
    topK: 3,
    chunks: [
      {
        id: "create",
        title: "API keys › Creating a key",
        snippet: "Create a key under Settings → API keys and copy it once.",
        source: { name: "Docs", logo: <DemoGlyph name="Notion" /> },
        similarity: 0.89,
        relevance: 0.31,
      },
      {
        id: "rotate",
        title: "API keys › Rotating keys",
        snippet: "Create the new key first, deploy it, then revoke the old key after 24h.",
        source: { name: "Docs", logo: <DemoGlyph name="Notion" /> },
        similarity: 0.86,
        relevance: 0.96,
      },
      {
        id: "changelog",
        title: "Changelog 2.14",
        snippet: "Keys can now overlap: an old key stays valid for 24 hours after rotation.",
        source: { name: "Changelog", logo: <DemoGlyph name="GitHub" /> },
        similarity: 0.82,
        relevance: 0.88,
      },
      {
        id: "peak",
        title: "Key rotation at peak",
        snippet: "We rotated during peak and got 401s – revoke only once all workers reload.",
        source: { name: "Slack", logo: <DemoGlyph name="Slack" /> },
        similarity: 0.78,
        relevance: 0.74,
      },
      {
        id: "security",
        title: "Security overview",
        snippet: "All keys are stored hashed and encrypted at rest using KMS.",
        source: { name: "Security", logo: <DemoGlyph name="Key" /> },
        similarity: 0.75,
        relevance: 0.42,
      },
      {
        id: "runbook",
        title: "Runbook › Incident 412",
        snippet: "The live key was revoked before the new one was rolled out to eu-west.",
        source: { name: "Linear", logo: <DemoGlyph name="Linear" /> },
        similarity: 0.71,
        relevance: 0.68,
      },
    ],
  },
  {
    id: "proration",
    query: "Why did a mid-cycle upgrade invoice differ by €0.01?",
    topK: 3,
    chunks: [
      {
        id: "p1",
        title: "Billing › Seat proration",
        snippet: "Stripe rounds each proration line item independently in minor currency units.",
        source: { name: "Stripe", logo: <DemoGlyph name="Stripe" /> },
        similarity: 0.85,
        relevance: 0.95,
      },
      {
        id: "p2",
        title: "Pricing › Annual billing",
        snippet: "Annual seats receive a 20% discount applied before VAT calculation.",
        source: { name: "Docs", logo: <DemoGlyph name="Notion" /> },
        similarity: 0.88,
        relevance: 0.28,
      },
      {
        id: "p3",
        title: "PR #482 › Minor-unit totals",
        snippet: "Convert seat prices to integer cents before multiplying by remaining cycle days.",
        source: { name: "GitHub", logo: <DemoGlyph name="GitHub" /> },
        similarity: 0.79,
        relevance: 0.91,
      },
      {
        id: "p4",
        title: "EU VAT rounding guide",
        snippet: "Compute VAT on the sum of net line items, rounded half-even to the nearest cent.",
        source: { name: "Docs", logo: <DemoGlyph name="Notion" /> },
        similarity: 0.76,
        relevance: 0.84,
      },
    ],
  },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[500px]">
      <RerankList
        queries={QUERIES}
        model={{ id: "rerank", name: "Reranker", subtitle: "Cross-encoder" }}
        topK={3}
      />
    </div>
  );
}
