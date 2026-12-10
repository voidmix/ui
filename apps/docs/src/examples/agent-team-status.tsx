import { useRef, useState } from "react";
import {
  AgentTeamStatus,
  type CrewAgent,
  type CrewHandoff,
  type CrewProject,
  type CrewStatus,
  type CrewSteer,
} from "@voidmix/ui/components/agent-team-status";
import { Button } from "@voidmix/ui/components/button";

const ToolGlyph = ({ label, bg }: { label: string; bg: string }) => (
  <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
    <rect width="10" height="10" rx="2" fill={bg} />
    <text
      x="5"
      y="7.2"
      textAnchor="middle"
      fill="#fff"
      fontSize="6"
      fontWeight="700"
      fontFamily="system-ui, sans-serif"
    >
      {label}
    </text>
  </svg>
);

const GIT_TOOL = { name: "GitHub", logo: <ToolGlyph label="G" bg="#24292f" /> };
const DB_TOOL = { name: "Postgres", logo: <ToolGlyph label="P" bg="#336791" /> };
const TEST_TOOL = { name: "Vitest", logo: <ToolGlyph label="V" bg="#6e9f18" /> };
const DOCS_TOOL = { name: "Linear", logo: <ToolGlyph label="L" bg="#5e6ad2" /> };
const SHELL_TOOL = { name: "Shell", logo: <ToolGlyph label="$" bg="#0f766e" /> };

function createInitialProjects(now: number): Record<string, CrewAgent> {
  return {
    checkout: {
      id: "lead",
      name: "Lead",
      status: "active",
      model: "Claude Opus 4",
      activity: "Coordinating the Pier 4 closure",
      context: 0.42,
      contextLimit: 200_000,
      tools: [GIT_TOOL, DOCS_TOOL, SHELL_TOOL],
      task: "Verify access, prepare a substitute sampling route, and queue the closure notice.",
      started: now - 142_000,
      cost: 0.42,
      children: [
        {
          id: "api",
          name: "Registry editor",
          status: "active",
          model: "Claude Sonnet 4",
          activity: "Staging map revision 42",
          context: 0.68,
          contextLimit: 200_000,
          tools: [GIT_TOOL, DB_TOOL, TEST_TOOL, SHELL_TOOL, DOCS_TOOL],
          last: { from: "Lead", text: "Keep the inland gate open" },
          task: "Stage the closure without removing the alternate route from the public map.",
          started: now - 118_000,
          cost: 0.24,
          children: [
            {
              id: "schema",
              name: "Route verifier",
              status: "done",
              model: "Gemini Flash",
              activity: "Verified both walking paths",
              context: 0.31,
              contextLimit: 128_000,
              task: "Compare the new route against the closure boundary.",
              started: now - 95_000,
              ended: now - 42_000,
              cost: 0.03,
            },
          ],
        },
        {
          id: "qa",
          name: "Duty lead",
          status: "waiting",
          model: "GPT-5",
          activity: "Approve the new closure window?",
          context: 0.84,
          contextLimit: 200_000,
          tools: [TEST_TOOL, SHELL_TOOL],
          last: { from: "Registry editor", text: "Check access map" },
          task: "Confirm the Pier 4 closure and the alternate route in the field log.",
          started: now - 88_000,
          cost: 0.19,
          children: [
            {
              id: "fixtures",
              name: "Telemetry analyst",
              status: "active",
              model: "Claude Haiku",
              activity: "Reading the spare gauge",
              context: 0.52,
              contextLimit: 128_000,
              task: "Compare the 06:00 and 06:15 paired readings.",
              started: now - 61_000,
              cost: 0.02,
            },
          ],
        },
        {
          id: "docs",
          name: "Bulletin editor",
          status: "idle",
          model: "Claude Sonnet 4",
          activity: "Drafted the morning notice",
          context: 0.22,
          contextLimit: 200_000,
          tools: [DOCS_TOOL, GIT_TOOL],
          last: { from: "Lead", text: "Wait for the verified route" },
          task: "Publish a radio-length bulletin with the next inspection time.",
          started: now - 104_000,
          ended: now - 54_000,
          cost: 0.06,
        },
      ],
    },
    billing: {
      id: "billing-lead",
      name: "Archive coordinator",
      status: "active",
      model: "Claude Opus 4",
      activity: "Reconciling relay packets",
      context: 0.54,
      contextLimit: 200_000,
      tools: [DB_TOOL, DOCS_TOOL],
      task: "Recover missing buoy T-09 observations without inventing readings.",
      started: now - 210_000,
      cost: 0.58,
      children: [
        {
          id: "ledger",
          name: "Archive verifier",
          status: "active",
          model: "GPT-5",
          activity: "Comparing archive timestamps",
          context: 0.76,
          contextLimit: 200_000,
          tools: [DB_TOOL, SHELL_TOOL],
          last: { from: "Archive coordinator", text: "Check the archive offset" },
          task: "Compare three recovered intervals with the neighboring gauge.",
          started: now - 165_000,
          cost: 0.31,
        },
        {
          id: "alerts",
          name: "Relay analyst",
          status: "failed",
          model: "Gemini Flash",
          activity: "Relay returned untimed readings",
          context: 0.96,
          contextLimit: 128_000,
          tools: [SHELL_TOOL],
          task: "Read the live buoy relay and flag packets without timestamps.",
          started: now - 120_000,
          ended: now - 18_000,
          cost: 0.08,
        },
      ],
    },
  };
}

