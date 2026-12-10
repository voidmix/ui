import {
  HandoffSequence,
  type RelayAgent,
  type RelayEvent,
} from "@voidmix/ui/components/handoff-sequence";
import { DemoGlyph } from "./demo-glyph";
const agents: RelayAgent[] = [
  {
    id: "triage",
    name: "Triage",
    role: "Router",
    model: "Haiku 4.5",
    doing: "classifying 48 tickets",
  },
  {
    id: "researcher",
    name: "Researcher",
    role: "Analyst",
    model: "Sonnet 4.5",
    doing: "correlating churn quotes",
  },
  {
    id: "writer",
    name: "Writer",
    role: "Author",
    model: "Opus 4.5",
    doing: "drafting Q2 churn brief",
  },
  { id: "reviewer", name: "Reviewer", role: "QA", model: "GPT-5", doing: "verifying citations" },
];

const events: RelayEvent[] = [
  {
    at: 0,
    agent: "triage",
    text: "Pulled Q2 enterprise cancellation tickets",
    logo: <DemoGlyph name="Intercom" />,
    logoFill: true,
    cost: 0.012,
  },
  {
    at: 1800,
    agent: "triage",
    to: "researcher",
    text: "clustered into 6 churn themes",
    note: "48 threads",
    cost: 0.018,
  },
  {
    at: 3800,
    agent: "researcher",
    text: "Joined Stripe MRR impact per cohort",
    logo: <DemoGlyph name="Stripe" />,
    cost: 0.044,
  },
  {
    at: 5200,
    agent: "researcher",
    to: "writer",
    text: "6 verified drivers attached",
    note: "$18.4K MRR",
    cost: 0.021,
  },
  {
    at: 7400,
    agent: "writer",
    text: "Drafted executive summary & action plan",
    logo: <DemoGlyph name="Linear" />,
    cost: 0.068,
  },
  { at: 8400, agent: "writer", to: "reviewer", text: "ready for citation check", cost: 0.015 },
  {
    at: 10200,
    agent: "reviewer",
    text: "Approved",
    note: "all 6 drivers & figures verified",
    end: "approved",
    cost: 0.029,
  },
];

export default function Example() {
  return (
    <HandoffSequence
      title="Churn brief"
      task="Summarize churn drivers from Q2 tickets"
      agents={agents}
      events={events}
    />
  );
}
