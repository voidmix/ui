import { useState } from "react";
import { AgentIssueStack, type AgentIssue } from "@voidmix/ui/components/agent-issue-stack";
import { DemoGlyph } from "./demo-glyph";
const ISSUES: AgentIssue[] = [
  {
    id: "auth",
    ref: { kind: "pr", label: "#412" },
    icon: <DemoGlyph name="Key" />,
    color: "#EE3E9E",
    time: "4 min ago",
    title: "Fix sign-up after the auth key rotation",
    text: "New accounts failed to create sessions once the signing key rotated. Triage found the cause and is testing the fix.",
    priority: "high",
    users: 78,
    owner: { id: "triage", name: "Triage", color: "#3b82f6", working: true },
  },
  {
    id: "csv",
    ref: { kind: "branch", label: "feat/csv-export" },
    icon: <DemoGlyph name="Card" />,
    color: "#F28A2E",
    time: "18 min ago",
    title: "Add CSV export to the billing page",
    text: "Finance teams requested one-click monthly invoice exports with VAT columns and seat breakdowns.",
    priority: "medium",
    diff: { add: 214, del: 12 },
    owner: { id: "coder", name: "Coder", color: "rgba(166, 81, 240, 0.85)", working: true },
  },
  {
    id: "webhook",
    ref: { kind: "pr", label: "#409" },
    icon: <DemoGlyph name="Stripe" />,
    color: "#E5484D",
    time: "32 min ago",
    title: "Prevent duplicate webhook retries during failover",
    text: "Idempotency keys were not scoped across regional workers when primary Redis failed over.",
    priority: "urgent",
    users: 142,
    owner: { id: "oncall", name: "On-call", color: "#E5484D", working: true },
  },
  {
    id: "safari",
    ref: { kind: "branch", label: "fix/safari-inset" },
    icon: <DemoGlyph name="Chrome" />,
    color: "#0190FE",
    time: "47 min ago",
    title: "Sticky checkout CTA clipped on iOS Safari",
    text: "Bottom safe-area padding overlapped the pay button on iPhone 16 Pro when autofill bars appear.",
    priority: "high",
    users: 39,
    owner: { id: "fixer", name: "Fixer", color: "#13B3A0", working: true },
  },
  {
    id: "schema",
    ref: { kind: "merged", label: "#401" },
    icon: <DemoGlyph name="Database" />,
    color: "#2FAE64",
    time: "1 hr ago",
    title: "Upgrade Drizzle schema snapshots for Postgres 17",
    text: "Regenerated migration metadata and verified zero lock regressions on staging.",
    priority: "medium",
    diff: { add: 89, del: 34 },
    owner: { id: "schema", name: "Schema", color: "#2FAE64" },
  },
  {
    id: "docs",
    ref: { kind: "branch", label: "docs/v2.4-guide" },
    icon: <DemoGlyph name="Notion" />,
    color: "#A651F0",
    time: "2 hr ago",
    title: "Publish v2.4 API migration guide & SDK examples",
    text: "Updated TypeScript and Rust runner examples for the new streaming response format.",
    priority: "low",
    diff: { add: 310, del: 18 },
    owner: { id: "writer", name: "Writer", color: "#A651F0" },
  },
];

export default function Example() {
  const [variant, setVariant] = useState<"stack" | "cycle">("stack");

  return (
    <div className="mx-auto grid w-full max-w-[440px] justify-items-center gap-5">
      <div
        role="tablist"
        aria-label="Display mode"
        className="inline-flex items-center gap-0.5 rounded-md bg-foreground/[0.05] p-0.5 dark:bg-foreground/[0.08]"
      >
        {(["stack", "cycle"] as const).map((mode) => {
          const active = variant === mode;
          return (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setVariant(mode)}
              className={
                active
                  ? "h-6 rounded-[5px] bg-card px-2.5 text-xs font-medium text-foreground shadow-[0_0_0_0.5px_var(--border),0_1px_2px_rgb(0_0_0/0.06)] transition-colors"
                  : "h-6 rounded-[5px] px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              }
            >
              {mode === "stack" ? "Stack" : "Cycle"}
            </button>
          );
        })}
      </div>
      <AgentIssueStack issues={ISSUES} variant={variant} label="Issues the agents found" />
    </div>
  );
}
