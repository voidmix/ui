import { useState } from "react";
import {
  ApprovalReviewStack,
  type ApprovalGate,
  type GateDecision,
} from "@voidmix/ui/components/approval-review-stack";
import { DemoGlyph } from "./demo-glyph";

const INITIAL_GATES: ApprovalGate[] = [
  {
    id: "g-manifest",
    agent: "Restoration desk",
    avatar: <DemoGlyph name="Folder" />,
    kind: "file",
    action: "Take Station Voices out of the rehearsal manifest",
    reason: "Its contributor release is still unsigned.",
    status: "open",
    at: "2m ago",
    diff: [
      {
        file: "program/night-reels.csv",
        lines: [
          { type: "ctx", text: "NR-014,Ink on Glass,ready" },
          { type: "ctx", text: "NR-021,The Night Tram,ready" },
          { type: "del", text: "NR-033,Station Voices,ready" },
          { type: "add", text: "NR-033,Station Voices,rights_hold" },
        ],
      },
    ],
    context: [
      "The two cleared reels have 89 verified captions.",
      "Station Voices stays in the archive catalog for Rights to review.",
    ],
    holds: ["Send the public program", "Export the projection package"],
  },
  {
    id: "g-caption",
    agent: "Caption bench",
    avatar: <DemoGlyph name="Terminal" />,
    kind: "tool",
    action: "Stage the corrected captions for rehearsal",
    reason: "The source runs at 23.976 fps. The proxy was tagged as 24 fps.",
    status: "open",
    at: "4m ago",
    input: 'captions.stage({ reel: "NR-021", timebase: "24000/1001", target: "rehearsal" })',
    context: ["The original English track stays in version history."],
    holds: ["Start the cue check"],
  },
  {
    id: "g-scan",
    agent: "Mastering",
    avatar: <DemoGlyph name="Database" />,
    kind: "tool",
    action: "Verify the three source masters",
    reason: "Every checksum matches the archive record.",
    status: "approved",
    at: "14m ago",
    input: 'vault.verify({ manifest: "NR-206", algorithm: "sha256" })',
  },
];

export default function Example() {
  const [gates, setGates] = useState<ApprovalGate[]>(INITIAL_GATES);

  const handleDecide = (id: string, decision: GateDecision, value?: string) => {
    setGates((prev) =>
      prev.map((g) => (g.id === id ? { ...g, status: decision, note: value || g.note } : g)),
    );
  };

  return (
    <div className="mx-auto w-full max-w-[520px]">
      <ApprovalReviewStack
        title="Rehearsal approvals"
        task="Stage Night Reels"
        gates={gates}
        live
        onDecide={handleDecide}
      />
    </div>
  );
}
