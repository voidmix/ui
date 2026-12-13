export type CustomThemeBase = "studio" | "lagoon" | "iris";
export type CustomThemeRadius = "none" | "sm" | "md" | "lg" | "full";
export type CustomThemeDensity = "compact" | "default" | "comfortable";
export type CustomThemeFont = "geist" | "inter" | "mono" | "system";
export type CustomThemeSerifFont = "georgia" | "newsreader" | "merriweather" | "system";
export type CustomThemeMonoFont = "ibm" | "jetbrains" | "geist-mono" | "system";
export type CustomThemeShadow = "flat" | "soft" | "elevated";
export type ColorExportFormat = "hex" | "oklch" | "hsl";

export const OVERRIDE_TOKEN_KEYS = [
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "destructive-foreground",
  "border",
  "input",
  "ring",
  "info",
  "success",
  "warning",
  "sidebar",
  "sidebar-foreground",
  "sidebar-primary",
  "sidebar-accent",
  "sidebar-border",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
] as const;

export type OverrideTokenKey = (typeof OVERRIDE_TOKEN_KEYS)[number];
export type ThemeTokenOverrides = Partial<Record<OverrideTokenKey, string>>;

export interface CustomShadowConfig {
  color: string;
  opacity: number;
  blur: number;
  spread: number;
  offsetX: number;
  offsetY: number;
}

export interface CustomThemeInput {
  name: string;
  base: CustomThemeBase;
  primaryLight: string;
  primaryDark: string;
  backgroundLight: string;
  backgroundDark: string;
  radius: CustomThemeRadius;
  density: CustomThemeDensity;
  font?: CustomThemeFont;
  serifFont?: CustomThemeSerifFont;
  monoFont?: CustomThemeMonoFont;
  letterSpacing?: number;
  radiusRem?: number;
  buttonRadius?: number;
  fieldRadius?: number;
  cardRadius?: number;
  shadow?: CustomThemeShadow;
  shadowConfig?: CustomShadowConfig;
  overrides?: {
    light?: ThemeTokenOverrides;
    dark?: ThemeTokenOverrides;
  };
}

export interface CustomThemePreset {
  id: string;
  label: string;
  swatch: string;
  config: CustomThemeInput;
}

export const RADIUS_SCALE: Record<
  CustomThemeRadius,
  { label: string; rem: number; radius: string; control: string; panel: string }
> = {
  none: { label: "None", rem: 0, radius: "0rem", control: "0rem", panel: "0.125rem" },
  sm: { label: "Sharp", rem: 0.375, radius: "0.375rem", control: "0.3125rem", panel: "0.5rem" },
  md: { label: "Default", rem: 0.625, radius: "0.625rem", control: "0.5rem", panel: "0.875rem" },
  lg: { label: "Rounded", rem: 0.875, radius: "0.875rem", control: "0.6875rem", panel: "1.125rem" },
  full: { label: "Soft", rem: 1.125, radius: "1.125rem", control: "0.875rem", panel: "1.375rem" },
};

export const DENSITY_SCALE: Record<
  CustomThemeDensity,
  { label: string; sm: string; md: string; lg: string }
> = {
  compact: { label: "Compact", sm: "1.75rem", md: "2.25rem", lg: "2.75rem" },
  default: { label: "Default", sm: "2rem", md: "2.5rem", lg: "3rem" },
  comfortable: { label: "Comfortable", sm: "2.25rem", md: "2.75rem", lg: "3.25rem" },
};

