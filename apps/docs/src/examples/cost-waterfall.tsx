import { CostWaterfall, type CostStep } from "@voidmix/ui/components/cost-waterfall";
import { DemoGlyph } from "./demo-glyph";
const STEPS: CostStep[] = [
  {
    id: "researcher",
    name: "Researcher",
    kind: "agent",
    status: "done",
    model: "Claude Opus 5.5",
    icon: <DemoGlyph name="Claude" />,
    detail: "Gather 2026 LLM API pricing across 6 providers",
    duration: 28_400,
    children: [
      {
        id: "r-plan",
        name: "Plan provider matrix",
        kind: "llm",
        status: "done",
        model: "Claude Opus 5.5",
        icon: <DemoGlyph name="Claude" />,
        tokensIn: 6_420,
        tokensOut: 1_240,
        cost: 0.048,
        duration: 4_200,
        input:
          "List official API pricing tables to verify for Anthropic, OpenAI, Google, xAI, DeepSeek, Mistral.",
        output: "6 provider URLs queued for pricing & prompt-caching extraction.",
      },
      {
        id: "r-crawl",
        name: "web_search · 6 pricing pages",
        kind: "tool",
        status: "done",
        icon: <DemoGlyph name="Search" />,
        tokensIn: 14_800,
        tokensOut: 420,
        cost: 0.012,
        duration: 8_900,
        input:
          '{ "queries": ["anthropic api pricing 2026", "openai api pricing 2026", "gemini api pricing 2026"] }',
        output: "Extracted 34 model rows with input, cached-input, and output rates.",
      },
      {
        id: "r-norm",
        name: "Normalize per-million rates",
        kind: "llm",
        status: "done",
        model: "Claude Sonnet 5.5",
        icon: <DemoGlyph name="Claude" />,
        tokensIn: 18_200,
        tokensOut: 3_180,
        cost: 0.064,
        duration: 6_800,
      },
    ],
  },
  {
    id: "analyst",
    name: "Cost Analyst",
    kind: "agent",
    status: "done",
    model: "Gemini 3.8 Pro",
    icon: <DemoGlyph name="Gemini" />,
    detail: "Model 3 agent workload profiles",
    duration: 19_200,
    children: [
      {
        id: "a-sim",
        name: "Simulate prompt-cache hit rates",
        kind: "llm",
        status: "done",
        model: "Gemini 3.8 Pro",
        icon: <DemoGlyph name="Gemini" />,
        tokensIn: 22_400,
        tokensOut: 4_120,
        cost: 0.039,
        duration: 9_600,
      },
      {
        id: "a-sql",
        name: "Query internal token baseline",
        kind: "tool",
        status: "done",
        icon: <DemoGlyph name="Database" />,
        tokensIn: 2_800,
        tokensOut: 610,
        cost: 0.004,
        duration: 1_900,
      },
    ],
  },
  {
    id: "writer",
    name: "Writer",
    kind: "agent",
    status: "running",
    model: "GPT-6 Sol",
    icon: <DemoGlyph name="OpenAI" />,
    detail: "Draft executive report & publish to Notion",
    duration: 14_800,
    children: [
      {
        id: "w-draft",
        name: "Write comparison memo",
        kind: "llm",
        status: "done",
        model: "GPT-6 Sol",
        icon: <DemoGlyph name="OpenAI" />,
        tokensIn: 28_900,
        tokensOut: 6_450,
        cost: 0.092,
        duration: 11_400,
      },
      {
        id: "w-pub",
        name: "notion.create_page",
        kind: "tool",
        status: "running",
        icon: <DemoGlyph name="Notion" />,
        tokensIn: 4_100,
        tokensOut: 280,
        cost: 0.005,
        duration: 3_400,
      },
    ],
  },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[680px]">
      <CostWaterfall
        title="Run cost"
        task="Report on LLM API prices in 2026"
        status="running"
        steps={STEPS}
        defaultMode="cost"
      />
    </div>
  );
}
