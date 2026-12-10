import { useState } from "react";
import {
  AgentHandoff,
  type Handoff,
  type HandoffAgent,
  type HandoffItem,
  type HandoffTask,
} from "@voidmix/ui/components/agent-handoff";
import { DemoGlyph } from "./demo-glyph";
const AGENTS: HandoffAgent[] = [
  {
    id: "researcher",
    name: "Telemetry analyst",
    model: "Opus 5.5",
    avatar: <DemoGlyph name="Claude" />,
    description: "Checks the original sensor records and keeps a source for each observation.",
    cost: 1.24,
  },
  {
    id: "writer",
    name: "Bulletin editor",
    model: "GPT-5",
    avatar: <DemoGlyph name="OpenAI" />,
    description: "Turns the observations into a notice a field crew can act on.",
    cost: 0.57,
  },
  {
    id: "reviewer",
    name: "Duty lead",
    model: "Gemini Pro",
    avatar: <DemoGlyph name="Gemini" />,
    description: "Checks the alternate route and verifies the evidence before publishing.",
    cost: 0.3,
  },
];

const INITIAL_TASKS: HandoffTask[] = [
  {
    id: "t-closure",
    title: "Prepare a route closure notice",
    description: "Explain how to reach the inland sampling station while Pier 4 is closed.",
    logo: <DemoGlyph name="Slack" />,
    status: "done",
    tools: [
      { id: "sl", name: "Slack", logo: <DemoGlyph name="Slack" /> },
      { id: "st", name: "Station archive", logo: <DemoGlyph name="Database" /> },
    ],
  },
  {
    id: "t-archive",
    title: "Reconcile the buoy archive",
    description: "Document which tide packets were restored after the T-09 relay stopped.",
    logo: <DemoGlyph name="GitHub" />,
    status: "done",
    tools: [
      { id: "gh", name: "GitHub", logo: <DemoGlyph name="GitHub" /> },
      { id: "no", name: "Notion", logo: <DemoGlyph name="Notion" /> },
    ],
  },
  {
    id: "t-window",
    title: "Move the evening sampling window",
    description: "Give both crews a verified launch time after the wind warning.",
    logo: <DemoGlyph name="Gmail" />,
    status: "working",
    agent: "researcher",
    note: "Checking gust readings near the launch",
    tools: [
      { id: "gm", name: "Gmail", logo: <DemoGlyph name="Gmail" /> },
      { id: "hs", name: "Weather index", logo: <DemoGlyph name="Search" /> },
    ],
  },
];

const INITIAL_HANDOFFS: Handoff[] = [
  {
    id: "h-rw-1",
    from: "researcher",
    to: "writer",
    task: "t-closure",
    items: [
      { id: "i1", label: "Paired gauge readings", kind: "source" },
      { id: "i2", label: "station-access.md", kind: "file" },
      { id: "i3", label: "Inland gate opens at 07:30", kind: "fact" },
    ],
  },
  {
    id: "h-wr-1",
    from: "writer",
    to: "reviewer",
    task: "t-closure",
    items: [
      { id: "i4", label: "Closure bulletin draft", kind: "file" },
      { id: "i5", label: "Name the alternate sampling spot", kind: "decision" },
      { id: "i6", label: "Include the station map", kind: "note" },
    ],
  },
  {
    id: "h-rw-2",
    from: "researcher",
    to: "writer",
    task: "t-archive",
    items: [
      { id: "i7", label: "T-09-packets.csv", kind: "file" },
      { id: "i8", label: "Three recovered intervals", kind: "source" },
      {
        id: "i9",
        label: "Relay clock was 4 minutes fast",
        kind: "fact",
        lost: true,
        why: "Archive summary dropped the clock offset",
      },
    ],
  },
  {
    id: "h-wr-2",
    from: "writer",
    to: "reviewer",
    task: "t-archive",
    items: [
      { id: "i10", label: "Archive note · revision 2", kind: "file" },
      { id: "i11", label: "Three recovered intervals", kind: "source" },
      { id: "i12", label: "List of unrecovered intervals", kind: "note" },
    ],
  },
  {
    id: "h-rw-3",
    from: "researcher",
    to: "writer",
    task: "t-window",
    items: [
      { id: "i13", label: "06:10 and 06:40 gust reports", kind: "source" },
      {
        id: "i14",
        label: "Do not launch before 16:00",
        kind: "decision",
        lost: true,
        why: "The summary kept wind speed but dropped the time restriction",
      },
    ],
  },
  {
    id: "h-wr-3",
    from: "writer",
    to: "reviewer",
    task: "t-window",
    items: [
      { id: "i15", label: "Crew dispatch note", kind: "file" },
      { id: "i16", label: "Inland landing instructions", kind: "note" },
    ],
  },
];

export default function Example() {
  const [handoffs, setHandoffs] = useState<Handoff[]>(INITIAL_HANDOFFS);
  const [tasks, setTasks] = useState<HandoffTask[]>(INITIAL_TASKS);

  const handleRestore = (handoff: Handoff, item: HandoffItem) => {
    setHandoffs((prev) =>
      prev.map((h) =>
        h.id === handoff.id
          ? {
              ...h,
              items: h.items.map((x) =>
                x.id === item.id ? { ...x, lost: false, why: undefined } : x,
              ),
            }
          : h,
      ),
    );
  };

  const handleAssign = (task: HandoffTask, agent: HandoffAgent) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id
          ? { ...t, agent: agent.id, status: "working", note: `Handed to ${agent.name}` }
          : t,
      ),
    );
  };

  return (
    <div className="mx-auto w-full max-w-[720px]">
      <AgentHandoff
        agents={AGENTS}
        handoffs={handoffs}
        tasks={tasks}
        onRestore={handleRestore}
        onAssign={handleAssign}
      />
    </div>
  );
}
