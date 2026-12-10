import { cva } from "class-variance-authority";
import type { ReactNode } from "react";
import { Pressable, View, type GestureResponderEvent, type PressableProps } from "react-native";
import { cn } from "../lib/utils";
import { useHaptics, useVoidmixTheme } from "../theme";
import type { ControlSize, HapticIntent } from "../tokens";
import { Spinner } from "./spinner";
import { Text } from "./text";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "destructive";

export type ButtonProps = Omit<PressableProps, "children"> & {
  variant?: ButtonVariant;
  size?: ControlSize;
  loading?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
  fullWidth?: boolean;
  haptic?: HapticIntent | false;
  labelClassName?: string;
  children?: ReactNode;
};

const buttonContainerVariants = cva(
  "flex-row items-center justify-center rounded-control border shrink-0",
  {
    variants: {
      variant: {
        primary: "border-transparent bg-primary",
        secondary: "border-transparent bg-muted",
        destructive: "border-transparent bg-destructive-soft",
        ghost: "border-transparent bg-transparent",
      },
      size: {
        sm: "gap-1 px-2",
        md: "gap-1.5 px-2.5",
        lg: "gap-1.5 px-3",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

const buttonLabelVariants = cva("font-medium", {
  variants: {
    variant: {
      primary: "text-primary-foreground",
      secondary: "text-foreground",
      destructive: "text-destructive",
      ghost: "text-foreground",
    },
    size: {
      sm: "text-[12px] leading-[16px]",
      md: "text-[13px] leading-[18px]",
      lg: "text-[13px] leading-[18px]",
    },
  },
  defaultVariants: {
    variant: "primary",
    size: "md",
  },
});

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  icon,
  iconRight,
  fullWidth = false,
  haptic,
  className,
  labelClassName,
  style,
  onPress,
  accessibilityState,
  children,
  ...props
}: ButtonProps) {
  const theme = useVoidmixTheme();
  const triggerHaptic = useHaptics();
  const isDisabled = Boolean(disabled || loading);
  const hasLabel = children != null && typeof children !== "boolean" && children !== "";
  const iconOnly = !hasLabel && Boolean(icon || iconRight || loading);
  const height = theme.density.controlHeight[size];

  const handlePress = (event: GestureResponderEvent) => {
    if (isDisabled) return;
    if (haptic !== false) {
      const intent: HapticIntent =
        haptic ??
        (variant === "destructive" ? "destructive" : variant === "primary" ? "confirm" : "tap");
      triggerHaptic(intent);
    }
    onPress?.(event);
  };

  return (
    <Pressable
      {...props}
      disabled={isDisabled}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityState={{
        ...accessibilityState,
        disabled: isDisabled,
        busy: loading,
      }}
      hitSlop={size === "sm" ? theme.interaction.hitSlop.sm : theme.interaction.hitSlop.md}
      className={cn(
        buttonContainerVariants({ variant, size }),
        iconOnly && "px-0",
        fullWidth && "w-full",
        className,
      )}
      style={(state) => [
        {
          height,
          width: iconOnly ? height : undefined,
          opacity: isDisabled
            ? theme.interaction.opacity.disabled
            : state.pressed
              ? theme.interaction.opacity.pressed
              : 1,
          transform: [
            {
              scale: state.pressed && !isDisabled ? theme.interaction.pressScale.control : 1,
            },
          ],
        },
        typeof style === "function" ? style(state) : style,
      ]}
    >
      {(loading || icon) && (
        <View className="shrink-0 items-center justify-center">
          {loading ? (
            <Spinner
              size="sm"
              tone={
                variant === "primary"
                  ? "primaryForeground"
                  : variant === "destructive"
                    ? "destructive"
                    : "default"
              }
            />
          ) : (
            icon
          )}
        </View>
      )}
      {hasLabel &&
        (typeof children === "string" || typeof children === "number" ? (
          <Text
            numberOfLines={1}
            className={cn(buttonLabelVariants({ variant, size }), labelClassName)}
            style={loading ? { opacity: theme.interaction.opacity.loadingLabel } : undefined}
          >
            {children}
          </Text>
        ) : (
          children
        ))}
      {iconRight && <View className="shrink-0 items-center justify-center">{iconRight}</View>}
    </Pressable>
  );
}
