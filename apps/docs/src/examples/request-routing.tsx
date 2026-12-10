import { useEffect, useRef, useState } from "react";
import {
  RequestRouting,
  type RouterAgent,
  type RouterRequest,
} from "@voidmix/ui/components/request-routing";
import { Button } from "@voidmix/ui/components/button";
import { SegmentedControl } from "@voidmix/ui/components/segmented-control";

const ClaudeMark = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M8 1.4v13.2M1.4 8h13.2M3.3 3.3l9.4 9.4M12.7 3.3l-9.4 9.4"
      stroke="#d97757"
      strokeWidth="1.65"
      strokeLinecap="round"
    />
  </svg>
);

const OpenAIMark = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.35" />
    <circle cx="8" cy="8" r="2.1" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

const GeminiMark = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M8 1.5c.6 3.7 2.8 5.9 6.5 6.5-3.7.6-5.9 2.8-6.5 6.5-.6-3.7-2.8-5.9-6.5-6.5 3.7-.6 5.9-2.8 6.5-6.5Z"
      fill="#4285f4"
    />
  </svg>
);

type ScriptItem = Omit<RouterRequest, "id" | "status" | "to"> & {
  target: string;
};

const INITIAL_AGENTS: RouterAgent[] = [
  {
    id: "billing",
    name: "Billing",
    model: "Claude Sonnet",
    modelLogo: <ClaudeMark />,
    status: "idle",
    activity: "Waiting for work",
    load: 0.28,
    queue: 1,
  },
  {
    id: "tech",
    name: "Tech support",
    model: "GPT-5",
    modelLogo: <OpenAIMark />,
    status: "idle",
    activity: "Waiting for work",
    load: 0.44,
    queue: 2,
  },
  {
    id: "sales",
    name: "Sales",
    model: "Gemini 2.5 Flash",
    modelLogo: <GeminiMark />,
    status: "idle",
    activity: "Waiting for work",
    load: 0.14,
    queue: 0,
  },
  {
    id: "human",
    name: "On-call lead",
    status: "idle",
    activity: "Waiting for escalations",
    queue: 0,
    human: true,
  },
];

const INITIAL_INCOMING: ScriptItem = {
  title: "Refund for order #4821",
  from: "maria@northwind.io",
  channel: "email",
  preview: "I was charged twice for the same annual renewal.",
  target: "billing",
  confidence: 0.94,
  scores: { billing: 0.94, tech: 0.03, sales: 0.02, human: 0.01 },
  reason: "Duplicate charge and order refund match Billing policy.",
  tags: ["Refund", "Billing"],
};

const INITIAL_ROUTED: RouterRequest[] = [
  {
    id: "req-1",
    title: "Invoice address change",
    from: "Kai · Chat",
    channel: "chat",
    preview: "Update VAT billing address on our Q4 workspace invoice.",
    status: "routed",
    to: "billing",
    confidence: 0.96,
    scores: { billing: 0.96, sales: 0.02, tech: 0.01, human: 0.01 },
    reason: "Routine invoice metadata update handled by Billing.",
    tags: ["Invoice"],
  },
  {
    id: "req-2",
    title: "API returns 502",
    from: "Bolt · Ticket",
    channel: "ticket",
    preview: "Webhook deliveries returning 502 from EU edge gateway.",
    status: "routed",
    to: "tech",
    confidence: 0.88,
    scores: { tech: 0.88, billing: 0.05, sales: 0.04, human: 0.03 },
    reason: "Gateway 502 logs match Tech support incident triage.",
    tags: [{ label: "Outage", color: "var(--destructive)" }, "API"],
  },
];

const QUEUED_SCRIPT: ScriptItem[] = [
  {
    title: "Upgrade to 250 enterprise seats",
    from: "Hannah · Email",
    channel: "email",
    preview: "Looking for volume pricing and annual procurement terms.",
    target: "sales",
    confidence: 0.92,
    scores: { sales: 0.92, billing: 0.05, tech: 0.02, human: 0.01 },
    reason: "Seat expansion and custom quote request for Sales.",
    tags: ["Enterprise", "Quote"],
  },
  {
    title: "Custom EU data residency addendum",
    from: "Sofia · Slack",
    channel: "slack",
    preview: "Legal needs Frankfurt-only subprocessor sign-off before go-live.",
    target: "human",
    confidence: 0.56,
    scores: { human: 0.56, sales: 0.24, tech: 0.12, billing: 0.08 },
    reason: "Contractual legal addendum falls below 0.70 auto-route threshold.",
    tags: ["Legal", "EU"],
  },
  {
    title: "SSO callback mismatch after cert rotation",
    from: "Marcus · Ticket",
    channel: "ticket",
    preview: "SAML assertion failing for workspace admins since 09:40 UTC.",
    target: "tech",
    confidence: 0.91,
    scores: { tech: 0.91, human: 0.05, billing: 0.02, sales: 0.02 },
    reason: "Identity provider certificate issue routed to Tech support.",
    tags: ["SSO", { label: "P1", color: "var(--destructive)" }],
  },
];

