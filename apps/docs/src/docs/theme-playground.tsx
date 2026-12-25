import { ThemeSwitch } from "@fumadocs/base-ui/layouts/shared/slots/theme-switch";
import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon";
import GitBranchIcon from "@hugeicons/core-free-icons/GitBranchIcon";
import { HugeiconsIcon } from "@hugeicons/react";
import { ApprovalCard } from "@voidmix/ui/components/approval-card";
import { Button } from "@voidmix/ui/components/button";
import { Dialog } from "@voidmix/ui/components/dialog";
import { focus } from "@voidmix/ui/ui/control-styles";
import { useState } from "react";
import { usePalette } from "./palette-provider";

const options = [
  { value: "studio", label: "Studio", swatch: "#ea580c" },
  { value: "lagoon", label: "Lagoon", swatch: "#09685f" },
  { value: "iris", label: "Iris", swatch: "#6945a7" },
] as const;

const tokens = [
  { name: "Background", className: "bg-background" },
  { name: "Surface", className: "bg-card" },
  { name: "Primary", className: "bg-primary" },
  { name: "Accent", className: "bg-accent" },
] as const;

export function ThemePlayground() {
  const { palette, setPalette } = usePalette();
  const [decision, setDecision] = useState<"pending" | "approved" | "denied">("pending");

  return (
    <section
      aria-label="Theme preview"
      className="not-prose my-6 overflow-hidden rounded-panel border border-border bg-card text-foreground"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-3 border-b border-border bg-card px-2.5 py-3 sm:px-4">
        <div role="group" aria-label="Palette" className="flex flex-wrap items-center gap-1">
          {options.map(({ value, label, swatch }) => (
            <button
              key={value}
              type="button"
              aria-pressed={palette === value}
              onClick={() => setPalette(value)}
              className={`inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-control px-2 text-sm font-medium text-muted-foreground hover:text-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground sm:px-2.5 ${focus}`}
            >
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full border border-current/20"
                style={{ backgroundColor: swatch }}
              />
              {label}
            </button>
          ))}
        </div>
        <ThemeSwitch mode="light-dark-system" aria-label="Appearance" className="ml-auto p-0.5" />
      </div>

      <div className="bg-background p-4 sm:p-6" data-theme-sample="">
        <div className="mx-auto max-w-xl">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="m-0 text-xl font-semibold tracking-tight">Release check</h2>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <HugeiconsIcon icon={GitBranchIcon} size={14} aria-hidden="true" />
                <span className="font-mono">docs/quick-start</span>
              </div>
            </div>
            <Dialog
              title="Release checks"
              description="Verification for docs/quick-start"
              trigger={<Button variant="secondary">View checks</Button>}
            >
              <ul className="m-0 grid list-none gap-2 p-0 text-sm text-popover-foreground">
                {["Type check", "Documentation build", "Preview smoke test"].map((check) => (
                  <li key={check} className="flex items-center gap-2">
                    <HugeiconsIcon
                      icon={CheckmarkCircle02Icon}
                      size={16}
                      aria-label="Passed"
                      role="img"
                      className="text-success"
                    />
                    {check}
                  </li>
                ))}
              </ul>
            </Dialog>
          </div>

          <ApprovalCard
            title="Publish the updated quick start?"
            description="Preview verified by the agent."
            details={[
              { label: "Target", value: "Documentation" },
              { label: "Checks", value: "3 passed" },
            ]}
            status={decision}
            allowAlways={false}
            shortcuts={false}
            approveLabel="Publish"
            denyLabel="Request changes"
            onApprove={() => setDecision("approved")}
            onDeny={() => setDecision("denied")}
          />
          {decision !== "pending" && (
            <Button variant="ghost" className="mt-2" onClick={() => setDecision("pending")}>
              Reset example
            </Button>
          )}
        </div>
      </div>

      <ul
        aria-label="Theme colors"
        className="m-0 flex list-none flex-wrap gap-x-5 gap-y-2 border-t border-border bg-card px-4 py-3"
      >
        {tokens.map(({ name, className }) => (
          <li key={name} className="flex items-center gap-2 text-xs text-muted-foreground">
            <span
              aria-hidden="true"
              className={`size-4 shrink-0 rounded-sm border border-border ${className}`}
            />
            {name}
          </li>
        ))}
      </ul>
    </section>
  );
}
