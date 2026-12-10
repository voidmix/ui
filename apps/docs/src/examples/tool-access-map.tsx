import {
  ToolAccessMap,
  type AccessTool,
  type MapAgent,
} from "@voidmix/ui/components/tool-access-map";
import { DemoGlyph } from "./demo-glyph";
const TOOLS: AccessTool[] = [
  {
    id: "github",
    name: "GitHub",
    icon: <DemoGlyph name="GitHub" />,
    description: "Read repos, open PRs, check CI",
  },
  {
    id: "terminal",
    name: "Terminal",
    icon: <DemoGlyph name="Terminal" />,
    description: "Run build and test suites",
  },
  {
    id: "stripe",
    name: "Stripe",
    icon: <DemoGlyph name="Stripe" />,
    description: "Inspect plans, prices & webhooks",
  },
  {
    id: "vercel",
    name: "Vercel",
    icon: <DemoGlyph name="Vercel" />,
    description: "Deploy staging previews",
  },
  {
    id: "database",
    name: "Database",
    icon: <DemoGlyph name="Database" />,
    description: "Read-only SQL queries",
  },
  {
    id: "search",
    name: "Web search",
    icon: <DemoGlyph name="Search" />,
    description: "Live docs and pricing lookup",
  },
  {
    id: "notion",
    name: "Notion",
    icon: <DemoGlyph name="Notion" />,
    description: "Product specs & launch briefs",
  },
  {
    id: "slack",
    name: "Slack",
    icon: <DemoGlyph name="Slack" />,
    description: "Team channels & approvals",
  },
  {
    id: "linear",
    name: "Linear",
    icon: <DemoGlyph name="Linear" />,
    description: "Track issues and cycles",
  },
];

const AGENTS: MapAgent[] = [
  {
    id: "researcher",
    name: "Researcher",
    model: "Opus 5.5",
    avatar: <DemoGlyph name="Claude" />,
    status: "done",
    task: "Benchmark 5 competitor pricing pages",
    tools: [
      {
        id: "search",
        calls: [
          {
            id: "rs-1",
            status: "done",
            input: { query: "SaaS AI seat pricing 2026" },
            output: { hits: 14 },
            duration: 640,
          },
        ],
      },
      {
        id: "notion",
        calls: [
          {
            id: "rs-2",
            status: "done",
            input: { page: "Q4 Pricing Matrix" },
            output: { saved: true },
            duration: 420,
          },
        ],
      },
      { id: "slack" },
    ],
  },
  {
    id: "coder",
    name: "Coder",
    model: "GPT-6 Sol",
    avatar: <DemoGlyph name="OpenAI" />,
    status: "running",
    task: "Build the pricing page and wire up checkout",
    tools: [
      {
        id: "github",
        calls: [
          {
            id: "c-1",
            status: "done",
            input: { path: "src/billing/pricing.ts" },
            output: { lines: 142 },
            duration: 520,
            replay: true,
          },
          {
            id: "c-2",
            status: "done",
            input: { pr: 482, action: "push" },
            output: { sha: "9e2fd7f" },
            duration: 840,
            replay: true,
          },
        ],
      },
      {
        id: "terminal",
        calls: [
          {
            id: "c-3",
            status: "failed",
            input: { cmd: "bun run test:e2e --project=mobile-safari" },
            error: "Sticky CTA overlapped safe-area inset",
            duration: 4200,
            replay: true,
          },
        ],
      },
      {
        id: "stripe",
        calls: [
          {
            id: "c-4",
            status: "done",
            input: { lookup_key: "pro_monthly" },
            output: { unit_amount: 1000, currency: "usd" },
            duration: 730,
            replay: true,
          },
        ],
      },
      {
        id: "vercel",
        calls: [{ id: "c-5", status: "running", input: { target: "preview" } }],
      },
      { id: "database" },
      { id: "search" },
    ],
  },
  {
    id: "writer",
    name: "Writer",
    model: "Sonnet 5.5",
    avatar: <DemoGlyph name="Claude" />,
    status: "done",
    task: "Draft Free, Pro, and Team plan copy",
    tools: [
      {
        id: "notion",
        calls: [
          {
            id: "w-1",
            status: "done",
            input: { page: "Pricing Copy v2" },
            output: { words: 620 },
            duration: 480,
          },
        ],
      },
      {
        id: "slack",
        calls: [
          {
            id: "w-2",
            status: "done",
            input: { channel: "#launch" },
            output: { ts: "17964.22" },
            duration: 310,
          },
        ],
      },
    ],
  },
  {
    id: "analyst",
    name: "Analyst",
    model: "Gemini 3.8 Pro",
    avatar: <DemoGlyph name="Gemini" />,
    status: "waiting",
    task: "Model conversion lift for annual billing toggle",
    tools: [
      {
        id: "database",
        calls: [
          {
            id: "a-1",
            status: "done",
            input: { sql: "SELECT plan, count(*) FROM workspaces GROUP BY 1" },
            output: { rows: 4 },
            duration: 390,
          },
        ],
      },
      { id: "stripe" },
      { id: "linear" },
    ],
  },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[740px]">
      <ToolAccessMap
        title="Tool access"
        agents={AGENTS}
        tools={TOOLS}
        defaultAgent="coder"
        onReplay={(_call: unknown, _input: unknown, tool: AccessTool) =>
          console.log(`Replayed ${tool.name} call`)
        }
      />
    </div>
  );
}
