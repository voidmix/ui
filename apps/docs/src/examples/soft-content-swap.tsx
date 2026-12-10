import { useState } from "react";
import { SoftContentSwap } from "@voidmix/ui/motion/soft-content-swap";
const VIEWS = [
  {
    id: "overview",
    label: "Overview",
    title: "Release v2.4 ready",
    body: "All 212 checkout tests passed across 4 parallel runners. Zero regressions in latency or token budget.",
  },
  {
    id: "approvals",
    label: "Approvals",
    title: "2 gates cleared",
    body: "Production Stripe webhook replay and pricing copy updates were approved by Mara Lindqvist 4 minutes ago.",
  },
  {
    id: "spend",
    label: "Spend",
    title: "$3.12 total run cost",
    body: "182.4k tokens across Claude Opus 4 (62%) and Claude Sonnet 4 (38%), 24% under the release budget.",
  },
];

export default function Example() {
  const [active, setActive] = useState(0);
  const current = VIEWS[active] ?? VIEWS[0]!;

  return (
    <div className="mx-auto flex w-full max-w-[440px] flex-col gap-3">
      <div className="inline-flex self-center rounded-lg bg-muted/60 p-0.5 text-xs">
        {VIEWS.map((v, i) => (
          <button
            key={v.id}
            type="button"
            onClick={() => setActive(i)}
            className={
              active === i
                ? "cursor-pointer rounded-md bg-card px-3 py-1 font-medium text-foreground shadow-xs"
                : "cursor-pointer rounded-md px-3 py-1 text-muted-foreground hover:text-foreground"
            }
          >
            {v.label}
          </button>
        ))}
      </div>
      <div className="rounded-xl border border-border/70 bg-card p-5 shadow-xs">
        <SoftContentSwap id={current.id}>
          <div className="text-sm font-medium text-foreground">{current.title}</div>
          <p className="mt-1.5 mb-0 text-[13px] leading-5 text-muted-foreground">{current.body}</p>
        </SoftContentSwap>
      </div>
    </div>
  );
}
