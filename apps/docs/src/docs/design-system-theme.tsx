import { useTheme } from "@fumadocs/base-ui/provider/base";
import { SegmentedControl } from "@voidmix/ui/components/segmented-control";
import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { usePalette, type Palette } from "./palette-provider";

type Appearance = "light" | "dark";
type Preferences = { palette?: Palette; appearance?: Appearance };

const storageKey = "voidmix-ui:design-system-preview";
const DesignSystemThemeContext = createContext<{
  palette: Palette;
  appearance?: Appearance;
} | null>(null);
const listeners = new Set<() => void>();
let lastSelection: string | undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readSelection() {
  if (lastSelection !== undefined) return lastSelection;
  try {
    return sessionStorage.getItem(storageKey) ?? "";
  } catch {
    return "";
  }
}

function parseSelection(selection: string): Preferences {
  const [palette, appearance] = selection.split("|", 2);
  return {
    palette:
      palette === "studio" || palette === "lagoon" || palette === "iris" ? palette : undefined,
    appearance: appearance === "light" || appearance === "dark" ? appearance : undefined,
  };
}

function update(next: Preferences) {
  const { palette, appearance } = { ...parseSelection(readSelection()), ...next };
  lastSelection = `${palette ?? ""}|${appearance ?? ""}`;
  try {
    sessionStorage.setItem(storageKey, lastSelection);
  } catch {
    // The current tab can still use its in-memory selection.
  }
  listeners.forEach((listener) => listener());
}

export function useDesignSystemTheme() {
  const theme = useContext(DesignSystemThemeContext);
  if (!theme) throw new Error("Design system previews require DesignSystemTheme.");
  return theme;
}

export function DesignSystemTheme({ children }: { children: ReactNode }) {
  const { resolvedTheme } = useTheme();
  const { palette: sitePalette } = usePalette();
  const selection = useSyncExternalStore(subscribe, readSelection, () => "");
  const preferences = parseSelection(selection);
  const palette = preferences.palette ?? sitePalette;
  const appearance =
    preferences.appearance ??
    (resolvedTheme === "light" || resolvedTheme === "dark" ? resolvedTheme : undefined);

  return (
    <DesignSystemThemeContext.Provider value={{ palette, appearance }}>
      <div className="not-prose mt-6 min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <span className="text-sm font-medium">Preview theme</span>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <SegmentedControl
              size="sm"
              aria-label="Preview palette"
              options={[
                { value: "studio", label: "Studio" },
                { value: "lagoon", label: "Lagoon" },
                { value: "iris", label: "Iris" },
              ]}
              value={palette}
              onChange={(palette) => update({ palette })}
            />
            <SegmentedControl
              size="sm"
              aria-label="Preview appearance"
              options={[
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
              value={appearance ?? "light"}
              onChange={(appearance) => update({ appearance })}
            />
          </div>
        </div>
        {children}
      </div>
    </DesignSystemThemeContext.Provider>
  );
}
