import { DateRangePicker, formatRange } from "@voidmix/ui/components/date-range-picker";
import { useState } from "react";

export default function Example() {
  const [today] = useState(() => new Date());
  const [initiallyOpen] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 768px) and (min-height: 760px)").matches,
  );
  const start = new Date(today);
  start.setDate(today.getDate() - 29);
  return (
    <div className="@container mx-auto flex w-full max-w-[680px] justify-center md:pb-[360px]">
      <DateRangePicker
        today={today}
        defaultValue={{ start, end: today }}
        compare
        defaultCompare="previous"
        defaultOpen={initiallyOpen}
        onChange={(range, _compare, mode) =>
          console.log(
            `Selected ${formatRange(range)}${mode !== "off" ? ` (compare: ${mode})` : ""}`,
          )
        }
      />
    </div>
  );
}
