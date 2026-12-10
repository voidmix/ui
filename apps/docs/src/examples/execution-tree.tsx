import { useEffect, useRef, useState } from "react";
import {
  ExecutionTree,
  type TreeAgent,
  type TreeAgentStatus,
} from "@voidmix/ui/components/execution-tree";
import { Button } from "@voidmix/ui/components/button";

const ClaudeAvatar = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M8 1.5v13M1.5 8h13M3.4 3.4l9.2 9.2M12.6 3.4l-9.2 9.2"
      stroke="#d97757"
      strokeWidth="1.65"
      strokeLinecap="round"
    />
  </svg>
);

const OpenAIAvatar = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="5.4" stroke="currentColor" strokeWidth="1.35" />
    <circle cx="8" cy="8" r="2.1" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

const GeminiAvatar = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M8 1.5c.6 3.7 2.8 5.9 6.5 6.5-3.7.6-5.9 2.8-6.5 6.5-.6-3.7-2.8-5.9-6.5-6.5 3.7-.6 5.9-2.8 6.5-6.5Z"
      fill="#4285f4"
    />
  </svg>
);

const ToolTerminal = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M3 5l3.5 3L3 11M8 11h5"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ToolCode = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M5.5 4.5L2.5 8l3 3.5M10.5 4.5l3 3.5-3 3.5"
      stroke="#6366f1"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ToolSearch = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="7.2" cy="7.2" r="4.2" stroke="#0ea5e9" strokeWidth="1.5" />
    <path d="M10.5 10.5L13.5 13.5" stroke="#0ea5e9" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

const ToolDb = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <ellipse cx="8" cy="4.2" rx="4.8" ry="2" stroke="#f59e0b" strokeWidth="1.4" />
    <path d="M3.2 4.2v7.6c0 1.1 2.15 2 4.8 2s4.8-.9 4.8-2V4.2" stroke="#f59e0b" strokeWidth="1.4" />
  </svg>
);

const ToolGit = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="5" cy="4" r="1.6" stroke="#10b981" strokeWidth="1.4" />
    <circle cx="5" cy="12" r="1.6" stroke="#10b981" strokeWidth="1.4" />
    <circle cx="11.2" cy="7" r="1.6" stroke="#10b981" strokeWidth="1.4" />
    <path d="M5 5.6v4.8M5 10.4c0-2 2.2-3.4 4.6-3.4" stroke="#10b981" strokeWidth="1.4" />
  </svg>
);

const ToolShield = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M8 2.2l4.8 1.8v3.7c0 3-2 5-4.8 6.1-2.8-1.1-4.8-3.1-4.8-6.1V4L8 2.2Z"
      stroke="#ec4899"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
);

const ToolGlobe = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="5.5" stroke="#3b82f6" strokeWidth="1.4" />
    <path
      d="M2.8 8h10.4M8 2.5c1.6 1.6 1.6 9.4 0 11M8 2.5c-1.6 1.6-1.6 9.4 0 11"
      stroke="#3b82f6"
      strokeWidth="1.2"
    />
  </svg>
);

const ToolCheck = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M3.5 8.5l3 3 6-6.5"
      stroke="#10b981"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ToolCloud = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M4.8 12.2h6.8a2.7 2.7 0 0 0 .3-5.38A4 4 0 0 0 4.2 5.9a2.8 2.8 0 0 0 .6 6.3Z"
      stroke="#8b5cf6"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
);

const SEC = 1_000;
const MIN = 60 * SEC;

