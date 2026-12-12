import { useEffect, useRef, useState } from "react";
import { QuickChat } from "@voidmix/ui/components/quick-chat";
import { Button } from "@voidmix/ui/components/button";
import { ApprovalCard } from "@voidmix/ui/components/approval-card";
import { RunOperationsPanel, type MissionAgent } from "@voidmix/ui/blocks/run-operations-panel";
import type { AgentDecision, AgentStatus } from "@voidmix/ui/lib/agent-run";
import { VoidmixProvider } from "@voidmix/ui/ui/voidmix-provider";

export type Command =
  | { action: "send"; id: string; task: string }
  | { action: AgentDecision; id: string; requestId: string };
export type Snapshot = {
  revision: number;
  requests: {
    id: string;
    requestId: string;
    task: string;
    name: string;
    status: AgentStatus;
    started: number;
    updated: number;
    ask?: string;
    error?: string;
  }[];
};
export type Workflow = (command?: Command) => Promise<{ snapshot: Snapshot; conflict: boolean }>;

export function Workspace({
  workflow,
  contextLabel,
}: {
  workflow: Workflow;
  contextLabel?: string;
}) {
  const [opened] = useState(Date.now);
  const [clock, setClock] = useState(opened);
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [notice, setNotice] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const pendingSend = useRef<Extract<Command, { action: "send" }> | null>(null);
  const inFlight = useRef(new Set<string>());

  function apply(next: Snapshot) {
    // A slow refresh must never undo a newer response, even across different tasks.
    setSnapshot((current) => (!current || next.revision > current.revision ? next : current));
  }
  async function refresh() {
    setRefreshing(true);
    setNotice("");
    try {
      apply((await workflow()).snapshot);
    } catch {
      setNotice("Could not refresh tasks. Try refreshing again.");
    } finally {
      setRefreshing(false);
    }
  }
  useEffect(() => {
    void refresh();
  }, [workflow]);

  async function send(task: string) {
    if (pendingSend.current?.task !== task)
      pendingSend.current = { action: "send", id: crypto.randomUUID(), task };
    const result = await workflow(pendingSend.current);
    apply(result.snapshot);
    pendingSend.current = null;
    if (result.conflict) throw new Error("Task ID already used");
    setNotice("");
  }
  async function decide(agent: MissionAgent, action: AgentDecision) {
    const { id, requestId } = agent;
    if (!requestId || inFlight.current.has(requestId)) throw Error("Request unavailable");
    inFlight.current.add(requestId);
    try {
      const result = await workflow({ id, requestId, action });
      apply(result.snapshot);
      setNotice(result.conflict ? "This request changed. Showing the latest decision." : "");
      if (result.conflict) throw new Error("Outdated decision");
    } finally {
      inFlight.current.delete(requestId);
    }
  }
  const requests = snapshot?.requests ?? [];
  const active = requests.length > 0;
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setClock(Date.now()), 10000);
    return () => window.clearInterval(timer);
  }, [active]);
  const since = Math.min(opened, requests.at(-1)?.started ?? opened);
  const now = requests.reduce((time, item) => Math.max(time, item.updated), clock);
  const messages = requests
    .slice()
    .reverse()
    .map(({ id, task }) => ({
      id,
      role: "user" as const,
      content: task,
    }));
  return (
    <VoidmixProvider locale="en-US" timeZone="UTC">
      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-6 p-4 text-foreground sm:p-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold">Agent workspace</h1>
          <Button variant="secondary" onClick={refresh} disabled={refreshing}>
            {refreshing ? "Refreshing…" : "Refresh tasks"}
          </Button>
        </header>
        {notice && <p role="status">{notice}</p>}
        {snapshot && (
          <>
            <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <section>
                <h2 className="mb-3 font-medium">Chat</h2>
                <QuickChat
                  className="max-w-none wrap-anywhere shadow-xs"
                  assistantName="Reviewer"
                  contextLabel={contextLabel}
                  messages={messages}
                  onSend={send}
                  placeholder="Request a task"
                  suggestions={["Prepare the weekly report"]}
                />
              </section>
              <section className="grid min-w-0 grid-cols-1 gap-3">
                <h2 className="font-medium">Approvals</h2>
                {requests.every((item) => item.status !== "waiting") && (
                  <div className="rounded-panel border border-dashed border-border p-6 text-sm">
                    <p className="font-medium">No pending approvals</p>
                    <p className="mt-1 text-muted-foreground">
                      {requests.length
                        ? "Track reviewed tasks in the dashboard."
                        : "Send a task in Chat to review it here."}
                    </p>
                  </div>
                )}
                {requests
                  .filter((item) => item.status === "waiting")
                  .map((item) => (
                    <ApprovalCard
                      key={item.requestId}
                      title={item.task}
                      description={item.ask}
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
              events={requests
                .filter((item) => item.status !== "running")
                .map((item) => ({
                  id: item.requestId,
                  agent: item.id,
                  at: item.updated,
                  title: item.task,
                  kind:
                    item.status === "waiting"
                      ? "needs"
                      : item.status === "failed"
                        ? "failed"
                        : "done",
                }))}
              since={since}
              now={now}
              title="Dashboard"
              onApprove={(a) => decide(a, "approve")}
              onReject={(a) => decide(a, "reject")}
              onRetry={(a) => decide(a, "retry")}
              onDismiss={(a) => decide(a, "dismiss")}
            />
          </>
        )}
      </main>
    </VoidmixProvider>
  );
}
