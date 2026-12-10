import { useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { StaggeredText } from "@voidmix/ui/motion/staggered-text";
export default function Example() {
  const [run, setRun] = useState(0);

  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-col items-center gap-5 py-6 text-center">
      <StaggeredText
        key={run}
        className="text-3xl font-semibold tracking-tight text-foreground"
        text="Calm interfaces for autonomous agents"
      />
      <Button size="sm" variant="secondary" onClick={() => setRun((r) => r + 1)}>
        Replay reveal
      </Button>
    </div>
  );
}
