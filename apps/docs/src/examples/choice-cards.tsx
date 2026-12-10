import { useState } from "react";
import { ChoiceCards } from "@voidmix/ui/components/choice-cards";

export default function Example() {
  const [mode, setMode] = useState<string[]>(["review"]);

  return (
    <div className="mx-auto w-full max-w-[640px] space-y-3">
      <ChoiceCards
        aria-label="Autonomy policy"
        columns={2}
        value={mode}
        onChange={setMode}
        options={[
          {
            value: "review",
            title: "Human-in-the-loop",
            badge: "Recommended",
            description: "Agent prepares diffs and waits for approval before mutating production.",
          },
          {
            value: "autonomous",
            title: "Autonomous",
            description: "Execute verified low-risk runs immediately and stream audit logs.",
          },
          {
            value: "observe",
            title: "Read-only observer",
            description: "Analyze incidents and draft summaries without write permissions.",
          },
          {
            value: "scheduled",
            title: "Scheduled batches",
            description: "Queue approved changes and deploy once per maintenance window.",
          },
        ]}
      />
    </div>
  );
}
