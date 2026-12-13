import {
  contrastRatio,
  DENSITY_SCALE,
  RADIUS_SCALE,
  SERIF_FONT_SCALE,
  SHADOW_SCALE,
  normalizeHex,
  OVERRIDE_TOKEN_KEYS,
  rgbToHex,
  THEME_PRESETS,
  type CustomShadowConfig,
  type CustomThemeInput,
  type CustomThemePreset,
  type CustomThemeShadow,
  type OverrideTokenKey,
  type ThemeTokenOverrides,
} from "./custom-theme";

export const SHADOW_PRESET_PARAMS: Record<CustomThemeShadow, CustomShadowConfig> = {
  flat: { color: "#141312", opacity: 0.04, blur: 0, spread: 0, offsetX: 0, offsetY: 0 },
  soft: { color: "#000000", opacity: 0.12, blur: 16, spread: -6, offsetX: 0, offsetY: 4 },
  elevated: { color: "#000000", opacity: 0.18, blur: 26, spread: -8, offsetX: 0, offsetY: 10 },
};

export interface StudioPreset extends CustomThemePreset {
  category: "core" | "editorial" | "product" | "expressive";
}

export const STUDIO_PRESETS: readonly StudioPreset[] = [
  ...THEME_PRESETS.map((p, idx) => ({
    ...p,
    category: (idx < 3 ? "core" : "product") as StudioPreset["category"],
  })),
  {
    id: "claude-warm",
    label: "Claude Warm",
    swatch: "#c96442",
    category: "editorial",
    config: {
      name: "Claude Warm",
      base: "studio",
      primaryLight: "#c96442",
      primaryDark: "#e08260",
      backgroundLight: "#faf8f5",
      backgroundDark: "#1c1917",
      radius: "md",
      density: "comfortable",
      font: "inter",
      serifFont: "newsreader",
      monoFont: "ibm",
      shadow: "soft",
      overrides: {
        light: {
          card: "#fffdf9",
          muted: "#f2ede4",
          border: "#e5ded2",
          "chart-1": "#c96442",
          "chart-2": "#3d7a6e",
          "chart-3": "#5b629c",
          "chart-4": "#b8822b",
          "chart-5": "#a84c6b",
        },
        dark: {
          card: "#24201d",
          muted: "#2c2723",
          border: "#3b3530",
        },
      },
    },
  },
  {
    id: "linear-graphite",
    label: "Linear Graphite",
    swatch: "#5e6ad2",
    category: "product",
    config: {
      name: "Linear Graphite",
      base: "studio",
      primaryLight: "#5e6ad2",
      primaryDark: "#818cf8",
      backgroundLight: "#f9fafb",
      backgroundDark: "#0d0f13",
      radius: "sm",
      radiusRem: 0.375,
      density: "compact",
      font: "inter",
      monoFont: "jetbrains",
      letterSpacing: -0.01,
      shadow: "flat",
      overrides: {
        dark: {
          card: "#14171f",
          muted: "#1a1e28",
          border: "#262b38",
          sidebar: "#10131a",
        },
      },
    },
  },
  {
    id: "vercel-mono",
    label: "Vercel Mono",
    swatch: "#09090b",
    category: "product",
    config: {
      name: "Vercel Mono",
      base: "studio",
      primaryLight: "#09090b",
      primaryDark: "#ffffff",
      backgroundLight: "#ffffff",
      backgroundDark: "#000000",
      radius: "sm",
      radiusRem: 0.375,
      density: "default",
      font: "geist",
      monoFont: "geist-mono",
      letterSpacing: -0.015,
      shadow: "flat",
      overrides: {
        light: {
          card: "#ffffff",
          muted: "#f4f4f5",
          border: "#e4e4e7",
        },
        dark: {
          card: "#0a0a0a",
          muted: "#171717",
          border: "#262626",
        },
      },
    },
  },
  {
    id: "stripe-indigo",
    label: "Stripe Indigo",
    swatch: "#635bff",
    category: "product",
    config: {
      name: "Stripe Indigo",
      base: "studio",
      primaryLight: "#635bff",
      primaryDark: "#8c85ff",
      backgroundLight: "#f6f9fc",
      backgroundDark: "#0a1122",
      radius: "md",
      radiusRem: 0.5,
      density: "default",
      font: "inter",
      shadow: "elevated",
      overrides: {
        light: {
          card: "#ffffff",
          "chart-1": "#635bff",
          "chart-2": "#00d4ff",
          "chart-3": "#00c48c",
          "chart-4": "#ffbb00",
          "chart-5": "#ff5b7f",
        },
      },
    },
  },
  {
    id: "sunset-clay",
    label: "Sunset Clay",
    swatch: "#c2410c",
    category: "editorial",
    config: {
      name: "Sunset Clay",
      base: "studio",
      primaryLight: "#c2410c",
      primaryDark: "#fb923c",
      backgroundLight: "#fffaf5",
      backgroundDark: "#1a1310",
      radius: "lg",
      density: "default",
      font: "geist",
      serifFont: "merriweather",
      shadow: "soft",
    },
  },
  {
    id: "neo-brutal",
    label: "Neo Brutal",
    swatch: "#ff5c00",
    category: "expressive",
    config: {
      name: "Neo Brutal",
      base: "studio",
      primaryLight: "#ff5c00",
      primaryDark: "#ff7a29",
      backgroundLight: "#fffdf5",
      backgroundDark: "#141414",
      radius: "none",
      radiusRem: 0,
      density: "default",
      font: "mono",
      monoFont: "ibm",
      shadow: "elevated",
      shadowConfig: {
        color: "#000000",
        opacity: 0.9,
        blur: 0,
        spread: 0,
        offsetX: 4,
        offsetY: 4,
      },
      overrides: {
        light: {
          border: "#18181b",
          card: "#ffffff",
          "chart-1": "#ff5c00",
          "chart-2": "#00a676",
          "chart-3": "#3b82f6",
          "chart-4": "#facc15",
          "chart-5": "#ec4899",
        },
        dark: {
          border: "#f4f4f5",
          card: "#1c1c1c",
        },
      },
    },
  },
  {
    id: "midnight-cyan",
    label: "Midnight Cyan",
    swatch: "#0891b2",
    category: "expressive",
    config: {
      name: "Midnight Cyan",
      base: "lagoon",
      primaryLight: "#0e7490",
      primaryDark: "#22d3ee",
      backgroundLight: "#f0f9ff",
      backgroundDark: "#06111c",
      radius: "md",
      density: "compact",
      font: "geist",
      monoFont: "jetbrains",
      shadow: "soft",
      overrides: {
        dark: {
          card: "#0c1b2a",
          muted: "#112438",
          border: "#1d354d",
          "chart-1": "#22d3ee",
          "chart-2": "#34d399",
          "chart-3": "#818cf8",
          "chart-4": "#fbbf24",
          "chart-5": "#f472b6",
        },
      },
    },
  },
];

