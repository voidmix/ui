import { PointerTilt } from "@voidmix/ui/motion/pointer-tilt";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import { HugeiconsIcon } from "@hugeicons/react";
const workflowSummary =
  "Review the release notes, run the browser checks, and share the result with the team.";

const checklistTasks = [
  { id: "task-1", title: "Review release notes", status: "todo" },
  { id: "task-2", title: "Run browser checks", status: "running" },
  { id: "task-3", title: "Confirm theme tokens", status: "done" },
] as const;

function SupportingContent() {
  return (
    <div className="max-w-lg px-6 py-8">
      <h2 className="text-xl font-semibold">Release checklist</h2>
      <p className="mt-2 text-sm text-muted-foreground">{workflowSummary}</p>
      <ul className="mt-5 space-y-2 text-sm">
        {checklistTasks.map((task) => (
          <li key={task.id} className="flex gap-2">
            <HugeiconsIcon
              icon={task.status === "done" ? Tick02Icon : ArrowRight01Icon}
              size={15}
              aria-hidden
            />
            {task.title}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Example() {
  return (
    <PointerTilt>
      <div className="rounded-panel border border-border bg-background p-5 text-foreground">
        <SupportingContent />
      </div>
    </PointerTilt>
  );
}
