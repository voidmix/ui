import { RunBranchTimeline, type BranchAgent } from "@voidmix/ui/components/run-branch-timeline";
import { archiveBatch, archiveEvents, archiveReviewers } from "./archive-review";

const agents: BranchAgent[] = [
  { id: "lead", name: archiveBatch.lead },
  ...archiveReviewers.map((reviewer) => ({ ...reviewer, parent: "lead" })),
];

const tasks = archiveEvents.map((event) => ({
  id: event.id,
  agent: event.owner,
  label: event.label,
  start: event.start,
  end: event.start + event.duration,
  failed: event.failed,
  tokens: event.tokens ? event.tokens.in + event.tokens.out : undefined,
}));

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[800px]">
      <RunBranchTimeline
        title={archiveBatch.title}
        agents={agents}
        tasks={tasks}
        duration={archiveBatch.seconds}
        startAt={19.5}
      />
    </div>
  );
}