export interface TailwindSwatchFamily {
  name: string;
  stops: readonly { step: string; hex: string }[];
}

export const TAILWIND_COLOR_FAMILIES: readonly TailwindSwatchFamily[] = [
  {
    name: "Slate",
    stops: [
      { step: "100", hex: "#f1f5f9" },
      { step: "300", hex: "#cbd5e1" },
      { step: "500", hex: "#64748b" },
      { step: "600", hex: "#475569" },
      { step: "700", hex: "#334155" },
      { step: "900", hex: "#0f172a" },
      { step: "950", hex: "#020617" },
    ],
  },
  {
    name: "Zinc",
    stops: [
      { step: "100", hex: "#f4f4f5" },
      { step: "300", hex: "#d4d4d8" },
      { step: "500", hex: "#71717a" },
      { step: "600", hex: "#52525b" },
      { step: "700", hex: "#3f3f46" },
      { step: "900", hex: "#18181b" },
      { step: "950", hex: "#09090b" },
    ],
  },
  {
    name: "Stone",
    stops: [
      { step: "100", hex: "#f5f5f4" },
      { step: "300", hex: "#d6d3d1" },
      { step: "500", hex: "#78716c" },
      { step: "600", hex: "#57534e" },
      { step: "700", hex: "#44403c" },
      { step: "900", hex: "#1c1917" },
      { step: "950", hex: "#0c0a09" },
    ],
  },
  {
    name: "Red",
    stops: [
      { step: "100", hex: "#fee2e2" },
      { step: "300", hex: "#fca5a5" },
      { step: "500", hex: "#ef4444" },
      { step: "600", hex: "#dc2626" },
      { step: "700", hex: "#b91c1c" },
      { step: "900", hex: "#7f1d1d" },
      { step: "950", hex: "#450a0a" },
    ],
  },
  {
    name: "Orange",
    stops: [
      { step: "100", hex: "#ffedd5" },
      { step: "300", hex: "#fdba74" },
      { step: "500", hex: "#f97316" },
      { step: "600", hex: "#ea580c" },
      { step: "700", hex: "#c2410c" },
      { step: "900", hex: "#7c2d12" },
      { step: "950", hex: "#431407" },
    ],
  },
  {
    name: "Amber",
    stops: [
      { step: "100", hex: "#fef3c7" },
      { step: "300", hex: "#fcd34d" },
      { step: "500", hex: "#f59e0b" },
      { step: "600", hex: "#d97706" },
      { step: "700", hex: "#b45309" },
      { step: "900", hex: "#78350f" },
      { step: "950", hex: "#451a03" },
    ],
  },
  {
    name: "Emerald",
    stops: [
      { step: "100", hex: "#d1fae5" },
      { step: "300", hex: "#6ee7b7" },
      { step: "500", hex: "#10b981" },
      { step: "600", hex: "#059669" },
      { step: "700", hex: "#047857" },
      { step: "900", hex: "#064e3b" },
      { step: "950", hex: "#022c22" },
    ],
  },
  {
    name: "Teal",
    stops: [
      { step: "100", hex: "#ccfbf1" },
      { step: "300", hex: "#5eead4" },
      { step: "500", hex: "#14b8a6" },
      { step: "600", hex: "#0d9488" },
      { step: "700", hex: "#0f766e" },
      { step: "900", hex: "#134e4a" },
      { step: "950", hex: "#042f2e" },
    ],
  },
  {
    name: "Cyan",
    stops: [
      { step: "100", hex: "#cffafe" },
      { step: "300", hex: "#67e8f9" },
      { step: "500", hex: "#06b6d4" },
      { step: "600", hex: "#0891b2" },
      { step: "700", hex: "#0e7490" },
      { step: "900", hex: "#164e63" },
      { step: "950", hex: "#083344" },
    ],
  },
  {
    name: "Blue",
    stops: [
      { step: "100", hex: "#dbeafe" },
      { step: "300", hex: "#93c5fd" },
      { step: "500", hex: "#3b82f6" },
      { step: "600", hex: "#2563eb" },
      { step: "700", hex: "#1d4ed8" },
      { step: "900", hex: "#1e3a8a" },
      { step: "950", hex: "#172554" },
    ],
  },
  {
    name: "Indigo",
    stops: [
      { step: "100", hex: "#e0e7ff" },
      { step: "300", hex: "#a5b4fc" },
      { step: "500", hex: "#6366f1" },
      { step: "600", hex: "#4f46e5" },
      { step: "700", hex: "#4338ca" },
      { step: "900", hex: "#312e81" },
      { step: "950", hex: "#1e1b4b" },
    ],
  },
  {
    name: "Violet",
    stops: [
      { step: "100", hex: "#ede9fe" },
      { step: "300", hex: "#c4b5fd" },
      { step: "500", hex: "#8b5cf6" },
      { step: "600", hex: "#7c3aed" },
      { step: "700", hex: "#6d28d9" },
      { step: "900", hex: "#4c1d95" },
      { step: "950", hex: "#2e1065" },
    ],
  },
  {
    name: "Rose",
    stops: [
      { step: "100", hex: "#ffe4e6" },
      { step: "300", hex: "#fda4af" },
      { step: "500", hex: "#f43f5e" },
      { step: "600", hex: "#e11d48" },
      { step: "700", hex: "#be123c" },
      { step: "900", hex: "#881337" },
      { step: "950", hex: "#4c0519" },
    ],
  },
];

