import {
  DecisionPipeline,
  type PipeRun,
  type PipeStep,
} from "@voidmix/ui/components/decision-pipeline";
import { DemoGlyph } from "./demo-glyph";
const STEPS: PipeStep[] = [
  { id: "extract", label: "Extract", kind: "extract", ask: "Amount and plan" },
  { id: "check", label: "Check", kind: "check", ask: "Charged twice?" },
  { id: "infer", label: "Infer", kind: "infer", ask: "In refund policy?" },
  { id: "route", label: "Route", kind: "route", ask: "Where to send it?" },
];

const RUNS: PipeRun[] = [
  {
    id: "r1",
    source: { name: "Intercom", logo: <DemoGlyph name="Intercom" /> },
    title: "Charged twice for my plan",
    text: "Hi, I see two charges of $38 on my card from this morning.",
    results: {
      extract: { value: "$38 · Pro", wire: "amount: 38", ms: 420, cost: 0.0002 },
      check: { value: "true", score: 0.97, wire: "duplicate: true", ms: 310, cost: 0.0001 },
      infer: { value: "true", score: 0.94, wire: "eligible", ms: 380, cost: 0.0002 },
      route: { value: "refund", score: 0.96, wire: '"refund"', ms: 290, cost: 0.0001 },
    },
    action: {
      label: "Refund $38",
      via: "Stripe",
      logo: <DemoGlyph name="Stripe" />,
      status: "Refunded",
    },
  },
  {
    id: "r2",
    source: { name: "Gmail", logo: <DemoGlyph name="Gmail" /> },
    title: "Cancel annual enterprise contract",
    text: "We are consolidating vendors and need to cancel 45 seats mid-term.",
    results: {
      extract: { value: "$16,200 · Enterprise", wire: "amount: 16200", ms: 460, cost: 0.0003 },
      check: {
        ask: "Active annual lock-in?",
        value: "true",
        score: 0.99,
        wire: "locked: 7mo",
        ms: 280,
        cost: 0.0001,
      },
      infer: {
        ask: "Auto-refundable?",
        value: "false",
        score: 0.91,
        wire: "needs_review",
        ms: 410,
        cost: 0.0002,
      },
      route: { value: "account-owner", score: 0.95, wire: '"maya"', ms: 260, cost: 0.0001 },
    },
    action: {
      label: "Assign to Maya",
      via: "Account team",
      status: "Escalated",
      person: true,
    },
  },
  {
    id: "r3",
    source: { name: "Slack", logo: <DemoGlyph name="Slack" /> },
    title: "Add VAT ID to October invoice",
    text: "Could you add DE318492014 to invoice #9012 and resend the PDF?",
    results: {
      extract: {
        ask: "VAT ID and invoice",
        value: "DE318492014 · #9012",
        wire: "vat: DE318…",
        ms: 350,
        cost: 0.0002,
      },
      check: {
        ask: "Valid EU VAT format?",
        value: "true",
        score: 0.99,
        wire: "valid: true",
        ms: 210,
        cost: 0.0001,
      },
      infer: {
        ask: "Allowed self-edit?",
        value: "true",
        score: 0.96,
        wire: "auto_ok",
        ms: 300,
        cost: 0.0001,
      },
      route: { value: "update-invoice", score: 0.98, wire: '"stripe"', ms: 240, cost: 0.0001 },
    },
    action: {
      label: "Update invoice #9012",
      via: "Stripe",
      logo: <DemoGlyph name="Stripe" />,
      status: "Sent PDF",
    },
  },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[700px]">
      <DecisionPipeline steps={STEPS} runs={RUNS} />
    </div>
  );
}
