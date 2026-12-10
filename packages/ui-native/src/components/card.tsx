import type { ReactNode } from "react";
import {
  Pressable,
  View,
  type GestureResponderEvent,
  type PressableProps,
  type ViewProps,
} from "react-native";
import { cn } from "../lib/utils";
import { useHaptics, useVoidmixTheme } from "../theme";
import type { ElevationLevel, HapticIntent } from "../tokens";
import { Text } from "./text";

export type CardProps = Omit<ViewProps, "style"> & {
  interactive?: boolean;
  selected?: boolean;
  elevation?: ElevationLevel;
  haptic?: HapticIntent | false;
  onPress?: PressableProps["onPress"];
  style?: PressableProps["style"];
  children?: ReactNode;
};

export function Card({
  interactive = false,
  selected = false,
  elevation,
  haptic = "tap",
  onPress,
  className,
  style,
  children,
  ...props
}: CardProps) {
  const theme = useVoidmixTheme();
  const triggerHaptic = useHaptics();
  const level: ElevationLevel = elevation ?? (selected ? "xs" : "card");
  const isPressable = Boolean(interactive || onPress);

  const baseClass = cn(
    "rounded-panel bg-card gap-3",
    selected && "bg-muted border-input",
    className,
  );

  const elevationStyle = theme.elevation[level];
  const paddingStyle = { padding: theme.density.cardPadding };

  if (!isPressable) {
    return (
      <View
        {...props}
        className={baseClass}
        style={[
          elevationStyle,
          paddingStyle,
          selected ? { borderColor: theme.colors.input } : undefined,
          typeof style === "function" ? undefined : style,
        ]}
      >
        {children}
      </View>
    );
  }

  const handlePress = (event: GestureResponderEvent) => {
    if (haptic !== false) triggerHaptic(haptic);
    onPress?.(event);
  };

  return (
    <Pressable
      {...props}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={baseClass}
      style={(state) => [
        elevationStyle,
        paddingStyle,
        selected ? { borderColor: theme.colors.input } : undefined,
        state.pressed
          ? {
              transform: [{ scale: theme.interaction.pressScale.card }],
              opacity: 0.94,
            }
          : undefined,
        typeof style === "function" ? style(state) : style,
      ]}
    >
      {children}
    </Pressable>
  );
}

export type CardHeaderProps = ViewProps & {
  title?: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
};

export function CardHeader({
  title,
  description,
  icon,
  action,
  className,
  children,
  ...props
}: CardHeaderProps) {
  const has = (n: ReactNode) => n != null && n !== false && n !== "";

  return (
    <View {...props} className={cn("flex-row items-start gap-3", className)}>
      {has(icon) && (
        <View className="mt-0.5 size-5 shrink-0 items-center justify-center">{icon}</View>
      )}
      <View className="min-w-0 flex-1 gap-0.5">
        {has(title) &&
          (typeof title === "string" || typeof title === "number" ? (
            <Text variant="heading" className="text-[14px] leading-[20px]">
              {title}
            </Text>
          ) : (
            title
          ))}
        {has(description) &&
          (typeof description === "string" || typeof description === "number" ? (
            <Text variant="caption" tone="muted" className="text-[13px] leading-[18px]">
              {description}
            </Text>
          ) : (
            description
          ))}
        {children}
      </View>
      {has(action) && <View className="shrink-0 flex-row items-center gap-1">{action}</View>}
    </View>
  );
}

export type CardContentProps = ViewProps;

export function CardContent({ className, ...props }: CardContentProps) {
  return <View {...props} className={cn("min-w-0 gap-2", className)} />;
}

export type CardFooterProps = ViewProps;

export function CardFooter({ className, ...props }: CardFooterProps) {
  return (
    <View {...props} className={cn("flex-row items-center justify-end gap-2 pt-1", className)} />
  );
}