export interface ColorGroupSpec {
  id: string;
  label: string;
  tokens: readonly { key: OverrideTokenKey; label: string }[];
}

export const COLOR_TOKEN_GROUPS: readonly ColorGroupSpec[] = [
  {
    id: "brand",
    label: "Brand & Accent",
    tokens: [
      { key: "primary-foreground", label: "Primary Text" },
      { key: "secondary", label: "Secondary" },
      { key: "secondary-foreground", label: "Secondary Text" },
      { key: "accent", label: "Accent" },
      { key: "accent-foreground", label: "Accent Text" },
      { key: "destructive", label: "Destructive" },
      { key: "destructive-foreground", label: "Destructive Text" },
    ],
  },
  {
    id: "surfaces",
    label: "Surfaces & Borders",
    tokens: [
      { key: "foreground", label: "Foreground" },
      { key: "card", label: "Card" },
      { key: "card-foreground", label: "Card Text" },
      { key: "popover", label: "Popover" },
      { key: "muted", label: "Muted" },
      { key: "muted-foreground", label: "Muted Text" },
      { key: "border", label: "Border" },
      { key: "input", label: "Input" },
      { key: "ring", label: "Focus Ring" },
    ],
  },
  {
    id: "status",
    label: "Status Semantics",
    tokens: [
      { key: "info", label: "Info" },
      { key: "success", label: "Success" },
      { key: "warning", label: "Warning" },
    ],
  },
  {
    id: "sidebar",
    label: "Sidebar",
    tokens: [
      { key: "sidebar", label: "Sidebar Surface" },
      { key: "sidebar-foreground", label: "Sidebar Text" },
      { key: "sidebar-primary", label: "Sidebar Primary" },
      { key: "sidebar-accent", label: "Sidebar Accent" },
      { key: "sidebar-border", label: "Sidebar Border" },
    ],
  },
  {
    id: "charts",
    label: "Charts (1–5)",
    tokens: [
      { key: "chart-1", label: "Chart 1" },
      { key: "chart-2", label: "Chart 2" },
      { key: "chart-3", label: "Chart 3" },
      { key: "chart-4", label: "Chart 4" },
      { key: "chart-5", label: "Chart 5" },
    ],
  },
];

