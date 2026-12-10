import { TokenFlow, type TokenLink } from "@voidmix/ui/components/token-flow";
import { DemoGlyph } from "./demo-glyph";
const LINKS: TokenLink[] = [
  { from: "system", to: "sonnet", tokens: 18_400 },
  { from: "system", to: "gpt", tokens: 9_600 },
  { from: "you", to: "sonnet", tokens: 9_200 },
  { from: "you", to: "flash", tokens: 4_800 },
  { from: "agent", to: "sonnet", tokens: 24_600 },
  { from: "agent", to: "gpt", tokens: 16_200 },
  { from: "tools", to: "sonnet", tokens: 68_400 },
  { from: "tools", to: "gpt", tokens: 42_100 },
  { from: "tools", to: "flash", tokens: 28_500 },
  { from: "files", to: "sonnet", tokens: 34_200 },
  { from: "files", to: "gpt", tokens: 19_400 },
  { from: "memory", to: "sonnet", tokens: 12_800 },
  { from: "memory", to: "flash", tokens: 14_200 },
  { from: "sonnet", to: "done", tokens: 144_200 },
  { from: "sonnet", to: "retry", tokens: 18_400 },
  { from: "sonnet", to: "cancel", tokens: 5_000 },
  { from: "gpt", to: "done", tokens: 74_800 },
  { from: "gpt", to: "retry", tokens: 9_500 },
  { from: "gpt", to: "cancel", tokens: 3_000 },
  { from: "flash", to: "done", tokens: 44_200 },
  { from: "flash", to: "retry", tokens: 3_300 },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[740px]">
      <TokenFlow
        title="Answer a refund question"
        sources={[
          { id: "system", label: "System prompt", kind: "system" },
          { id: "you", label: "You", kind: "user" },
          { id: "agent", label: "Agent turns", kind: "agent" },
          {
            id: "tools",
            label: "Tool results",
            kind: "tool",
            apps: [
              { name: "GitHub", icon: <DemoGlyph name="GitHub" /> },
              { name: "Stripe", icon: <DemoGlyph name="Stripe" /> },
              { name: "Notion", icon: <DemoGlyph name="Notion" /> },
            ],
            total: 9,
          },
          { id: "files", label: "Files", kind: "file" },
          { id: "memory", label: "Memory", kind: "memory" },
        ]}
        models={[
          { id: "sonnet", label: "Claude Sonnet 5.5", logo: <DemoGlyph name="Claude" />, price: 6 },
          { id: "gpt", label: "GPT-5.5", logo: <DemoGlyph name="OpenAI" />, price: 5 },
          { id: "flash", label: "Gemini 3 Flash", logo: <DemoGlyph name="Gemini" />, price: 0.6 },
        ]}
        outcomes={[
          { id: "done", label: "Answer delivered", tone: "delivered" },
          { id: "retry", label: "Retried", tone: "retried" },
          { id: "cancel", label: "Cancelled", tone: "wasted" },
        ]}
        links={LINKS}
        previous={{ tokens: 381_000, cost: 1.94 }}
      />
    </div>
  );
}
