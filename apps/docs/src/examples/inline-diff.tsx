import { InlineDiff } from "@voidmix/ui/components/inline-diff";

const ORIGINAL =
  "Station Voices opens the public program. Use the 24 fps proxy of The Night Tram and leave captions at the bottom throughout the film.";

const SUGGESTED =
  "Ink on Glass opens the rehearsal. Use the 23.976 fps source scan of The Night Tram and move the 04:22 cue above the handwritten date. Hold Station Voices until Rights receives the signed release.";

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[500px]">
      <InlineDiff
        label="Suggested edit · Rehearsal manifest"
        original={ORIGINAL}
        suggested={SUGGESTED}
        onDone={() => console.log("All inline suggestions reviewed")}
      />
    </div>
  );
}
