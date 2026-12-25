"use client";

import { useTheme } from "@fumadocs/base-ui/provider/base";
import Refresh01Icon from "@hugeicons/core-free-icons/Refresh01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { lazy, Suspense, useState } from "react";
import type { ChartPreviewId } from "../chart-examples";
import { useHydrated } from "./client-shadow-preview";

const ChartPreviewStage = lazy(() => import("./chart-preview-stage"));

type ThemeMode = "light" | "dark";
type Palette = "default" | "lagoon" | "iris";

export interface ChartPreviewProps {
  id: ChartPreviewId;
}

export function ChartPreview({ id }: ChartPreviewProps) {
  const hydrated = useHydrated();
  const { resolvedTheme } = useTheme();
  const [modeOverride, setModeOverride] = useState<ThemeMode | null>(null);
  const [palette, setPalette] = useState<Palette>("default");
  const [resetKey, setResetKey] = useState(0);

  const mode: ThemeMode = modeOverride ?? (resolvedTheme === "dark" ? "dark" : "light");

  const pillClass = (active: boolean) =>
    `cursor-pointer rounded-md px-2 py-1 text-xs font-medium transition-colors ${
      active ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
    }`;

  return (
    <div
      data-slot="chart-preview"
      className="not-prose my-6 overflow-hidden rounded-panel border border-border bg-card shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/60 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-foreground">Charts Preview</span>
          <span className="hidden text-[11px] text-muted-foreground sm:inline">
            @voidmix/charts · Recharts v3
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center rounded-lg border border-border bg-muted p-0.5">
            {(["light", "dark"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setModeOverride(item)}
                className={pillClass(mode === item)}
              >
                {item === "light" ? "Light" : "Dark"}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center rounded-lg border border-border bg-muted p-0.5">
            {(["default", "lagoon", "iris"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setPalette(item)}
                className={pillClass(palette === item)}
              >
                {item === "default" ? "Default" : item === "lagoon" ? "Lagoon" : "Iris"}
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-label="Reset chart preview"
            title="Reset preview"
            onClick={() => setResetKey((n) => n + 1)}
            className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <HugeiconsIcon icon={Refresh01Icon} size={13} aria-hidden="true" />
          </button>
        </div>
      </div>

      {hydrated ? (
        <Suspense
          fallback={
            <div className="flex items-center justify-center p-12 text-xs text-muted-foreground">
              Loading Recharts preview…
            </div>
          }
        >
          <ChartPreviewStage id={id} mode={mode} palette={palette} resetKey={resetKey} />
        </Suspense>
      ) : (
        <div className="flex items-center justify-center p-12 text-xs text-muted-foreground">
          Loading Recharts preview…
        </div>
      )}
    </div>
  );
}
