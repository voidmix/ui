import { useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { AutoHeight } from "@voidmix/ui/motion/auto-height";
import { SoftContentSwap } from "@voidmix/ui/motion/soft-content-swap";

const SUMMARY = "Verified 14 migration files and 286 component pages with zero regressions.";
const DETAILS = [
  "Verified 14 migration files and 286 component pages with zero regressions.",
  "Checked Base UI portal scoping across light, dark, and embedded preview themes.",
  "Confirmed reduced-motion fallback disables spring transforms and preserves focus order.",
];

export default function Example() {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-start gap-3">
      <AutoHeight
        deps={[expanded]}
        className="w-full rounded-panel border border-border bg-card p-4 text-sm text-foreground shadow-xs"
      >
        <SoftContentSwap id={expanded ? "expanded" : "collapsed"}>
          {expanded ? (
            <ul className="grid gap-2 text-muted-foreground">
              {DETAILS.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">{SUMMARY}</p>
          )}
        </SoftContentSwap>
      </AutoHeight>
      <Button
        variant="secondary"
        size="sm"
        aria-expanded={expanded}
        onClick={() => setExpanded((open) => !open)}
      >
        {expanded ? "Collapse details" : "Show full summary"}
      </Button>
    </div>
  );
}
