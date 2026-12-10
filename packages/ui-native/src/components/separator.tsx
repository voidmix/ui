import type { ReactNode } from "react";
import { StyleSheet, View, type ViewProps } from "react-native";
import { cn } from "../lib/utils";
import { Text } from "./text";

export type SeparatorProps = Omit<ViewProps, "children"> & {
  orientation?: "horizontal" | "vertical";
  decorative?: boolean;
  label?: ReactNode;
};

export function Separator({
  orientation = "horizontal",
  decorative = true,
  label,
  className,
  style,
  ...props
}: SeparatorProps) {
  const vertical = orientation === "vertical";
  const hasLabel = !vertical && label != null && label !== false && label !== "";

  if (!hasLabel) {
    return (
      <View
        {...props}
        accessible={!decorative}
        className={cn(
          "shrink-0 bg-border",
          vertical ? "h-[18px] self-center" : "w-full",
          className,
        )}
        style={[
          vertical ? { width: StyleSheet.hairlineWidth } : { height: StyleSheet.hairlineWidth },
          style,
        ]}
      />
    );
  }

  return (
    <View
      {...props}
      accessible={!decorative}
      className={cn("w-full flex-row items-center gap-3", className)}
      style={style}
    >
      <View className="flex-1 bg-border" style={{ height: StyleSheet.hairlineWidth }} />
      {typeof label === "string" || typeof label === "number" ? (
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {label}
        </Text>
      ) : (
        label
      )}
      <View className="flex-1 bg-border" style={{ height: StyleSheet.hairlineWidth }} />
    </View>
  );
}
