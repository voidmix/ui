import { useState } from "react";
import { RunReviewQueue, type AgentTask } from "@voidmix/ui/components/run-review-queue";
const NOW = Date.now();
const SEC = 1_000;
const MIN = 60_000;

const INITIAL_TASKS: AgentTask[] = [
  {
    id: "NR-206",
    title: "Stage Night Reels for rehearsal",
    description:
      "Two masters and 89 verified cues are ready. Station Voices stays out of the package.",
    agent: "Restoration desk",
    status: "waiting",
    startedAt: NOW - 5 * MIN,
    sources: 6,
    tools: 4,
    steps: [
      { label: "Verified all three master checksums", time: "5m ago" },
      { label: "Realigned The Night Tram at 23.976 fps", time: "2m ago" },
      { label: "Compiled the rehearsal manifest", time: "just now" },
    ],
  },
  {
    id: "NR-033",
    title: "Confirm the Station Voices release",
    description:
      "The interview can be cataloged, but the contributor has not signed for public screenings.",
    agent: "Rights desk",
    status: "waiting",
    startedAt: NOW - 18 * MIN,
    sources: 2,
    tools: 1,
    steps: [{ label: "Found an unsigned contributor release", time: "18m ago" }],
  },
  {
    id: "NR-042",
    title: "Recover Streetlight Study’s cue track",
    description: "The proxy audio starts 212 ms late. Read the original scan before trying again.",
    agent: "Caption bench",
    status: "failed",
    elapsed: 43 * SEC,
    sources: 3,
    tools: 2,
    steps: [
      { label: "Loaded the proxy and the source scan", time: "8m ago" },
      { label: "Rejected cue drift above 120 ms", time: "7m ago" },
    ],
  },
  {
    id: "NR-056",
    title: "Index Blue Hour Signal",
    description: "Group the 36 cut markers and match them to the camera log.",
    agent: "Mastering",
    status: "running",
    startedAt: NOW - 90 * SEC,
    sources: 4,
    tools: 3,
    steps: [{ label: "Read 36 shot boundaries", time: "1m ago" }],
  },
  {
    id: "NR-014",
    title: "Verify Ink on Glass",
    description: "The print and all 25 captions match the rehearsal copy.",
    agent: "Projection",
    status: "done",
    elapsed: 2 * MIN + 16 * SEC,
    sources: 2,
    tools: 3,
    steps: [{ label: "Saved the checksum and cue report", time: "46m ago" }],
  },
];

export default function Example() {
  const [tasks, setTasks] = useState<AgentTask[]>(INITIAL_TASKS);
  const [opened, setOpened] = useState<string | null>(null);

  const handleApprove = (task: AgentTask) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id
          ? {
              ...t,
              status: "running",
              startedAt: Date.now(),
              steps: [...(t.steps ?? []), { label: "Recorded rehearsal approval", time: "now" }],
            }
          : t,
      ),
    );
  };

  const handleReject = (task: AgentTask) => {
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
  };

  const handleRetry = (task: AgentTask) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id
          ? {
              ...t,
              status: "running",
              startedAt: Date.now(),
              steps: [
                ...(t.steps ?? []),
                { label: "Opened the original frame sequence", time: "now" },
              ],
            }
          : t,
      ),
    );
  };

  return (
    <div className="mx-auto w-full max-w-[720px]">
      <RunReviewQueue
        title="Screening review queue"
        tasks={tasks}
        defaultView="board"
        onApprove={handleApprove}
        onReject={handleReject}
        onRetry={handleRetry}
        onOpen={(task: AgentTask) => setOpened(task.title)}
      />
      {opened && (
        <p className="mt-2.5 text-center text-xs text-muted-foreground">
          Opened task: <span className="font-medium text-foreground">{opened}</span>
        </p>
      )}
    </div>
  );
}
