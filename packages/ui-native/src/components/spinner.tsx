import { ActivityIndicator, type ActivityIndicatorProps } from "react-native";
import { useVoidmixTheme } from "../theme";

export type SpinnerTone = "default" | "muted" | "primary" | "primaryForeground" | "destructive";

export type SpinnerProps = Omit<ActivityIndicatorProps, "size"> & {
  size?: "sm" | "md" | number;
  tone?: SpinnerTone;
  label?: string;
};

export function Spinner({
  size = "sm",
  tone = "muted",
  color,
  label,
  accessibilityLabel,
  ...props
}: SpinnerProps) {
  const { colors } = useVoidmixTheme();

  const resolvedColor =
    color ??
    (tone === "primary"
      ? colors.primary
      : tone === "primaryForeground"
        ? colors.primaryForeground
        : tone === "destructive"
          ? colors.destructive
          : tone === "default"
            ? colors.foreground
            : colors.mutedForeground);

  const indicatorSize: "small" | "large" | number =
    typeof size === "number" ? size : size === "md" ? "large" : "small";

  return (
    <ActivityIndicator
      {...props}
      size={indicatorSize}
      color={resolvedColor}
      accessibilityRole={label || accessibilityLabel ? "progressbar" : undefined}
      accessibilityLabel={accessibilityLabel ?? label}
    />
  );
}