export const FONT_SCALE: Record<CustomThemeFont, { label: string; sans: string }> = {
  geist: { label: "Geist", sans: "Geist, Inter, system-ui, sans-serif" },
  inter: {
    label: "Inter",
    sans: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
  mono: { label: "IBM Mono", sans: '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace' },
  system: {
    label: "System",
    sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
};

export const SERIF_FONT_SCALE: Record<CustomThemeSerifFont, { label: string; serif: string }> = {
  georgia: { label: "Georgia", serif: 'Georgia, Cambria, "Times New Roman", Times, serif' },
  newsreader: { label: "Newsreader", serif: 'Newsreader, Georgia, "Times New Roman", serif' },
  merriweather: { label: "Merriweather", serif: "Merriweather, Georgia, serif" },
  system: { label: "UI Serif", serif: 'ui-serif, Georgia, Cambria, "Times New Roman", serif' },
};

export const MONO_FONT_SCALE: Record<CustomThemeMonoFont, { label: string; mono: string }> = {
  ibm: {
    label: "IBM Mono",
    mono: '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  },
  jetbrains: {
    label: "JetBrains",
    mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  },
  "geist-mono": {
    label: "Geist Mono",
    mono: '"Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  },
  system: {
    label: "System Mono",
    mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },
};

export const SHADOW_SCALE: Record<
  CustomThemeShadow,
  { label: string; xs: string; card: string; float: string }
> = {
  flat: {
    label: "Flat",
    xs: "0 0 0 1px rgb(20 19 18 / 0.04)",
    card: "none",
    float: "0 4px 16px -4px rgb(0 0 0 / 0.14)",
  },
  soft: {
    label: "Soft",
    xs: "0 1px 2px rgb(20 19 18 / 0.05), 0 0 0 1px rgb(20 19 18 / 0.03)",
    card: "0 1px 2px rgb(0 0 0 / 0.05), 0 6px 20px -10px rgb(0 0 0 / 0.14)",
    float: "0 3px 9px rgb(0 0 0 / 0.08), 0 20px 60px -20px rgb(0 0 0 / 0.28)",
  },
  elevated: {
    label: "Elevated",
    xs: "0 1px 3px rgb(0 0 0 / 0.08), 0 0 0 1px rgb(0 0 0 / 0.04)",
    card: "0 4px 12px -2px rgb(0 0 0 / 0.08), 0 12px 28px -10px rgb(0 0 0 / 0.18)",
    float: "0 8px 24px rgb(0 0 0 / 0.14), 0 28px 72px -18px rgb(0 0 0 / 0.34)",
  },
};

export const THEME_PRESETS: readonly CustomThemePreset[] = [
  {
    id: "studio",
    label: "Studio",
    swatch: "#ea580c",
    config: {
      name: "Studio Amber",
      base: "studio",
      primaryLight: "#18181b",
      primaryDark: "#fafafa",
      backgroundLight: "#ffffff",
      backgroundDark: "#141416",
      radius: "md",
      density: "default",
      font: "geist",
      shadow: "soft",
    },
  },
  {
    id: "lagoon",
    label: "Lagoon",
    swatch: "#09685f",
    config: {
      name: "Lagoon",
      base: "lagoon",
      primaryLight: "#09685f",
      primaryDark: "#89ddcf",
      backgroundLight: "#edf7f5",
      backgroundDark: "#101f21",
      radius: "md",
      density: "default",
      font: "geist",
      shadow: "soft",
    },
  },
  {
    id: "iris",
    label: "Iris",
    swatch: "#6945a7",
    config: {
      name: "Iris",
      base: "iris",
      primaryLight: "#6945a7",
      primaryDark: "#d6b6fa",
      backgroundLight: "#f4f0fa",
      backgroundDark: "#201828",
      radius: "md",
      density: "default",
      font: "geist",
      shadow: "soft",
    },
  },
  {
    id: "emerald",
    label: "Emerald",
    swatch: "#059669",
    config: {
      name: "Emerald Ops",
      base: "studio",
      primaryLight: "#047857",
      primaryDark: "#34d399",
      backgroundLight: "#f7fbf9",
      backgroundDark: "#0e1714",
      radius: "md",
      density: "default",
      font: "geist",
      shadow: "soft",
    },
  },
  {
    id: "cobalt",
    label: "Cobalt",
    swatch: "#2563eb",
    config: {
      name: "Cobalt Console",
      base: "studio",
      primaryLight: "#1d4ed8",
      primaryDark: "#60a5fa",
      backgroundLight: "#f8faff",
      backgroundDark: "#101521",
      radius: "sm",
      density: "compact",
      font: "inter",
      shadow: "flat",
    },
  },
  {
    id: "rose",
    label: "Rose",
    swatch: "#be123c",
    config: {
      name: "Rose Signal",
      base: "studio",
      primaryLight: "#be123c",
      primaryDark: "#fb7185",
      backgroundLight: "#fff9fa",
      backgroundDark: "#1a1114",
      radius: "lg",
      density: "default",
      font: "geist",
      shadow: "elevated",
    },
  },
];

const HEX_PATTERN = /^#?[0-9a-fA-F]{6}$/;
const VALID_BASES = new Set<CustomThemeBase>(["studio", "lagoon", "iris"]);
const VALID_RADII = new Set<CustomThemeRadius>(["none", "sm", "md", "lg", "full"]);
const VALID_DENSITIES = new Set<CustomThemeDensity>(["compact", "default", "comfortable"]);
const VALID_FONTS = new Set<CustomThemeFont>(["geist", "inter", "mono", "system"]);
const VALID_SERIF_FONTS = new Set<CustomThemeSerifFont>([
  "georgia",
  "newsreader",
  "merriweather",
  "system",
]);
const VALID_MONO_FONTS = new Set<CustomThemeMonoFont>(["ibm", "jetbrains", "geist-mono", "system"]);
const VALID_SHADOWS = new Set<CustomThemeShadow>(["flat", "soft", "elevated"]);
const VALID_OVERRIDE_KEYS = new Set<string>(OVERRIDE_TOKEN_KEYS);

export function normalizeHex(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (/^#?[0-9a-fA-F]{3}$/.test(trimmed)) {
    const raw = trimmed.startsWith("#") ? trimmed.slice(1) : trimmed;
    return `#${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`.toLowerCase();
  }
  if (!HEX_PATTERN.test(trimmed)) return null;
  return (trimmed.startsWith("#") ? trimmed : `#${trimmed}`).toLowerCase();
}

function clampNumber(value: unknown, min: number, max: number, precision = 3): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const clamped = Math.max(min, Math.min(max, value));
  const factor = 10 ** precision;
  return Math.round(clamped * factor) / factor;
}

function sanitizeOverrides(raw: unknown): ThemeTokenOverrides | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const result: ThemeTokenOverrides = {};
  let count = 0;
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_OVERRIDE_KEYS.has(key)) continue;
    const hex = normalizeHex(val);
    if (hex) {
      result[key as OverrideTokenKey] = hex;
      count += 1;
    }
  }
  return count > 0 ? result : undefined;
}

