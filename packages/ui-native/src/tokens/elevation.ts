import type { ViewStyle } from "react-native";
import type { ThemeMode, VoidmixColors } from "./colors";

export type ElevationLevel = "flat" | "xs" | "card" | "float";

export interface VoidmixElevation {
  flat: ViewStyle;
  xs: ViewStyle;
  card: ViewStyle;
  float: ViewStyle;
}

/**
 * Cross-platform elevation preserving Voidmix's hairline border + soft depth.
 * Dark mode leans on subtle hairline contrast rather than muddy drop shadows.
 */
export function resolveElevation(colors: VoidmixColors, mode: ThemeMode): VoidmixElevation {
  const dark = mode === "dark";
  return {
    flat: {
      borderWidth: 0,
      shadowOpacity: 0,
      elevation: 0,
    },
    xs: {
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: dark ? 0.18 : 0.04,
      shadowRadius: 2,
      elevation: dark ? 0 : 1,
    },
    card: {
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: dark ? 0.28 : 0.06,
      shadowRadius: 10,
      elevation: dark ? 1 : 2,
    },
    float: {
      borderWidth: 1,
      borderColor: dark ? colors.input : colors.border,
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: dark ? 0.44 : 0.14,
      shadowRadius: 28,
      elevation: 8,
    },
  };
}
