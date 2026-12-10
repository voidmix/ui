import { useState } from "react";
import {
  RunStepTrail,
  type TrailStep,
  type TrailSubstep,
} from "@voidmix/ui/components/run-step-trail";
import { DemoGlyph } from "./demo-glyph";
import { usePreviewSteps } from "./use-preview-steps";

export default function Example() {
  const [decision, setDecision] = useState<"done" | "declined" | null>(null);
  const { ref, step } = usePreviewSteps(6, 4000);
  const [start] = useState(Date.now);
  const patched = step >= 4;
  const waiting = step === 6;
  const checks: TrailSubstep[] = [
    { id: "case", title: "Found the empty-cart case", state: "done", detail: "cart.ts:142" },
    {
      id: "guard",
      title: "Added a guard and 2 tests",
      state: step === 0 ? "running" : "done",
      detail: "+18 −3",
    },
  ];
  if (step >= 1)
    checks.push({
      id: "tests",
      title: "Running the test suite",
      state: step < 3 ? "running" : "done",
      detail: step === 1 ? "72/214" : "182/214",
    });
  if (step >= 3)
    checks.push({ id: "pass", title: "All tests passed", state: "done", detail: "214/214" });
  const notes: TrailSubstep[] = [
    {
      id: "change",
      title: "Added the 2.4.1 release note",
      state: step === 4 ? "running" : "done",
      detail: "CHANGELOG.md",
    },
    { id: "link", title: "Linked issue #318", state: waiting ? "done" : "running" },
  ];
  const steps: TrailStep[] = [
    {
      id: "bug",
      title: "Read the bug report",
      state: "done",
      duration: "8s",
      tool: { name: "Linear", logo: <DemoGlyph name="Linear" /> },
    },
    {
      id: "repro",
      title: "Reproduce the crash",
      state: "done",
      duration: "34s",
      tool: { name: "Vercel", logo: <DemoGlyph name="Vercel" /> },
    },
    {
      id: "patch",
      title: "Patch the checkout form",
      state: patched ? "done" : "running",
      status: patched ? undefined : step === 0 ? "Editing" : "Testing",
      startedAt: start - 20000,
      duration: patched ? "36s" : undefined,
      tool: { name: "GitHub", logo: <DemoGlyph name="GitHub" /> },
      substeps: checks,
    },
    {
      id: "note",
      title: "Write the release note",
      state: waiting ? "done" : patched ? "running" : "pending",
      status: patched && !waiting ? "Writing" : undefined,
      startedAt: start + 16000,
      duration: waiting ? "8s" : undefined,
      tool: { name: "Notion", logo: <DemoGlyph name="Notion" /> },
      substeps: patched ? notes.slice(0, step - 3) : undefined,
    },
    {
      id: "pr",
      title: "Open a pull request",
      state: decision ?? (waiting ? "waiting" : "pending"),
      gate: true,
      tool: { name: "GitHub", logo: <DemoGlyph name="GitHub" /> },
      ask: "Open pull request #483 against main and request review from @maya?",
      duration: decision === "done" ? "4s" : undefined,
    },
  ];
  return (
    <div ref={ref} className="mx-auto w-full max-w-[344px]">
      <RunStepTrail
        title="Fix the checkout crash"
        agent={{ name: "Claude Code", logo: <DemoGlyph name="Claude" /> }}
        steps={steps}
        onApprove={() => setDecision("done")}
        onDecline={() => setDecision("declined")}
      />
    </div>
  );
}
