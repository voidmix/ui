import { useState } from "react";
import { FallbackChain, type FallbackAttempt } from "@voidmix/ui/components/fallback-chain";
import { DemoGlyph } from "./demo-glyph";
const BASE_ATTEMPTS: FallbackAttempt[] = [
  {
    id: "claude",
    model: "Claude Opus 5.5",
    provider: "AWS Bedrock",
    logo: <DemoGlyph name="Claude" />,
    status: "failed",
    duration: 420,
    reason: "429 ThrottlingException",
    region: "us-east-1",
    details: [
      { label: "Error", value: "Too many tokens per minute" },
      { label: "Retry-After", value: "12s" },
    ],
  },
  {
    id: "gpt",
    model: "GPT-6",
    provider: "Azure OpenAI",
    logo: <DemoGlyph name="OpenAI" />,
    status: "failed",
    duration: 3000,
    timeout: 3000,
    reason: "Timeout after 3.0s",
    region: "eu-west",
    details: [{ label: "Threshold", value: "First-token SLA 3.0s exceeded" }],
  },
  {
    id: "gemini",
    model: "Gemini 3.8 Pro",
    provider: "Google Vertex",
    logo: <DemoGlyph name="Gemini" />,
    status: "answered",
    duration: 640,
    cost: 0.0024,
    region: "europe-west4",
    note: "Served from warm prefix cache",
    details: [
      { label: "TTFT", value: "180ms" },
      { label: "Tokens", value: "1,420 in · 210 out" },
    ],
  },
  {
    id: "grok",
    model: "Grok 4",
    provider: "xAI",
    status: "skipped",
    note: "Not needed — Gemini answered",
  },
];

export default function Example() {
  const [run, setRun] = useState(0);

  return (
    <div className="mx-auto w-full max-w-[720px]">
      <FallbackChain
        key={run}
        title="Summarize support ticket"
        route="openrouter/auto"
        request={{
          name: "Request",
          text: "openrouter/auto",
          logo: <DemoGlyph name="Intercom" />,
          details: [{ label: "Prompt", value: "1,420 tokens · JSON schema" }],
        }}
        response={{
          name: "Response",
          text: "Summary ready (210 tokens)",
          details: [{ label: "Answered by", value: "Gemini 3.8 Pro" }],
        }}
        attempts={BASE_ATTEMPTS}
        onRetry={() => setRun((n) => n + 1)}
      />
    </div>
  );
}
