import { ThemeProvider, useTheme } from "@voidmix/ui";
import type { ReactNode } from "react";

const paletteNames = ["studio", "lagoon", "iris"] as const;
export type Palette = (typeof paletteNames)[number];

export function PaletteProvider({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="data-palette"
      storageKey="voidmix-ui:palette"
      themes={paletteNames}
      defaultTheme="studio"
      enableSystem={false}
      enableColorScheme={false}
    >
      {children}
    </ThemeProvider>
  );
}

export function usePalette() {
  const { theme, setTheme } = useTheme();
  const palette = paletteNames.find((name) => name === theme) ?? "studio";
  return { palette, setPalette: (name: Palette) => setTheme(name) };
}
