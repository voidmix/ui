import { PromptLibrary, type PromptTemplate } from "@voidmix/ui/components/prompt-library";

const TEMPLATES: PromptTemplate[] = [
  {
    id: "cue-check",
    title: "Review subtitle placement",
    category: "Accessibility",
    tone: "blue",
    body: "Review the subtitle track for {{reel}} at {{timebase}}. List cues that overlap on-screen text and cite each timecode.",
    variables: {
      reel: { description: "Reel and asset ID", default: "The Night Tram · NR-021" },
      timebase: { description: "Source frame rate", default: "23.976 fps" },
    },
  },
  {
    id: "rights-hold",
    title: "Summarize a rights hold",
    category: "Rights",
    tone: "amber",
    body: "Summarize why {{asset}} is held. Identify the missing evidence, who can provide it, and which program it affects.",
    variables: { asset: { description: "Held print", default: "Station Voices" } },
  },
  {
    id: "intake",
    title: "Index a new scan",
    category: "Restoration",
    tone: "green",
    body: "Create an intake record for {{reel}} from the scan log. Include format, timebase, checksum, and any information that is missing.",
    variables: { reel: { description: "Scan ID", default: "NR-056" } },
  },
  {
    id: "handover",
    title: "Prepare the projection handover",
    category: "Restoration",
    tone: "red",
    body: "Summarize {{program}} for the projectionist at {{venue}}. Include cleared prints, language tracks, and the first cue to check.",
    variables: {
      program: { description: "Program name", default: "Night Reels" },
      venue: { description: "Projection room", default: "Studio 2" },
    },
  },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[660px]">
      <PromptLibrary
        title="Archive prompt library"
        templates={TEMPLATES}
        defaultValue="cue-check"
        onUse={(_prompt: string, tpl: PromptTemplate) =>
          console.log(`Inserted "${tpl.title}" prompt`)
        }
        onCopy={() => console.log("Prompt copied to clipboard")}
      />
    </div>
  );
}
