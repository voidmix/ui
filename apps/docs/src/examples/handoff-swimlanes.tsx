import { useState } from "react";
import {
  HandoffSwimlanes,
  type SwimLane,
  type SwimTask,
} from "@voidmix/ui/components/handoff-swimlanes";
import { Button } from "@voidmix/ui/components/button";
import { DemoGlyph } from "./demo-glyph";
const LANES: SwimLane[] = [
  { id: "you", name: "You", kind: "person", role: "Owner" },
  { id: "planner", name: "Planner", role: "Splits work" },
  { id: "coder", name: "Coder", role: "Writes & tests" },
  {
    id: "vercel",
    name: "Vercel",
    kind: "tool",
    role: "Deploys",
    logo: <DemoGlyph name="Vercel" />,
  },
];

const INITIAL_TASKS: SwimTask[] = [
  { id: "start", lane: "you", title: "Ship the billing fix", kind: "start", after: [] },
  { id: "plan", lane: "planner", title: "Split into 4 edits", status: "done", duration: "14s" },
  { id: "fix", lane: "coder", title: "Fix invoice rounding", status: "done", duration: "42s" },
  { id: "approve", lane: "you", title: "Approve deploy", kind: "gate", status: "active" },
  { id: "deploy", lane: "vercel", title: "Deploy to production" },
  { id: "end", lane: "you", title: "Shipped", kind: "end" },
];

export default function Example() {
  const [tasks, setTasks] = useState<SwimTask[]>(INITIAL_TASKS);

  const handleApprove = (task: SwimTask) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === task.id) return { ...t, status: "done", duration: "2s" };
        if (t.id === "deploy") return { ...t, status: "done", duration: "19s" };
        if (t.id === "end") return { ...t, status: "done" };
        return t;
      }),
    );
    console.log("Deploy approved — shipped to production");
  };

  const handleReject = (task: SwimTask) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === task.id) return { ...t, status: "failed" };
        if (t.id === "fix") return { ...t, status: "active", duration: undefined };
        return t;
      }),
    );
    console.log("Deploy rejected — returned to Coder");
  };

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          Click the Approve deploy gate to release or return to Coder
        </span>
        <Button size="sm" variant="ghost" onClick={() => setTasks(INITIAL_TASKS)}>
          Reset
        </Button>
      </div>
      <HandoffSwimlanes
        title="Ship the billing fix"
        lanes={LANES}
        tasks={tasks}
        onApprove={handleApprove}
        onReject={handleReject}
      />
    </div>
  );
}
