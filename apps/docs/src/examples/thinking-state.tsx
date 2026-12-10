import { ThinkingState, type ThinkingStep } from "@voidmix/ui/components/thinking-state";
import { DemoGlyph } from "./demo-glyph";
const STEPS: ThinkingStep[] = [
  {
    kind: "search",
    label: "Searched 7 sources",
    activeLabel: "Searching",
    sources: [
      { label: "Slack – #team-offsite", icon: <DemoGlyph name="Slack" /> },
      { label: "X – @lisbonguide", icon: <DemoGlyph name="Chrome" /> },
      { label: "Notion – Offsite plan", icon: <DemoGlyph name="Notion" /> },
      { label: "Wikipedia – Lisbon", icon: <DemoGlyph name="Search" /> },
    ],
    moreSources: [
      { label: "Gmail – Venue quotes", icon: <DemoGlyph name="Gmail" /> },
      { label: "Calendar – Oct dates", icon: <DemoGlyph name="Calendar" /> },
      { label: "Linear – Offsite checklist", icon: <DemoGlyph name="Linear" /> },
    ],
  },
  { kind: "step", label: "Checking hotel availability for 18 people in Chiado and Alfama" },
  { kind: "step", label: "Comparing flight arrival windows from SF, NYC, and London" },
  { kind: "step", label: "Drafting a 3-day agenda with dinner spots and budget split" },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[440px]">
      <ThinkingState
        steps={STEPS}
        doneLabel="Finished thinking"
        stepMs={1250}
        loop
        onDone={(seconds) => console.log(`Finished thinking in ${seconds}s`)}
      />
    </div>
  );
}
