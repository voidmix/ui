import { useState } from "react";
import {
  DelegateBoard,
  type DelegateAgent,
  type DelegateMode,
  type DelegateTask,
} from "@voidmix/ui/components/delegate-board";
import { DemoGlyph } from "./demo-glyph";
const AGENTS: DelegateAgent[] = [
  {
    id: "researcher",
    name: "Researcher",
    model: "Opus 5.5",
    avatar: <DemoGlyph name="Claude" />,
    current: 14,
    rate: 0.08,
  },
  {
    id: "writer",
    name: "Writer",
    model: "Sonnet 5.5",
    avatar: <DemoGlyph name="Claude" />,
    current: 0,
    rate: 0.03,
  },
  {
    id: "coder",
    name: "Coder",
    model: "GPT-6 Sol",
    avatar: <DemoGlyph name="OpenAI" />,
    current: 18,
    rate: 0.06,
  },
  {
    id: "ops",
    name: "Ops",
    model: "Gemini 3.8 Flash",
    avatar: <DemoGlyph name="Gemini" />,
    current: 0,
    rate: 0.01,
  },
];

const INITIAL_TASKS: DelegateTask[] = [
  {
    id: "t-notes",
    title: "Write release notes",
    estimate: 12,
    tools: [<DemoGlyph key="no" name="Notion" />, <DemoGlyph key="gh" name="GitHub" />],
  },
  {
    id: "t-flaky",
    title: "Fix flaky checkout test",
    estimate: 20,
    tools: [<DemoGlyph key="gh" name="GitHub" />],
  },
  {
    id: "t-churn",
    title: "Summarize churn calls",
    estimate: 15,
    tools: [<DemoGlyph key="sl" name="Slack" />, <DemoGlyph key="no" name="Notion" />],
  },
  {
    id: "t-pricing",
    title: "Update pricing page",
    estimate: 10,
    tools: [<DemoGlyph key="ch" name="Chrome" />],
  },
  {
    id: "t-crm",
    title: "Clean up CRM duplicates",
    estimate: 18,
    tools: [<DemoGlyph key="hs" name="HubSpot" />],
  },
  {
    id: "t-scan",
    title: "Competitor scan",
    estimate: 14,
    agentId: "researcher",
    tools: [<DemoGlyph key="se" name="Search" />],
  },
  {
    id: "t-auth",
    title: "Refactor auth",
    estimate: 18,
    agentId: "coder",
    tools: [<DemoGlyph key="gh" name="GitHub" />],
  },
  {
    id: "t-stripe",
    title: "Upgrade Stripe SDK",
    estimate: 16,
    agentId: "coder",
    tools: [<DemoGlyph key="st" name="Stripe" />, <DemoGlyph key="gh" name="GitHub" />],
  },
];

export default function Example() {
  const [tasks, setTasks] = useState<DelegateTask[]>(INITIAL_TASKS);
  const [mode, setMode] = useState<DelegateMode>("manual");

  const handleAssign = (taskId: string, agentId: string | null) => {
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, agentId } : t)));
  };

  return (
    <div className="mx-auto w-full max-w-[700px]">
      <DelegateBoard
        agents={AGENTS}
        tasks={tasks}
        mode={mode}
        onModeChange={setMode}
        onAssign={handleAssign}
      />
    </div>
  );
}
