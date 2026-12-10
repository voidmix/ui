import { useState } from "react";
import { DatePicker } from "@voidmix/ui/components/date-picker";

function weekend(day: Date) {
  return day.getDay() === 0 || day.getDay() === 6;
}
export default function Example() {
  const [today] = useState(() => new Date());
  const first = new Date(today);
  first.setDate(first.getDate() + 1);
  while (weekend(first)) first.setDate(first.getDate() + 1);
  return (
    <div className="mx-auto w-full max-w-[320px]">
      <DatePicker
        label="First run"
        defaultValue={first}
        min={today}
        isDateDisabled={weekend}
        hint="Research Agent runs on weekdays only."
      />
    </div>
  );
}
