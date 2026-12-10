import { ApprovalCard, type ApprovalStatus } from "@voidmix/ui/components/approval-card";
import { Badge } from "@voidmix/ui/components/badge";
import { Button } from "@voidmix/ui/components/button";
import { Dialog } from "@voidmix/ui/components/dialog";
import { OverlayContainer } from "@voidmix/ui/ui/overlay-container";
import { useRef, useState } from "react";
import { useDesignSystemTheme } from "./design-system-theme";

const reviewChecks = [
  { name: "Timetable matches the service calendar", result: "Passed", tone: "success" },
  { name: "Accessible boarding is listed for all departures", result: "Passed", tone: "success" },
  { name: "Pier 2 closes early on Sunday", result: "Review", tone: "warning" },
] as const;

const decisions = {
  pending: {
    label: "Awaiting review",
    tone: "warning",
    note: "The agent has prepared the revised timetable for approval.",
  },
  approved: {
    label: "Approved",
    tone: "success",
    note: "Approval recorded. The agent can publish the revised timetable.",
  },
  denied: {
    label: "Changes requested",
    tone: "danger",
    note: "Returned to the agent. The current timetable stays published.",
  },
} as const;

export function DesignSystemWorkflow() {
  const { palette, appearance } = useDesignSystemTheme();
  const [status, setStatus] = useState<ApprovalStatus>("pending");
  const scope = useRef<HTMLDivElement>(null);
  const decision = decisions[status];

  return (
    <section aria-label="Live workflow">
      <div
        ref={scope}
        data-workflow-preview=""
        data-theme={appearance}
        data-palette={palette}
        className="@container min-w-0 rounded-panel border border-border bg-background text-foreground"
      >
        <OverlayContainer value={scope}>
          <header className="flex flex-wrap items-center justify-between gap-2 rounded-t-panel border-b border-border bg-muted px-4 py-3 sm:px-5">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <h3 className="text-sm font-semibold">Harbor operations</h3>
              <span className="font-mono text-xs text-muted-foreground">RUN-184</span>
            </div>
            <Badge tone={decision.tone} dot size="md">
              {decision.label}
            </Badge>
          </header>
          <div className="grid grid-cols-1 @min-[640px]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <div className="min-w-0 self-start p-4 sm:p-5">
              <ApprovalCard
                title="Publish the corrected weekend timetable?"
                description="North Harbor route · 18–19 April"
                risk="medium"
                details={[
                  { label: "Changes", value: "4 departure times" },
                  { label: "Audience", value: "Public route page" },
                ]}
                actions="card"
                approveLabel="Approve publication"
                denyLabel="Request changes"
                allowAlways={false}
                shortcuts={false}
                status={status}
                onApprove={() => setStatus("approved")}
                onDeny={() => setStatus("denied")}
              >
                Pier 2 closes early on Sunday. The revised timetable keeps the final connection at
                North Harbor.
              </ApprovalCard>
              {status !== "pending" && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="mt-2"
                  onClick={() => setStatus("pending")}
                >
                  Reset review
                </Button>
              )}
            </div>
            <div className="min-w-0 border-t border-border px-4 py-4 sm:px-5 @min-[640px]:border-t-0 @min-[640px]:border-s">
              <h4 className="text-sm font-medium">Validation</h4>
              <ul className="mt-2 divide-y divide-border">
                {reviewChecks.map(({ name, result, tone }) => (
                  <li
                    key={name}
                    className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5 text-sm leading-5"
                  >
                    <span className="min-w-0 flex-1 basis-30">{name}</span>
                    <Badge tone={tone}>{result}</Badge>
                  </li>
                ))}
              </ul>
              <Dialog
                title="Timetable validation"
                description="Evidence for the four revised departures on the North Harbor route."
                trigger={
                  <Button size="sm" variant="secondary">
                    View evidence
                  </Button>
                }
              >
                <dl className="grid gap-3 text-sm">
                  <div>
                    <dt className="font-medium">Verified sources</dt>
                    <dd className="mt-0.5 text-muted-foreground">
                      Service calendar and boarding register
                    </dd>
                  </div>
                  <div>
                    <dt className="font-medium">Open check</dt>
                    <dd className="mt-0.5 text-muted-foreground">
                      Confirm the 18:10 departure uses Pier 3 after Pier 2 closes.
                    </dd>
                  </div>
                </dl>
              </Dialog>
            </div>
          </div>
          <p
            role="status"
            className="rounded-b-panel border-t border-border bg-card px-4 py-2.5 text-sm text-muted-foreground sm:px-5"
          >
            {decision.note}
          </p>
        </OverlayContainer>
      </div>
    </section>
  );
}
