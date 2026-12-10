import { useState } from "react";
import {
  ExtractionReview,
  type FailureCase,
  type ReviewDoc,
} from "@voidmix/ui/components/extraction-review";
import { DemoGlyph } from "./demo-glyph";

const DOCS: ReviewDoc[] = [
  {
    id: "scan",
    short: "Master scan",
    source: { name: "Frame vault", logo: <DemoGlyph name="Folder" /> },
    title: "Scan log · The Night Tram",
    meta: "Inez Duarte · 21 Nov 2026",
    text: "NR-021 — The Night Tram. The 16 mm master was scanned at 23.976 fps with a 05:12 running time. The 24 fps proxy is for thumbnails only. Keep the original English cue track.",
    fields: [
      { id: "reel_id", label: "reel_id", type: "string", value: "NR-021", quote: "NR-021" },
      { id: "format", label: "format", type: "enum", value: "16 mm", quote: "16 mm master" },
      {
        id: "source_fps",
        label: "source_fps",
        type: "number",
        value: "23.976",
        quote: "23.976 fps",
      },
      {
        id: "runtime",
        label: "runtime",
        type: "string",
        value: "05:12",
        quote: "05:12 running time",
      },
      {
        id: "cue_count",
        label: "cue_count",
        type: "number",
        value: "64",
        from: {
          source: "Caption bench",
          logo: <DemoGlyph name="Terminal" />,
          call: 'captions.inspect("NR-021")',
          record: "English source track · 64 cues",
        },
      },
    ],
  },
  {
    id: "release",
    short: "Rights hold",
    source: { name: "Rights ledger", logo: <DemoGlyph name="Key" /> },
    title: "Release review · Station Voices",
    meta: "Rights desk · 21 Nov 2026",
    text: "Release MR-503 covers the Station Voices interview. The contributor signature is missing. Keep this reel out of the public program; the reference copy may remain in the archive.",
    fields: [
      { id: "release_id", label: "release_id", type: "string", value: "MR-503", quote: "MR-503" },
      {
        id: "cleared",
        label: "cleared",
        type: "boolean",
        value: "false",
        quote: "signature is missing",
      },
      {
        id: "restriction",
        label: "restriction",
        type: "enum",
        value: "Archive only",
        quote: "may remain in the archive",
      },
    ],
  },
  {
    id: "booking",
    short: "Projection booking",
    source: { name: "Projection room", logo: <DemoGlyph name="Calendar" /> },
    title: "Night Reels rehearsal reservation",
    meta: "Projection · Booking PR-271",
    text: "Studio 2 is reserved at 19:40 on November 21, 2026. Bring two cleared reels and the corrected English captions. The room seats 18.",
    fields: [
      { id: "room", label: "room", type: "string", value: "Studio 2", quote: "Studio 2" },
      {
        id: "start_date",
        label: "start_date",
        type: "date",
        value: "2026-11-21",
        quote: "November 21, 2026",
      },
      { id: "capacity", label: "capacity", type: "number", value: "18", quote: "seats 18" },
    ],
  },
];

const INITIAL_CASES: FailureCase[] = [
  {
    id: "fc-timebase",
    field: "source_fps",
    source: "Frame vault",
    logo: <DemoGlyph name="Folder" />,
    wrong: "24",
    right: "23.976",
    reason: "Read the thumbnail proxy rate instead of the master rate.",
    lesson: "Use the source rate when calculating caption offsets.",
    avoided: 11,
  },
  {
    id: "fc-rights",
    field: "cleared",
    source: "Rights ledger",
    logo: <DemoGlyph name="Key" />,
    wrong: "true",
    right: "false",
    reason: "Treated an archived release form as signed.",
    lesson: "An explicit contributor signature is required for clearance.",
    avoided: 4,
  },
];

export default function Example() {
  const [cases, setCases] = useState<FailureCase[]>(INITIAL_CASES);

  return (
    <div className="mx-auto w-full max-w-[780px]">
      <ExtractionReview
        docs={DOCS}
        cases={cases}
        model={{
          id: "field-extractor",
          name: "Archive extractor",
          subtitle: "Scan and rights records",
        }}
        onSaveCase={(c: FailureCase) => {
          setCases((prev) => [c, ...prev]);
          console.log(`Saved failure case for ${c.field}`);
        }}
      />
    </div>
  );
}
