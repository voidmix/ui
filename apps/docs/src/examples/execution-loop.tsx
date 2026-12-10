import { useEffect, useState } from "react";
import {
  ExecutionLoop,
  type LoopArtifact,
  type LoopBack,
  type LoopStep,
} from "@voidmix/ui/components/execution-loop";
import { Button } from "@voidmix/ui/components/button";
const ClaudeLogo = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M8 1.5v13M1.5 8h13M3.4 3.4l9.2 9.2M12.6 3.4l-9.2 9.2"
      stroke="#d97757"
      strokeWidth="1.65"
      strokeLinecap="round"
    />
  </svg>
);

const OpenAILogo = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="5.4" stroke="currentColor" strokeWidth="1.35" />
    <circle cx="8" cy="8" r="2.1" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

const GeminiLogo = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M8 1.5c.6 3.7 2.8 5.9 6.5 6.5-3.7.6-5.9 2.8-6.5 6.5-.6-3.7-2.8-5.9-6.5-6.5 3.7-.6 5.9-2.8 6.5-6.5Z"
      fill="#4285f4"
    />
  </svg>
);

const GitHubLogo = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M8 1.6a6.4 6.4 0 0 0-2.02 12.47c.32.06.44-.14.44-.31v-1.1c-1.79.39-2.16-.86-2.16-.86-.29-.74-.72-.94-.72-.94-.59-.4.04-.39.04-.39.65.05 1 .67 1 .67.58 1 1.52.71 1.89.54.06-.42.23-.71.41-.87-1.43-.16-2.93-.71-2.93-3.17 0-.7.25-1.28.66-1.73-.07-.16-.29-.81.06-1.69 0 0 .54-.17 1.77.66a6.1 6.1 0 0 1 3.22 0c1.23-.83 1.77-.66 1.77-.66.35.88.13 1.53.06 1.69.41.45.66 1.03.66 1.73 0 2.47-1.5 3.01-2.94 3.17.23.2.44.59.44 1.19v1.77c0 .17.12.37.44.31A6.4 6.4 0 0 0 8 1.6Z"
    />
  </svg>
);

const LinearLogo = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="5.5" stroke="#5e6ad2" strokeWidth="1.4" />
    <path
      d="M4.2 10.2l5.6-5.6M6 12l5.8-5.8"
      stroke="#5e6ad2"
      strokeWidth="1.35"
      strokeLinecap="round"
    />
  </svg>
);

const TerminalLogo = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M3 5l3.5 3L3 11M8 11h5"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ChromeLogo = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="5.5" stroke="#3b82f6" strokeWidth="1.4" />
    <circle cx="8" cy="8" r="2.2" fill="#3b82f6" />
  </svg>
);

const ShieldLogo = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M8 2.2l4.8 1.8v3.7c0 3-2 5-4.8 6.1-2.8-1.1-4.8-3.1-4.8-6.1V4L8 2.2Z"
      stroke="#10b981"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
);

const CodeLogo = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M5.5 4.5L2.5 8l3 3.5M10.5 4.5l3 3.5-3 3.5"
      stroke="#6366f1"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

function StationMapPreview({ mobile, overlap }: { mobile?: boolean; overlap?: boolean }) {
  return (
    <div className="flex size-full justify-center bg-muted/60 p-2">
      <div
        className={`grid size-full content-start gap-1.5 rounded-control border border-border bg-card p-2 ${mobile ? "max-w-36" : ""}`}
      >
        <div className="flex items-center justify-between gap-2 text-[8px]">
          <strong>Pier 4</strong>
          <span className="text-muted-foreground">06:30 UTC</span>
        </div>
        <div
          className="relative grid h-10 grid-cols-[1fr_0.3fr_1fr] items-center gap-0.5"
          aria-hidden="true"
        >
          <span className={`h-1 rounded-l-full ${overlap ? "bg-destructive" : "bg-success"}`} />
          <span
            className={`h-6 rounded-sm bg-destructive/15 border border-dashed border-destructive/60 ${overlap ? "" : "translate-y-3"}`}
          />
          <span className={`h-1 rounded-r-full ${overlap ? "bg-destructive" : "bg-success"}`} />
        </div>
        <span
          className={`text-[8px] leading-tight ${overlap ? "text-destructive" : "text-foreground"}`}
        >
          {overlap ? "Barrier P4-03 intersects route" : "Approach via the inland gate"}
        </span>
      </div>
    </div>
  );
}