export interface ContrastPairResult {
  id: string;
  label: string;
  fgToken: string;
  bgToken: string;
  fg: string;
  bg: string;
  ratio: number;
  passAA: boolean;
  passAAA: boolean;
}

export function evaluateContrastPairs(tokens: Record<string, string>): ContrastPairResult[] {
  const specs = [
    ["primary-btn", "Primary Button", "primary-foreground", "primary"],
    ["primary-bg", "Primary on Surface", "primary", "background"],
    ["page-text", "Page Text", "foreground", "background"],
    ["card-text", "Card Text", "card-foreground", "card"],
    ["secondary", "Secondary", "secondary-foreground", "secondary"],
    ["accent", "Accent", "accent-foreground", "accent"],
    ["muted", "Muted Text", "muted-foreground", "muted"],
    ["destructive", "Destructive", "destructive-foreground", "destructive"],
  ] as const;

  return specs.map(([id, label, fgToken, bgToken]) => {
    const fg = normalizeHex(tokens[fgToken]) ?? "#18181b";
    const bg = normalizeHex(tokens[bgToken]) ?? "#ffffff";
    const ratio = contrastRatio(fg, bg);
    return {
      id,
      label,
      fgToken: `--${fgToken}`,
      bgToken: `--${bgToken}`,
      fg,
      bg,
      ratio,
      passAA: ratio >= 4.5,
      passAAA: ratio >= 7,
    };
  });
}

