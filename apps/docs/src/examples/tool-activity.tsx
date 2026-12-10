import { useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import {
  ToolActivity,
  type ActivityDay,
  type ActivityTool,
} from "@voidmix/ui/components/tool-activity";

const tools: ActivityTool[] = [
  { id: "search", name: "Web search" },
  { id: "files", name: "Read files" },
  { id: "terminal", name: "Terminal" },
  { id: "browser", name: "Browser" },
  { id: "memory", name: "Memory" },
];

const sample = [
  [4, 2, 0, 0, 1],
  [7, 4, 0, 3, 0],
  [3, 3, 2, 4, 1],
  [8, 2, 6, 0, 2],
  [0, 5, 2, 1, 0],
  [6, 1, 0, 4, 3],
  [9, 6, 3, 2, 0],
  [8, 0, 5, 2, 4],
  [4, 7, 2, 5, 1],
  [3, 5, 6, 0, 0],
  [10, 8, 4, 3, 2],
  [7, 3, 4, 0, 2],
];

const baseDays: ActivityDay[] = sample.map((counts, index) => ({
  label: String(index + 3).padStart(2, "0"),
  counts: Object.fromEntries(tools.map((tool, row) => [tool.id, counts[row]])),
}));

export default function Example() {
  const [calls, setCalls] = useState(0);
  const today = baseDays[baseDays.length - 1];
  const days = [
    ...baseDays.slice(0, -1),
    { ...today, counts: { ...today.counts, browser: calls } },
  ];

  return (
    <div className="grid w-full max-w-xl min-w-0 justify-items-start gap-4">
      <ToolActivity
        tools={tools}
        days={days}
        onAction={() => console.log("Opened tool activity")}
      />
      <Button variant="secondary" size="sm" onClick={() => setCalls((count) => count + 1)}>
        Log a browser call
      </Button>
    </div>
  );
}