const INITIAL_STEPS: LoopStep[] = [
  {
    id: "plan",
    label: "Plan",
    status: "done",
    model: "Claude Opus 4",
    logo: <ClaudeLogo />,
    summary: "Plan the closure and two alternate routes",
    time: 66_000,
    tokens: 15_400,
    tools: [
      { name: "Linear", logo: <LinearLogo /> },
      { name: "GitHub", logo: <GitHubLogo /> },
    ],
  },
  {
    id: "build",
    label: "Map edit",
    status: "running",
    model: "GPT-5.1 Codex",
    logo: <OpenAILogo />,
    summary: "Shifting the approach route to the inland gate",
    time: 192_000,
    tokens: 61_000,
    progress: 0.48,
    tools: [
      { name: "Terminal", logo: <TerminalLogo /> },
      { name: "TypeScript", logo: <CodeLogo /> },
      { name: "GitHub", logo: <GitHubLogo /> },
      { name: "Vite" },
    ],
  },
  {
    id: "qa",
    label: "Route check",
    status: "queued",
    model: "Gemini 2.5 Pro",
    logo: <GeminiLogo />,
    tools: [
      { name: "Chrome", logo: <ChromeLogo /> },
      { name: "Playwright", logo: <TerminalLogo /> },
    ],
  },
  {
    id: "review",
    label: "Review",
    status: "queued",
    model: "Claude Sonnet",
    logo: <ClaudeLogo />,
    tools: [{ name: "GitHub", logo: <GitHubLogo /> }],
  },
  {
    id: "security",
    label: "Dispatch",
    status: "queued",
    model: "GPT-5",
    logo: <OpenAILogo />,
    tools: [{ name: "Semgrep", logo: <ShieldLogo /> }],
  },
];

const INITIAL_LOOPS: LoopBack[] = [
  {
    from: "qa",
    to: "build",
    label: "boundary crossed",
    count: 2,
    reasons: ["The route crosses the closed walkway", "The signpost still names the east ramp"],
  },
  {
    from: "review",
    to: "build",
    label: "changes requested",
    count: 1,
    reasons: ["Add a step-free alternative for the morning crew"],
  },
];

const INITIAL_ARTIFACTS: LoopArtifact[] = [
  {
    id: "s1",
    kind: "screenshot",
    step: "qa",
    title: "Route crosses the closure",
    meta: "Map revision 41 · handheld",
    status: "fail",
    logo: <ChromeLogo />,
    preview: <StationMapPreview mobile overlap />,
  },
  {
    id: "l1",
    kind: "log",
    step: "build",
    title: "Map export log",
    meta: "3.8s · 126 features",
    status: "pass",
    logo: <TerminalLogo />,
    lines: [
      "> export map revision=41 validate_features=true",
      "✓ required station codes present",
      "✓ 126 features normalized",
      "✓ exported in 3.8s",
    ],
  },
  {
    id: "l2",
    kind: "log",
    step: "qa",
    title: "Access checks",
    meta: "11 passed · 1 failed",
    status: "fail",
    logo: <TerminalLogo />,
    lines: [
      "✓ inland gate remains open",
      "✓ route stays step-free",
      "✗ route crosses the closed walkway",
      "  Move the route outside barrier P4-03",
    ],
  },
  {
    id: "s2",
    kind: "screenshot",
    step: "qa",
    title: "Alternate route",
    meta: "Map revision 42 · overview",
    status: "pending",
    logo: <ChromeLogo />,
    preview: <StationMapPreview />,
  },
];

const STEP_SUMMARIES: Record<string, string> = {
  build: "Moved the route to the inland gate",
  qa: "Verifying both accessible approaches",
  review: "Checking the release notes against the map",
  security: "Confirming the harbor desk has the approved map",
};

const LOOP_REASONS = [
  "The walking route crosses barrier P4-03",
  "The signpost points to the previous entrance",
  "The inland gate appears closed outside its scheduled hours",
];

