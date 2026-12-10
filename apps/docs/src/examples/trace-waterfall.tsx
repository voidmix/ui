import { useState } from "react";
import { TraceWaterfall, type TraceSpan } from "@voidmix/ui/components/trace-waterfall";
import { formatDollars, archiveBatch, archiveEvents, archiveReviewers } from "./archive-review";
import { usePreviewSteps } from "./use-preview-steps";

function spansFor(owner: string): TraceSpan[] {
  return archiveEvents
    .filter((event) => event.owner === owner)
    .map((event) => ({
      id: event.id,
      name: event.label,
      kind: event.kind === "agent" ? "subagent" : event.kind,
      status: event.failed ? "failed" : "done",
      start: event.start * 1000,
      end: (event.start + event.duration) * 1000,
      detail: event.app,
      tokensIn: event.tokens?.in,
      tokensOut: event.tokens?.out,
      cost: event.cost,
      model: event.kind === "llm" ? archiveBatch.model : undefined,
      input: event.input,
      output: event.output,
      error: event.error,
    }));
}

const duration = archiveBatch.seconds * 1000;
const root: TraceSpan = {
  id: archiveBatch.id,
  name: archiveBatch.title,
  kind: "agent",
  status: "done",
  start: 0,
  end: duration,
  detail: archiveBatch.lead,
  children: [
    ...spansFor("lead"),
    ...archiveReviewers.map((reviewer): TraceSpan => ({
      id: reviewer.id,
      name: reviewer.name,
      kind: "subagent",
      status: "done",
      start: reviewer.start * 1000,
      end: reviewer.end * 1000,
      children: spansFor(reviewer.id),
    })),
  ].sort((a, b) => a.start - b.start),
};

function atTime(span: TraceSpan, now: number): TraceSpan {
  if (span.end !== undefined && span.end <= now) return span;
  return {
    ...span,
    status: "running",
    end: undefined,
    output: undefined,
    error: undefined,
    cost: undefined,
    tokensOut: undefined,
    children: span.children
      ?.filter((child) => child.start <= now)
      .map((child) => atTime(child, now)),
  };
}

export default function Example() {
  const [inspecting, setInspecting] = useState(false);
  const interval = 480;
  const { ref, step } = usePreviewSteps(Math.ceil(duration / 800), interval, {
    repeatAfter: 6000,
    paused: inspecting,
  });
  const now = Math.min(duration, (step + 12) * 800);

  return (
    <div ref={ref} className="mx-auto min-h-[360px] w-full max-w-[800px]">
      <TraceWaterfall
        title={`Screening trace · ${archiveBatch.id}`}
        root={atTime(root, now)}
        now={now}
        formatCost={formatDollars}
        markSlowest
        onOpenChange={(id) => setInspecting(!!id)}
      />
    </div>
  );
}
