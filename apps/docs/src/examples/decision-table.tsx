import { useState } from "react";
import {
  DecisionTable,
  type DecisionInput,
  type DecisionOutput,
  type DecisionRequest,
  type DecisionRule,
} from "@voidmix/ui/components/decision-table";
import { DemoGlyph } from "./demo-glyph";

const INPUTS: DecisionInput[] = [
  { id: "rights", label: "Rights", type: "string" },
  { id: "track", label: "Caption track", type: "string" },
  {
    id: "drift",
    label: "Cue drift",
    type: "number",
    format: (value) => (value == null ? "—" : `${value} ms`),
  },
  { id: "venue", label: "Venue", type: "string" },
];

const OUTPUTS: DecisionOutput[] = [
  { id: "decision", label: "Decision" },
  { id: "next", label: "Next step" },
];

const RULES: DecisionRule[] = [
  {
    id: "rights-hold",
    when: { rights: '"Unsigned", "Expired"' },
    then: {
      decision: { text: "Hold", tone: "bad" },
      next: { text: "Rights desk", logo: <DemoGlyph name="Key" /> },
    },
    note: "A contributor release is required.",
  },
  {
    id: "missing-track",
    when: { track: '"Missing"' },
    then: { decision: { text: "Rework", tone: "warn" }, next: "Create captions" },
  },
  {
    id: "resync",
    when: { drift: "> 120" },
    then: { decision: { text: "Rework", tone: "warn" }, next: "Align cues" },
    note: "Over the sync tolerance.",
  },
  {
    id: "in-house",
    when: { rights: '"Internal"', drift: "[0..120]", venue: '"Lab"' },
    then: { decision: { text: "Rehearse", tone: "info" }, next: "Book lab" },
  },
  {
    id: "screening",
    when: {
      rights: '"Cleared"',
      track: '"Verified"',
      drift: "[0..120]",
      venue: '"Theater", "Lab"',
    },
    then: { decision: { text: "Stage", tone: "ok" }, next: "Add to program" },
  },
  {
    id: "manual",
    when: {},
    then: { decision: { text: "Review", tone: "warn" }, next: "Ask projection" },
  },
];

const REQUESTS: DecisionRequest[] = [
  {
    id: "NR-021",
    name: "The Night Tram",
    detail: "Source scan · 05:12",
    source: { name: "Caption bench", logo: <DemoGlyph name="Terminal" /> },
    values: { rights: "Cleared", track: "Verified", drift: 36, venue: "Theater" },
  },
  {
    id: "NR-033",
    name: "Station Voices",
    detail: "Interview · 01:18",
    source: { name: "Rights ledger", logo: <DemoGlyph name="Key" /> },
    values: { rights: "Unsigned", track: "Verified", drift: 18, venue: "Theater" },
  },
  {
    id: "NR-042",
    name: "Streetlight Study",
    detail: "Proxy scan · 04:40",
    source: { name: "Caption bench", logo: <DemoGlyph name="Terminal" /> },
    values: { rights: "Cleared", track: "Draft", drift: 212, venue: "Theater" },
  },
  {
    id: "NR-061",
    name: "Projection Notes",
    detail: "Reference tape · 02:09",
    source: { name: "Frame vault", logo: <DemoGlyph name="Folder" /> },
    values: { rights: "Internal", track: "Draft", drift: 80, venue: "Lab" },
  },
  {
    id: "NR-056",
    name: "Blue Hour Signal",
    detail: "Intake scan · 03:36",
    source: { name: "Frame vault", logo: <DemoGlyph name="Folder" /> },
    values: { rights: "Cleared", track: "Missing", drift: null, venue: "Lab" },
  },
];

export default function Example() {
  const [activeId, setActiveId] = useState(REQUESTS[0].id);
  const request = REQUESTS.find((r) => r.id === activeId) ?? REQUESTS[0];

  return (
    <div className="mx-auto w-full max-w-[700px]">
      <DecisionTable
        name="Reel clearance"
        version="v2"
        hitPolicy="F"
        agent={{ id: "projection-review", name: "Projection review" }}
        inputs={INPUTS}
        outputs={OUTPUTS}
        rules={RULES}
        request={request}
        history={REQUESTS}
        onPick={setActiveId}
      />
    </div>
  );
}