function createInitialTree(base: number): TreeAgent {
  return {
    id: "orchestrator",
    name: "Field coordinator",
    model: "Claude Opus 4",
    avatar: <ClaudeAvatar />,
    tools: [<ToolSearch key="s" />, <ToolGit key="g" />, <ToolTerminal key="t" />],
    task: "Close the Pier 4 sampling window and publish a verified alternate route",
    status: "running",
    cost: 0.42,
    started: base - 4 * MIN - 18 * SEC,
    children: [
      {
        id: "researcher",
        name: "Telemetry analyst",
        model: "Claude Sonnet",
        avatar: <ClaudeAvatar />,
        tools: [<ToolSearch key="s" />, <ToolGlobe key="g" />],
        task: "Check source recordings from the primary and spare gauges",
        status: "done",
        cost: 0.16,
        started: base - 4 * MIN - 12 * SEC,
        ended: base - 2 * MIN - 40 * SEC,
        children: [
          {
            id: "docs-reader",
            name: "Calibration reader",
            model: "Claude Haiku",
            avatar: <ClaudeAvatar />,
            tools: [<ToolGlobe key="g" />],
            task: "Read the installation note from yesterday’s bracket replacement",
            status: "done",
            cost: 0.03,
            started: base - 4 * MIN - 5 * SEC,
            ended: base - 3 * MIN - 25 * SEC,
          },
          {
            id: "log-grep",
            name: "Packet auditor",
            model: "GPT-5 mini",
            avatar: <OpenAIAvatar />,
            tools: [<ToolSearch key="s" />, <ToolCode key="c" />],
            task: "Find the first sustained gap above 12 cm in the station archive",
            status: "done",
            cost: 0.05,
            started: base - 3 * MIN - 50 * SEC,
            ended: base - 2 * MIN - 48 * SEC,
          },
        ],
      },
      {
        id: "builder",
        name: "Registry editor",
        model: "Claude Sonnet",
        avatar: <ClaudeAvatar />,
        tools: [
          <ToolCode key="c" />,
          <ToolTerminal key="t" />,
          <ToolGit key="g" />,
          <ToolDb key="d" />,
          <ToolCheck key="k" />,
        ],
        task: "Stage a revised station map and retain the old revision for review",
        status: "running",
        cost: 0.28,
        started: base - 2 * MIN - 35 * SEC,
        children: [
          {
            id: "schema-migrator",
            name: "Access scheduler",
            model: "Claude Sonnet",
            avatar: <ClaudeAvatar />,
            tools: [<ToolDb key="d" />, <ToolShield key="sh" />],
            task: "Set the new closure window and keep the inland ramp available",
            status: "waiting",
            cost: 0.09,
            started: base - 1 * MIN - 52 * SEC,
            ask: "Approve closing Pier 4 until the 13:00 UTC inspection?",
          },
          {
            id: "test-runner",
            name: "Route verifier",
            model: "Gemini 2.5 Flash",
            avatar: <GeminiAvatar />,
            tools: [<ToolTerminal key="t" />, <ToolCheck key="k" />],
            task: "Check both step-free routes against the draft closure map",
            status: "running",
            cost: 0.07,
            started: base - 1 * MIN - 14 * SEC,
          },
        ],
      },
      {
        id: "verifier",
        name: "Bulletin reviewer",
        model: "GPT-5",
        avatar: <OpenAIAvatar />,
        tools: [<ToolGlobe key="g" />, <ToolTerminal key="t" />],
        task: "Check that the notice includes an alternative route and fits the radio gateway",
        status: "failed",
        cost: 0.14,
        started: base - 1 * MIN - 30 * SEC,
        ended: base - 28 * SEC,
        error: "The radio gateway rejected the draft because it exceeded 160 characters.",
        children: [
          {
            id: "canary-deploy",
            name: "Field dispatch",
            model: "Claude Haiku",
            avatar: <ClaudeAvatar />,
            tools: [<ToolCloud key="cl" />],
            task: "Queue the verified message for the harbor desk",
            status: "queued",
            cost: 0,
          },
        ],
      },
    ],
  };
}

const SPAWN_TEMPLATES: {
  parentId: string;
  name: string;
  model: string;
  avatar: "claude" | "openai" | "gemini";
  task: string;
}[] = [
  {
    parentId: "builder",
    name: "Map reviewer",
    model: "Claude Haiku",
    avatar: "claude",
    task: "Compare the staged closure and approach roads to revision 41",
  },
  {
    parentId: "verifier",
    name: "Signal check",
    model: "Gemini 2.5 Flash",
    avatar: "gemini",
    task: "Verify the field desk can receive the radio message",
  },
  {
    parentId: "researcher",
    name: "Shift recorder",
    model: "GPT-5 mini",
    avatar: "openai",
    task: "Add a short incident summary to the next shift briefing",
  },
];

function mapTree(node: TreeAgent, fn: (agent: TreeAgent) => TreeAgent): TreeAgent {
  const next = fn(node);
  if (!next.children?.length) return next;
  return { ...next, children: next.children.map((c) => mapTree(c, fn)) };
}

function appendChild(node: TreeAgent, parentId: string, child: TreeAgent): TreeAgent {
  if (node.id === parentId) {
    return { ...node, children: [...(node.children ?? []), child] };
  }
  if (!node.children?.length) return node;
  return { ...node, children: node.children.map((c) => appendChild(c, parentId, child)) };
}

function findAgent(node: TreeAgent, id: string | null): TreeAgent | undefined {
  if (!id) return undefined;
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    const found = findAgent(child, id);
    if (found) return found;
  }
  return undefined;
}

