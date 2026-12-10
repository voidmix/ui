import { useEffect, useState } from "react";
import { RunPlanEditor, type PlanStep } from "@voidmix/ui/components/run-plan-editor";

const INITIAL_STEPS: PlanStep[] = [
  {
    id: "ingest",
    title: "Pull the original scan",
    detail: "Compare the frame checksums against the manifest",
    tool: "vault.verify",
  },
  {
    id: "detect",
    title: "Detect the source timebase",
    detail: "Read the first and last frame timestamps",
    tool: "frames.probe",
  },
  {
    id: "align",
    title: "Align the bilingual captions",
    detail: "Recalculate out-of-sync cues from the original scan",
    tool: "captions.align",
  },
  {
    id: "listen",
    title: "Check the opening minute",
    detail: "Compare picture, captions, and the mono audio track",
    tool: "projection.preview",
  },
  {
    id: "package",
    title: "Assemble the rehearsal bundle",
    detail: "Keep the original tracks alongside the corrected copy",
    tool: "vault.stage",
  },
  { id: "approve", title: "Request a projection check", tool: "projection.requestReview" },
];

export default function Example() {
  const [steps, setSteps] = useState<PlanStep[]>(INITIAL_STEPS);
  const [status, setStatus] = useState<"draft" | "running" | "done">("draft");

  useEffect(() => {
    if (status !== "running") return;
    const timer = window.setInterval(() => {
      setSteps((prev) => {
        const activeIdx = prev.findIndex((s) => s.status === "active");
        if (activeIdx === -1) return prev;
        const nextIdx = activeIdx + 1;
        const updated = prev.map((s, i) => {
          if (i === activeIdx) return { ...s, status: "done" as const, duration: 2_400 + i * 900 };
          if (i === nextIdx) return { ...s, status: "active" as const };
          return s;
        });
        if (nextIdx >= prev.length) {
          setStatus("done");
        }
        return updated;
      });
    }, 1500);
    return () => window.clearInterval(timer);
  }, [status]);

  const handleRun = (submitted: PlanStep[]) => {
    if (submitted.length === 0) return;
    setSteps(
      submitted.map((s, i) => ({
        ...s,
        status: i === 0 ? "active" : "pending",
        duration: undefined,
        error: undefined,
      })),
    );
    setStatus("running");
  };

  const handleCancel = () => {
    setStatus("draft");
    setSteps((prev) =>
      prev.map((s) => ({ ...s, status: undefined, duration: undefined, error: undefined })),
    );
  };

  const handleRetry = (stepId: string) => {
    setSteps((prev) =>
      prev.map((s) => (s.id === stepId ? { ...s, status: "active", error: undefined } : s)),
    );
    setStatus("running");
  };

  return (
    <div className="mx-auto w-full max-w-[440px]">
      <RunPlanEditor
        title="Prepare The Night Tram for rehearsal"
        estimate="~45 sec"
        steps={steps}
        status={status}
        onChange={setSteps}
        onRun={handleRun}
        onCancel={handleCancel}
        onRetry={handleRetry}
      />
    </div>
  );
}
