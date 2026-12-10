import { useState } from "react";
import { StageBar } from "@voidmix/ui/components/stage-bar";

const STAGES = [
  { id: "draft", label: "Draft", meta: "2d" },
  { id: "review", label: "In Review", meta: "6h" },
  { id: "approved", label: "Approved", meta: "Ready" },
  { id: "shipped", label: "Shipped", meta: "Prod" },
];

export default function Example() {
  const [stage, setStage] = useState("review");

  return (
    <div className="mx-auto w-full max-w-[680px] space-y-3">
      <StageBar stages={STAGES} value={stage} onChange={setStage} />
      <p className="m-0 text-xs text-muted-foreground">
        Current stage: <span className="font-mono text-foreground">{stage}</span> (click any stage
        to jump)
      </p>
    </div>
  );
}