export default function Example() {
  const [steps, setSteps] = useState<LoopStep[]>(INITIAL_STEPS);
  const [loops, setLoops] = useState<LoopBack[]>(INITIAL_LOOPS);
  const [artifacts, setArtifacts] = useState<LoopArtifact[]>(INITIAL_ARTIFACTS);
  const [reasonIdx, setReasonIdx] = useState(0);

  // Gently advance the active step's progress bar while running
  useEffect(() => {
    const id = window.setInterval(() => {
      setSteps((prev) =>
        prev.map((s) =>
          s.status === "running" && typeof s.progress === "number"
            ? {
                ...s,
                progress: s.progress >= 0.92 ? 0.24 : Number((s.progress + 0.08).toFixed(2)),
                time: (s.time ?? 0) + 1_500,
                tokens: (s.tokens ?? 0) + 420,
              }
            : s,
        ),
      );
    }, 1_500);
    return () => window.clearInterval(id);
  }, []);

  const runningIdx = steps.findIndex((s) => s.status === "running");
  const allDone = steps.every((s) => s.status === "done");

  const advanceStep = () => {
    if (allDone) return;
    const idx = runningIdx === -1 ? 0 : runningIdx;
    const nextIdx = idx + 1;
    setSteps((prev) =>
      prev.map((s, i) => {
        if (i === idx) {
          return {
            ...s,
            status: "done",
            progress: undefined,
            summary: STEP_SUMMARIES[s.id] ?? s.summary,
            time: (s.time ?? 24_000) + 18_000,
            tokens: (s.tokens ?? 12_000) + 8_200,
          };
        }
        if (i === nextIdx) {
          return {
            ...s,
            status: "running",
            progress: 0.32,
            summary: STEP_SUMMARIES[s.id] ?? "Working…",
            time: s.time ?? 14_000,
            tokens: s.tokens ?? 9_400,
          };
        }
        return s;
      }),
    );

    if (steps[nextIdx]?.id === "qa" || steps[idx]?.id === "qa") {
      setArtifacts((prev) =>
        prev.map((a) => {
          if (a.id === "s2") return { ...a, status: "pass" };
          if (steps[idx]?.id === "qa" && a.id === "s1") {
            return { ...a, status: "pass", preview: <StationMapPreview mobile /> };
          }
          if (steps[idx]?.id === "qa" && a.id === "l2") {
            return {
              ...a,
              status: "pass",
              meta: "12 passed · 0 failed",
              lines: [
                "✓ inland gate remains open",
                "✓ route stays step-free",
                "✓ new route stays outside the closure",
                "✓ 12 of 12 access checks passed",
              ],
            };
          }
          return a;
        }),
      );
    }
  };

  const triggerLoopback = () => {
    const reason = LOOP_REASONS[reasonIdx % LOOP_REASONS.length];
    setReasonIdx((n) => n + 1);
    setLoops((prev) =>
      prev.map((l) =>
        l.from === "qa" && l.to === "build"
          ? { ...l, count: l.count + 1, reasons: [...(l.reasons ?? []), reason] }
          : l,
      ),
    );
    setSteps((prev) =>
      prev.map((s) => {
        if (s.id === "plan") return { ...s, status: "done" };
        if (s.id === "build") {
          return {
            ...s,
            status: "running",
            progress: 0.28,
            summary: `Fixing: ${reason}`,
            time: (s.time ?? 192_000) + 12_000,
            tokens: (s.tokens ?? 61_000) + 6_500,
          };
        }
        return { ...s, status: "queued", progress: undefined };
      }),
    );
    setArtifacts((prev) =>
      prev.map((a) =>
        a.id === "s1"
          ? { ...a, status: "fail", preview: <StationMapPreview mobile overlap /> }
          : a.id === "l2"
            ? {
                ...a,
                status: "fail",
                meta: "11 passed · 1 failed",
                lines: [
                  "✓ inland gate remains open",
                  "✓ route stays step-free",
                  `✗ FAIL ${reason}`,
                ],
              }
            : a,
      ),
    );
  };

  const reset = () => {
    setSteps(INITIAL_STEPS);
    setLoops(INITIAL_LOOPS);
    setArtifacts(INITIAL_ARTIFACTS);
    setReasonIdx(0);
  };

  return (
    <div className="mx-auto grid w-full max-w-[920px] gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="primary" disabled={allDone} onClick={advanceStep}>
            {allDone ? "Run complete" : "Advance step"}
          </Button>
          <Button size="sm" variant="secondary" onClick={triggerLoopback}>
            Repeat the route check
          </Button>
        </div>
        <Button size="sm" variant="ghost" onClick={reset}>
          Reset
        </Button>
      </div>
      <ExecutionLoop
        title="Review a route change"
        subtitle="Tideglass · station map"
        logo={<GitHubLogo />}
        steps={steps}
        loops={loops}
        artifacts={artifacts}
      />
    </div>
  );
}
