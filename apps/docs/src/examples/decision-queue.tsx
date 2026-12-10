import { useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { DecisionQueue, type Decision } from "@voidmix/ui/components/decision-queue";

const DECISIONS: Decision[] = [
  {
    id: "sound",
    title: "Keep the original projector noise?",
    detail:
      "The hiss is audible in the first 14 seconds. Dialogue stays intelligible in both mixes.",
    primary: "Keep original mix",
    secondary: "Use cleaned mix",
  },
  {
    id: "screening",
    title: "Run captions above the frame?",
    detail: "At 04:22 the lower captions overlap a handwritten date on the film.",
    primary: "Move captions up",
    secondary: "Keep lower placement",
  },
  {
    id: "hold",
    title: "Hold Station Voices for a signed release?",
    detail: "The projection team can still rehearse the other two reels from the set.",
    primary: "Confirm hold",
    secondary: "Ask Rights to check",
    collapsed: true,
  },
];

export default function Example() {
  const [revision, setRevision] = useState(0);
  const [latest, setLatest] = useState("");

  return (
    <div className="mx-auto grid w-full max-w-[440px] gap-3">
      <DecisionQueue
        key={revision}
        decisions={DECISIONS}
        onDecide={(decision, choice) =>
          setLatest(choice === "primary" ? decision.primary : decision.secondary)
        }
      />
      <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="text-xs text-muted-foreground">
          {latest && `Recorded for rehearsal: ${latest}`}
        </p>
        <Button
          size="sm"
          variant="ghost"
          disabled={!latest}
          onClick={() => {
            setLatest("");
            setRevision((value) => value + 1);
          }}
        >
          Reset
        </Button>
      </div>
    </div>
  );
}
