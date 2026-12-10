import { useState } from "react";
import { TimePicker } from "@voidmix/ui/components/time-picker";

export default function Example() {
  const [start, setStart] = useState<string | null>("09:00");
  const [end, setEnd] = useState<string | null>(null);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <div className="mx-auto grid w-full max-w-[300px] gap-5">
      <TimePicker
        label="Run at"
        hourCycle={24}
        value={start}
        onChange={setStart}
        hint={`Every weekday in your time zone (${zone}).`}
      />
      <TimePicker
        label="Don't start after"
        optional
        hourCycle={24}
        value={end}
        onChange={setEnd}
        placeholder="Any time"
        error={start && end && end < start ? "Choose a cutoff after the start time." : undefined}
        hint="Later runs wait until the next weekday."
      />
    </div>
  );
}
