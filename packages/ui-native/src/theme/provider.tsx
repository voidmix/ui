import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { Uniwind, type ThemeName } from "uniwind";
import { useControllableState } from "../hooks/use-controllable-state";
import { resolveEffectiveMode } from "../lib/format";

export { resolveEffectiveMode };
import {
  resolveUiTheme,
  type DensityMode,
  type HapticIntent,
  type ThemePreference,
  type VoidmixNativeTheme,
  type VoidmixPalette,
} from "../tokens";

export type HapticHandler = (intent: HapticIntent) => void;

export interface VoidmixNativeContextValue {
  theme: VoidmixNativeTheme;
  preference: ThemePreference;
  palette: VoidmixPalette;
  density: DensityMode;
  setPreference: (next: ThemePreference) => void;
  setPalette: (next: VoidmixPalette) => void;
  setDensity: (next: DensityMode) => void;
  triggerHaptic: HapticHandler;
}

const VoidmixNativeContext = createContext<VoidmixNativeContextValue | null>(null);

export interface VoidmixNativeProviderProps {
  mode?: ThemePreference;
  defaultMode?: ThemePreference;
  onModeChange?: (mode: ThemePreference) => void;
  palette?: VoidmixPalette;
  defaultPalette?: VoidmixPalette;
  onPaletteChange?: (palette: VoidmixPalette) => void;
  density?: DensityMode;
  defaultDensity?: DensityMode;
  onDensityChange?: (density: DensityMode) => void;
  /** Keep Uniwind's runtime theme synchronized with the active mode & palette. */
  syncUniwind?: boolean;
  /** Optional platform haptics adapter (for example wired to `expo-haptics`). */
  onHaptic?: HapticHandler;
  children: ReactNode;
}

export function VoidmixNativeProvider({
  mode,
  defaultMode = "system",
  onModeChange,
  palette,
  defaultPalette = "default",
  onPaletteChange,
  density,
  defaultDensity = "touch",
  onDensityChange,
  syncUniwind = true,
  onHaptic,
  children,
}: VoidmixNativeProviderProps) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useControllableState<ThemePreference>({
    value: mode,
    defaultValue: defaultMode,
    onChange: onModeChange,
  });
  const [activePalette, setPalette] = useControllableState<VoidmixPalette>({
    value: palette,
    defaultValue: defaultPalette,
    onChange: onPaletteChange,
  });
  const [activeDensity, setDensity] = useControllableState<DensityMode>({
    value: density,
    defaultValue: defaultDensity,
    onChange: onDensityChange,
  });

  const effectiveMode = resolveEffectiveMode(preference, systemScheme);

  const theme = useMemo(
    () =>
      resolveUiTheme({
        mode: effectiveMode,
        palette: activePalette,
        density: activeDensity,
      }),
    [effectiveMode, activePalette, activeDensity],
  );

  useEffect(() => {
    if (!syncUniwind) return;
    const target =
      preference === "system" && activePalette === "default" ? "system" : theme.uniwindTheme;
    try {
      Uniwind.setTheme(target as ThemeName);
    } catch {
      // Ignore in headless test environments where Uniwind has not been initialized.
    }
  }, [syncUniwind, preference, activePalette, theme.uniwindTheme]);

  const triggerHaptic = useCallback<HapticHandler>(
    (intent) => {
      onHaptic?.(intent);
    },
    [onHaptic],
  );

  const value = useMemo<VoidmixNativeContextValue>(
    () => ({
      theme,
      preference,
      palette: activePalette,
      density: activeDensity,
      setPreference,
      setPalette,
      setDensity,
      triggerHaptic,
    }),
    [
      theme,
      preference,
      activePalette,
      activeDensity,
      setPreference,
      setPalette,
      setDensity,
      triggerHaptic,
    ],
  );

  return <VoidmixNativeContext.Provider value={value}>{children}</VoidmixNativeContext.Provider>;
}

const noopHaptic: HapticHandler = () => {};

/**
 * Returns the active Voidmix native theme. Works even without `VoidmixNativeProvider`
 * by falling back to the device color scheme.
 */
export function useVoidmixTheme(): VoidmixNativeTheme {
  const ctx = useContext(VoidmixNativeContext);
  const systemScheme = useColorScheme();
  return useMemo(() => {
    if (ctx) return ctx.theme;
    return resolveUiTheme({
      mode: systemScheme === "dark" ? "dark" : "light",
      palette: "default",
      density: "touch",
    });
  }, [ctx, systemScheme]);
}

export function useVoidmixThemeControls(): VoidmixNativeContextValue {
  const ctx = useContext(VoidmixNativeContext);
  if (!ctx) {
    throw new Error("useVoidmixThemeControls must be used inside <VoidmixNativeProvider>.");
  }
  return ctx;
}

export function useHaptics(): HapticHandler {
  const ctx = useContext(VoidmixNativeContext);
  return ctx?.triggerHaptic ?? noopHaptic;
}
