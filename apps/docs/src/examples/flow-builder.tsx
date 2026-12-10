import { useEffect, useState } from "react";
import {
  FlowBuilder,
  type FlowStep,
  type FlowStepStatus,
} from "@voidmix/ui/components/flow-builder";
const INITIAL_STEPS: FlowStep[] = [
  {
    id: "trigger",
    kind: "trigger",
    icon: "webhook",
    title: "New signup webhook",
    detail: "POST /hooks/signup · work email",
  },
  {
    id: "enrich",
    kind: "agent",
    icon: "flash",
    title: "Research company",
    detail: "Claude Sonnet · domain, headcount & stack",
  },
  {
    id: "split",
    kind: "branch",
    icon: "branch",
    title: "Company size >= 100?",
    paths: [
      {
        id: "enterprise",
        label: "Enterprise",
        steps: [
          {
            id: "slack",
            kind: "action",
            icon: "slack",
            title: "Alert #enterprise-leads",
            detail: "Tag regional AE with brief",
          },
          {
            id: "crm",
            kind: "action",
            icon: "database",
            title: "Create HubSpot deal",
            detail: "Stage: Qualified inbound",
          },
        ],
      },
      {
        id: "self-serve",
        label: "Self-serve",
        steps: [
          {
            id: "wait",
            kind: "wait",
            icon: "wait",
            title: "Wait 2 days",
            detail: "Check if first project created",
          },
          {
            id: "mail",
            kind: "action",
            icon: "mail",
            title: "Send tailored tips",
            detail: "Include quickstart for their stack",
          },
        ],
      },
    ],
  },
];

const RUN_ORDER = ["trigger", "enrich", "split", "slack", "crm"];

export default function Example() {
  const [steps, setSteps] = useState<FlowStep[]>(INITIAL_STEPS);
  const [runningIdx, setRunningIdx] = useState<number>(-1);

  useEffect(() => {
    if (runningIdx < 0) return;
    if (runningIdx >= RUN_ORDER.length) {
      const reset = window.setTimeout(() => setRunningIdx(-1), 1800);
      return () => window.clearTimeout(reset);
    }
    const timer = window.setTimeout(() => setRunningIdx((i) => i + 1), 850);
    return () => window.clearTimeout(timer);
  }, [runningIdx]);

  const status: Record<string, FlowStepStatus> = {};
  if (runningIdx >= 0) {
    RUN_ORDER.forEach((id, i) => {
      status[id] = i < runningIdx ? "done" : i === runningIdx ? "running" : "idle";
    });
    status.wait = "skipped";
    status.mail = "skipped";
  }

  return (
    <div className="mx-auto w-full max-w-[740px]">
      <FlowBuilder
        name="Inbound lead routing"
        steps={steps}
        onStepsChange={setSteps}
        status={status}
        onRun={() => setRunningIdx(0)}
        onStop={() => setRunningIdx(-1)}
        height={520}
      />
    </div>
  );
}
