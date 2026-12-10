import { useState } from "react";
import {
  DataTable,
  type DataColumn,
  type DataRow,
  type TagTone,
} from "@voidmix/ui/components/data-table";
import { archiveClips } from "./archive-review";
import { DemoGlyph } from "./demo-glyph";

const COLUMNS: DataColumn[] = [
  { key: "reel", label: "Reel", type: "title", width: "178px", editable: true },
  {
    key: "format",
    label: "Format",
    type: "tag",
    width: "100px",
    options: ["16 mm", "35 mm", "Super 8", "Tape"],
  },
  {
    key: "status",
    label: "Readiness",
    type: "tag",
    width: "128px",
    options: ["Ready", "Needs sync", "Rights hold", "Queued"],
  },
  {
    key: "cues",
    label: "Captions",
    type: "number",
    width: "84px",
    format: (n) => (n === 0 ? "—" : String(n)),
  },
  { key: "shelf", label: "Shelf", type: "text", width: "100px" },
];

const TAG_TONES: Record<string, TagTone> = {
  "16 mm": "violet",
  "35 mm": "blue",
  "Super 8": "pink",
  Tape: "gray",
  Ready: "green",
  "Needs sync": "amber",
  "Rights hold": "pink",
  Queued: "blue",
};

const INITIAL_ROWS: DataRow[] = [
  ...archiveClips.map((clip, index) => ({
    id: clip.id,
    reel: clip.title,
    format: "16 mm",
    status: clip.outcome === "Ready" ? "Ready" : "Rights hold",
    cues: clip.cues,
    shelf: "N2 / 0" + (index + 1),
  })),
  {
    id: "NR-042",
    reel: "Streetlight Study",
    format: "35 mm",
    status: "Needs sync",
    cues: 92,
    shelf: "W4 / 16",
  },
  {
    id: "NR-056",
    reel: "Blue Hour Signal",
    format: "Super 8",
    status: "Queued",
    cues: 0,
    shelf: "C3 / 08",
  },
  {
    id: "NR-061",
    reel: "Projection Notes",
    format: "Tape",
    status: "Needs sync",
    cues: 12,
    shelf: "T1 / 14",
  },
  {
    id: "NR-067",
    reel: "Last Train North",
    format: "35 mm",
    status: "Ready",
    cues: 132,
    shelf: "W4 / 18",
  },
];

export default function Example() {
  const [rows, setRows] = useState<DataRow[]>(INITIAL_ROWS);

  return (
    <div className="mx-auto w-full max-w-[740px]">
      <DataTable
        title="Night Reels catalog"
        icon={<DemoGlyph name="Database" />}
        columns={COLUMNS}
        rows={rows}
        tagTones={TAG_TONES}
        editable
        onRowsChange={(next) => {
          setRows(next);
          console.log(`Updated table (${next.length} rows)`);
        }}
      />
    </div>
  );
}
