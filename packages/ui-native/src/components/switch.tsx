import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, Pressable, View, type PressableProps } from "react-native";
import { useControllableState } from "../hooks/use-controllable-state";
import { cn } from "../lib/utils";
import { useHaptics, useVoidmixTheme } from "../theme";
import { Text } from "./text";

export type SwitchProps = Omit<PressableProps, "children" | "onPress"> & {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  label?: ReactNode;
  description?: ReactNode;
  placement?: "start" | "end";
  size?: "sm" | "md";
};

export function Switch({
  checked,
  defaultChecked = false,
  onCheckedChange,
  label,
  description,
  placement = "start",
  size = "md",
  disabled = false,
  className,
  accessibilityLabel,
  ...props
}: SwitchProps) {
  const theme = useVoidmixTheme();
  const triggerHaptic = useHaptics();
  const [isChecked, setChecked] = useControllableState<boolean>({
    value: checked,
    defaultValue: defaultChecked,
    onChange: onCheckedChange,
  });

  const small = size === "sm";
  const trackWidth = small ? 32 : 40;
  const trackHeight = small ? 18 : 22;
  const thumbSize = small ? 12 : 16;
  const trackPadding = 3;
  const travel = trackWidth - thumbSize - trackPadding * 2;

  const anim = useRef(new Animated.Value(isChecked ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: isChecked ? 1 : 0,
      duration: theme.motion.duration.fast,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [isChecked, anim, theme.motion.duration.fast]);

  const translateX = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, travel],
  });

  const handleToggle = () => {
    if (disabled) return;
    triggerHaptic("toggle");
    setChecked((prev) => !prev);
  };

  const hasText =
    (label != null && label !== false && label !== "") ||
    (description != null && description !== false && description !== "");

  return (
    <Pressable
      {...props}
      disabled={disabled}
      onPress={handleToggle}
      accessibilityRole="switch"
      accessibilityState={{ checked: isChecked, disabled: Boolean(disabled) }}
      accessibilityLabel={accessibilityLabel ?? (typeof label === "string" ? label : undefined)}
      hitSlop={theme.interaction.hitSlop.sm}
      className={cn(
        "flex-row items-center gap-3",
        placement === "end" && "flex-row-reverse justify-between",
        disabled && "opacity-50",
        className,
      )}
    >
      <View
        className={cn("justify-center rounded-full", isChecked ? "bg-primary" : "bg-input")}
        style={{ width: trackWidth, height: trackHeight, paddingHorizontal: trackPadding }}
      >
        <Animated.View
          className="rounded-full bg-card"
          style={{
            width: thumbSize,
            height: thumbSize,
            transform: [{ translateX }],
          }}
        />
      </View>

      {hasText && (
        <View className="min-w-0 flex-1 gap-0.5">
          {label != null &&
            label !== false &&
            label !== "" &&
            (typeof label === "string" || typeof label === "number" ? (
              <Text variant="label" className="text-[14px] leading-[20px]">
                {label}
              </Text>
            ) : (
              label
            ))}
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
      )}
    </Pressable>
  );
}
