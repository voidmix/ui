import { useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { Drawer, type DrawerSide, type DrawerSnapPoint } from "@voidmix/ui/components/drawer";
import { SegmentedControl } from "@voidmix/ui/components/segmented-control";

const snapPoints = ["16rem", 0.85];
const events = [
  ["09:42:00", "Run queued", "A push to canary started the release."],
  ["09:42:03", "Runner connected", "The build worker picked up the job."],
  ["09:42:07", "Source checked out", "The release uses the pinned commit."],
  ["09:42:12", "Dependencies restored", "The lockfile matched the build cache."],
  ["09:42:24", "Type checks passed", "All workspace packages compiled."],
  ["09:42:38", "Browser tests passed", "The preview passed its interaction checks."],
  ["09:42:45", "Release published", "Production is serving the new build."],
];

export default function Example() {
  const [side, setSide] = useState<DrawerSide>("bottom");
  const [point, setPoint] = useState<DrawerSnapPoint | null>(snapPoints[0]);
  const expanded = point === snapPoints[1];
  return (
    <div className="flex flex-col items-center gap-4 py-6">
      <SegmentedControl<DrawerSide>
        size="sm"
        aria-label="Drawer placement"
        options={[
          { value: "bottom", label: "Bottom" },
          { value: "top", label: "Top" },
          { value: "left", label: "Left" },
          { value: "right", label: "Right" },
        ]}
        value={side}
        onChange={setSide}
      />
      <Drawer
        key={side}
        {...(side === "bottom"
          ? { side, snapPoints, snapPoint: point, onSnapPointChange: setPoint }
          : { side })}
        title="Run activity"
        description="Production release · canary"
        trigger={<Button>View run activity</Button>}
        footer={
          side === "bottom" && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPoint(snapPoints[expanded ? 0 : 1])}
            >
              {expanded ? "Collapse sheet" : "Expand sheet"}
            </Button>
          )
        }
      >
        <ol aria-label="Release events" className="divide-y divide-border">
          {events.map(([time, label, detail]) => (
            <li key={time} className="grid grid-cols-[auto_1fr] items-baseline gap-3 py-3">
              <time className="font-mono text-xs text-muted-foreground">{time}</time>
              <div className="min-w-0">
                <p className="text-sm font-medium">{label}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">{detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </Drawer>
    </div>
  );
}
