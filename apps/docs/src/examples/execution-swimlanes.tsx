import { useState } from "react";
import {
  ExecutionSwimlanes,
  type LaneAgent,
  type LaneTask,
} from "@voidmix/ui/components/execution-swimlanes";
import { DemoGlyph } from "./demo-glyph";
const NOW = Date.now();
const MIN = 60_000;

const AGENTS: LaneAgent[] = [
  {
    id: "researcher",
    name: "Telemetry analyst",
    model: "Opus 5.5",
    avatar: <DemoGlyph name="Claude" />,
  },
  {
    id: "writer",
    name: "Bulletin editor",
    model: "Sonnet 5.5",
    avatar: <DemoGlyph name="Claude" />,
  },
  { id: "reviewer", name: "Duty lead", model: "GPT-6 Sol", avatar: <DemoGlyph name="OpenAI" /> },
  {
    id: "ops",
    name: "Harbor desk",
    model: "Gemini 3.8 Flash",
    avatar: <DemoGlyph name="Gemini" />,
  },
];

const INITIAL_TASKS: LaneTask[] = [
  {
    id: "t-comp",
    agentId: "researcher",
    title: "Compare paired gauges",
    status: "done",
    start: NOW - 28 * MIN,
    end: NOW - 17 * MIN,
    handoffTo: "t-draft",
    tools: [<DemoGlyph key="se" name="Search" />, <DemoGlyph key="no" name="Notion" />],
    summary: [
      "Compared five observations from the primary and spare gauges",
      "Flagged a persistent 19 cm difference at Pier 4",
    ],
  },
  {
    id: "t-interviews",
    agentId: "researcher",
    title: "Check the buoy archive",
    status: "running",
    start: NOW - 10 * MIN,
    tools: [<DemoGlyph key="no" name="Notion" />, <DemoGlyph key="sl" name="Slack" />],
    summary: ["Reconciling 12 relay packets with their timestamps"],
  },
  {
    id: "t-draft",
    agentId: "writer",
    title: "Draft the closure notice",
    status: "running",
    start: NOW - 16 * MIN,
    tools: [<DemoGlyph key="no" name="Notion" />, <DemoGlyph key="ch" name="Chrome" />],
    summary: ["Writing the closure time and alternate route"],
  },
  {
    id: "t-pr482",
    agentId: "reviewer",
    title: "Check the approach route",
    status: "done",
    start: NOW - 29 * MIN,
    end: NOW - 20 * MIN,
    tools: [<DemoGlyph key="gh" name="GitHub" />, <DemoGlyph key="li" name="Linear" />],
    summary: ["Verified the inland route and left two notes for dispatch"],
  },
  {
    id: "t-crm",
    agentId: "ops",
    title: "Read buoy T-09",
    status: "failed",
    start: NOW - 28 * MIN,
    end: NOW - 22 * MIN,
    tools: [<DemoGlyph key="hs" name="Database" />],
    summary: ["The relay returned multiple readings without timestamps"],
  },
  {
    id: "t-keys",
    agentId: "ops",
    title: "Reserve a later launch",
    status: "waiting",
    start: NOW - 13 * MIN,
    tools: [<DemoGlyph key="st" name="Calendar" />, <DemoGlyph key="gh" name="GitHub" />],
    ask: "Move the evening launch to 16:00 UTC to avoid forecast gusts?",
    summary: ["The inland ramp is available during the later window"],
  },
];

export default function Example() {
  const [tasks, setTasks] = useState<LaneTask[]>(INITIAL_TASKS);

  const handleApprove = (task: LaneTask) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: "running", ask: undefined } : t)),
    );
  };

  const handleReject = (task: LaneTask) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id ? { ...t, status: "failed", end: Date.now(), ask: undefined } : t,
      ),
    );
  };

  return (
    <div className="mx-auto w-full max-w-[700px]">
      <ExecutionSwimlanes
        title="Morning shift swimlanes"
        agents={AGENTS}
        tasks={tasks}
        span={30 * MIN}
        now={NOW}
        onApprove={handleApprove}
        onReject={handleReject}
      />
    </div>
  );
}