function hslToHex(hDeg: number, sPct: number, lPct: number): string {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const s = Math.max(0, Math.min(100, sPct)) / 100;
  const l = Math.max(0, Math.min(100, lPct)) / 100;
  if (s === 0) {
    const v = Math.round(l * 255);
    return rgbToHex(v, v, v);
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (tIn: number) => {
    let t = tIn;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return rgbToHex(hue2rgb(h + 1 / 3) * 255, hue2rgb(h) * 255, hue2rgb(h - 1 / 3) * 255);
}

function oklchToHex(L: number, C: number, hDeg: number): string {
  const hRad = (hDeg * Math.PI) / 180;
  const a = C * Math.cos(hRad);
  const b = C * Math.sin(hRad);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const rLin = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const gLin = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bLin = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  const toSrgb = (c: number) => {
    const clamped = Math.max(0, Math.min(1, c));
    return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055;
  };
  return rgbToHex(toSrgb(rLin) * 255, toSrgb(gLin) * 255, toSrgb(bLin) * 255);
}

export function parseAnyCssColor(raw: string): string | null {
  const clean = raw.trim().replace(/;$/, "").trim();
  const hex = normalizeHex(clean);
  if (hex) return hex;

  const rgbMatch = clean.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (rgbMatch) {
    return rgbToHex(Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3]));
  }

  const hslMatch = clean.match(/^(?:hsla?\(\s*)?([\d.]+)(?:deg)?[,\s]+([\d.]+)%[,\s]+([\d.]+)%/i);
  if (hslMatch) {
    return hslToHex(Number(hslMatch[1]), Number(hslMatch[2]), Number(hslMatch[3]));
  }

  const oklchMatch = clean.match(/^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)/i);
  if (oklchMatch) {
    const rawL = Number(oklchMatch[1]);
    const L = oklchMatch[2] === "%" || rawL > 1 ? rawL / 100 : rawL;
    return oklchToHex(L, Number(oklchMatch[3]), Number(oklchMatch[4]));
  }

  return null;
}

const VALID_OVERRIDE_SET = new Set<string>(OVERRIDE_TOKEN_KEYS);

export interface CssImportResult {
  ok: true;
  next: CustomThemeInput;
  importedCount: number;
  modesDetected: string;
}

