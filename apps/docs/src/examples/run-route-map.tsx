import { useState } from "react";
import {
  RunRouteMap,
  type MetroLine,
  type MetroStation,
} from "@voidmix/ui/components/run-route-map";
import { Button } from "@voidmix/ui/components/button";
import { DemoGlyph } from "./demo-glyph";
const INITIAL_STATIONS: MetroStation[] = [
  {
    id: "brief",
    label: "Gauge alert",
    col: 0,
    row: 1,
    tools: [{ name: "Linear", logo: <DemoGlyph name="Linear" /> }],
  },
  { id: "split", label: "Plan closure", col: 1, row: 1 },
  {
    id: "code",
    label: "Map route",
    col: 2,
    row: 0,
    labelSide: "above",
    tools: [
      { name: "GitHub", logo: <DemoGlyph name="GitHub" /> },
      { name: "Terminal", logo: <DemoGlyph name="Terminal" /> },
    ],
  },
  {
    id: "notes",
    label: "Draft notice",
    col: 2,
    row: 2,
    tools: [{ name: "Folder", logo: <DemoGlyph name="Folder" /> }],
  },
  { id: "review", label: "Review", col: 3, row: 1 },
  {
    id: "prod",
    label: "Close window",
    col: 4,
    row: 1,
    status: "waiting",
    tools: [{ name: "Field dispatch", logo: <DemoGlyph name="Calendar" /> }],
  },
];

const INITIAL_LINES: MetroLine[] = [
  {
    id: "planner",
    name: "Coordinator",
    model: "Claude Opus 4.5",
    logo: <DemoGlyph name="Claude" />,
    stations: ["brief", "split", "review", "prod"],
    at: "prod",
    status: "running",
  },
  {
    id: "coder",
    name: "Registry editor",
    model: "GPT-5.1 Codex",
    logo: <DemoGlyph name="OpenAI" />,
    stations: ["split", "code", "review"],
    status: "done",
  },
  {
    id: "writer",
    name: "Bulletin editor",
    model: "Gemini 2.5 Pro",
    logo: <DemoGlyph name="Gemini" />,
    stations: ["split", "notes", "review"],
    at: "notes",
    status: "running",
  },
];

export default function Example() {
  const [stations, setStations] = useState<MetroStation[]>(INITIAL_STATIONS);
  const [lines, setLines] = useState<MetroLine[]>(INITIAL_LINES);
  const [result, setResult] = useState("");

  const handleApprove = (station: MetroStation) => {
    setStations((prev) => prev.map((s) => (s.id === station.id ? { ...s, status: undefined } : s)));
    setLines((prev) => prev.map((l) => ({ ...l, status: "done", at: undefined })));
    setResult("Closure approved. The station map and field notice are ready to dispatch.");
  };

  const handleReject = (station: MetroStation) => {
    setStations((prev) => prev.map((s) => (s.id === station.id ? { ...s, status: "failed" } : s)));
    setLines((prev) =>
      prev.map((l) =>
        l.id === "coder"
          ? { ...l, status: "running", at: "code" }
          : l.id === "planner"
            ? { ...l, status: "idle" }
            : l,
      ),
    );
    setResult("The map route returned to the registry editor for revision.");
  };

  const reset = () => {
    setStations(INITIAL_STATIONS);
    setLines(INITIAL_LINES);
    setResult("");
  };

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          Open Close window to approve or return the route
        </span>
        <Button size="sm" variant="ghost" onClick={reset}>
          Reset
        </Button>
      </div>
      <RunRouteMap
        title="Pier 4 station closure"
        lines={lines}
        stations={stations}
        onApprove={handleApprove}
        onReject={handleReject}
      />
      <p aria-live="polite" className="text-xs text-muted-foreground">
        {result}
      </p>
    </div>
  );
}
