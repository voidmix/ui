import { useState } from "react";
import { Highlight } from "@voidmix/ui/motion/highlight";

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "runs", label: "Runs" },
  { value: "evals", label: "Evals" },
  { value: "settings", label: "Settings" },
];

const ROWS = [
  { value: "r1", title: "Checkout v2 guardrails", meta: "12s · passed" },
  { value: "r2", title: "Billing ledger idempotency", meta: "18s · passed" },
  { value: "r3", title: "EU edge webhook replay", meta: "41s · waiting" },
];

export default function Example() {
  const [tab, setTab] = useState("overview");

  return (
    <div className="mx-auto grid w-full max-w-md gap-5">
      <div className="inline-flex justify-self-start rounded-full border border-border bg-card p-1">
        <Highlight
          mode="parent"
          containerClassName="flex items-center"
          value={tab}
          onValueChange={(next) => {
            if (next) setTab(next);
          }}
          className="inset-0 rounded-full bg-accent"
        >
          {TABS.map((item) => (
            <button
              key={item.value}
              type="button"
              data-value={item.value}
              className="flex h-8 cursor-pointer items-center justify-center rounded-full px-3.5 text-xs font-medium text-muted-foreground transition-colors data-[active=true]:text-foreground"
            >
              {item.label}
            </button>
          ))}
        </Highlight>
      </div>

      <div className="rounded-panel border border-border bg-card p-1.5">
        <Highlight
          hover
          exitDelay={150}
          className="inset-0 rounded-control bg-muted/80"
          mode="parent"
          containerClassName="grid gap-0.5"
        >
          {ROWS.map((row) => (
            <button
              key={row.value}
              type="button"
              data-value={row.value}
              className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-control px-3 py-2 text-left text-sm text-foreground"
            >
              <span className="truncate font-medium">{row.title}</span>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {row.meta}
              </span>
            </button>
          ))}
        </Highlight>
      </div>
    </div>
  );
}