function sanitizeShadowConfig(raw: unknown): CustomShadowConfig | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;
  const color = normalizeHex(obj.color);
  const opacity = clampNumber(obj.opacity, 0, 1, 2);
  const blur = clampNumber(obj.blur, 0, 64, 1);
  const spread = clampNumber(obj.spread, -24, 24, 1);
  const offsetX = clampNumber(obj.offsetX, -24, 24, 1);
  const offsetY = clampNumber(obj.offsetY, -24, 24, 1);
  if (
    !color ||
    opacity === null ||
    blur === null ||
    spread === null ||
    offsetX === null ||
    offsetY === null
  ) {
    return undefined;
  }
  return { color, opacity, blur, spread, offsetX, offsetY };
}

export function validateCustomThemeInput(
  raw: unknown,
): { ok: true; value: CustomThemeInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Request body must be a JSON object." };
  }
  const obj = raw as Record<string, unknown>;
  const nameRaw = typeof obj.name === "string" ? obj.name.trim().replace(/\s+/g, " ") : "";
  const name = (nameRaw || "Custom Voidmix Theme").slice(0, 48);

  const base = (typeof obj.base === "string" ? obj.base : "studio") as CustomThemeBase;
  if (!VALID_BASES.has(base)) {
    return { ok: false, error: "base must be one of: studio, lagoon, iris." };
  }

  const primaryLight = normalizeHex(obj.primaryLight);
  const primaryDark = normalizeHex(obj.primaryDark);
  const backgroundLight = normalizeHex(obj.backgroundLight);
  const backgroundDark = normalizeHex(obj.backgroundDark);
  if (!primaryLight || !primaryDark || !backgroundLight || !backgroundDark) {
    return {
      ok: false,
      error:
        "primaryLight, primaryDark, backgroundLight, and backgroundDark must be 6-digit hex colors (e.g. #09685f).",
    };
  }

  const radius = (typeof obj.radius === "string" ? obj.radius : "md") as CustomThemeRadius;
  if (!VALID_RADII.has(radius)) {
    return { ok: false, error: "radius must be one of: none, sm, md, lg, full." };
  }

  const density = (typeof obj.density === "string" ? obj.density : "default") as CustomThemeDensity;
  if (!VALID_DENSITIES.has(density)) {
    return { ok: false, error: "density must be one of: compact, default, comfortable." };
  }

  const font = (typeof obj.font === "string" ? obj.font : "geist") as CustomThemeFont;
  if (!VALID_FONTS.has(font)) {
    return { ok: false, error: "font must be one of: geist, inter, mono, system." };
  }

  const shadow = (typeof obj.shadow === "string" ? obj.shadow : "soft") as CustomThemeShadow;
  if (!VALID_SHADOWS.has(shadow)) {
    return { ok: false, error: "shadow must be one of: flat, soft, elevated." };
  }

  const value: CustomThemeInput = {
    name,
    base,
    primaryLight,
    primaryDark,
    backgroundLight,
    backgroundDark,
    radius,
    density,
    font,
    shadow,
  };

  if (
    typeof obj.serifFont === "string" &&
    VALID_SERIF_FONTS.has(obj.serifFont as CustomThemeSerifFont)
  ) {
    if (obj.serifFont !== "georgia") value.serifFont = obj.serifFont as CustomThemeSerifFont;
  }
  if (
    typeof obj.monoFont === "string" &&
    VALID_MONO_FONTS.has(obj.monoFont as CustomThemeMonoFont)
  ) {
    if (obj.monoFont !== "ibm") value.monoFont = obj.monoFont as CustomThemeMonoFont;
  }
  const letterSpacing = clampNumber(obj.letterSpacing, -0.05, 0.1, 3);
  if (letterSpacing !== null && letterSpacing !== 0) {
    value.letterSpacing = letterSpacing;
  }
  for (const key of ["buttonRadius", "fieldRadius", "cardRadius"] as const) {
    const radius = clampNumber(obj[key], 0, 2, 3);
    if (radius !== null) value[key] = radius;
  }
  const radiusRem = clampNumber(obj.radiusRem, 0, 1.5, 3);
  if (radiusRem !== null) {
    value.radiusRem = radiusRem;
  }
  const shadowConfig = sanitizeShadowConfig(obj.shadowConfig);
  if (shadowConfig) {
    value.shadowConfig = shadowConfig;
  }
  if (obj.overrides && typeof obj.overrides === "object") {
    const rawOv = obj.overrides as Record<string, unknown>;
    const lightOv = sanitizeOverrides(rawOv.light);
    const darkOv = sanitizeOverrides(rawOv.dark);
    if (lightOv || darkOv) {
      value.overrides = {
        ...(lightOv ? { light: lightOv } : {}),
        ...(darkOv ? { dark: darkOv } : {}),
      };
    }
  }

  return { ok: true, value };
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.slice(1);
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

