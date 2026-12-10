import { useRef, useState } from "react";
import { Popover } from "@voidmix/ui/components/popover";
import { Button } from "@voidmix/ui/components/button";

const schedules = ["Every day", "Weekdays", "Every Monday"];
export default function Example() {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(true);
  const [schedule, setSchedule] = useState(schedules[2]);
  const [draft, setDraft] = useState(schedule);
  function close() {
    setDraft(schedule);
    setOpen(false);
  }
  return (
    <div className="mx-auto min-h-[340px] w-full max-w-[420px] text-[13px]">
      <div className="flex flex-wrap items-end gap-2 rounded-lg border border-border/70 bg-card p-3">
        <div className="min-w-0 flex-1 basis-36">
          <p className="font-medium">Weekly digest</p>
          <p className="text-xs text-muted-foreground">
            Summarise merged pull requests in #eng-updates.
          </p>
        </div>
        <Button
          ref={anchor}
          size="sm"
          variant="secondary"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => (open ? close() : setOpen(true))}
        >
          {schedule}
        </Button>
      </div>
      <Popover
        open={open}
        anchor={anchor}
        onClose={close}
        title="Schedule"
        align="end"
        width={276}
        offset={14}
        focusOnOpen={false}
        description="Choose when to post the digest at 9:00."
      >
        <div role="radiogroup" aria-label="Schedule" className="grid gap-1 py-2">
          {schedules.map((item) => (
            <label
              key={item}
              className="flex items-center gap-2 rounded-md p-2 text-[13px] hover:bg-muted"
            >
              <input
                type="radio"
                name="digest-schedule"
                value={item}
                checked={draft === item}
                onChange={() => setDraft(item)}
              />
              {item}
            </label>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={close}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setSchedule(draft);
              setOpen(false);
            }}
          >
            Save
          </Button>
        </div>
      </Popover>
    </div>
  );
}
