import { useState } from "react";
import { ProjectCard, type ProjectTask } from "@voidmix/ui/components/project-card";
const INITIAL_TASKS: ProjectTask[] = [
  { id: "t1", label: "Migrate checkout webhooks to v2", done: true, assignee: "Maya Lin" },
  { id: "t2", label: "Add retry backoff on 429 responses", done: true, assignee: "Jonas Weber" },
  { id: "t3", label: "Audit invoice PDF formatting", done: false, assignee: "Priya Nair" },
  { id: "t4", label: "Ship canary to 10% of workspaces", done: false, assignee: "Maya Lin" },
];

export default function Example() {
  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const [status, setStatus] = useState("progress");

  return (
    <div className="mx-auto w-full max-w-[380px]">
      <ProjectCard
        title="Billing v2.4 launch"
        tasks={tasks}
        onTasksChange={setTasks}
        status={status}
        onStatusChange={(next) => {
          setStatus(next);
          console.log(`Project status set to ${next}`);
        }}
        due="Apr 28"
        members={[{ name: "Maya Lin" }, { name: "Jonas Weber" }, { name: "Priya Nair" }]}
        defaultOpen
        action={{ label: "Open board", onClick: () => console.log("Opened Billing v2.4 board") }}
      />
    </div>
  );
}
