import { useState } from "react";
import {
  AgentWorkContext,
  type WorkbenchStep,
  type WorkbenchTool,
} from "@voidmix/ui/components/agent-work-context";
import { Button } from "@voidmix/ui/components/button";
import { DemoGlyph } from "./demo-glyph";
const TOOLS: WorkbenchTool[] = [
  {
    id: "gmail",
    name: "Gmail",
    logo: <DemoGlyph name="Gmail" />,
    scope: "Read & draft · ryan@lumen.co",
    last: "Sent Q4 budget follow-up",
    when: "2h ago",
  },
  {
    id: "calendar",
    name: "Google Calendar",
    logo: <DemoGlyph name="Calendar" />,
    scope: "Read & book · Work",
    last: "Checked next week's slots",
    when: "Just now",
  },
  {
    id: "slack",
    name: "Slack",
    logo: <DemoGlyph name="Slack" />,
    scope: "Read channels · #finance",
    last: "Found Marc's travel note",
    when: "18m ago",
  },
  {
    id: "linear",
    name: "Linear",
    logo: <DemoGlyph name="Linear" />,
    scope: "Read issues · OPS",
  },
];

const SCRIPT: WorkbenchStep[] = [
  { id: "s1", text: "Reading Ryan's request and budget-q4.xlsx", at: "user" },
  { id: "s2", text: "Checking Marc's calendar next week", at: "calendar", running: true },
  { id: "s3", text: "Verifying travel window in #finance on Slack", at: "slack", running: true },
  { id: "s4", text: "Drafted invite for Tue 10:30 AM & emailed Marc", at: "gmail" },
];

export default function Example() {
  const [stepCount, setStepCount] = useState(2);
  const done = stepCount >= SCRIPT.length;
  const visible = SCRIPT.slice(0, stepCount).map((s, idx) => ({
    ...s,
    running: !done && idx === stepCount - 1,
  }));

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={() => setStepCount(2)}>
          Reset
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={done}
          onClick={() => setStepCount((c) => Math.min(SCRIPT.length, c + 1))}
        >
          {done ? "Complete" : "Next step"}
        </Button>
      </div>
      <AgentWorkContext
        user={{
          name: "Ryan Brooks",
          message: "Find 30 minutes with Marc next week to review Q4 budget.",
        }}
        agent={{
          id: "assistant",
          name: "Assistant",
          subtitle: "Works across your Google & Slack workspace",
        }}
        tools={TOOLS}
        files={[
          { id: "budget", name: "budget-q4.xlsx", logo: <DemoGlyph name="Excel" />, meta: "48 KB" },
          {
            id: "deck",
            name: "board-notes.pdf",
            logo: <DemoGlyph name="Folder" />,
            meta: "1.2 MB",
          },
        ]}
        steps={visible}
        done={done}
      />
    </div>
  );
}
