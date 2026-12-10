import { useRef, useState } from "react";
import {
  RunIntervention,
  type SteerNote,
  type SteerRunStatus,
  type SteerStep,
} from "@voidmix/ui/components/run-intervention";
import { Button } from "@voidmix/ui/components/button";
import { Switch } from "@voidmix/ui/components/switch";

type DemoRun = {
  status: SteerRunStatus;
  steps: SteerStep[];
  queue: SteerNote[];
};

export default function Example() {
  const [startedAt] = useState(() => Date.now());
  const nextNote = useRef(1);
  const [compose, setCompose] = useState(true);
  const [focusActive, setFocusActive] = useState(false);
  const [run, setRun] = useState<DemoRun>(() => ({
    status: "running",
    steps: [
      { id: "review", title: "Review release notes", status: "done", duration: 4200 },
      { id: "verify", title: "Verify the rollout", status: "active", startedAt },
      { id: "publish", title: "Publish the summary", status: "pending" },
    ],
    queue: [{ id: "initial", text: "Include the preview URL in the release summary." }],
  }));
  const activeStep = run.steps.find((step) => step.status === "active");

  function advance() {
    const now = Date.now();
    setRun((current) => {
      if (current.status !== "running") return current;
      const activeIndex = current.steps.findIndex((step) => step.status === "active");
      const nextIndex = activeIndex + 1;
      const hasNext = nextIndex < current.steps.length;
      const picked = hasNext ? current.queue[0] : undefined;

      return {
        status: hasNext ? "running" : "done",
        steps: current.steps.map((step, index) => {
          if (index === activeIndex) {
            const start = step.startedAt ?? startedAt;
            return { ...step, status: "done", duration: now - Number(start) };
          }
          if (index === nextIndex) {
            const notes = picked
              ? [...(step.notes ?? []), { ...picked, picked: "next" as const }]
              : step.notes;
            return { ...step, status: "active", startedAt: now, notes };
          }
          return step;
        }),
        queue: picked ? current.queue.slice(1) : current.queue,
      };
    });
  }

  function queueNote(text: string) {
    const note = { id: `note-${nextNote.current++}`, text };
    setRun((current) => ({ ...current, queue: [...current.queue, note] }));
  }

  function applyNow(text: string, queuedId?: string) {
    const note: SteerNote = { id: queuedId ?? `note-${nextNote.current++}`, text, picked: "now" };
    setRun((current) => ({
      ...current,
      steps: current.steps.map((step) =>
        step.status === "active" ? { ...step, notes: [...(step.notes ?? []), note] } : step,
      ),
      queue: current.queue.filter((queued) => queued.id !== queuedId),
    }));
  }

  return (
    <div className="mx-auto w-full max-w-[460px] space-y-4">
      <RunIntervention
        title="Launch readiness"
        agent="Release assistant"
        startedAt={startedAt}
        {...run}
        compose={compose}
        highlight={focusActive && activeStep ? [activeStep.id] : null}
        onQueue={queueNote}
        onInterrupt={applyNow}
        onRemove={(id: string) =>
          setRun((current) => ({
            ...current,
            queue: current.queue.filter((note) => note.id !== id),
          }))
        }
        onPause={() => setRun((current) => ({ ...current, status: "paused" }))}
        onResume={() => setRun((current) => ({ ...current, status: "running" }))}
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Button size="sm" variant="secondary" disabled={run.status !== "running"} onClick={advance}>
          Complete step
        </Button>
        <Switch
          size="sm"
          label="Highlight active step"
          checked={focusActive}
          onChange={(event) => setFocusActive(event.target.checked)}
        />
        <Switch
          size="sm"
          label="Show composer"
          checked={compose}
          onChange={(event) => setCompose(event.target.checked)}
        />
      </div>
    </div>
  );
}
