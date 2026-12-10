import { useEffect, useState } from "react";
import {
  ExecutionTimingChart,
  type TimingHandoff,
  type TimingParticipant,
  type TimingSegment,
} from "@voidmix/ui/components/execution-timing-chart";
const PARTICIPANTS: TimingParticipant[] = [
  { id: "you", name: "You", kind: "person" },
  { id: "lead", name: "Lead" },
  { id: "coder", name: "Coder" },
  { id: "tester", name: "Tester" },
  { id: "reviewer", name: "Reviewer" },
  { id: "docs", name: "Docs" },
];

const FULL_SEGMENTS: TimingSegment[] = [
  { id: "s1", who: "lead", state: "thinking", start: 0.4, end: 4.2, label: "Planning the fix" },
  { id: "s2", who: "lead", state: "tool", start: 4.2, end: 8.4, label: "search_code" },
  {
    id: "s3",
    who: "coder",
    state: "thinking",
    start: 9.0,
    end: 12.2,
    label: "Tracing rounding drift",
  },
  { id: "s4", who: "coder", state: "tool", start: 12.2, end: 18.6, label: "edit_file" },
  { id: "s5", who: "tester", state: "tool", start: 19.2, end: 25.0, label: "run_tests" },
  {
    id: "s6",
    who: "lead",
    state: "waiting",
    start: 25.4,
    end: 29.2,
    label: "Approve tax migration",
  },
  { id: "s7", who: "reviewer", state: "thinking", start: 29.6, end: 33.4, label: "Reviewing diff" },
  { id: "s8", who: "reviewer", state: "tool", start: 33.4, end: 36.8, label: "approve_pr" },
  { id: "s9", who: "docs", state: "tool", start: 37.2, end: 41.0, label: "update_changelog" },
];

const FULL_HANDOFFS: TimingHandoff[] = [
  { id: "h1", from: "you", to: "lead", at: 0.2, label: "Fix the cart total bug" },
  { id: "h2", from: "lead", to: "coder", at: 8.7, label: "Fix EUR rounding in cart.ts" },
  { id: "h3", from: "coder", to: "tester", at: 18.9, label: "Run checkout regression suite" },
  { id: "h4", from: "tester", to: "lead", at: 25.2, label: "All 48 assertions passed" },
  { id: "h5", from: "you", to: "reviewer", at: 29.3, label: "Approved — ship after review" },
  { id: "h6", from: "reviewer", to: "docs", at: 37.0, label: "Add v2.4 release note" },
];

const TOTAL = 42;

export default function Example() {
  const [now, setNow] = useState(21.5);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setNow((cur) => {
        if (cur >= TOTAL) return 2.5;
        return Number((cur + 0.5).toFixed(1));
      });
    }, 350);
    return () => window.clearInterval(timer);
  }, [playing]);

  const activeSegments = FULL_SEGMENTS.filter((s) => s.start <= now).map((s) =>
    s.end !== undefined && s.end <= now ? s : { ...s, end: undefined },
  );
  const activeHandoffs = FULL_HANDOFFS.filter((h) => h.at <= now);

  return (
    <div className="mx-auto grid w-full max-w-[680px] gap-2.5">
      <div className="flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="inline-flex h-7 items-center rounded-md border border-border/70 bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-foreground/[0.04]"
        >
          {playing ? "Pause" : "Play"}
        </button>
        <button
          type="button"
          onClick={() => {
            setNow(1);
            setPlaying(true);
          }}
          className="inline-flex h-7 items-center rounded-md border border-border/70 bg-card px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-foreground/[0.04] hover:text-foreground"
        >
          Replay
        </button>
      </div>
      <ExecutionTimingChart
        title="Fix the cart total"
        participants={PARTICIPANTS}
        segments={activeSegments}
        handoffs={activeHandoffs}
        now={now < TOTAL ? now : undefined}
        duration={44}
      />
    </div>
  );
}
