import { useState } from "react";
import { MemoryGraph, type Memory, type MemoryTool } from "@voidmix/ui/components/memory-graph";
import { DemoGlyph } from "./demo-glyph";
const NOW = Date.now();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const INITIAL_MEMORIES: Memory[] = [
  {
    id: "m-ship",
    text: "Redesign ships Dec 4",
    tag: "Schedule",
    source: "From the kickoff notes",
    artifact: { name: "kickoff-notes.docx", kind: "doc", logo: <DemoGlyph name="Notion" /> },
    via: "notion",
    learned: NOW - 3 * DAY,
    uses: 9,
  },
  {
    id: "m-short",
    text: "Prefers short answers",
    tag: "Preference",
    source: "You asked for it twice",
    artifact: { name: "Chat · Feedback", kind: "chat", logo: <DemoGlyph name="Slack" /> },
    learned: NOW - 5 * DAY,
    uses: 18,
  },
  {
    id: "m-role",
    text: "Product designer at Lumen",
    tag: "Profile",
    source: "From your profile",
    artifact: { name: "maya-cv.pdf", kind: "pdf" },
    learned: NOW - 14 * DAY,
    uses: 6,
  },
  {
    id: "m-budget",
    text: "Q4 design budget €48k",
    tag: "Finance",
    source: "From the budget sheet",
    artifact: { name: "budget-q4.xlsx", kind: "sheet", logo: <DemoGlyph name="Excel" /> },
    learned: NOW - 2 * DAY,
    uses: 4,
  },
];

const INITIAL_TOOLS: MemoryTool[] = [
  {
    id: "vercel",
    name: "Vercel",
    logo: <DemoGlyph name="Vercel" />,
    access: "Deploy",
    scope: "Previews",
    note: "Deployed a preview",
    used: NOW - 2 * DAY,
    calls: 14,
  },
  {
    id: "notion",
    name: "Notion",
    logo: <DemoGlyph name="Notion" />,
    access: "Read",
    scope: "Design wiki",
    note: "Read the standup notes",
    used: NOW - 1 * DAY,
    calls: 27,
  },
  {
    id: "github",
    name: "GitHub",
    logo: <DemoGlyph name="GitHub" />,
    access: "Read & write",
    scope: "lumen/web",
    note: "Opened PR #482",
    used: NOW - 42 * MIN,
    calls: 41,
  },
  {
    id: "linear",
    name: "Linear",
    logo: <DemoGlyph name="Linear" />,
    access: "Read",
    scope: "Redesign",
    note: "Listed the redesign issues",
    used: NOW - 3 * HOUR,
    calls: 19,
  },
  {
    id: "figma",
    name: "Figma",
    logo: <DemoGlyph name="Chrome" />,
    access: "Read",
    scope: "Lumen files",
    note: "Looked at the latest drafts",
    used: NOW - 5 * HOUR,
    calls: 11,
  },
];

export default function Example() {
  const [memories, setMemories] = useState<Memory[]>(INITIAL_MEMORIES);
  const [tools, setTools] = useState<MemoryTool[]>(INITIAL_TOOLS);

  return (
    <div className="mx-auto w-full max-w-[740px]">
      <MemoryGraph
        title="What Assistant knows and can reach"
        agent={{ id: "assistant", name: "Assistant", subtitle: "Personal assistant" }}
        memories={memories}
        tools={tools}
        using={["github", "notion"]}
        recalling={["m-ship"]}
        now={NOW}
        onForget={(m: Memory) => setMemories((prev) => prev.filter((x) => x.id !== m.id))}
        onToggle={(kind: "memory" | "tool", id: string, enabled: boolean) => {
          if (kind === "memory") {
            setMemories((prev) =>
              prev.map((x) => (x.id === id ? { ...x, disabled: !enabled } : x)),
            );
          } else {
            setTools((prev) => prev.map((x) => (x.id === id ? { ...x, disabled: !enabled } : x)));
          }
        }}
      />
    </div>
  );
}
