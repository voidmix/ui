"use client";

import { chartExamples, type ChartPreviewId } from "../chart-examples";

export interface ChartPreviewStageProps {
  id: ChartPreviewId;
  mode: "light" | "dark";
  palette: "default" | "lagoon" | "iris";
  resetKey: number;
}

export default function ChartPreviewStage({ id, mode, palette, resetKey }: ChartPreviewStageProps) {
  const render = chartExamples[id];
  if (!render) return null;

  return (
    <div
      key={resetKey}
      data-theme={mode}
      data-palette={palette === "default" ? undefined : palette}
      className={`${mode === "dark" ? "dark" : ""} bg-background p-4 text-foreground transition-colors sm:p-6`}
    >
      {render()}
    </div>
  );
}
