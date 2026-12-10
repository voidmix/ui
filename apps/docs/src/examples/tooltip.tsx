import { Tooltip } from "@voidmix/ui/components/tooltip";
import { Button } from "@voidmix/ui/components/button";
import { useState } from "react";

const title = "Summarise support tickets and draft responses for the billing team";
export default function Example() {
  const [expanded, setExpanded] = useState(false);
  const [archived, setArchived] = useState(false);
  return (
    <div className="mx-auto grid w-full max-w-[420px] gap-3 rounded-xl border border-border/70 bg-card p-4 text-[13px]">
      <Tooltip content={title} align="start">
        <button
          type="button"
          aria-expanded={expanded}
          className={`min-w-0 text-start font-medium ${expanded ? "" : "truncate"}`}
          onClick={() => setExpanded(!expanded)}
        >
          {title}
        </button>
      </Tooltip>
      <p className="text-muted-foreground">
        Reviewed 14 support tickets. Three mention an export timeout. Draft replies are ready.
      </p>
      <div className="flex items-center justify-between gap-2">
        <span role="status" className="text-xs text-muted-foreground">
          {archived ? "Archived" : "Finished · 48s"}
        </span>
        <Tooltip
          side="bottom"
          content={
            archived ? "Return this report to recent runs" : "Move this report out of recent runs"
          }
        >
          <Button size="sm" variant="secondary" onClick={() => setArchived(!archived)}>
            {archived ? "Restore report" : "Archive report"}
          </Button>
        </Tooltip>
      </div>
    </div>
  );
}
