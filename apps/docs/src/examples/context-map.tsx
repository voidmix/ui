import { useState } from "react";
import {
  ContextMap,
  type ContextAgent,
  type ContextBlock,
  type ContextCompaction,
} from "@voidmix/ui/components/context-map";
import { DemoGlyph } from "./demo-glyph";
const AGENTS: ContextAgent[] = [
  {
    id: "lead",
    name: "Lead",
    model: "Opus 5.5",
    icon: <DemoGlyph name="Claude" />,
    limit: 200_000,
  },
  {
    id: "coder",
    name: "Coder",
    model: "GPT-6 Sol",
    icon: <DemoGlyph name="OpenAI" />,
    limit: 128_000,
  },
  {
    id: "researcher",
    name: "Researcher",
    model: "Gemini 3.8 Pro",
    icon: <DemoGlyph name="Gemini" />,
    limit: 200_000,
  },
];

const BEFORE_BY_AGENT: Record<string, ContextBlock[]> = {
  lead: [
    {
      id: "sys",
      label: "System prompt",
      kind: "system",
      tokens: 8_400,
      detail: "Core persona, safety rules, output format",
    },
    {
      id: "tools",
      label: "14 tool schemas",
      kind: "tools",
      tokens: 18_600,
      items: [
        { label: "GitHub", icon: <DemoGlyph name="GitHub" /> },
        { label: "Linear", icon: <DemoGlyph name="Linear" /> },
        { label: "Stripe", icon: <DemoGlyph name="Stripe" /> },
        { label: "Slack", icon: <DemoGlyph name="Slack" /> },
      ],
    },
    {
      id: "mem",
      label: "Workspace memory",
      kind: "memory",
      tokens: 14_200,
      detail: "Billing architecture & Q4 pricing decisions",
    },
    {
      id: "files",
      label: "billing/proration.ts + 4 files",
      kind: "file",
      tokens: 44_800,
      icon: <DemoGlyph name="GitHub" />,
    },
    {
      id: "results",
      label: "Tool results (19 calls)",
      kind: "result",
      tokens: 56_400,
      detail: "Test logs, SQL EXPLAIN outputs, PR diffs",
    },
    {
      id: "chat",
      label: "Conversation (24 turns)",
      kind: "chat",
      tokens: 32_100,
      detail: "Design review & edge-case Q&A",
    },
  ],
  coder: [
    { id: "sys", label: "Coding instructions", kind: "system", tokens: 6_200 },
    { id: "tools", label: "Git & shell tools", kind: "tools", tokens: 11_400 },
    {
      id: "files",
      label: "src/checkout/* (8 files)",
      kind: "file",
      tokens: 42_600,
      icon: <DemoGlyph name="GitHub" />,
    },
    {
      id: "results",
      label: "Playwright & bun test output",
      kind: "result",
      tokens: 38_900,
      icon: <DemoGlyph name="Terminal" />,
    },
    { id: "chat", label: "Patch iterations", kind: "chat", tokens: 12_500 },
  ],
  researcher: [
    { id: "sys", label: "Research instructions", kind: "system", tokens: 5_100 },
    { id: "tools", label: "Web & Notion tools", kind: "tools", tokens: 9_600 },
    {
      id: "results",
      label: "12 crawled pricing pages",
      kind: "result",
      tokens: 78_400,
      icon: <DemoGlyph name="Search" />,
    },
    {
      id: "mem",
      label: "Customer interview notes",
      kind: "memory",
      tokens: 24_300,
      icon: <DemoGlyph name="Notion" />,
    },
    { id: "chat", label: "Synthesis turns", kind: "chat", tokens: 18_200 },
  ],
};

const AFTER_BY_AGENT: Record<string, ContextBlock[]> = {
  lead: [
    BEFORE_BY_AGENT.lead[0],
    BEFORE_BY_AGENT.lead[1],
    BEFORE_BY_AGENT.lead[2],
    {
      id: "sum",
      label: "Compacted summary",
      kind: "summary",
      tokens: 12_800,
      detail: "Folded 19 tool outputs & early file reads",
    },
    { id: "chat", label: "Recent turns (6)", kind: "chat", tokens: 11_200 },
  ],
  coder: [
    BEFORE_BY_AGENT.coder[0],
    BEFORE_BY_AGENT.coder[1],
    {
      id: "files",
      label: "src/checkout/payment.ts",
      kind: "file",
      tokens: 16_400,
      icon: <DemoGlyph name="GitHub" />,
    },
    { id: "sum", label: "Test run summary", kind: "summary", tokens: 6_800 },
    { id: "chat", label: "Latest patch turn", kind: "chat", tokens: 5_200 },
  ],
  researcher: [
    BEFORE_BY_AGENT.researcher[0],
    BEFORE_BY_AGENT.researcher[1],
    BEFORE_BY_AGENT.researcher[3],
    { id: "sum", label: "Competitor pricing matrix", kind: "summary", tokens: 9_400 },
  ],
};

export default function Example() {
  const [agentId, setAgentId] = useState("lead");
  const [view, setView] = useState<"before" | "after">("before");

  const activeAgent = AGENTS.find((a) => a.id === agentId) ?? AGENTS[0];
  const before = BEFORE_BY_AGENT[agentId] ?? BEFORE_BY_AGENT.lead;
  const after = AFTER_BY_AGENT[agentId] ?? AFTER_BY_AGENT.lead;
  const compaction: ContextCompaction = {
    before,
    summarized: ["chat", "results"],
    dropped: ["files"],
    summary: "Compacted older tool results and full file dumps into a 12.8K summary.",
  };

  return (
    <div className="mx-auto w-full max-w-[660px]">
      <ContextMap
        title="Context map"
        agents={AGENTS}
        agent={agentId}
        onAgentChange={setAgentId}
        blocks={view === "before" ? before : after}
        limit={activeAgent.limit}
        model={activeAgent.model}
        modelIcon={activeAgent.icon}
        compaction={compaction}
        view={view}
        onViewChange={setView}
      />
    </div>
  );
}
