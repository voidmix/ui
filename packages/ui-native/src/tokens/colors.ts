export type ThemeMode = "light" | "dark";
export type ThemePreference = "system" | ThemeMode;
export type VoidmixPalette = "default" | "lagoon" | "iris";

export interface VoidmixColors {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  destructiveForeground: string;
  destructiveSoft: string;
  border: string;
  input: string;
  ring: string;
  sidebar: string;
  sidebarForeground: string;
  sidebarPrimary: string;
  sidebarPrimaryForeground: string;
  sidebarAccent: string;
  sidebarAccentForeground: string;
  sidebarBorder: string;
  sidebarRing: string;
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
  chart5: string;
  info: string;
  infoForeground: string;
  infoSoft: string;
  success: string;
  successForeground: string;
  successSoft: string;
  warning: string;
  warningForeground: string;
  warningSoft: string;
  uiTeal: string;
  uiCyan: string;
  uiPink: string;
  uiIndigo: string;
  uiViolet: string;
}

export interface SemanticTone {
  solid: string;
  foreground: string;
  soft: string;
  border: string;
}

export interface VoidmixTones {
  neutral: SemanticTone;
  accent: SemanticTone;
  info: SemanticTone;
  success: SemanticTone;
  warning: SemanticTone;
  destructive: SemanticTone;
  purple: SemanticTone;
}

export interface VoidmixSurfaces {
  canvas: string;
  sunken: string;
  card: string;
  overlay: string;
  sidebar: string;
}

/**
 * Semantic light colors kept in exact parity with `@voidmix/ui/theme.css`.
 */
export const VOIDMIX_LIGHT_COLORS: VoidmixColors = {
  background: "#ffffff",
  foreground: "#18181b",
  card: "#ffffff",
  cardForeground: "#18181b",
  popover: "#ffffff",
  popoverForeground: "#18181b",
  primary: "#18181b",
  primaryForeground: "#ffffff",
  secondary: "#f4f2ef",
  secondaryForeground: "#27272a",
  muted: "#f5f4f2",
  mutedForeground: "#5f5e5c",
  accent: "#fff1eb",
  accentForeground: "#c2410c",
  destructive: "#c81e1e",
  destructiveForeground: "#ffffff",
  destructiveSoft: "#fee2e2",
  border: "#e7e5e2",
  input: "#cbc7c1",
  ring: "#ea580c",
  sidebar: "#f8f7f5",
  sidebarForeground: "#27272a",
  sidebarPrimary: "#c2410c",
  sidebarPrimaryForeground: "#ffffff",
  sidebarAccent: "#f0eeea",
  sidebarAccentForeground: "#18181b",
  sidebarBorder: "#e7e5e2",
  sidebarRing: "#ea580c",
  chart1: "#ea580c",
  chart2: "#2563eb",
  chart3: "#16a34a",
  chart4: "#d97706",
  chart5: "#7c3aed",
  info: "#1d4ed8",
  infoForeground: "#ffffff",
  infoSoft: "#eff6ff",
  success: "#15803d",
  successForeground: "#ffffff",
  successSoft: "#ecfdf5",
  warning: "#b45309",
  warningForeground: "#ffffff",
  warningSoft: "#fffbeb",
  uiTeal: "#0f766e",
  uiCyan: "#0e7490",
  uiPink: "#be185d",
  uiIndigo: "#4338ca",
  uiViolet: "#6d28d9",
};

/**
 * Semantic dark colors kept in exact parity with `@voidmix/ui/theme.css`.
 */
export const VOIDMIX_DARK_COLORS: VoidmixColors = {
  background: "#141416",
  foreground: "#f5f5f6",
  card: "#1d1d21",
  cardForeground: "#f5f5f6",
  popover: "#26262c",
  popoverForeground: "#f5f5f6",
  primary: "#fafafa",
  primaryForeground: "#18181b",
  secondary: "#27272d",
  secondaryForeground: "#f4f4f5",
  muted: "#24242a",
  mutedForeground: "#a1a1aa",
  accent: "#361e14",
  accentForeground: "#fb923c",
  destructive: "#f87171",
  destructiveForeground: "#2a0a0a",
  destructiveSoft: "#36191c",
  border: "#2f2f37",
  input: "#4f4f5b",
  ring: "#fb923c",
  sidebar: "#18181b",
  sidebarForeground: "#ececef",
  sidebarPrimary: "#fb923c",
  sidebarPrimaryForeground: "#231107",
  sidebarAccent: "#27272d",
  sidebarAccentForeground: "#f5f5f6",
  sidebarBorder: "#2f2f37",
  sidebarRing: "#fb923c",
  chart1: "#fb923c",
  chart2: "#60a5fa",
  chart3: "#4ade80",
  chart4: "#fbbf24",
  chart5: "#c084fc",
  info: "#60a5fa",
  infoForeground: "#0c1f3a",
  infoSoft: "#172844",
  success: "#4ade80",
  successForeground: "#092616",
  successSoft: "#143322",
  warning: "#fbbf24",
  warningForeground: "#2b1d06",
  warningSoft: "#382810",
  uiTeal: "#2dd4bf",
  uiCyan: "#38bdf8",
  uiPink: "#f472b6",
  uiIndigo: "#818cf8",
  uiViolet: "#a78bfa",
};

const PALETTE_OVERRIDES: Record<
  Exclude<VoidmixPalette, "default">,
  Record<ThemeMode, Partial<VoidmixColors>>
