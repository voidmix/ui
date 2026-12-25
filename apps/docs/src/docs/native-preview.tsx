"use client";

import { useTheme } from "@fumadocs/base-ui/provider/base";
import Refresh01Icon from "@hugeicons/core-free-icons/Refresh01Icon";
import SmartPhone01Icon from "@hugeicons/core-free-icons/SmartPhone01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useHydrated } from "./client-shadow-preview";
import type { NativePreviewId } from "../native-examples";

const NativePreviewStage = lazy(() => import("./native-preview-stage"));

type ThemeMode = "light" | "dark";
type Palette = "default" | "lagoon" | "iris";
type Density = "touch" | "compact";

export interface NativePreviewProps {
  id: NativePreviewId;
}

export function NativePreview({ id }: NativePreviewProps) {
  const hydrated = useHydrated();
  const { resolvedTheme } = useTheme();
  const [modeOverride, setModeOverride] = useState<ThemeMode | null>(null);
  const [palette, setPalette] = useState<Palette>("default");
  const [density, setDensity] = useState<Density>("touch");
  const [resetKey, setResetKey] = useState(0);
  const [lastHaptic, setLastHaptic] = useState<string | null>(null);
  const hapticTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const mode: ThemeMode = modeOverride ?? (resolvedTheme === "dark" ? "dark" : "light");

  useEffect(() => {
    return () => {
      if (hapticTimer.current) clearTimeout(hapticTimer.current);
    };
  }, []);

  const handleHaptic = useCallback((intent: string) => {
    setLastHaptic(intent);
    if (hapticTimer.current) clearTimeout(hapticTimer.current);
    hapticTimer.current = setTimeout(() => setLastHaptic(null), 1400);
  }, []);

  const pillClass = (active: boolean) =>
    `cursor-pointer rounded-md px-2 py-1 text-xs font-medium transition-colors ${
      active ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
    }`;

  return (
    <div
      data-slot="native-preview"
      className="not-prose my-6 overflow-hidden rounded-panel border border-border bg-card shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/60 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
            <HugeiconsIcon icon={SmartPhone01Icon} size={14} className="text-success" aria-hidden />
            React Native Preview
          </span>
          {lastHaptic ? (
            <span
              role="status"
              className="rounded-full bg-accent px-2 py-0.5 font-mono text-[11px] font-medium text-accent-foreground"
            >
              haptic:{lastHaptic}
            </span>
          ) : (
            <span className="hidden text-[11px] text-muted-foreground sm:inline">
              react-native-web · live
            </span>
          )}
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

          <div className="inline-flex items-center rounded-lg border border-border bg-muted p-0.5">
            {(["touch", "compact"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setDensity(item)}
                className={pillClass(density === item)}
              >
                {item === "touch" ? "Touch" : "Compact"}
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-label="Reset preview"
            title="Reset preview"
            onClick={() => setResetKey((n) => n + 1)}
            className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <HugeiconsIcon icon={Refresh01Icon} size={13} aria-hidden />
          </button>
        </div>
      </div>

      <div className="flex justify-center bg-muted/40 px-4 py-6 sm:py-8">
        <div className="w-full max-w-[390px] overflow-hidden rounded-[28px] border border-border bg-background shadow-card">
          <div
            data-theme={mode}
            data-palette={palette === "default" ? undefined : palette}
            className="flex items-center justify-between border-b border-border/60 bg-background px-5 py-2.5 text-[11px] font-medium text-muted-foreground"
          >
            <span>9:41</span>
            <span className="h-1.5 w-16 rounded-full bg-border" aria-hidden />
            <span>5G</span>
          </div>

          {hydrated ? (
            <Suspense
              fallback={
                <div className="flex min-h-[340px] items-center justify-center text-xs text-muted-foreground">
                  Loading React Native preview…
                </div>
              }
            >
              <NativePreviewStage
                key={`${id}-${resetKey}`}
                id={id}
                mode={mode}
                palette={palette}
                density={density}
                onHaptic={handleHaptic}
              />
            </Suspense>
          ) : (
            <div className="flex min-h-[340px] items-center justify-center text-xs text-muted-foreground">
              Interactive React Native preview
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
