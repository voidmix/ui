import { useState } from "react";
import { Switch } from "@voidmix/ui/components/switch";
export default function Example() {
  const [compact, setCompact] = useState(false);

  return (
    <div className="mx-auto flex w-full max-w-[380px] flex-col gap-3">
      <div className="rounded-xl border border-border/70 bg-card px-4 shadow-xs">
        <div
          className={
            compact
              ? "divide-y divide-border/50 [&>*]:py-2"
              : "divide-y divide-border/50 [&>*]:py-3.5"
          }
        >
          <Switch
            className="block w-full"
            placement="end"
            label="Daily digest"
            description="Approvals waiting, runs that finished or failed"
            defaultChecked
          />
          <Switch
            className="block w-full"
            placement="end"
            label="Weekly usage report"
            description="Credits spent and the busiest agents, every Monday"
          />
          <Switch
            className="block w-full"
            placement="end"
            label="Hold pushes at night"
            description="Mobile pushes wait until morning"
            defaultChecked
          />
          <Switch
            className="block w-full"
            placement="end"
            label="Sound on new messages"
            description="Needs the desktop app"
            disabled
          />
        </div>
      </div>
      <div className="ps-1">
        <Switch
          size="sm"
          label="Compact rows"
          checked={compact}
          onChange={(e) => setCompact(e.currentTarget.checked)}
        />
      </div>
    </div>
  );
}
