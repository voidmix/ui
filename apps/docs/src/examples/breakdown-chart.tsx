import {
  BreakdownChart,
  type BreakdownRecord,
  type Dimension,
  type Measure,
} from "@voidmix/ui/components/breakdown-chart";

const DIMENSIONS: Dimension[] = [
  { key: "format", label: "Format", values: ["16 mm", "35 mm", "Super 8", "Tape"] },
  { key: "status", label: "Status", values: ["Ready", "Scanning", "Needs sync", "Rights hold"] },
  { key: "series", label: "Series", values: ["Night Reels", "City Voices", "Travel Notes"] },
];

const MEASURES: Measure[] = [
  { key: "reels", label: "Reels", unit: "reels" },
  { key: "minutes", label: "Footage", unit: "min", field: "minutes" },
  { key: "cues", label: "Caption cues", unit: "cues", field: "cues" },
];

const RECORDS: BreakdownRecord[] = [
  { format: "16 mm", status: "Ready", series: "Night Reels", minutes: 3, cues: 25 },
  { format: "16 mm", status: "Ready", series: "Night Reels", minutes: 5, cues: 64 },
  { format: "16 mm", status: "Rights hold", series: "Night Reels", minutes: 1, cues: 31 },
  { format: "35 mm", status: "Needs sync", series: "Night Reels", minutes: 5, cues: 92 },
  { format: "35 mm", status: "Ready", series: "Night Reels", minutes: 11, cues: 132 },
  { format: "Super 8", status: "Scanning", series: "Night Reels", minutes: 4, cues: 0 },
  { format: "Tape", status: "Needs sync", series: "City Voices", minutes: 2, cues: 12 },
  { format: "Tape", status: "Rights hold", series: "City Voices", minutes: 36, cues: 314 },
  { format: "Tape", status: "Ready", series: "City Voices", minutes: 52, cues: 428 },
  { format: "35 mm", status: "Scanning", series: "Travel Notes", minutes: 22, cues: 0 },
  { format: "16 mm", status: "Ready", series: "Travel Notes", minutes: 9, cues: 78 },
  { format: "Super 8", status: "Ready", series: "Travel Notes", minutes: 16, cues: 102 },
  { format: "Super 8", status: "Scanning", series: "Travel Notes", minutes: 8, cues: 0 },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[680px]">
      <BreakdownChart
        title="Restoration by format"
        records={RECORDS}
        dimensions={DIMENSIONS}
        measures={MEASURES}
        defaultMeasure="minutes"
        defaultSlice="format"
        defaultSegment="status"
      />
    </div>
  );
}