export function hexToHslString(hex: string): string {
  const [r8, g8, b8] = hexToRgb(hex);
  const r = r8 / 255;
  const g = g8 / 255;
  const b = b8 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  return `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
}

export function hexToOklchString(hex: string): string {
  const [r8, g8, b8] = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const r = toLinear(r8);
  const g = toLinear(g8);
  const b = toLinear(b8);

  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bk = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;

  const C = Math.sqrt(a * a + bk * bk);
  let H = (Math.atan2(bk, a) * 180) / Math.PI;
  if (H < 0) H += 360;
  const cVal = C < 0.0005 ? 0 : Number(C.toFixed(3));
  const hVal = cVal === 0 ? 0 : Number(H.toFixed(1));
  return `oklch(${Math.max(0, Math.min(1, L)).toFixed(3)} ${cVal} ${hVal})`;
}

export function formatColorValue(value: string, format: ColorExportFormat): string {
  const hex = normalizeHex(value);
  if (!hex || format === "hex") return value;
  if (format === "hsl") return hexToHslString(hex);
  return hexToOklchString(hex);
}

function mixHex(a: string, b: string, weightA: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const w = Math.max(0, Math.min(1, weightA));
  return rgbToHex(ar * w + br * (1 - w), ag * w + bg * (1 - w), ab * w + bb * (1 - w));
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function pickReadableForeground(bg: string, darkCandidate: string, lightCandidate: string): string {
  const light = contrastRatio(bg, lightCandidate);
  const dark = contrastRatio(bg, darkCandidate);
  if (Math.max(light, dark) >= 4.5) return light >= dark ? lightCandidate : darkCandidate;
  return contrastRatio(bg, "#000000") >= 4.5 ? "#000000" : "#ffffff";
}

export function resolveRadiusMetrics(input: CustomThemeInput): {
  rem: number;
  radius: string;
  control: string;
  panel: string;
} {
  if (typeof input.radiusRem === "number" && Number.isFinite(input.radiusRem)) {
    const rem = Math.max(0, Math.min(1.5, Number(input.radiusRem.toFixed(3))));
    const control = Math.max(0, Number((rem * 0.8).toFixed(3)));
    const panel = Number((rem === 0 ? 0 : Math.min(1.75, rem + 0.25)).toFixed(3));
    return {
      rem,
      radius: `${rem}rem`,
      control: `${control}rem`,
      panel: `${panel}rem`,
    };
  }
  return RADIUS_SCALE[input.radius];
}

export function resolveShadowTokens(input: CustomThemeInput): {
  xs: string;
  card: string;
  float: string;
} {
  const cfg = input.shadowConfig;
  if (!cfg) return SHADOW_SCALE[input.shadow ?? "soft"];
  const [r, g, b] = hexToRgb(cfg.color);
  const op = Math.max(0, Math.min(1, cfg.opacity));
  const xsOp = Number(Math.max(0.03, op * 0.45).toFixed(2));
  const floatOp = Number(Math.min(1, op * 1.45).toFixed(2));
  const ox = cfg.offsetX;
  const oy = cfg.offsetY;
  const blur = cfg.blur;
  const spread = cfg.spread;
  return {
    xs: `${Math.round(ox * 0.5)}px ${Math.round(oy * 0.5)}px ${Math.round(blur * 0.35)}px ${Math.round(spread * 0.35)}px rgb(${r} ${g} ${b} / ${xsOp})`,
    card: `${ox}px ${oy}px ${blur}px ${spread}px rgb(${r} ${g} ${b} / ${op})`,
    float: `${Math.round(ox * 1.5)}px ${Math.round(oy * 2)}px ${Math.round(blur * 1.8)}px ${Math.round(spread * 0.75)}px rgb(${r} ${g} ${b} / ${floatOp})`,
  };
}

export function deriveThemeModeTokens(
  input: CustomThemeInput,
  mode: "light" | "dark",
): Record<string, string> {
  const bg = mode === "light" ? input.backgroundLight : input.backgroundDark;
  const primary = mode === "light" ? input.primaryLight : input.primaryDark;
  const foreground =
    mode === "light" ? mixHex("#18181b", primary, 0.9) : mixHex("#f5f5f6", primary, 0.92);
  const card = mode === "light" ? mixHex("#ffffff", bg, 0.68) : mixHex("#ffffff", bg, 0.055);
  const popover = mode === "light" ? mixHex("#ffffff", bg, 0.75) : mixHex("#ffffff", bg, 0.09);
  const primaryForeground = pickReadableForeground(
    primary,
    mixHex("#141416", primary, 0.85),
    "#ffffff",
  );
  const muted = mixHex(bg, foreground, mode === "light" ? 0.94 : 0.92);
  const mutedForeground = mixHex(foreground, bg, mode === "light" ? 0.68 : 0.66);
  const accent = mixHex(bg, primary, mode === "light" ? 0.89 : 0.82);
  const accentForeground =
    contrastRatio(accent, primary) >= 4.5
      ? primary
      : pickReadableForeground(accent, mixHex("#18181b", primary, 0.65), "#ffffff");
  const border = mixHex(bg, foreground, mode === "light" ? 0.86 : 0.84);
  const inputBorder = mixHex(bg, foreground, mode === "light" ? 0.72 : 0.68);
  const sidebar = mixHex(bg, foreground, mode === "light" ? 0.96 : 0.95);
  const radius = resolveRadiusMetrics(input);

  const baseStatus =
    mode === "light"
      ? {
          destructive: "#c81e1e",
          "destructive-foreground": "#ffffff",
          "destructive-soft": "#fee2e2",
          info: "#1d4ed8",
          "info-foreground": "#ffffff",
          "info-soft": "#eff6ff",
          success: "#15803d",
          "success-foreground": "#ffffff",
          "success-soft": "#ecfdf5",
          warning: "#b45309",
          "warning-foreground": "#ffffff",
          "warning-soft": "#fffbeb",
          "ui-teal": "#0f766e",
          "ui-cyan": "#0e7490",
          "ui-pink": "#be185d",
          "ui-indigo": "#4338ca",
          "ui-violet": "#6d28d9",
          "ui-tilt-glare": "color-mix(in srgb, white 32%, transparent)",
        }
      : {
          destructive: "#f87171",
          "destructive-foreground": "#2a0a0a",
          "destructive-soft": "#36191c",
          info: "#60a5fa",
          "info-foreground": "#0c1f3a",
          "info-soft": "#172844",
          success: "#4ade80",
          "success-foreground": "#092616",
          "success-soft": "#143322",
          warning: "#fbbf24",
          "warning-foreground": "#2b1d06",
          "warning-soft": "#382810",
          "ui-teal": "#2dd4bf",
          "ui-cyan": "#38bdf8",
          "ui-pink": "#f472b6",
          "ui-indigo": "#818cf8",
          "ui-violet": "#a78bfa",
          "ui-tilt-glare": "color-mix(in srgb, white 14%, transparent)",
        };

  const tokens: Record<string, string> = {
    background: bg,
    foreground,
    card,
    "card-foreground": foreground,
    popover,
    "popover-foreground": foreground,
    primary,
    "primary-foreground": primaryForeground,
    secondary: muted,
    "secondary-foreground": foreground,
    muted,
    "muted-foreground": mutedForeground,
    accent,
    "accent-foreground": accentForeground,
    border,
    input: inputBorder,
    ring: primary,
    radius: radius.radius,
    sidebar,
    "sidebar-foreground": foreground,
    "sidebar-primary": primary,
    "sidebar-primary-foreground": primaryForeground,
    "sidebar-accent": accent,
    "sidebar-accent-foreground": accentForeground,
    "sidebar-border": border,
    "sidebar-ring": primary,
    "chart-1": primary,
    "chart-2": baseStatus["ui-teal"],
    "chart-3": baseStatus["ui-indigo"],
    "chart-4": baseStatus.warning,
    "chart-5": baseStatus["ui-pink"],
    ...baseStatus,
  };

  const modeOverrides = input.overrides?.[mode];
  if (modeOverrides) {
    Object.assign(tokens, modeOverrides);
    const softMix = mode === "light" ? 0.88 : 0.78;
    if (modeOverrides.secondary && !modeOverrides["secondary-foreground"]) {
      tokens["secondary-foreground"] = pickReadableForeground(
        modeOverrides.secondary,
        "#18181b",
        "#ffffff",
      );
    }
    for (const tone of ["destructive", "info", "success", "warning"] as const) {
      const color = modeOverrides[tone];
      if (!color || color === baseStatus[tone]) continue;
      tokens[`${tone}-soft`] = mixHex(bg, color, softMix);
      if (tone !== "destructive" || !modeOverrides["destructive-foreground"]) {
        tokens[`${tone}-foreground`] = pickReadableForeground(color, "#18181b", "#ffffff");
      }
    }
  }

  return tokens;
}

function sharedThemeTokens(input: CustomThemeInput) {
  const radius = resolveRadiusMetrics(input);
  const density = DENSITY_SCALE[input.density];
  const font = FONT_SCALE[input.font ?? "geist"];
  const serif = SERIF_FONT_SCALE[input.serifFont ?? "georgia"];
  const mono = MONO_FONT_SCALE[input.monoFont ?? "ibm"];
  const shadow = resolveShadowTokens(input);
  return {
    "font-sans": font.sans,
    "font-serif": serif.serif,
    "font-mono": mono.mono,
    "tracking-normal": `${input.letterSpacing ?? 0}em`,
    "spacing-control-sm": density.sm,
    "spacing-control-md": density.md,
    "spacing-control-lg": density.lg,
    ...(input.buttonRadius !== undefined ? { "radius-button": input.buttonRadius + "rem" } : {}),
    ...(input.fieldRadius !== undefined ? { "radius-field": input.fieldRadius + "rem" } : {}),
    ...(input.cardRadius !== undefined ? { "radius-card": input.cardRadius + "rem" } : {}),
    "radius-control": radius.control,
    "radius-panel": radius.panel,
    "shadow-xs": shadow.xs,
    "shadow-card": shadow.card,
    "shadow-float": shadow.float,
  };
}

export function buildCustomThemePreviewStyle(
  input: CustomThemeInput,
  mode: "light" | "dark",
): Record<string, string> {
  const shared = sharedThemeTokens(input);
  const style: Record<string, string> = {
    fontFamily: shared["font-sans"],
    letterSpacing: shared["tracking-normal"],
  };
  for (const [key, value] of Object.entries({ ...shared, ...deriveThemeModeTokens(input, mode) })) {
    style[`--${key}`] = value;
  }
  return style;
}

export function buildCustomThemeRegistryItem(id: string, input: CustomThemeInput) {
  const radius = resolveRadiusMetrics(input);
  const light = deriveThemeModeTokens(input, "light");
  const dark = deriveThemeModeTokens(input, "dark");

  return {
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    name: `voidmix-theme-${id}`,
    type: "registry:style",
    title: `${input.name} — Voidmix UI Custom Theme`,
    description: `Custom Voidmix UI palette (${input.name}, ${radius.radius} radius, ${input.density} density, ${input.font ?? "geist"} font, ${input.shadow ?? "soft"} shadow) with semantic light/dark tokens and shared keyframes.`,
    dependencies: ["tw-animate-css"],
    cssVars: {
      theme: {
        "color-destructive-soft": "var(--destructive-soft)",
        "color-info": "var(--info)",
        "color-info-foreground": "var(--info-foreground)",
        "color-info-soft": "var(--info-soft)",
        "color-success": "var(--success)",
        "color-success-foreground": "var(--success-foreground)",
        "color-success-soft": "var(--success-soft)",
        "color-warning": "var(--warning)",
        "color-warning-foreground": "var(--warning-foreground)",
        "color-warning-soft": "var(--warning-soft)",
        ...sharedThemeTokens(input),
        "animate-accordion-down": "accordion-down 0.2s ease-out",
        "animate-accordion-up": "accordion-up 0.2s ease-out",
        "animate-status-pulse": "status-pulse 1.8s ease-in-out infinite",
        "animate-spinner-ray": "spinner-ray 0.9s linear infinite",
        "animate-thinking-dot": "thinking-dot 1.2s ease-in-out infinite",
        "animate-skeleton-sweep": "skeleton-sweep 1.6s cubic-bezier(0.22, 1, 0.36, 1) infinite",
      },
      light,
      dark,
    },
    css: {
      "@keyframes accordion-down": {
        from: { height: "0" },
        to: { height: "var(--accordion-panel-height)" },
      },
      "@keyframes accordion-up": {
        from: { height: "var(--accordion-panel-height)" },
        to: { height: "0" },
      },
      "@keyframes status-pulse": { "50%": { opacity: "0.48" } },
      "@keyframes spinner-ray": { "0%": { opacity: "1" }, "100%": { opacity: "0.18" } },
      "@keyframes thinking-dot": {
        "0%, 100%": { opacity: "0.22" },
        "50%": { opacity: "1" },
      },
      "@keyframes skeleton-sweep": {
        "0%": { translate: "-100% 0" },
        "60%, 100%": { translate: "100% 0" },
      },
    },
  };
}

export function buildCustomThemeCssSnippet(
  input: CustomThemeInput,
  format: ColorExportFormat = "hex",
): string {
  const formatVars = (tokens: Record<string, string>) =>
    Object.entries(tokens)
      .map(([key, value]) => `  --${key}: ${formatColorValue(value, format)};`)
      .join("\n");
  const light = formatVars(deriveThemeModeTokens(input, "light"));
  const dark = formatVars(deriveThemeModeTokens(input, "dark"));

  return [
    `/* ${input.name.replaceAll("*/", "* /")} — Custom Voidmix UI theme (${format.toUpperCase()}) */`,
    "@theme {",
    formatVars(sharedThemeTokens(input)),
    "}",
    "",
    ":root,",
    '.light:not([data-theme="dark"]),',
    '[data-theme="light"] {',
    light,
    "}",
    "",
    '.dark:not([data-theme="light"]),',
    '[data-theme="dark"] {',
    dark,
    "}",
    "",
    "@media (prefers-color-scheme: dark) {",
    '  :root:not(.light):not([data-theme="light"]) {',
    dark.replace(/^/gm, "  "),
    "  }",
    "}",
    "",
  ].join("\n");
}

