import {
  ReasoningSummary,
  type ReasonModel,
  type ReasonSource,
  type ReasonStep,
} from "@voidmix/ui/components/reasoning-summary";
import { DemoGlyph } from "./demo-glyph";
const STEPS: ReasonStep[] = [
  { id: "s1", kind: "search", label: "Search billing codebase & PR #482", ms: 620, model: "opus" },
  {
    id: "s2",
    kind: "search",
    label: "Read Stripe proration rounding docs",
    ms: 480,
    model: "opus",
  },
  {
    id: "s3",
    kind: "analyze",
    label: "Compare floating-point vs minor-unit totals",
    ms: 440,
    model: "grok",
  },
  {
    id: "s4",
    kind: "solve",
    label: "Verify 1-cent edge cases across EUR & JPY",
    ms: 360,
    model: "gpt",
  },
];

const MODELS: ReasonModel[] = [
  {
    id: "opus",
    name: "Claude Opus 5.5",
    logo: <DemoGlyph name="Claude" />,
    effort: "high",
    role: "Researching",
    provider: "Anthropic",
    tokens: { input: 14_200, output: 1_840 },
    cost: 0.018,
  },
  {
    id: "grok",
    name: "Grok 5",
    effort: "medium",
    role: "Analyzing",
    provider: "xAI",
    tokens: { input: 6_400, output: 920 },
    cost: 0.004,
  },
  {
    id: "gpt",
    name: "GPT-5.5",
    logo: <DemoGlyph name="OpenAI" />,
    effort: "high",
    role: "Solving",
    provider: "OpenAI",
    tokens: { input: 9_100, output: 1_410 },
    cost: 0.009,
  },
];

const SOURCES: ReasonSource[] = [
  { id: "gh", name: "GitHub", logo: <DemoGlyph name="GitHub" />, detail: "billing/proration.ts" },
  { id: "no", name: "Notion", logo: <DemoGlyph name="Notion" />, detail: "Pricing v2 spec" },
  { id: "li", name: "Linear", logo: <DemoGlyph name="Linear" />, detail: "ENG-482" },
  { id: "st", name: "Stripe", logo: <DemoGlyph name="Stripe" />, detail: "Proration API" },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[400px]">
      <ReasoningSummary
        steps={STEPS}
        models={MODELS}
        sources={SOURCES}
        sourceCount={24}
        defaultOpen
        kinds={{
          search: { label: "Search", color: "#ef4444" },
          analyze: { label: "Analyze", color: "#a855f7" },
          solve: { label: "Solve", color: "#0190fe" },
        }}
      />
    </div>
  );
}
