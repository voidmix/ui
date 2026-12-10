import { useState } from "react";
import { Resizable, ResizablePanel, ResizableHandle } from "@voidmix/ui/components/resizable";

const runs = [
  [
    "Summarise churn interviews",
    "Running · 1m 12s",
    "Analysing the last four interviews. Most teams mentioned setup time.",
  ],
  ["Draft pricing memo", "Done · 3m 40s", "The draft compares monthly and annual plans."],
  ["Tag support tickets", "Done · 58s", "Tagged 214 tickets by product area."],
  ["Sync invoices", "Failed · 12s", "The billing API timed out. No invoices were changed."],
  ["Weekly usage report", "Done · 4m 05s", "Usage rose by 6% across 12 workspaces."],
];
export default function Example() {
  const [selected, setSelected] = useState(0);
  return (
    <Resizable className="mx-auto min-h-64 max-w-[680px] rounded-xl border border-border/70 bg-card text-[13px]">
      <ResizablePanel defaultSize={36} minSize={25}>
        <div className="grid gap-1 p-2">
          <h3 className="p-1 text-xs text-muted-foreground">Runs · {runs.length}</h3>
          {runs.map(([name, status], i) => (
            <button
              type="button"
              key={name}
              title={name}
              aria-pressed={selected === i}
              className="grid min-w-0 gap-1 rounded-md px-2 py-1 text-start hover:bg-muted aria-pressed:bg-muted"
              onClick={() => setSelected(i)}
            >
              <span className="truncate">{name}</span>
              <span className="truncate text-xs text-muted-foreground">{status}</span>
            </button>
          ))}
        </div>
      </ResizablePanel>
      <ResizableHandle withHandle aria-label="Resize preview panels" />
      <ResizablePanel defaultSize={64} minSize={25}>
        <div className="grid gap-3 p-3 [overflow-wrap:anywhere]" aria-live="polite">
          <h3 className="text-xs text-muted-foreground">Output</h3>
          <b>{runs[selected][0]}</b>
          <p>{runs[selected][2]}</p>
        </div>
      </ResizablePanel>
    </Resizable>
  );
}