export function buildNativeThemeSnippet(input: CustomThemeInput): string {
  const light = deriveThemeModeTokens(input, "light");
  const dark = deriveThemeModeTokens(input, "dark");
  const nativeDensity = input.density === "compact" ? "compact" : "touch";
  const radius = resolveRadiusMetrics(input);

  const pick = (t: Record<string, string>) => ({
    background: t.background,
    foreground: t.foreground,
    card: t.card,
    cardForeground: t["card-foreground"],
    primary: t.primary,
    primaryForeground: t["primary-foreground"],
    secondary: t.secondary,
    secondaryForeground: t["secondary-foreground"],
    muted: t.muted,
    mutedForeground: t["muted-foreground"],
    accent: t.accent,
    accentForeground: t["accent-foreground"],
    destructive: t.destructive,
    border: t.border,
    ring: t.ring,
    chart1: t["chart-1"],
    chart2: t["chart-2"],
    chart3: t["chart-3"],
  });

  return [
    `// ${input.name} — @voidmix/ui-native tokens`,
    `// Density: "${nativeDensity}" · Radius: ${radius.radius}`,
    `export const customNativeColors = {`,
    `  light: ${JSON.stringify(pick(light), null, 4).replace(/\n/g, "\n  ")},`,
    `  dark: ${JSON.stringify(pick(dark), null, 4).replace(/\n/g, "\n  ")},`,
    `} as const;`,
    "",
    `/* Add to your app's global.css (Uniwind / Tailwind v4) after @voidmix/ui-native/theme.css: */`,
    `/*`,
    `:root {`,
    `  --color-background: ${light.background};`,
    `  --color-card: ${light.card};`,
    `  --color-primary: ${light.primary};`,
    `  --color-primary-foreground: ${light["primary-foreground"]};`,
    `  --color-accent: ${light.accent};`,
    `  --color-accent-foreground: ${light["accent-foreground"]};`,
    `  --color-border: ${light.border};`,
    `  --color-ring: ${light.ring};`,
    `}`,
    `*/`,
    "",
  ].join("\n");
}