export function parseCssThemeImport(
  cssText: string,
  current: CustomThemeInput,
): CssImportResult | { ok: false; error: string } {
  if (!cssText.trim()) {
    return { ok: false, error: "Paste CSS variables from :root / .dark first." };
  }

  const stripped = cssText.replace(/\/\*[\s\S]*?\*\//g, "");
  const lightVars: Record<string, string> = {};
  const darkVars: Record<string, string> = {};

  const blockRegex = /([^{}]+)\{([^{}]+)\}/g;
  let matchedBlock = false;
  let match: RegExpExecArray | null = blockRegex.exec(stripped);
  while (match !== null) {
    matchedBlock = true;
    const selector = match[1].toLowerCase().replace(/:not\([^)]*\)/g, "");
    const media = stripped.slice(Math.max(0, match.index - 128), match.index);
    const prefersDark = /@media\s*\(prefers-color-scheme:\s*dark\)\s*\{\s*$/i.test(media);
    const body = match[2];
    const isDark =
      prefersDark || selector.includes(".dark") || selector.includes('data-theme="dark"');
    const target = isDark ? darkVars : lightVars;

    const declRegex = /--([a-z0-9-]+)\s*:\s*([^;]+);?/gi;
    let d: RegExpExecArray | null = declRegex.exec(body);
    while (d !== null) {
      target[d[1].toLowerCase()] = d[2].trim();
      d = declRegex.exec(body);
    }
    match = blockRegex.exec(stripped);
  }

  if (!matchedBlock) {
    // Allow pasting bare `--primary: ...;` lines without selector braces
    const declRegex = /--([a-z0-9-]+)\s*:\s*([^;]+);?/gi;
    let d: RegExpExecArray | null = declRegex.exec(stripped);
    while (d !== null) {
      lightVars[d[1].toLowerCase()] = d[2].trim();
      d = declRegex.exec(stripped);
    }
  }

  const next: CustomThemeInput = {
    ...current,
    overrides: {
      ...(current.overrides?.light ? { light: { ...current.overrides.light } } : {}),
      ...(current.overrides?.dark ? { dark: { ...current.overrides.dark } } : {}),
    },
  };

  let importedCount = 0;

  const applyMode = (vars: Record<string, string>, mode: "light" | "dark") => {
    const ov: ThemeTokenOverrides = { ...next.overrides?.[mode] };
    let modeHits = 0;
    for (const [key, rawVal] of Object.entries(vars)) {
      if (key === "spacing-control-md") {
        const density = (Object.keys(DENSITY_SCALE) as Array<keyof typeof DENSITY_SCALE>).find(
          (key) => DENSITY_SCALE[key].md === rawVal,
        );
        if (density) {
          next.density = density;
          modeHits++;
        }
        continue;
      }
      if (key === "shadow-card") {
        const shadow = (Object.keys(SHADOW_SCALE) as Array<keyof typeof SHADOW_SCALE>).find(
          (key) => SHADOW_SCALE[key].card === rawVal,
        );
        if (shadow) {
          next.shadow = shadow;
          delete next.shadowConfig;
          modeHits++;
        }
        continue;
      }
      if (
        (key === "radius-button" || key === "radius-field" || key === "radius-card") &&
        /^\d+(?:\.\d+)?rem$/.test(rawVal)
      ) {
        const name =
          key === "radius-button"
            ? "buttonRadius"
            : key === "radius-field"
              ? "fieldRadius"
              : "cardRadius";
        next[name] = Math.min(2, parseFloat(rawVal));
        modeHits++;
        continue;
      }
      if (key === "tracking-normal" && /^-?\d+(?:\.\d+)?em$/.test(rawVal)) {
        next.letterSpacing = Math.min(0.1, Math.max(-0.05, parseFloat(rawVal)));
        modeHits++;
        continue;
      }
      if (key === "font-serif") {
        const font = (Object.keys(SERIF_FONT_SCALE) as Array<keyof typeof SERIF_FONT_SCALE>).find(
          (key) => SERIF_FONT_SCALE[key].serif === rawVal,
        );
        if (font) {
          next.serifFont = font;
          modeHits++;
        }
        continue;
      }
      if (key === "radius") {
        const preset = (Object.keys(RADIUS_SCALE) as Array<keyof typeof RADIUS_SCALE>).find(
          (key) =>
            RADIUS_SCALE[key].radius === rawVal &&
            RADIUS_SCALE[key].control === lightVars["radius-control"] &&
            RADIUS_SCALE[key].panel === lightVars["radius-panel"],
        );
        if (preset) {
          next.radius = preset;
          delete next.radiusRem;
          modeHits++;
          continue;
        }
        const remMatch = rawVal.match(/^([\d.]+)\s*rem$/i);
        const pxMatch = rawVal.match(/^([\d.]+)\s*px$/i);
        if (remMatch) {
          next.radiusRem = Math.max(0, Math.min(1.5, Number(remMatch[1])));
          modeHits += 1;
        } else if (pxMatch) {
          next.radiusRem = Math.max(0, Math.min(1.5, Number(pxMatch[1]) / 16));
          modeHits += 1;
        }
        continue;
      }
      if (key === "font-sans") {
        const lower = rawVal.toLowerCase();
        if (lower.startsWith("geist")) next.font = "geist";
        else if (lower.includes("inter")) next.font = "inter";
        else if (lower.includes("mono")) next.font = "mono";
        else if (lower.includes("geist")) next.font = "geist";
        else next.font = "system";
        modeHits += 1;
        continue;
      }
      if (key === "font-mono") {
        const lower = rawVal.toLowerCase();
        if (lower.includes("jetbrains")) next.monoFont = "jetbrains";
        else if (lower.includes("geist")) next.monoFont = "geist-mono";
        else if (lower.includes("ibm")) next.monoFont = "ibm";
        else next.monoFont = "system";
        modeHits += 1;
        continue;
      }

      const hex = parseAnyCssColor(rawVal);
      if (!hex) continue;
      if (key === "primary") {
        if (mode === "light") next.primaryLight = hex;
        else next.primaryDark = hex;
        modeHits += 1;
      } else if (key === "background") {
        if (mode === "light") next.backgroundLight = hex;
        else next.backgroundDark = hex;
        modeHits += 1;
      } else if (VALID_OVERRIDE_SET.has(key)) {
        ov[key as OverrideTokenKey] = hex;
        modeHits += 1;
      }
    }
    if (Object.keys(ov).length > 0) {
      next.overrides = { ...next.overrides, [mode]: ov };
    }
    importedCount += modeHits;
    return modeHits;
  };

  const lightHits = applyMode(lightVars, "light");
  const darkHits = applyMode(darkVars, "dark");

  if (importedCount === 0) {
    return {
      ok: false,
      error:
        "No supported CSS variables found. Expected tokens like --primary, --background, --card, --border, or --radius (Hex, HSL, RGB, or OKLCH).",
    };
  }

  const modesDetected =
    lightHits > 0 && darkHits > 0 ? "light + dark" : darkHits > 0 ? "dark" : "light";

  return { ok: true, next, importedCount, modesDetected };
}
