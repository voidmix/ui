import {
  resolveColors,
  resolveSurfaces,
  resolveTones,
  type ThemeMode,
  type VoidmixColors,
  type VoidmixPalette,
  type VoidmixSurfaces,
  type VoidmixTones,
} from "./colors";
import { resolveElevation, type VoidmixElevation } from "./elevation";
import {
  VOIDMIX_DENSITY,
  VOIDMIX_RADIUS,
  VOIDMIX_TYPOGRAPHY,
  type DensityMode,
  type TypographyScaleItem,
  type TypographyVariant,
  type VoidmixDensity,
  type VoidmixRadius,
} from "./geometry";
import { VOIDMIX_INTERACTION, type VoidmixInteraction } from "./interaction";
import { VOIDMIX_MOTION, type VoidmixMotion } from "./motion";
import { AGENT_RISK_TOKENS, AGENT_RUN_STATUS_TOKENS } from "./recipes";

export * from "./colors";
export * from "./elevation";
export * from "./geometry";
export * from "./interaction";
export * from "./motion";
export * from "./recipes";

export type UniwindThemeName =
  | "light"
  | "dark"
  | "lagoon-light"
  | "lagoon-dark"
  | "iris-light"
  | "iris-dark";

export interface VoidmixNativeTheme {
  mode: ThemeMode;
  dark: boolean;
  palette: VoidmixPalette;
  uniwindTheme: UniwindThemeName;
  colors: VoidmixColors;
  surfaces: VoidmixSurfaces;
  tones: VoidmixTones;
  radius: VoidmixRadius;
  density: VoidmixDensity;
  typography: Record<TypographyVariant, TypographyScaleItem>;
  elevation: VoidmixElevation;
  interaction: VoidmixInteraction;
  motion: VoidmixMotion;
  agent: {
    risk: typeof AGENT_RISK_TOKENS;
    runStatus: typeof AGENT_RUN_STATUS_TOKENS;
  };
}

export interface ResolveUiThemeOptions {
  mode?: ThemeMode;
  palette?: VoidmixPalette;
  density?: DensityMode;
}

export function resolveUniwindThemeName(
  mode: ThemeMode,
  palette: VoidmixPalette = "default",
): UniwindThemeName {
  if (palette === "default") return mode;
  return `${palette}-${mode}`;
}

export function resolveUiTheme({
  mode = "light",
  palette = "default",
  density = "touch",
}: ResolveUiThemeOptions = {}): VoidmixNativeTheme {
  const colors = resolveColors(mode, palette);
  return {
    mode,
    dark: mode === "dark",
    palette,
    uniwindTheme: resolveUniwindThemeName(mode, palette),
    colors,
    surfaces: resolveSurfaces(colors),
    tones: resolveTones(colors, mode),
    radius: VOIDMIX_RADIUS,
    density: VOIDMIX_DENSITY[density],
    typography: VOIDMIX_TYPOGRAPHY,
    elevation: resolveElevation(colors, mode),
    interaction: VOIDMIX_INTERACTION,
    motion: VOIDMIX_MOTION,
    agent: {
      risk: AGENT_RISK_TOKENS,
      runStatus: AGENT_RUN_STATUS_TOKENS,
    },
  };
}
