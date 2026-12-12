import { useRef, useState } from "react";
import { QuickChat, type QuickChatMessage } from "@voidmix/ui/components/quick-chat";
import { ApprovalCard } from "@voidmix/ui/components/approval-card";
import { RunOperationsPanel, type MissionAgent } from "@voidmix/ui/blocks/run-operations-panel";
import { decisionStatus, type AgentDecision } from "@voidmix/ui/lib/agent-run";
import { VoidmixProvider } from "@voidmix/ui/ui/voidmix-provider";

type Request = MissionAgent & { requestId: string };
export type Submit = (request: Request, action: AgentDecision | "send") => Promise<void>;
export function Workspace({ submit }: { submit: Submit }) {
  const [since] = useState(Date.now);
  const [messages, setMessages] = useState<QuickChatMessage[]>([]);
  const [requests, setRequests] = useState<Request[]>([]);
  const inFlight = useRef(new Set<string>());
  async function send(task: string) {
    const id = crypto.randomUUID();
    const request: Request = {
      id,
      requestId: id,
      task,
      status: "waiting",
      name: "Reviewer",
      ask: "Allow this task?",
      started: Date.now(),
    };
    await submit(request, "send");
    setMessages((prev) => [...prev, { id, role: "user", content: task }]);
    setRequests((prev) => [request, ...prev]);
  }
  async function decide(agent: MissionAgent, action: AgentDecision) {
    const request = requests.find((item) => item.requestId === agent.requestId);
    if (!request || inFlight.current.has(request.requestId)) throw Error("Request unavailable");
    inFlight.current.add(request.requestId);
    try {
      await submit(request, action);
      setRequests((previous) =>
        previous.map((item) =>
          item.requestId === request.requestId ? { ...item, status: decisionStatus[action] } : item,
        ),
      );
    } finally {
      inFlight.current.delete(request.requestId);
    }
  }
  return (
    <VoidmixProvider locale="en-US" timeZone="UTC">
      <main className="mx-auto grid max-w-6xl gap-8 p-6 text-foreground">
        <h1 className="text-2xl font-semibold">Agent workspace</h1>
        <div className="grid items-start gap-6 md:grid-cols-2">
          <section>
            <h2 className="mb-3 font-medium">Chat</h2>
            <QuickChat
              messages={messages}
              onSend={send}
              placeholder="Request a task"
              suggestions={["Prepare the weekly report"]}
            />
          </section>
          <section className="grid gap-3">
            <h2 className="font-medium">Approvals</h2>
            {requests.every((item) => item.status !== "waiting") && <p>No pending approvals</p>}
            {requests
              .filter((item) => item.status === "waiting")
              .map((item) => (
                <ApprovalCard
                  key={item.requestId}
                  title={item.task}
                  allowAlways={false}
                  status="pending"
                  onApprove={() => decide(item, "approve")}
                  onDeny={() => decide(item, "reject")}
                />
              ))}
          </section>
        </div>
        <RunOperationsPanel
          agents={requests}
          since={since}
          title="Dashboard"
          onApprove={(a) => decide(a, "approve")}
          onReject={(a) => decide(a, "reject")}
          onRetry={(a) => decide(a, "retry")}
          onDismiss={(a) => decide(a, "dismiss")}
        />
      </main>
    </VoidmixProvider>
  );
}
