import { Button } from "@voidmix/ui/components/button";
import { EmptyState } from "@voidmix/ui/components/empty-state";
import { DemoGlyph } from "./demo-glyph";
export default function Example() {
  return (
    <div className="mx-auto flex w-full max-w-[460px] flex-col gap-4">
      <div>
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
          <span>Schedules</span>
          <span className="tabular-nums opacity-60">0</span>
        </div>
        <EmptyState
          icon={<DemoGlyph name="Calendar" />}
          title="No schedules yet"
          text="Runs you ask an agent to repeat show up here, with their next time."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => console.log("New schedule clicked")}
            >
              + New schedule
            </Button>
          }
        />
      </div>
      <div className="rounded-xl border border-border/70 bg-card p-5 shadow-xs">
        <div className="mb-4 text-[13px] font-medium text-foreground">Run details</div>
        <EmptyState
          bare
          icon={<DemoGlyph name="Terminal" />}
          title="Nothing open"
          text="Pick a run to see its steps, tokens and cost."
        />
      </div>
    </div>
  );
}
