import {
  DecisionLoop,
  type LoopAction,
  type LoopEvent,
  type LoopRule,
} from "@voidmix/ui/components/decision-loop";
import { DemoGlyph } from "./demo-glyph";
const events: LoopEvent[] = [
  {
    id: "e1",
    source: { name: "Intercom", logo: <DemoGlyph name="Intercom" /> },
    title: "Charged twice for my plan",
    text: "I see two charges of $38 from this morning. Can you refund one?",
    fields: [
      { label: "Amount", value: "$38" },
      { label: "Plan", value: "Pro" },
    ],
    decision: { choice: "refund", scores: { refund: 0.94, reply: 0.04, bug: 0.02 } },
    outcome: "right",
  },
  {
    id: "e2",
    source: { name: "Gmail", logo: <DemoGlyph name="Gmail" /> },
    title: "Refund annual enterprise seats",
    text: "Finance upgraded 20 seats by mistake ($140). Please reverse the invoice.",
    fields: [
      { label: "Amount", value: "$140" },
      { label: "Plan", value: "Enterprise" },
    ],
    decision: { choice: "refund", scores: { refund: 0.91, reply: 0.06, bug: 0.03 } },
    outcome: "right",
  },
  {
    id: "e3",
    source: { name: "Intercom", logo: <DemoGlyph name="Intercom" /> },
    title: "Webhook retries returning 502",
    text: "Our EU endpoint keeps getting 502 after rotating the signing secret.",
    fields: [
      { label: "Region", value: "eu-west" },
      { label: "Plan", value: "Scale" },
    ],
    decision: { choice: "bug", scores: { bug: 0.89, reply: 0.09, refund: 0.02 } },
    outcome: "right",
  },
  {
    id: "e4",
    source: { name: "Slack", logo: <DemoGlyph name="Slack" /> },
    title: "Custom VAT wording on invoice PDF",
    text: "Can you add our German VAT ID and custom PO reference before Friday?",
    fields: [
      { label: "Amount", value: "$0" },
      { label: "Plan", value: "Enterprise" },
    ],
    decision: { choice: "reply", scores: { reply: 0.72, refund: 0.16, bug: 0.12 } },
    outcome: "right",
  },
];

const actions: LoopAction[] = [
  { id: "refund", label: "Refund", via: "Stripe", logo: <DemoGlyph name="Stripe" />, count: 41 },
  {
    id: "reply",
    label: "Reply",
    via: "Help center",
    logo: <DemoGlyph name="Folder" />,
    count: 128,
  },
  { id: "bug", label: "Bug report", via: "Linear", logo: <DemoGlyph name="Linear" />, count: 17 },
];

const rules: LoopRule[] = [
  {
    id: "amount",
    code: "amount <= 50",
    why: "Refunds over $50 go to a person",
    test: (event) => {
      const field = event.fields?.find(({ label }) => label === "Amount");
      return field == null || Number(String(field.value).replace(/[^0-9.]/g, "")) <= 50;
    },
  },
];

export default function Example() {
  return (
    <DecisionLoop
      events={events}
      actions={actions}
      rules={rules}
      model={{ id: "triage", name: "Ticket triage", subtitle: "Claude Haiku 4.5" }}
      review={{ label: "Human review", via: "Support team" }}
      defaultThreshold={0.85}
    />
  );
}
