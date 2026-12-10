import { useState } from "react";
import { RunTransit, type RunTransitProps } from "@voidmix/ui/components/run-transit";
import { SegmentedControl } from "@voidmix/ui/components/segmented-control";

type Status = NonNullable<RunTransitProps["status"]>;

const statuses: Array<{ value: Status; label: string }> = [
  { value: "running", label: "Running" },
  { value: "paused", label: "Paused" },
  { value: "done", label: "Done" },
  { value: "failed", label: "Failed" },
];

export default function Example() {
  const [status, setStatus] = useState<Status>("running");

  return (
    <div className="grid w-full max-w-xl min-w-0 gap-4">
      <RunTransit
        from={{ code: "Postgres", label: "Source database" }}
        to={{ code: "S3", label: "Archive storage" }}
        progress={0.62}
        eta={42_000}
        took={102_000}
        status={status}
        agent={{ id: "archive", name: "Archive agent" }}
        onAction={() => console.log("Opened run transit")}
      />
      <SegmentedControl
        className="justify-self-start"
        aria-label="Run status"
        size="sm"
        value={status}
        options={statuses}
        onChange={setStatus}
      />
    </div>
  );
}
