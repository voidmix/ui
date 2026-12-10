import { useEffect, useState } from "react";
import {
  LiveRunSummary,
  type AgentRunState,
  type AgentRunStep,
} from "@voidmix/ui/components/live-run-summary";
import { DemoGlyph } from "./demo-glyph";
const STEP_SPECS: Array<{
  id: string;
  label: string;
  kind: AgentRunStep["kind"];
  icon: string;
  tool: string;
  detail: string;
  output: string;
  costDelta: number;
}> = [
  {
    id: "master",
    label: "Find The Night Tram's master",
    kind: "search",
    icon: "Folder",
    tool: "vault.find_master",
    detail: "NR-021 · source scan",
    output: "Loaded nr-021-master.mov at 23.976 fps.",
    costDelta: 0.004,
  },
  {
    id: "cues",
    label: "Find the last matching frame",
    kind: "read",
    icon: "Terminal",
    tool: "frames.inspect",
    detail: "Frame 7,481 · final subtitle cue",
    output: "The proxy is tagged at 24 fps. The last cue is late.",
    costDelta: 0.009,
  },
  {
    id: "align",
    label: "Rebuild the subtitle offsets",
    kind: "edit",
    icon: "Terminal",
    tool: "captions.align",
    detail: "English cue track · 64 cues",
    output: "Created a separate aligned track and kept the original.",
    costDelta: 0.016,
  },
  {
    id: "verify",
    label: "Verify the corrected track",
    kind: "run",
    icon: "Database",
    tool: "captions.verify",
    detail: "Tolerance 120 ms",
    output: "All 64 cues are within tolerance. Maximum drift is 36 ms.",
    costDelta: 0.006,
  },
  {
    id: "stage",
    label: "Stage the corrected track for rehearsal",
    kind: "run",
    icon: "Folder",
    tool: "projection.stage",
    detail: "NR-206 · rehearsal only",
    output: "Added NR-021 and its corrected captions to the rehearsal package.",
    costDelta: 0.002,
  },
  {
    id: "queue",
    label: "Notify the projection desk",
    kind: "web",
    icon: "Calendar",
    tool: "projection.queue_check",
    detail: "Studio 2 · first cue check",
    output: "The projection desk has the manifest and the cue report.",
    costDelta: 0.003,
  },
];

export default function Example() {
  const [runState, setRunState] = useState<AgentRunState>("running");
  const [activeIndex, setActiveIndex] = useState(1);
  const [since, setSince] = useState(() => Date.now() - 8_000);
  const [until, setUntil] = useState<number | undefined>(undefined);
  const [cost, setCost] = useState(0.014);
  const [approvalCleared, setApprovalCleared] = useState(false);

  useEffect(() => {
    if (runState !== "running") return;
    const timer = window.setInterval(() => {
      setActiveIndex((idx) => {
        if (idx === 4 && !approvalCleared) {
          setRunState("waiting");
          return idx;
        }
        const next = idx + 1;
        setCost((c) => Number((c + (STEP_SPECS[idx]?.costDelta ?? 0.006)).toFixed(3)));
        if (next >= STEP_SPECS.length) {
          setRunState("finished");
          setUntil(Date.now());
          return STEP_SPECS.length;
        }
        return next;
      });
    }, 2400);
    return () => window.clearInterval(timer);
  }, [runState, approvalCleared]);

  const steps: AgentRunStep[] = STEP_SPECS.map((spec, i) => ({
    id: spec.id,
    label: spec.label,
    kind: spec.kind,
    icon: <DemoGlyph name={spec.icon} />,
    tool: spec.tool,
    detail: spec.detail,
    output: i < activeIndex ? spec.output : undefined,
    took: i < activeIndex ? 1800 + i * 700 : undefined,
    state:
      i < activeIndex
        ? "done"
        : i === activeIndex &&
            (runState === "running" || runState === "waiting" || runState === "paused")
          ? "running"
          : "queued",
  }));

  const currentSpec = STEP_SPECS[Math.min(activeIndex, STEP_SPECS.length - 1)];

  const restart = () => {
    setRunState("running");
    setActiveIndex(0);
    setSince(Date.now());
    setUntil(undefined);
    setCost(0.002);
    setApprovalCleared(false);
  };

  return (
    <div className="mx-auto w-full max-w-[380px]">
      <LiveRunSummary
        state={runState}
        agent={{
          name: "Claude Opus 5.5",
          role: "Caption bench · Night Reels",
          mark: <DemoGlyph name="Claude" />,
        }}
        steps={steps}
        current={
          runState === "running" || runState === "paused"
            ? {
                label: currentSpec.label,
                kind: currentSpec.kind,
                icon: <DemoGlyph name={currentSpec.icon} />,
              }
            : undefined
        }
        ask={
          runState === "waiting"
            ? {
                title: "Stage the corrected captions for rehearsal?",
                command: "reel=NR-021 timebase=24000/1001 target=rehearsal",
                icon: <DemoGlyph name="Terminal" />,
              }
            : undefined
        }
        outcome={
          runState === "finished"
            ? { added: 64, removed: 0, files: 1, note: "Caption track queued for rehearsal" }
            : undefined
        }
        since={since}
        until={until}
        cost={cost}
        onPause={() => setRunState("paused")}
        onResume={() => setRunState("running")}
        onCancel={() => {
          setRunState("cancelled");
          setUntil(Date.now());
        }}
        onAllow={() => {
          setApprovalCleared(true);
          setRunState("running");
        }}
        onDecline={() => {
          setRunState("cancelled");
          setUntil(Date.now());
        }}
        onRetry={restart}
      />
    </div>
  );
}
