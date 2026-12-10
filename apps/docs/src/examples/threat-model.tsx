import { useState } from "react";
import {
  ThreatModel,
  type ThreatBoundary,
  type ThreatFlow,
  type ThreatNode,
} from "@voidmix/ui/components/threat-model";
import { Button } from "@voidmix/ui/components/button";
import { DemoGlyph } from "./demo-glyph";
const NODES: ThreatNode[] = [
  { id: "customer", name: "Customer", kind: "person", col: 0, row: 0 },
  { id: "support-agent", name: "Support agent", kind: "agent", col: 1, row: 0 },
  { id: "orders", name: "Customers", detail: "Postgres", kind: "store", col: 1, row: 1 },
  {
    id: "model",
    name: "Claude",
    detail: "Model provider",
    kind: "service",
    col: 2,
    row: 0,
    logo: <DemoGlyph name="Claude" />,
  },
  {
    id: "stripe",
    name: "Stripe",
    detail: "Refund API",
    kind: "service",
    col: 2,
    row: 1,
    logo: <DemoGlyph name="Stripe" />,
  },
];

const BOUNDARIES: ThreatBoundary[] = [
  { id: "cloud", label: "Your cloud", nodes: ["support-agent", "orders"] },
  { id: "vendor", label: "External providers", nodes: ["model", "stripe"] },
];

const INITIAL_FLOWS: ThreatFlow[] = [
  {
    id: "chat",
    from: "customer",
    to: "support-agent",
    label: "Chat message",
    data: "pii",
    encrypted: true,
  },
  {
    id: "lookup",
    from: "support-agent",
    to: "orders",
    label: "Order lookup",
    data: "pii",
    encrypted: true,
  },
  {
    id: "prompt",
    from: "support-agent",
    to: "model",
    label: "Prompt + order",
    data: "pii",
    encrypted: true,
    risk: {
      level: "high",
      title: "Customer PII sent to model unredacted",
      fix: "Strip emails, phone numbers, and street addresses before inference",
    },
  },
  {
    id: "refund",
    from: "support-agent",
    to: "stripe",
    label: "POST /refunds",
    data: "secret",
    encrypted: true,
    risk: {
      level: "medium",
      title: "Broad Stripe key allows uncapped refunds",
      fix: "Scope key to $50 max and require human approval above threshold",
    },
  },
];

export default function Example() {
  const [flows, setFlows] = useState<ThreatFlow[]>(INITIAL_FLOWS);

  const handleResolve = (flowId: string) => {
    setFlows((prev) => prev.map((f) => (f.id === flowId ? { ...f, risk: undefined } : f)));
    console.log(`Mitigated risk on ${flowId}`);
  };

  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          Click any red/amber risk chip on a flow to inspect and mark fixed
        </span>
        <Button size="sm" variant="ghost" onClick={() => setFlows(INITIAL_FLOWS)}>
          Reset risks
        </Button>
      </div>
      <ThreatModel
        name="Support agent"
        nodes={NODES}
        boundaries={BOUNDARIES}
        flows={flows}
        trace={["chat", "lookup", "prompt", "refund"]}
        onResolve={handleResolve}
      />
    </div>
  );
}
