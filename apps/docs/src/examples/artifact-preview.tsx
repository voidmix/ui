import { ArtifactPreview, type ArtifactVersion } from "@voidmix/ui/components/artifact-preview";
import { archiveClips, archiveEvidenceFile, readyCueCount } from "./archive-review";

const rows = archiveClips.map(({ id, title, cues, outcome }) => ({
  name: title,
  draft: `${id},${title},${cues},Unreviewed`,
  approved: `${id},${title},${cues},${outcome}`,
  outcome,
}));
const header = "reel,title,cues,decision";

const versions: ArtifactVersion[] = [
  {
    id: "reviewed",
    label: "v2 · Reviewed",
    timestamp: "19:40 UTC",
    summary: `Two reels ready with ${readyCueCount} cues`,
    code: [header, ...rows.map((row) => row.approved)].join("\n"),
    diff: [`  ${header}`, ...rows.flatMap((row) => [`- ${row.draft}`, `+ ${row.approved}`])],
    preview: (
      <dl className="divide-y divide-border rounded-control border border-border bg-card text-sm">
        {rows.map((row) => (
          <div key={row.name} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-3 py-3">
            <dt>{row.name}</dt>
            <dd className={row.outcome === "Ready" ? "text-success" : "text-warning"}>
              {row.outcome}
            </dd>
          </div>
        ))}
      </dl>
    ),
  },
  {
    id: "intake",
    label: "v1 · Intake",
    timestamp: "19:14 UTC",
    summary: "Three masters received and awaiting review",
    code: [header, ...rows.map((row) => row.draft)].join("\n"),
    preview: (
      <ul className="divide-y divide-border rounded-control border border-border bg-card text-sm">
        {rows.map((row) => (
          <li key={row.name} className="px-3 py-3">
            {row.name}
          </li>
        ))}
      </ul>
    ),
  },
];

export default function Example() {
  return (
    <ArtifactPreview
      title="Screening manifest"
      filename={archiveEvidenceFile}
      versions={versions}
    />
  );
}