function makeInitialRequests(): RouterRequest[] {
  return [
    {
      id: "req-0",
      title: INITIAL_INCOMING.title,
      from: INITIAL_INCOMING.from,
      channel: INITIAL_INCOMING.channel,
      preview: INITIAL_INCOMING.preview,
      status: "new",
      confidence: INITIAL_INCOMING.confidence,
      scores: INITIAL_INCOMING.scores,
      reason: INITIAL_INCOMING.reason,
      tags: INITIAL_INCOMING.tags,
    },
    ...INITIAL_ROUTED,
  ];
}

export default function Example() {
  const [layout, setLayout] = useState<"lanes" | "columns">("lanes");
  const [agents, setAgents] = useState<RouterAgent[]>(INITIAL_AGENTS);
  const [requests, setRequests] = useState<RouterRequest[]>(makeInitialRequests);
  const targetById = useRef<Record<string, string>>({ "req-0": INITIAL_INCOMING.target });
  const seq = useRef(0);
  const timers = useRef<number[]>([]);

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
    return id;
  };

  useEffect(() => {
    schedule(() => {
      setRequests((prev) =>
        prev.map((r) => (r.id === "req-0" && r.status === "new" ? { ...r, status: "routing" } : r)),
      );
    }, 260);
    return () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    };
  }, []);

  const activeReq = requests.find((r) => r.status === "routing" || r.status === "new");

  const dispatchActive = () => {
    if (!activeReq) return;
    const target = targetById.current[activeReq.id] ?? "billing";
    setRequests((prev) =>
      prev.map((r) =>
        r.id === activeReq.id
          ? { ...r, status: target === "human" ? "escalated" : "routed", to: target }
          : r,
      ),
    );
    setAgents((prev) =>
      prev.map((a) =>
        a.id === target
          ? {
              ...a,
              status: a.human ? "waiting" : "idle",
              activity: a.human ? activeReq.title : "Waiting for work",
              load: Math.min(0.95, (a.load ?? 0.2) + 0.14),
              queue: (a.queue ?? 0) + 1,
            }
          : a,
      ),
    );
  };

  const enqueueNext = () => {
    const template = QUEUED_SCRIPT[seq.current % QUEUED_SCRIPT.length];
    const id = `req-live-${++seq.current}`;
    targetById.current[id] = template.target;
    const incoming: RouterRequest = {
      id,
      title: template.title,
      from: template.from,
      channel: template.channel,
      preview: template.preview,
      status: "new",
      confidence: template.confidence,
      scores: template.scores,
      reason: template.reason,
      tags: template.tags,
    };
    setRequests((prev) => [incoming, ...prev]);
    schedule(() => {
      setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: "routing" } : r)));
    }, 280);
  };

  const routeNext = () => {
    if (activeReq) {
      dispatchActive();
      schedule(enqueueNext, 900);
    } else {
      enqueueNext();
    }
  };

  const reset = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    seq.current = 0;
    targetById.current = { "req-0": INITIAL_INCOMING.target };
    setAgents(INITIAL_AGENTS);
    setRequests(makeInitialRequests());
    schedule(() => {
      setRequests((prev) =>
        prev.map((r) => (r.id === "req-0" && r.status === "new" ? { ...r, status: "routing" } : r)),
      );
    }, 260);
  };

  const handleReroute = (request: RouterRequest, agentId: string) => {
    const prevTarget = request.to;
    setRequests((prev) =>
      prev.map((r) =>
        r.id === request.id
          ? {
              ...r,
              to: agentId,
              status: agentId === "human" ? "escalated" : "routed",
            }
          : r,
      ),
    );
    setAgents((prev) =>
      prev.map((a) => {
        if (a.id === agentId) {
          return {
            ...a,
            status: a.human ? "waiting" : "idle",
            queue: (a.queue ?? 0) + 1,
          };
        }
        if (a.id === prevTarget && prevTarget !== agentId) {
          return { ...a, queue: Math.max(0, (a.queue ?? 1) - 1) };
        }
        return a;
      }),
    );
  };

  const routerAgent: RouterAgent = {
    id: "router-hub",
    name: "Router",
    model: "Claude Haiku",
    modelLogo: <ClaudeMark />,
    status: activeReq ? "active" : "idle",
    activity: activeReq ? `Reading "${activeReq.title}"` : "Waiting for requests",
  };

  return (
    <div className="mx-auto grid w-full max-w-[820px] gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          size="sm"
          aria-label="Router layout"
          value={layout}
          onChange={(next) => {
            if (next === "lanes" || next === "columns") setLayout(next);
          }}
          options={[
            { value: "lanes", label: "Lanes" },
            { value: "columns", label: "Columns" },
          ]}
        />
        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" onClick={reset}>
            Reset
          </Button>
          <Button size="sm" variant="secondary" onClick={routeNext}>
            {activeReq ? "Send to agent" : "Route request"}
          </Button>
        </div>
      </div>
      <RequestRouting
        title="Support inbox"
        layout={layout}
        router={routerAgent}
        agents={agents}
        requests={requests}
        onReroute={handleReroute}
      />
    </div>
  );
}
