import { useState } from "react";
import {
  AgentOwnershipChart,
  type OrgEscalation,
  type OrgNode,
} from "@voidmix/ui/components/agent-ownership-chart";
import { Button } from "@voidmix/ui/components/button";
import { DemoGlyph } from "./demo-glyph";
const INITIAL_NODES: OrgNode[] = [
  {
    id: "lena",
    kind: "person",
    name: "Lena Hoffmann",
    role: "Head of Operations",
  },
  {
    id: "noah",
    kind: "person",
    name: "Noah Bennett",
    role: "Support lead",
    parent: "lena",
  },
  {
    id: "claire",
    kind: "person",
    name: "Claire Park",
    role: "Platform lead",
    parent: "lena",
  },
  {
    id: "triage",
    kind: "agent",
    name: "Triage",
    model: "Claude Haiku 4.5",
    logo: <DemoGlyph name="Claude" />,
    status: "working",
    task: "Routing 14 overnight tickets",
    parent: "noah",
    tools: [
      { name: "Intercom", logo: <DemoGlyph name="Intercom" /> },
      { name: "Linear", logo: <DemoGlyph name="Linear" /> },
      { name: "Slack", logo: <DemoGlyph name="Slack" /> },
    ],
  },
  {
    id: "refunds",
    kind: "agent",
    name: "Refunds",
    model: "Claude Sonnet 4.5",
    logo: <DemoGlyph name="Claude" />,
    status: "waiting",
    task: "Holding $620 duplicate charge refund",
    parent: "noah",
    tools: [{ name: "Stripe", logo: <DemoGlyph name="Stripe" /> }],
  },
  {
    id: "deployer",
    kind: "agent",
    name: "Release bot",
    model: "GPT-5",
    logo: <DemoGlyph name="OpenAI" />,
    status: "working",
    task: "Running eu-west canary checks",
    parent: "claire",
    tools: [
      { name: "GitHub", logo: <DemoGlyph name="GitHub" /> },
      { name: "Vercel", logo: <DemoGlyph name="Vercel" /> },
      { name: "Terminal", logo: <DemoGlyph name="Terminal" /> },
    ],
  },
];

const INITIAL_ESCALATIONS: OrgEscalation[] = [
  {
    id: "esc-1",
    from: "refunds",
    to: "noah",
    label: "Refund $620 exceeds €500 limit – approve?",
  },
];

const EXTRA_ESCALATIONS: OrgEscalation[] = [
  {
    id: "esc-2",
    from: "deployer",
    to: "claire",
    label: "Promote v2.4.1 canary to 100% EU traffic?",
  },
  {
    id: "esc-3",
    from: "triage",
    to: "lena",
    label: "Enterprise DPA addendum needs ops sign-off",
  },
];

export default function Example() {
  const [nodes, setNodes] = useState<OrgNode[]>(INITIAL_NODES);
  const [escalations, setEscalations] = useState<OrgEscalation[]>(INITIAL_ESCALATIONS);
  const [extraIdx, setExtraIdx] = useState(0);

  const resolveEscalation = (esc: OrgEscalation, verb: string) => {
    setEscalations((prev) => prev.filter((e) => e.id !== esc.id));
    setNodes((prev) =>
      prev.map((n) =>
        n.id === esc.from ? { ...n, status: "working", task: `${verb} · resuming` } : n,
      ),
    );
    console.log(`${verb}: ${esc.label ?? esc.id}`);
  };

  const triggerEscalation = () => {
    const next = EXTRA_ESCALATIONS[extraIdx % EXTRA_ESCALATIONS.length];
    const id = `${next.id}-${extraIdx + 1}`;
    setExtraIdx((i) => i + 1);
    setEscalations((prev) => [...prev, { ...next, id }]);
    setNodes((prev) =>
      prev.map((n) => (n.id === next.from ? { ...n, status: "waiting", task: next.label } : n)),
    );
  };

  const reset = () => {
    setNodes(INITIAL_NODES);
    setEscalations(INITIAL_ESCALATIONS);
    setExtraIdx(0);
  };

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          Click any person card with a badge to approve or reply to escalations
        </span>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={triggerEscalation}>
            Trigger escalation
          </Button>
          <Button size="sm" variant="ghost" onClick={reset}>
            Reset
          </Button>
        </div>
      </div>
      <AgentOwnershipChart
        title="Operations"
        nodes={nodes}
        escalations={escalations}
        onApprove={(esc: OrgEscalation) => resolveEscalation(esc, "Approved")}
        onReply={(esc: OrgEscalation) => resolveEscalation(esc, "Replied")}
      />
    </div>
  );
}
