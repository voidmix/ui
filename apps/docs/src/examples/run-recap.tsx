import { useState } from "react";
import { RunRecap, type RecapEvent } from "@voidmix/ui/components/run-recap";
import { Button } from "@voidmix/ui/components/button";
import { Switch } from "@voidmix/ui/components/switch";

import { DemoGlyph } from "./demo-glyph";

const UNTIL = Date.UTC(2026, 10, 21, 22, 0);
const MINUTE = 60_000;
const SINCE = UNTIL - 230 * MINUTE;
const at = (minutes: number) => SINCE + minutes * MINUTE;

const REVIEW_NOTES: Record<string, string> = {
  "needs-rights":
    "Station Voices can be cataloged, but the signed contributor release is required before it enters the public program.",
  "needs-mix":
    "The cleaned track removes the hum. The original preserves the projector rhythm in the opening 14 seconds.",
  "needs-booking":
    "Studio 2 is available on Saturday. The projectionist needs the source reels and corrected captions.",
};

const EVENTS: RecapEvent[] = [
  {
    id: "done-ingest",
    at: at(11),
    kind: "done",
    title: "Indexed five master scans",
    detail: "Checksums match the archival catalog",
    logo: <DemoGlyph name="Folder" />,
    count: 5,
  },
  {
    id: "done-markers",
    at: at(34),
    kind: "done",
    title: "Logged the cuts in Blue Hour Signal",
    detail: "36 shot boundaries in the camera log",
    logo: <DemoGlyph name="Database" />,
    count: 36,
  },
  {
    id: "fail-proxy",
    at: at(60),
    kind: "failed",
    title: "Validate the thumbnail proxy",
    detail: "Frame rate differs from the original source",
    logo: <DemoGlyph name="Terminal" />,
  },
  {
    id: "done-cues",
    at: at(79),
    kind: "done",
    title: "Verified The Night Tram’s subtitles",
    detail: "64 cue offsets use the 23.976 fps scan",
    logo: <DemoGlyph name="Terminal" />,
    count: 64,
  },
  {
    id: "needs-rights",
    at: at(103),
    kind: "needs",
    title: "Hold Station Voices",
    detail: "The interview release is unsigned",
    logo: <DemoGlyph name="Key" />,
    action: "Confirm hold",
    doneLabel: "On hold",
  },
  {
    id: "done-intake",
    at: at(114),
    kind: "done",
    title: "Filed the intake catalog",
    detail: "The projection team can find masters by reel ID",
    logo: <DemoGlyph name="Notion" />,
  },
  {
    id: "fail-audio",
    at: at(151),
    kind: "failed",
    title: "Read the noisy proxy track",
    detail: "The exported mono track clipped at the opening cue",
    logo: <DemoGlyph name="Database" />,
  },
  {
    id: "needs-mix",
    at: at(160),
    kind: "needs",
    title: "Keep the original projector sound?",
    detail: "Both mixes preserve the dialogue",
    logo: <DemoGlyph name="Terminal" />,
    action: "Keep original",
    doneLabel: "Mix chosen",
  },
  {
    id: "done-manifest",
    at: at(172),
    kind: "done",
    title: "Staged the rehearsal manifest",
    detail: "Two reels and 89 verified subtitles",
    logo: <DemoGlyph name="Folder" />,
    count: 2,
  },
  {
    id: "needs-booking",
    at: at(211),
    kind: "needs",
    title: "Confirm the Studio 2 cue check",
    detail: "Saturday rehearsal · two source reels",
    logo: <DemoGlyph name="Calendar" />,
    action: "Confirm slot",
    doneLabel: "Confirmed",
  },
];

export default function Example() {
  const [replayKey, setReplayKey] = useState(0);
  const [board, setBoard] = useState(true);
  const [reviewing, setReviewing] = useState<RecapEvent | null>(null);

  const handleAction = (event: RecapEvent, action: "primary" | "review") => {
    if (action === "review") {
      setReviewing(event);
      return;
    }
    return new Promise<void>((resolve) => {
      window.setTimeout(() => {
        setReviewing((cur) => (cur?.id === event.id ? null : cur));
        resolve();
      }, 650);
    });
  };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Switch
          label="Show board"
          size="sm"
          checked={board}
          onChange={(e) => setBoard(e.target.checked)}
        />
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setReviewing(null);
            setReplayKey((k) => k + 1);
          }}
        >
          Replay
        </Button>
      </div>
      <RunRecap
        key={replayKey}
        title="Night Reels handover"
        since={SINCE}
        until={UNTIL}
        events={EVENTS}
        board={board}
        limit={3}
        onAction={handleAction}
      />
      {reviewing ? (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg bg-foreground/[0.03] px-3.5 py-2.5 text-xs text-muted-foreground shadow-[0_0_0_0.5px_var(--border)]">
          <div className="grid min-w-0 flex-1 gap-0.5">
            <span className="font-medium text-foreground">Review · {reviewing.title}</span>
            <span>{REVIEW_NOTES[reviewing.id] ?? reviewing.detail}</span>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setReviewing(null)}>
            Close
          </Button>
        </div>
      ) : null}
    </div>
  );
}
