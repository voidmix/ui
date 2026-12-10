export type DensityMode = "touch" | "compact";
export type ControlSize = "sm" | "md" | "lg";

export interface VoidmixRadius {
  badge: number;
  sm: number;
  control: number;
  md: number;
  lg: number;
  panel: number;
  xl: number;
  sheet: number;
  full: number;
}

export interface VoidmixDensity {
  mode: DensityMode;
  controlHeight: Record<ControlSize, number>;
  fieldHeight: Record<ControlSize, number>;
  controlPaddingX: Record<ControlSize, number>;
  iconSize: Record<ControlSize, number>;
  cardPadding: number;
  rowMinHeight: number;
  gap: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
  };
}

export interface TypographyScaleItem {
  fontSize: number;
  lineHeight: number;
  fontWeight: "400" | "500" | "600" | "700";
  letterSpacing?: number;
}

export type TypographyVariant =
  | "display"
  | "title"
  | "heading"
  | "body"
  | "label"
  | "caption"
  | "micro"
  | "mono";

export const VOIDMIX_RADIUS: VoidmixRadius = {
  badge: 5,
  sm: 6,
  control: 8,
  md: 8,
  lg: 10,
  panel: 14,
  xl: 14,
  sheet: 20,
  full: 9999,
};

export const VOIDMIX_DENSITY: Record<DensityMode, VoidmixDensity> = {
  touch: {
    mode: "touch",
    controlHeight: { sm: 32, md: 36, lg: 40 },
    fieldHeight: { sm: 34, md: 38, lg: 40 },
    controlPaddingX: { sm: 8, md: 10, lg: 12 },
    iconSize: { sm: 14, md: 16, lg: 16 },
    cardPadding: 16,
    rowMinHeight: 44,
    gap: { xs: 4, sm: 8, md: 12, lg: 16 },
  },
  compact: {
    mode: "compact",
    controlHeight: { sm: 24, md: 28, lg: 32 },
    fieldHeight: { sm: 28, md: 32, lg: 36 },
    controlPaddingX: { sm: 8, md: 10, lg: 12 },
    iconSize: { sm: 14, md: 16, lg: 16 },
    cardPadding: 12,
    rowMinHeight: 38,
    gap: { xs: 4, sm: 6, md: 10, lg: 14 },
  },
};

export const VOIDMIX_TYPOGRAPHY: Record<TypographyVariant, TypographyScaleItem> = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: "700", letterSpacing: -0.5 },
  title: { fontSize: 21, lineHeight: 28, fontWeight: "700", letterSpacing: -0.3 },
  heading: { fontSize: 16, lineHeight: 22, fontWeight: "600", letterSpacing: -0.15 },
  body: { fontSize: 14, lineHeight: 20, fontWeight: "400" },
  label: { fontSize: 13, lineHeight: 18, fontWeight: "500" },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "400" },
  micro: { fontSize: 11, lineHeight: 14, fontWeight: "500" },
  mono: { fontSize: 12, lineHeight: 18, fontWeight: "400" },
};
