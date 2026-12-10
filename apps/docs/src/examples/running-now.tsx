import { useState } from "react";
import { RunningNow, type RunningTask } from "@voidmix/ui/components/running-now";
const INITIAL_TASKS: RunningTask[] = [
  {
    id: "t1",
    title: "Review refund batch RB-2417",
    step: "Waiting for draft approval",
    done: 3,
    total: 4,
    state: "needs-you",
  },
  {
    id: "t2",
    title: "Reconcile the east aisle inventory",
    step: "Checking handheld counts against the ledger",
    done: 4,
    total: 6,
    state: "running",
  },
  {
    id: "t3",
    title: "Prepare the shift handover",
    step: "Finding tasks with no owner",
    done: 2,
    total: 4,
    state: "running",
  },
  {
    id: "t4",
    title: "Verify replacement labels",
    step: "Filed the verification sheet",
    done: 5,
    total: 5,
    state: "done",
  },
];

export default function Example() {
  const [tasks, setTasks] = useState<RunningTask[]>(INITIAL_TASKS);

  const [selection, setSelection] = useState<string>();

  return (
    <div className="mx-auto flex min-h-[280px] w-full max-w-[420px] flex-col items-start justify-start pt-2">
      <RunningNow
        tasks={tasks}
        defaultOpen
        onPause={(id: string) =>
          setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, state: "paused" } : t)))
        }
        onResume={(id: string) =>
          setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, state: "running" } : t)))
        }
        onOpen={(id: string) => setSelection(tasks.find((task) => task.id === id)?.title)}
        onOpenAll={() => setSelection("Showing all scheduled and completed tasks.")}
      />
      <p role="status" className="mt-3 text-sm text-muted-foreground">
        {selection}
      </p>
    </div>
  );
}
