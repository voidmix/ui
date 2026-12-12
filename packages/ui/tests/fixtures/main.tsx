import "./font.css";
import { TanStackFixture } from "./tanstack";
import { Foundations } from "./foundations";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Button } from "../../src/components/button";
import { ApprovalCard } from "../../src/components/approval-card";
import { QuickChat } from "../../src/components/quick-chat";
import { ApiKeyManager } from "../../src/blocks/api-key-manager";
import { RunOperationsPanel, type MissionStatus } from "../../src/blocks/run-operations-panel";
import { ToolCallNetwork, type NetworkCall } from "../../src/components/tool-call-network";
import { VoidmixProvider } from "../../src/ui/voidmix-provider";
import { Sparkline } from "../../../charts/src/components/sparkline";
import "./fixture.css";

const query = new URLSearchParams(location.search);
const calls: NetworkCall[] = Array.from({ length: 10000 }, (_, i) => ({
  id: String(i),
  start: i * 10,
  end: i * 10 + 8,
  name: "Call " + i,
  agent: "worker",
  kind: "tool",
  status: "done",
}));
function Fixture() {
  const [status, setStatus] = useState<MissionStatus>("waiting");
  const [count, setCount] = useState(0);
  const [version, setVersion] = useState(0);
  const fail = () => Promise.reject(new Error("offline"));
  const [pending, setPending] = useState<(() => void)[]>([]);
  if (query.has("history")) {
    return (
      <>
        <button onClick={() => setCount((n) => n + 1)}>Append</button>
        <QuickChat
          messages={Array.from({ length: 16 + count }, (_, i) => ({
            id: String(i),
            role: "assistant",
            content: "Message " + i + "\n" + "x".repeat(90),
          }))}
        />
      </>
    );
  }
  function approve() {
    setCount((n) => n + 1);
    return new Promise<void>((resolve) => setPending((p) => [...p, resolve]));
  }
  return (
    <>
      <h1>Agent controls</h1>
      <h2>Review requests</h2>
      <div
        id="sample"
        style={{ padding: 16, background: "var(--background)", width: "100%", maxWidth: 520 }}
      >
        <ApprovalCard shortcuts={false} title="Publish report" allowAlways={false} onDeny={fail} />
        <div style={{ marginTop: 16, display: "flex", gap: 8 }}>
          <Button>Continue</Button>
          <Button variant="secondary">Back</Button>
          <Button variant="destructive">Remove</Button>
        </div>
      </div>
      <VoidmixProvider locale="zh-CN">
        <QuickChat onSend={fail} />
      </VoidmixProvider>
      {!query.has("sample") && (
        <>
          <button onClick={() => setStatus("running")}>Resume</button>
          <button onClick={() => setStatus("waiting")}>Request</button>
          <button onClick={() => setVersion((n) => n + 1)}>Replace</button>
          <button
            onClick={() => {
              pending[0]?.();
              setPending((p) => p.slice(1));
            }}
          >
            Finish
          </button>
          <output id="count">{count}</output>
          <RunOperationsPanel
            since={0}
            agents={[
              {
                id: "agent",
                requestId: String(version),
                name: "Worker",
                task: "Check",
                ask: "Proceed?",
                status,
              },
            ]}
            onApprove={approve}
            onReject={fail}
          />
          <ApiKeyManager initialKeys={[]} createKey={fail} />
          <div id="chart" style={{ width: "80%" }}>
            <Sparkline data={[1, 5, 2, 8, 4]} />
          </div>
        </>
      )}
    </>
  );
}
document.documentElement.dataset.theme = query.get("theme") ?? "light";
document.documentElement.dataset.palette = query.get("palette") ?? "default";
createRoot(document.getElementById("root")!).render(
  query.has("tanstack") ? (
    <TanStackFixture />
  ) : query.has("foundations") ? (
    <Foundations />
  ) : query.has("timeline") ? (
    <ToolCallNetwork calls={calls} rows={8} />
  ) : (
    <Fixture />
  ),
);
