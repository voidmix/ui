import { useState } from "react";
import { Rating } from "@voidmix/ui/components/rating";

export default function Example() {
  const [score, setScore] = useState<number | null>(4);
  return (
    <div className="mx-auto grid w-full max-w-[400px] gap-4 text-[13px]">
      <div className="grid gap-2 rounded-xl border border-border/70 bg-card p-4">
        <div className="flex items-center gap-2 font-medium">
          Research agent <span className="text-xs font-normal text-muted-foreground">2m</span>
        </div>
        <p>
          Three competitors raised prices this quarter. Two also switched to annual billing for new
          teams.
        </p>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          Was this helpful?
          <Rating variant="thumbs" aria-label="Was this helpful?" allowClear />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        Rate this run
        <Rating value={score} onValueChange={setScore} aria-label="Rate this run" allowClear />
        <span role="status" className="text-muted-foreground">
          {score ? ["Poor", "Fair", "Good", "Great", "Excellent"][score - 1] : ""}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Rating readOnly size="sm" value={4.5} aria-label="Average rating" />
        4.5 · 2,184 runs rated
      </div>
    </div>
  );
}
