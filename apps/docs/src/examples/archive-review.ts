export const archiveBatch = {
  id: "NR-206",
  title: "Stage a restoration screening",
  lead: "Restoration desk",
  model: "Sonnet",
  seconds: 28.8,
};

export const archiveClips = [
  { id: "NR-014", title: "Ink on Glass", runtime: "02:46", cues: 25, outcome: "Ready" },
  { id: "NR-021", title: "The Night Tram", runtime: "05:12", cues: 64, outcome: "Ready" },
  { id: "NR-033", title: "Station Voices", runtime: "01:18", cues: 31, outcome: "Rights review" },
] as const;

export const readyCueCount = archiveClips
  .filter((clip) => clip.outcome === "Ready")
  .reduce((total, clip) => total + clip.cues, 0);

export const archiveEvidenceFile = "screening-manifest.csv";

export const formatDollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
}).format;

export const archiveReviewers = [
  { id: "scan", name: "Mastering", tone: "teal", start: 2.8, end: 9.2 },
  { id: "captions", name: "Captions", tone: "purple", start: 3.2, end: 18.8 },
  { id: "rights", name: "Rights", tone: "orange", start: 4.4, end: 12.2 },
] as const;

type ArchiveEvent = {
  id: string;
  owner: "lead" | (typeof archiveReviewers)[number]["id"];
  label: string;
  kind: "llm" | "tool" | "agent";
  app?: string;
  start: number;
  duration: number;
  failed?: boolean;
  error?: string;
  tokens?: { in: number; out: number };
  cost?: number;
  input: string;
  output?: string;
};

export const archiveEvents: ArchiveEvent[] = [
  {
    id: "intake",
    owner: "lead",
    label: "Read the restoration manifest",
    kind: "llm",
    start: 0,
    duration: 2.8,
    tokens: { in: 1340, out: 212 },
    cost: 0.009,
    input: `Prepare a rehearsal package for ${archiveBatch.id} with masters, captions, and screening rights.`,
    output: "Started the frame checksum, subtitle alignment, and rights checks in parallel.",
  },
  {
    id: "checksum",
    owner: "scan",
    label: "Verify the three scan checksums",
    kind: "tool",
    app: "Frame vault",
    start: 2.8,
    duration: 6.4,
    input: archiveClips.map(({ id, title }) => `${id} · ${title}`).join("\n"),
    output: "All three 16 mm masters match the archived fingerprints.",
  },
  {
    id: "captions",
    owner: "captions",
    label: "Compare caption cues with the master scan",
    kind: "tool",
    app: "Caption bench",
    start: 3.2,
    duration: 5.6,
    input: "Compare English captions with the first and last frames of each cut.",
    output: "Ink on Glass aligns. The Night Tram needs a timebase check at the final cue.",
  },
  {
    id: "rights",
    owner: "rights",
    label: "Check public exhibition rights",
    kind: "agent",
    app: "Rights ledger",
    start: 4.4,
    duration: 7.8,
    tokens: { in: 1880, out: 286 },
    cost: 0.012,
    input: "Check contributor releases for the three reels on the Night Reels program.",
    output:
      "Station Voices has an unsigned interview release. Exclude it from rehearsal and route it to Rights.",
  },
  {
    id: "timebase",
    owner: "captions",
    label: "Validate The Night Tram at 24 fps",
    kind: "tool",
    app: "Caption bench",
    start: 8.8,
    duration: 2.7,
    failed: true,
    error:
      "The proxy reports 24 fps. The source scan runs at 23.976 fps, leaving the last cue out of sync.",
    input: "Validate the final subtitle cue against the proxy timebase.",
  },
  {
    id: "timebase-retry",
    owner: "captions",
    label: "Rebuild cue offsets from the source scan",
    kind: "tool",
    app: "Frame vault",
    start: 12.7,
    duration: 6.1,
    input: "Recalculate The Night Tram cue offsets at 23.976 fps from the source scan.",
    output:
      "All 64 cues now align with the picture. Kept the original captions as a separate version.",
  },
  {
    id: "write",
    owner: "lead",
    label: "Assemble the screening manifest",
    kind: "llm",
    start: 18.8,
    duration: 5.2,
    tokens: { in: 3025, out: 511 },
    cost: 0.021,
    input: "Combine the verified masters, cue tracks, and exhibition rights decisions.",
    output: `Two reels with ${readyCueCount} captions are ready for rehearsal. Station Voices stays on hold.`,
  },
  {
    id: "save",
    owner: "lead",
    label: "Stage the package and log the rights hold",
    kind: "tool",
    app: "Screening queue",
    start: 24,
    duration: 4.8,
    input: `Save ${archiveEvidenceFile} and queue the two cleared clips for rehearsal.`,
    output: `${archiveBatch.id} is staged. No files were sent to the public player.`,
  },
];
