import { useEffect, useState } from "react";
import {
  AgentDependencyGraph,
  type GraphCall,
  type GraphNode,
} from "@voidmix/ui/components/agent-dependency-graph";
import { DemoGlyph } from "./demo-glyph";
const NODES: GraphNode[] = [
  {
    id: "you",
    name: "Duty lead",
    kind: "user",
    detail: "Asked for a closure notice and a verified alternate access route",
    status: "idle",
  },
  {
    id: "orchestrator",
    name: "Coordinator",
    kind: "agent",
    short: "Opus 5.5",
    lead: true,
    icon: <DemoGlyph name="Claude" />,
    status: "working",
    doing: "Coordinating station readings, weather and field instructions",
    detail: "Routes parallel checks and merges the closure packet",
    cost: 0.02,
  },
  {
    id: "writer",
    name: "Bulletin editor",
    kind: "agent",
    short: "Sonnet 5.5",
    icon: <DemoGlyph name="Claude" />,
    status: "working",
    doing: "Drafting a field notice for the harbor desk",
    detail: "Includes the closure time and the alternate route",
    cost: 0.01,
  },
  {
    id: "researcher",
    name: "Weather analyst",
    kind: "agent",
    short: "Sonnet 5.5",
    icon: <DemoGlyph name="Claude" />,
    status: "working",
    doing: "Verifying the wind and tide forecast before the 11:00 window",
    detail: "Checks the local station forecast and reports data gaps",
    cost: 0.01,
  },
  {
    id: "coder",
    name: "Registry editor",
    kind: "agent",
    short: "GPT-6 Sol",
    icon: <DemoGlyph name="OpenAI" />,
    status: "done",
    doing: "Staged revision 42 with the inland access route",
    detail: "Stages amendments to the station map",
    cost: 0.01,
  },
  {
    id: "analyst",
    name: "Telemetry analyst",
    kind: "agent",
    short: "Gemini 3.8 Pro",
    icon: <DemoGlyph name="Gemini" />,
    status: "waiting",
    doing: "Waiting for a signed field observation from the duty lead",
    detail: "Reads gauges and corroborates the result in the incident log",
    cost: 0.01,
  },
  {
    id: "slack",
    name: "Slack",
    kind: "tool",
    icon: <DemoGlyph name="Slack" />,
    detail: "#field-desk and #morning-shift channels",
    status: "idle",
  },
  {
    id: "notion",
    name: "Notion",
    kind: "tool",
    icon: <DemoGlyph name="Notion" />,
    detail: "Field notices and station operating procedures",
    status: "idle",
  },
  {
    id: "web-search",
    name: "Web search",
    kind: "tool",
    icon: <DemoGlyph name="Search" />,
    detail: "Regional tide and wind forecast index",
    status: "idle",
  },
  {
    id: "hubspot",
    name: "Incident log",
    kind: "tool",
    icon: <DemoGlyph name="Folder" />,
    detail: "Field incidents and duty-lead sign-offs",
    status: "idle",
  },
  {
    id: "database",
    name: "Database",
    kind: "tool",
    icon: <DemoGlyph name="Database" />,
    detail: "Read-only archive of paired gauge readings",
    status: "idle",
  },
  {
    id: "github",
    name: "GitHub",
    kind: "tool",
    icon: <DemoGlyph name="GitHub" />,
    detail: "Versioned station maps and route checks",
    status: "idle",
  },
];

const EDGES: [string, string][] = [
  ["you", "orchestrator"],
  ["you", "writer"],
  ["orchestrator", "writer"],
  ["orchestrator", "researcher"],
  ["orchestrator", "coder"],
  ["orchestrator", "analyst"],
  ["orchestrator", "slack"],
  ["writer", "slack"],
  ["writer", "notion"],
  ["researcher", "notion"],
  ["researcher", "web-search"],
  ["coder", "github"],
  ["analyst", "database"],
  ["analyst", "hubspot"],
];

const PULSE_SCRIPT: Array<{
  from: string;
  to: string;
  label: string;
  status: "ok" | "pending" | "error";
  ms?: number;
}> = [
  {
    from: "orchestrator",
    to: "researcher",
    label: "Verify the morning forecast",
    status: "ok",
    ms: 820,
  },
  {
    from: "researcher",
    to: "web-search",
    label: "read wind warnings near Pier 4",
    status: "ok",
    ms: 1140,
  },
  {
    from: "orchestrator",
    to: "writer",
    label: "Draft field closure notice",
    status: "ok",
    ms: 640,
  },
  {
    from: "writer",
    to: "notion",
    label: "update_page(Closure notice #617)",
    status: "ok",
    ms: 490,
  },
  {
    from: "orchestrator",
    to: "coder",
    label: "Stage the alternate access route",
    status: "ok",
    ms: 930,
  },
  { from: "coder", to: "github", label: "store map revision 42", status: "ok", ms: 1280 },
  {
    from: "orchestrator",
    to: "analyst",
    label: "Compare paired gauge observations",
    status: "ok",
    ms: 710,
  },
  {
    from: "analyst",
    to: "database",
    label: "read station P4 from the archive",
    status: "ok",
    ms: 580,
  },
  {
    from: "analyst",
    to: "hubspot",
    label: "read duty sign-off · not yet available",
    status: "error",
    ms: 2400,
  },
  { from: "writer", to: "slack", label: "post draft to #field-desk", status: "ok", ms: 380 },
];

export default function Example() {
  const [now, setNow] = useState(() => Date.now());
  const [calls, setCalls] = useState<GraphCall[]>(() => {
    const t = Date.now();
    return PULSE_SCRIPT.slice(0, 6).map((item, i) => ({
      id: `init-${i}`,
      ...item,
      at: t - (6 - i) * 4_000,
    }));
  });

  useEffect(() => {
    let idx = 6;
    const timer = window.setInterval(() => {
      const t = Date.now();
      const next = PULSE_SCRIPT[idx % PULSE_SCRIPT.length];
      idx += 1;
      setNow(t);
      setCalls((prev) => [
        ...prev.slice(-18),
        {
          id: `live-${idx}`,
          ...next,
          at: t,
        },
      ]);
    }, 2200);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="mx-auto w-full max-w-[760px]">
      <AgentDependencyGraph
        title="Pier 4 closure dependencies"
        nodes={NODES}
        edges={EDGES}
        calls={calls}
        now={now}
        heatWindow={60_000}
      />
    </div>
  );
}
