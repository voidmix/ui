import {
  CitedAnswer,
  type CitedSegment,
  type CitedSource,
} from "@voidmix/ui/components/cited-answer";

const SOURCES: CitedSource[] = [
  {
    id: "master",
    title: "The Night Tram · scan record NR-021",
    site: "Meridian frame vault",
    url: "https://example.com/meridian/reels/nr-021",
    date: "Nov 18, 2026",
    quote: "The final source scan uses 23.976 fps. The 24 fps proxy is for thumbnails only.",
    highlight: ["23.976 fps", "for thumbnails only"],
  },
  {
    id: "alignment",
    title: "Night Reels cue alignment report",
    site: "Caption bench",
    url: "https://example.com/meridian/reviews/nr-206",
    date: "Nov 21, 2026",
    quote:
      "All 64 cues for The Night Tram now align at the source timebase. The original track remains available.",
    highlight: ["All 64 cues", "source timebase"],
  },
  {
    id: "rights",
    title: "Station Voices · contributor release",
    site: "Rights ledger",
    url: "https://example.com/meridian/rights/nr-033",
    date: "Nov 21, 2026",
    quote:
      "Contributor signature outstanding. Keep Station Voices out of public programs until the release is complete.",
    highlight: ["signature outstanding", "out of public programs"],
  },
];

const SEGMENTS: CitedSegment[] = [
  {
    text: "Take the original 23.976 fps scan of The Night Tram to rehearsal. The 24 fps proxy is only for thumbnails.",
    cite: ["master"],
  },
  {
    text: "The corrected track now lines up all 64 subtitle cues against the source. Keep the previous track with the original scan.",
    cite: ["alignment"],
  },
  {
    paragraph: true,
    text: "Leave Station Voices off the program while the interview release is unsigned.",
    cite: ["rights"],
  },
  { text: "The two cleared reels can still be rehearsed together." },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[500px]">
      <CitedAnswer
        segments={SEGMENTS}
        sources={SOURCES}
        pagesRead={3}
        action={{ label: "Follow up", onClick: () => console.log("Started follow-up question") }}
      />
    </div>
  );
}
