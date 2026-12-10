import { useEffect, useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { RunCheckpoints, type Checkpoint } from "@voidmix/ui/components/run-checkpoints";
import { DemoGlyph } from "./demo-glyph";
import { usePreviewSteps } from "./use-preview-steps";

const run: Checkpoint[] = [
  {
    id: "brief",
    title: "Loaded the Night Reels manifest",
    icon: <DemoGlyph name="Slack" />,
    at: 9_000,
    cost: 0.02,
  },
  {
    id: "scaffold",
    parent: "brief",
    title: "Indexed three master scans",
    icon: <DemoGlyph name="GitHub" />,
    at: 30_000,
    files: 4,
    cost: 0.06,
  },
  {
    id: "copy",
    parent: "scaffold",
    title: "Grouped subtitle tracks by language",
    icon: <DemoGlyph name="Notion" />,
    at: 47_000,
    files: 1,
    cost: 0.05,
  },
  {
    id: "table",
    parent: "copy",
    title: "Measured drift at the final cue",
    icon: <DemoGlyph name="GitHub" />,
    at: 81_000,
    files: 3,
    cost: 0.11,
  },
  {
    id: "checkout",
    parent: "table",
    title: "Validated cues against the proxy",
    icon: <DemoGlyph name="Database" />,
    at: 122_000,
    files: 5,
    cost: 0.14,
  },
  {
    id: "failed",
    parent: "checkout",
    title: "The proxy timebase failed verification",
    icon: <DemoGlyph name="Chrome" />,
    at: 148_000,
    cost: 0.05,
    status: "failed",
  },
  {
    id: "elements",
    parent: "table",
    title: "Recalculated offsets from the original scan",
    icon: <DemoGlyph name="Database" />,
    at: 186_000,
    files: 3,
    cost: 0.11,
  },
  {
    id: "tests",
    parent: "elements",
    title: "All 64 cues matched the picture",
    icon: <DemoGlyph name="Chrome" />,
    at: 210_000,
    cost: 0.04,
  },
  {
    id: "pull",
    parent: "tests",
    title: "Saved a separate rehearsal track",
    icon: <DemoGlyph name="GitHub" />,
    at: 221_000,
    files: 1,
    cost: 0.03,
  },
];

const followups = [
  { title: "Forked at the source scan", icon: "GitHub", files: 2, cost: 0.05 },
  { title: "Checked the final cue against the master", icon: "Database", files: 2, cost: 0.06 },
  { title: "Exported a caption preview", icon: "Folder", files: 1, cost: 0.03 },
];

export default function Example() {
  const [branch, setBranch] = useState<Checkpoint[] | null>(null);
  const [paused, setPaused] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const { ref, step, reduced, restart } = usePreviewSteps(run.length, 1300, {
    repeatAfter: 5200,
    paused: !!branch || paused || inspecting,
  });
  const checkpoints =
    branch ??
    run.slice(0, step + 1).map<Checkpoint>((cp, i) => ({
      ...cp,
      status: i === step ? "running" : (cp.status ?? "done"),
    }));
  const head = checkpoints[checkpoints.length - 1];

  useEffect(() => {
    if (!branch || head.status !== "running") return;
    const timer = window.setTimeout(() => {
      setBranch(branch.map((cp) => (cp.id === head.id ? { ...cp, status: "done" } : cp)));
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [branch, head.id, head.status]);

  function rewind(cp: Checkpoint) {
    const attempt = checkpoints.filter((c) => c.id.startsWith("retry-")).length;
    const spec = followups[attempt % followups.length];
    setBranch([
      ...checkpoints.map<Checkpoint>((c) =>
        c.status === "running" ? { ...c, status: "stopped" } : c,
      ),
      {
        ...spec,
        icon: <DemoGlyph name={spec.icon} />,
        id: `retry-${attempt}`,
        parent: cp.id,
        status: "running",
        at: (head.at ?? 0) + 24_000,
      },
    ]);
  }

  return (
    <div ref={ref} className="mx-auto w-full max-w-[480px] min-h-[320px]">
      {(!reduced || branch) && (
        <div className="mb-2 flex items-center justify-end gap-1">
          {!branch && (
            <Button size="sm" variant="ghost" onClick={() => setPaused(!paused)}>
              {paused ? "Resume" : "Pause"}
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setBranch(null);
              setPaused(false);
              restart();
            }}
          >
            {reduced ? "Reset" : "Replay"}
          </Button>
        </div>
      )}
      <div
        onFocusCapture={() => setInspecting(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setInspecting(false);
        }}
      >
        <RunCheckpoints
          title="Checkpoints"
          task="Restore The Night Tram’s captions"
          checkpoints={checkpoints}
          head={head.id}
          onRewind={rewind}
        />
      </div>
    </div>
  );
}
