import { ModelUsage, type UsageCompany } from "@voidmix/ui/components/model-usage";
import { DemoGlyph } from "./demo-glyph";
const COMPANIES: UsageCompany[] = [
  {
    id: "anthropic",
    name: "Anthropic",
    logo: <DemoGlyph name="Claude" />,
    color: "#d97757",
    models: [
      {
        id: "opus",
        name: "Claude Opus 5.5",
        usage: { tokens: 42_800_000, cost: 1_284, requests: 28_400 },
        tasks: {
          code: { tokens: 24_200_000, cost: 726, requests: 14_100 },
          research: { tokens: 12_400_000, cost: 372, requests: 9_200 },
          support: { tokens: 6_200_000, cost: 186, requests: 5_100 },
        },
      },
      {
        id: "sonnet",
        name: "Claude Sonnet 5.5",
        usage: { tokens: 68_400_000, cost: 615, requests: 84_200 },
        tasks: {
          code: { tokens: 31_000_000, cost: 279, requests: 34_000 },
          support: { tokens: 24_800_000, cost: 223, requests: 36_200 },
          research: { tokens: 12_600_000, cost: 113, requests: 14_000 },
        },
      },
    ],
  },
  {
    id: "openai",
    name: "OpenAI",
    logo: <DemoGlyph name="OpenAI" />,
    color: "#18181b",
    models: [
      {
        id: "gpt-6",
        name: "GPT-6 Sol",
        usage: { tokens: 51_200_000, cost: 819, requests: 61_500 },
        tasks: {
          code: { tokens: 28_400_000, cost: 454, requests: 32_100 },
          support: { tokens: 14_600_000, cost: 234, requests: 19_800 },
          research: { tokens: 8_200_000, cost: 131, requests: 9_600 },
        },
      },
      {
        id: "gpt-mini",
        name: "GPT-6 Mini",
        usage: { tokens: 34_600_000, cost: 138, requests: 112_000 },
        tasks: {
          support: { tokens: 22_000_000, cost: 88, requests: 74_000 },
          code: { tokens: 12_600_000, cost: 50, requests: 38_000 },
        },
      },
    ],
  },
  {
    id: "google",
    name: "Google",
    logo: <DemoGlyph name="Gemini" />,
    color: "#4285f4",
    models: [
      {
        id: "gemini-pro",
        name: "Gemini 3.8 Pro",
        usage: { tokens: 38_900_000, cost: 311, requests: 44_100 },
        tasks: {
          research: { tokens: 24_100_000, cost: 193, requests: 26_400 },
          support: { tokens: 14_800_000, cost: 118, requests: 17_700 },
        },
      },
      {
        id: "gemini-flash",
        name: "Gemini 3 Flash",
        usage: { tokens: 29_500_000, cost: 74, requests: 128_000 },
        tasks: {
          support: { tokens: 21_500_000, cost: 54, requests: 96_000 },
          research: { tokens: 8_000_000, cost: 20, requests: 32_000 },
        },
      },
    ],
  },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[540px]">
      <ModelUsage
        since="Last 30 days"
        companies={COMPANIES}
        previous={{ tokens: 238_000_000, cost: 2_980, requests: 410_000 }}
        kinds={{
          code: { label: "Coding", color: "#0190FE" },
          support: { label: "Support", color: "#2FAE64" },
          research: { label: "Research", color: "#A651F0" },
        }}
      />
    </div>
  );
}
