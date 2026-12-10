import { useState } from "react";
import {
  ExecutionStateMachine,
  type MachineState,
  type MachineTransition,
} from "@voidmix/ui/components/execution-state-machine";
import { Button } from "@voidmix/ui/components/button";

const states: MachineState[] = [
  {
    id: "planning",
    label: "Read alert",
    col: 0,
    description: "Read the incident and identify the station and observed discrepancy.",
  },
  {
    id: "tools",
    label: "Verify route",
    col: 1,
    description: "Check the paired gauge reading and the alternative route.",
    tools: [{ name: "Gauge archive" }, { name: "Station map" }],
  },
  {
    id: "approval",
    label: "Await duty lead",
    col: 2,
    kind: "waiting",
    description: "The duty lead confirms the closure window and alternate route.",
  },
  {
    id: "writing",
    label: "Write notice",
    col: 3,
    description: "Draft the notice with the closure time and the alternate route.",
  },
  {
    id: "done",
    label: "Ready to send",
    col: 4,
    kind: "final",
    description: "The field desk can publish the reviewed notice.",
  },
  {
    id: "revision",
    label: "Recheck access",
    col: 2,
    row: 1,
    kind: "error",
    description: "The lead declined the route. Verify a new route before asking again.",
  },
];

const transitions = [
  { id: "plan", from: "planning", to: "tools", label: "Incident classified" },
  {
    id: "retry",
    from: "tools",
    to: "tools",
    label: "Resample gauge",
    detail: "Read the paired gauge again if it returned a partial packet.",
  },
  { id: "results", from: "tools", to: "approval", label: "Route verified" },
  { id: "approve", from: "approval", to: "writing", label: "Approved" },
  { id: "reject", from: "approval", to: "revision", label: "Rejected" },
  { id: "revise", from: "revision", to: "tools", label: "Verify revised route" },
  { id: "publish", from: "writing", to: "done", label: "Notice ready" },
] satisfies Array<MachineTransition & { id: string }>;

type Run = { current: string; taken: string[] };
const initialRun: Run = { current: "planning", taken: [] };
const advanceFrom: Record<string, string> = {
  planning: "plan",
  tools: "results",
  writing: "publish",
  revision: "revise",
};

export default function Example() {
  const [run, setRun] = useState<Run>(initialRun);
  const [example, setExample] = useState(0);
  const next = advanceFrom[run.current];
  const visited = [
    initialRun.current,
    ...run.taken.map((id) => transitions.find((transition) => transition.id === id)?.to),
  ];

  function take(id: string) {
    setRun((previous) => {
      const transition = transitions.find(
        (item) => item.id === id && item.from === previous.current,
      );
      if (!transition) return previous;
      return { current: transition.to, taken: [...previous.taken, id] };
    });
  }

  return (
    <div className="grid w-full min-w-0 gap-4">
      <ExecutionStateMachine
        key={example}
        title="Field closure review"
        agent={{ id: "closure", name: "Field coordinator", model: "Local preview" }}
        states={states.map((state) => {
          const visits = visited.filter((id) => id === state.id).length;
          return { ...state, visits, time: visits ? visits * 1800 : undefined };
        })}
        transitions={transitions.map((transition) => ({
          ...transition,
          count: run.taken.filter((id) => id === transition.id).length,
        }))}
        current={run.current}
        onApprove={() => take("approve")}
        onReject={() => take("reject")}
      />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => take(next)} disabled={!next}>
          Next transition
        </Button>
        {run.current === "tools" && (
          <Button size="sm" variant="secondary" onClick={() => take("retry")}>
            Resample gauge
          </Button>
        )}
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setRun(initialRun);
            setExample((previous) => previous + 1);
          }}
        >
          Reset example
        </Button>
      </div>
    </div>
  );
}