> = {
  lagoon: {
    light: {
      background: "#edf7f5",
      foreground: "#173936",
      card: "#fbfefd",
      cardForeground: "#173936",
      popover: "#fbfefd",
      popoverForeground: "#173936",
      primary: "#09685f",
      primaryForeground: "#ffffff",
      muted: "#dde8e6",
      mutedForeground: "#496461",
      secondary: "#dde8e6",
      secondaryForeground: "#173936",
      accent: "#cfe2df",
      accentForeground: "#09685f",
      border: "#c5d4d1",
      input: "#9baeab",
      ring: "#09685f",
      sidebar: "#dde8e6",
      sidebarForeground: "#173936",
      sidebarPrimary: "#09685f",
      sidebarPrimaryForeground: "#ffffff",
      sidebarAccent: "#cfe2df",
      sidebarAccentForeground: "#09685f",
      sidebarBorder: "#c5d4d1",
      sidebarRing: "#09685f",
      chart1: "#09685f",
    },
    dark: {
      background: "#101f21",
      foreground: "#e3f5f1",
      card: "#182a2c",
      cardForeground: "#e3f5f1",
      popover: "#182a2c",
      popoverForeground: "#e3f5f1",
      primary: "#89ddcf",
      primaryForeground: "#102c27",
      muted: "#1c2b2d",
      mutedForeground: "#a8bab7",
      secondary: "#1c2b2d",
      secondaryForeground: "#e3f5f1",
      accent: "#1e3636",
      accentForeground: "#89ddcf",
      border: "#2e3e3f",
      input: "#536464",
      ring: "#89ddcf",
      sidebar: "#1c2b2d",
      sidebarForeground: "#e3f5f1",
      sidebarPrimary: "#89ddcf",
      sidebarPrimaryForeground: "#102c27",
      sidebarAccent: "#1e3636",
      sidebarAccentForeground: "#89ddcf",
      sidebarBorder: "#2e3e3f",
      sidebarRing: "#89ddcf",
      chart1: "#89ddcf",
    },
  },
  iris: {
    light: {
      background: "#f4f0fa",
      foreground: "#392748",
      card: "#fefcff",
      cardForeground: "#392748",
      popover: "#fefcff",
      popoverForeground: "#392748",
      primary: "#6945a7",
      primaryForeground: "#ffffff",
      muted: "#e6e0ed",
      mutedForeground: "#635471",
      secondary: "#e6e0ed",
      secondaryForeground: "#392748",
      accent: "#dfd8ef",
      accentForeground: "#6945a7",
      border: "#d1cada",
      input: "#aca2b6",
      ring: "#6945a7",
      sidebar: "#e6e0ed",
      sidebarForeground: "#392748",
      sidebarPrimary: "#6945a7",
      sidebarPrimaryForeground: "#ffffff",
      sidebarAccent: "#dfd8ef",
      sidebarAccentForeground: "#6945a7",
      sidebarBorder: "#d1cada",
      sidebarRing: "#6945a7",
      chart1: "#6945a7",
    },
    dark: {
      background: "#201828",
      foreground: "#f2e9fa",
      card: "#2a2135",
      cardForeground: "#f2e9fa",
      popover: "#2a2135",
      popoverForeground: "#f2e9fa",
      primary: "#d6b6fa",
      primaryForeground: "#321e47",
      muted: "#2c2434",
      mutedForeground: "#b8afc0",
      secondary: "#2c2434",
      secondaryForeground: "#f2e9fa",
      accent: "#362b41",
      accentForeground: "#d6b6fa",
      border: "#3e3647",
      input: "#645b6c",
      ring: "#d6b6fa",
      sidebar: "#2c2434",
      sidebarForeground: "#f2e9fa",
      sidebarPrimary: "#d6b6fa",
      sidebarPrimaryForeground: "#321e47",
      sidebarAccent: "#362b41",
      sidebarAccentForeground: "#d6b6fa",
      sidebarBorder: "#3e3647",
      sidebarRing: "#d6b6fa",
      chart1: "#d6b6fa",
    },
  },
};

export function resolveColors(mode: ThemeMode, palette: VoidmixPalette = "default"): VoidmixColors {
  const base = mode === "dark" ? VOIDMIX_DARK_COLORS : VOIDMIX_LIGHT_COLORS;
  if (palette === "default") return { ...base };
  return { ...base, ...PALETTE_OVERRIDES[palette][mode] };
}

export function resolveSurfaces(colors: VoidmixColors): VoidmixSurfaces {
  return {
    canvas: colors.background,
    sunken: colors.muted,
    card: colors.card,
    overlay: colors.popover,
    sidebar: colors.sidebar,
  };
}

export function resolveTones(colors: VoidmixColors, mode: ThemeMode): VoidmixTones {
  const purpleSoft = mode === "dark" ? "rgba(192, 132, 252, 0.16)" : "rgba(124, 58, 237, 0.12)";
  return {
    neutral: {
      solid: colors.mutedForeground,
      foreground: colors.mutedForeground,
      soft: colors.muted,
      border: colors.border,
    },
    accent: {
      solid: colors.accentForeground,
      foreground: colors.accentForeground,
      soft: colors.accent,
      border: colors.ring,
    },
    info: {
      solid: colors.info,
      foreground: colors.infoForeground,
      soft: colors.infoSoft,
      border: colors.info,
    },
    success: {
      solid: colors.success,
      foreground: colors.successForeground,
      soft: colors.successSoft,
      border: colors.success,
    },
    warning: {
      solid: colors.warning,
      foreground: colors.warningForeground,
      soft: colors.warningSoft,
      border: colors.warning,
    },
    destructive: {
      solid: colors.destructive,
      foreground: colors.destructiveForeground,
      soft: colors.destructiveSoft,
      border: colors.destructive,
    },
    purple: {
      solid: colors.chart5,
      foreground: mode === "dark" ? "#1e1033" : "#ffffff",
      soft: purpleSoft,
      border: colors.chart5,
    },
  };
}