export default function Example() {
  const [root, setRoot] = useState<TreeAgent>(() => createInitialTree(Date.now()));
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const spawnSeq = useRef(0);
  const timers = useRef<number[]>([]);

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
    return id;
  };

  useEffect(() => {
    const interval = window.setInterval(() => {
      setRoot((prev) =>
        mapTree(prev, (agent) =>
          agent.status === "running"
            ? { ...agent, cost: Number(((agent.cost ?? 0) + 0.01).toFixed(2)) }
            : agent,
        ),
      );
    }, 1800);
    return () => {
      window.clearInterval(interval);
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    };
  }, []);

  const handleResolve = (agent: TreeAgent, action: "approve" | "reject" | "retry" | "dismiss") => {
    const now = Date.now();
    if (action === "approve" || action === "retry") {
      setRoot((prev) =>
        mapTree(prev, (a) =>
          a.id === agent.id
            ? {
                ...a,
                status: "running",
                ask: undefined,
                error: undefined,
                started: a.started ?? now,
                ended: undefined,
              }
            : a,
        ),
      );
      schedule(() => {
        const doneAt = Date.now();
        setRoot((prev) =>
          mapTree(prev, (a) => {
            if (a.id === agent.id) {
              return {
                ...a,
                status: "done",
                ended: doneAt,
                cost: Number(((a.cost ?? 0) + 0.03).toFixed(2)),
              };
            }
            if (agent.id === "verifier" && a.id === "canary-deploy" && a.status === "queued") {
              return { ...a, status: "running", started: doneAt, cost: 0.01 };
            }
            return a;
          }),
        );
      }, 2200);
      return;
    }

    const nextStatus: TreeAgentStatus = "stopped";
    setRoot((prev) =>
      mapTree(prev, (a) => (a.id === agent.id ? { ...a, status: nextStatus, ended: now } : a)),
    );
  };

  const spawnSubAgent = () => {
    const tpl = SPAWN_TEMPLATES[spawnSeq.current % SPAWN_TEMPLATES.length];
    const n = ++spawnSeq.current;
    const id = `spawn-${n}`;
    const avatar =
      tpl.avatar === "claude" ? (
        <ClaudeAvatar />
      ) : tpl.avatar === "openai" ? (
        <OpenAIAvatar />
      ) : (
        <GeminiAvatar />
      );
    const child: TreeAgent = {
      id,
      name: n > SPAWN_TEMPLATES.length ? `${tpl.name} #${n}` : tpl.name,
      model: tpl.model,
      avatar,
      tools: [<ToolTerminal key="t" />, <ToolCheck key="c" />],
      task: tpl.task,
      status: "running",
      cost: 0.01,
      started: Date.now(),
    };
    setCollapsed((prev) => prev.filter((c) => c !== tpl.parentId));
    setRoot((prev) => appendChild(prev, tpl.parentId, child));
    schedule(() => {
      setRoot((prev) =>
        mapTree(prev, (a) =>
          a.id === id && a.status === "running"
            ? {
                ...a,
                status: "done",
                ended: Date.now(),
                cost: Number(((a.cost ?? 0.01) + 0.02).toFixed(2)),
              }
            : a,
        ),
      );
    }, 3600);
  };

  const toggleDoneFold = () => {
    setCollapsed((prev) =>
      prev.includes("researcher")
        ? prev.filter((id) => id !== "researcher")
        : [...prev, "researcher"],
    );
  };

  const reset = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    spawnSeq.current = 0;
    setCollapsed([]);
    setSelected(null);
    setRoot(createInitialTree(Date.now()));
  };

  const selectedAgent = findAgent(root, selected);

  return (
    <div className="mx-auto grid grid-cols-1 w-full max-w-[820px] gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={spawnSubAgent}>
            Spawn sub-agent
          </Button>
          <Button size="sm" variant="ghost" onClick={toggleDoneFold}>
            {collapsed.includes("researcher") ? "Expand done branch" : "Fold done branch"}
          </Button>
        </div>
        <Button size="sm" variant="ghost" onClick={reset}>
          Reset
        </Button>
      </div>
      <ExecutionTree
        title="Pier 4 closure · incident 617"
        root={root}
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
        selected={selected}
        onSelect={(agent: TreeAgent) => setSelected((cur) => (cur === agent.id ? null : agent.id))}
        onResolve={handleResolve}
      />
      {selectedAgent ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-foreground/[0.02] px-3 py-2 text-xs text-muted-foreground">
          <span className="min-w-0 truncate">
            <strong className="font-medium text-foreground">{selectedAgent.name}</strong>
            {selectedAgent.model ? ` · ${selectedAgent.model}` : ""} — {selectedAgent.task}
          </span>
          <button
            type="button"
            className="cursor-pointer font-medium text-foreground hover:underline"
            onClick={() => setSelected(null)}
          >
            Clear
          </button>
        </div>
      ) : null}
    </div>
  );
}
