import type { ReactNode } from "react";
import { Pressable, View, type ViewProps } from "react-native";
import { cn } from "../lib/utils";
import { useHaptics, useVoidmixTheme } from "../theme";
import { Text } from "./text";

export type ToastTone = "neutral" | "info" | "success" | "warning" | "danger";

export type ToastProps = Omit<ViewProps, "children"> & {
  tone?: ToastTone;
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  onDismiss?: () => void;
};

export function Toast({
  tone = "neutral",
  title,
  description,
  icon,
  action,
  onDismiss,
  className,
  style,
  ...props
}: ToastProps) {
  const theme = useVoidmixTheme();
  const triggerHaptic = useHaptics();

  const accentColor =
    tone === "info"
      ? theme.colors.info
      : tone === "success"
        ? theme.colors.success
        : tone === "warning"
          ? theme.colors.warning
          : tone === "danger"
            ? theme.colors.destructive
            : theme.colors.border;

  const dotColor = tone === "neutral" ? theme.colors.mutedForeground : accentColor;

  return (
    <View
      {...props}
      accessibilityRole="alert"
      className={cn("flex-row items-start gap-2.5 rounded-panel bg-popover p-3.5", className)}
      style={[
        theme.elevation.float,
        tone !== "neutral" ? { borderLeftWidth: 3, borderLeftColor: accentColor } : undefined,
        style,
      ]}
    >
      {icon != null ? (
        <View className="mt-0.5 shrink-0 items-center justify-center">{icon}</View>
      ) : (
        <View
          className="mt-1.5 size-2 shrink-0 rounded-full"
          style={{ backgroundColor: dotColor }}
        />
      )}

      <View className="min-w-0 flex-1 gap-0.5">
        {typeof title === "string" || typeof title === "number" ? (
          <Text variant="label" className="text-[13px] leading-[18px]">
            {title}
          </Text>
        ) : (
          title
        )}
        {description != null &&
          description !== false &&
          description !== "" &&
          (typeof description === "string" || typeof description === "number" ? (
            <Text variant="caption" tone="muted">
              {description}
            </Text>
          ) : (
            description
          ))}
      </View>

      {action != null && <View className="shrink-0 items-center justify-center">{action}</View>}

      {onDismiss && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss notification"
          hitSlop={theme.interaction.hitSlop.sm}
          onPress={() => {
            triggerHaptic("tap");
            onDismiss();
          }}
          className="size-6 shrink-0 items-center justify-center rounded-sm"
        >
          <Text variant="label" tone="muted">
            ×
          </Text>
        </Pressable>
      )}
    </View>
  );
}