export async function hashCustomThemeId(input: CustomThemeInput): Promise<string> {
  const payload: Record<string, unknown> = {
    name: input.name,
    base: input.base,
    primaryLight: input.primaryLight,
    primaryDark: input.primaryDark,
    backgroundLight: input.backgroundLight,
    backgroundDark: input.backgroundDark,
    radius: input.radius,
    density: input.density,
  };
  if (input.font && input.font !== "geist") payload.font = input.font;
  if (input.shadow && input.shadow !== "soft") payload.shadow = input.shadow;
  if (input.serifFont && input.serifFont !== "georgia") payload.serifFont = input.serifFont;
  if (input.monoFont && input.monoFont !== "ibm") payload.monoFont = input.monoFont;
  if (input.letterSpacing && input.letterSpacing !== 0) payload.letterSpacing = input.letterSpacing;
  if (typeof input.radiusRem === "number") payload.radiusRem = input.radiusRem;
  if (input.shadowConfig) payload.shadowConfig = input.shadowConfig;
  if (input.overrides) {
    const sorted = (rec?: ThemeTokenOverrides) =>
      rec
        ? Object.fromEntries(Object.entries(rec).sort(([a], [b]) => a.localeCompare(b)))
        : undefined;
    const l = sorted(input.overrides.light);
    const d = sorted(input.overrides.dark);
    if (l || d) {
      payload.overrides = { ...(l ? { light: l } : {}), ...(d ? { dark: d } : {}) };
    }
  }
  const canonical = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(canonical);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest).slice(0, 6))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return hex;
}

export function brandScale(primary: string) {
  const stops = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  return Object.fromEntries(
    stops.map((stop) => [
      "brand-" + stop,
      mixHex(primary, stop < 500 ? "#ffffff" : "#000000", 1 - Math.abs(stop - 500) / 500),
    ]),
  );
}

/** One DTCG file per collection mode. Convert rem to px at the default root size. */
export function designTokens(input: CustomThemeInput, mode: "light" | "dark") {
  const values = deriveThemeModeTokens(input, mode);
  const tokens: Record<string, unknown> = {};
  for (const [key, value] of Object.entries({
    ...values,
    ...brandScale(values.primary),
    ...sharedThemeTokens(input),
  })) {
    const hex = normalizeHex(value);
    if (hex)
      tokens[key] = {
        $type: "color",
        $value: {
          colorSpace: "srgb",
          components: hexToRgb(hex).map((v) => v / 255),
          alpha: 1,
          hex,
        },
      };
    else if (/^\d+(?:\.\d+)?(?:rem|px)$/.test(value))
      tokens[key] = {
        $type: "dimension",
        $value: { value: parseFloat(value) * (value.endsWith("rem") ? 16 : 1), unit: "px" },
      };
  }
  return tokens;
}
