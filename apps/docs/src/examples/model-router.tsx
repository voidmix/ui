import {
  ModelRouter,
  type RouterModel,
  type RouterStrategy,
} from "@voidmix/ui/components/model-router";
import { DemoGlyph } from "./demo-glyph";
const MODELS: RouterModel[] = [
  {
    id: "opus",
    name: "Claude Opus 5.5",
    provider: "Anthropic",
    logo: <DemoGlyph name="Claude" />,
    p95: 2.16,
    cost: 0.0126,
  },
  {
    id: "gpt",
    name: "GPT-5.5",
    provider: "OpenAI",
    logo: <DemoGlyph name="OpenAI" />,
    p95: 1.34,
    cost: 0.0048,
  },
  {
    id: "flash",
    name: "Gemini 3 Flash",
    provider: "Google",
    logo: <DemoGlyph name="Gemini" />,
    p95: 0.64,
    cost: 0.0007,
  },
  {
    id: "grok",
    name: "Grok 5 Fast",
    provider: "xAI",
    p95: 1.09,
    cost: 0.0019,
  },
];

const STRATEGIES: RouterStrategy[] = [
  { id: "cost", label: "Cost", shares: { opus: 5, gpt: 22, flash: 52, grok: 21 } },
  { id: "balanced", label: "Balanced", shares: { opus: 17, gpt: 42, flash: 27, grok: 14 } },
  { id: "quality", label: "Quality", shares: { opus: 54, gpt: 30, flash: 10, grok: 6 } },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[520px]">
      <ModelRouter
        models={MODELS}
        strategies={STRATEGIES}
        live={{ strategy: "balanced", fallback: { enabled: true, from: "opus", to: "gpt" } }}
        version={14}
        environment="chat-prod"
        onDeploy={() => console.log("Routing policy v15 deployed to chat-prod")}
      />
    </div>
  );
}
