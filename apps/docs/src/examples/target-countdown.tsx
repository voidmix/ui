import { TargetCountdown } from "@voidmix/ui/components/target-countdown";

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[680px] space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <TargetCountdown
          label="First response SLA"
          remainingText="3h 42m left"
          status="on-track"
          progress={38}
          dueLabel="Target: 4h · Enterprise plan"
        />
        <TargetCountdown
          label="Quote expiration"
          remainingText="48m left"
          status="at-risk"
          progress={86}
          dueLabel="Expires today at 18:00 UTC"
        />
        <TargetCountdown
          label="Resolution target"
          remainingText="Overdue 22m"
          status="breached"
          progress={100}
          dueLabel="Escalated to on-call lead"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <TargetCountdown compact label="Renewal" remainingText="14d left" status="on-track" />
        <TargetCountdown compact label="Approval" remainingText="18m left" status="at-risk" />
        <TargetCountdown compact label="Review" remainingText="Completed" status="completed" />
      </div>
    </div>
  );
}
