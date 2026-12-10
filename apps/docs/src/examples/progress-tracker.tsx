import { ProgressTracker, type ProgressStep } from "@voidmix/ui/components/progress-tracker";
const STEPS: ProgressStep[] = [
  { id: "workspace", label: "Create your workspace", done: true },
  { id: "connect", label: "Connect GitHub or Linear" },
  { id: "agent", label: "Configure your first agent" },
  { id: "guardrails", label: "Set approval guardrails" },
  { id: "run", label: "Launch a live test run" },
];

export default function Example() {
  return (
    <div className="mx-auto flex w-full max-w-[360px] justify-center">
      <ProgressTracker
        title="Getting started"
        steps={STEPS}
        autoPlay
        onChange={(steps) => {
          const done = steps.filter((s) => s.done).length;
          console.log(`${done}/${steps.length} onboarding steps complete`);
        }}
      />
    </div>
  );
}
