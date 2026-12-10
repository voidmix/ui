import { useState } from "react";
import {
  ExecutionTimeBreakdown,
  type TimeSlice,
} from "@voidmix/ui/components/execution-time-breakdown";
import { Switch } from "@voidmix/ui/components/switch";

const minute = 60_000;
const slices: TimeSlice[] = [
  { id: "work", label: "Working", ms: (18 * 60 + 15) * minute },
  { id: "review", label: "Waiting for review", ms: (4 * 60 + 20) * minute },
  { id: "idle", label: "Idle", ms: (2 * 60 + 15) * minute },
  { id: "setup", label: "Setup", ms: (60 + 10) * minute },
];

export default function Example() {
  const [live, setLive] = useState(true);

  return (
    <div className="mx-auto grid w-full max-w-[480px] min-w-0 justify-items-start gap-4">
      <ExecutionTimeBreakdown
        slices={slices}
        live={live}
        onAction={() => console.log("Opened time split details")}
      />
      <Switch
        size="sm"
        label="Live run"
        checked={live}
        onChange={(event) => setLive(event.target.checked)}
      />
    </div>
  );
}