const HANDOFF_SCRIPT: Record<string, { from: string; to: string; label: string }[]> = {
  checkout: [
    { from: "lead", to: "api", label: "Keep the inland gate open" },
    { from: "api", to: "qa", label: "Check access map" },
    { from: "qa", to: "fixtures", label: "Read the spare gauge" },
    { from: "fixtures", to: "docs", label: "Ready for the bulletin" },
  ],
  billing: [
    { from: "billing-lead", to: "ledger", label: "Check the archive offset" },
    { from: "ledger", to: "alerts", label: "Re-read the live relay" },
  ],
};

function mapAgent(root: CrewAgent, id: string, fn: (a: CrewAgent) => CrewAgent): CrewAgent {
  const next = root.id === id ? fn(root) : root;
  if (!next.children?.length) return next;
  return { ...next, children: next.children.map((child) => mapAgent(child, id, fn)) };
}

function countStatuses(root: CrewAgent) {
  let working = 0;
  let needsYou = 0;
  const visit = (a: CrewAgent) => {
    if (a.status === "active") working++;
    if (a.status === "waiting") needsYou++;
    a.children?.forEach(visit);
  };
  visit(root);
  return { working, needsYou };
}

export default function Example() {
  const seq = useRef(1);
  const [projectId, setProjectId] = useState("checkout");
  const [roots, setRoots] = useState(() => createInitialProjects(Date.now()));
  const [handoffsByProject, setHandoffsByProject] = useState<Record<string, CrewHandoff[]>>({
    checkout: [],
    billing: [],
  });
  const [stepByProject, setStepByProject] = useState<Record<string, number>>({
    checkout: 0,
    billing: 0,
  });

  const projects: CrewProject[] = [
    { id: "checkout", name: "Pier 4 closure", ...countStatuses(roots.checkout) },
    { id: "billing", name: "Buoy T-09 recovery", ...countStatuses(roots.billing) },
  ];

  const triggerHandoff = () => {
    const script = HANDOFF_SCRIPT[projectId] ?? [];
    if (!script.length) return;
    const idx = (stepByProject[projectId] ?? 0) % script.length;
    const hop = script[idx];
    const id = `ho-${seq.current++}`;
    setStepByProject((prev) => ({ ...prev, [projectId]: idx + 1 }));
    setHandoffsByProject((prev) => ({
      ...prev,
      [projectId]: [...(prev[projectId] ?? []), { id, ...hop }],
    }));
  };

  const handleSteer = (agent: CrewAgent, action: CrewSteer, message?: string) => {
    const nextStatus: Partial<Record<CrewSteer, CrewStatus>> = {
      pause: "paused",
      resume: "active",
      stop: "idle",
      retry: "active",
      approve: "active",
      decline: "paused",
    };
    setRoots((prev) => ({
      ...prev,
      [projectId]: mapAgent(prev[projectId], agent.id, (current) => ({
        ...current,
        status: nextStatus[action] ?? current.status,
        activity:
          action === "message" && message
            ? `Applying note: ${message}`
            : action === "approve"
              ? "Checking the closure map"
              : action === "retry"
                ? "Reading the archive again"
                : current.activity,
        last: action === "message" && message ? { from: "You", text: message } : current.last,
      })),
    }));
  };

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button size="sm" variant="secondary" onClick={triggerHandoff}>
          Send handoff
        </Button>
      </div>
      <AgentTeamStatus
        root={roots[projectId]}
        projects={projects}
        project={projectId}
        onProjectChange={setProjectId}
        handoffs={handoffsByProject[projectId]}
        onSteer={handleSteer}
      />
    </div>
  );
}
