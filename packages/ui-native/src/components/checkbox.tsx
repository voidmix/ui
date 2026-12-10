import type { ReactNode } from "react";
import { Pressable, View, type PressableProps } from "react-native";
import { useControllableState } from "../hooks/use-controllable-state";
import { cn } from "../lib/utils";
import { useHaptics, useVoidmixTheme } from "../theme";
import { Text } from "./text";

export type CheckboxProps = Omit<PressableProps, "children" | "onPress"> & {
  checked?: boolean;
  defaultChecked?: boolean;
  indeterminate?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  label?: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  variant?: "plain" | "card";
};

export function Checkbox({
  checked,
  defaultChecked = false,
  indeterminate = false,
  onCheckedChange,
  label,
  description,
  error,
  variant = "plain",
  disabled = false,
  className,
  accessibilityLabel,
  ...props
}: CheckboxProps) {
  const theme = useVoidmixTheme();
  const triggerHaptic = useHaptics();
  const [isChecked, setChecked] = useControllableState<boolean>({
    value: checked,
    defaultValue: defaultChecked,
    onChange: onCheckedChange,
  });

  const active = isChecked || indeterminate;
  const hasError = error != null && error !== false && error !== "";
  const hasText =
    (label != null && label !== false && label !== "") ||
    (description != null && description !== false && description !== "");

  const handlePress = () => {
    if (disabled) return;
    triggerHaptic("selection");
    setChecked((prev) => !prev);
  };

  return (
    <View className={cn("min-w-0 gap-1", className)}>
      <Pressable
        {...props}
        disabled={disabled}
        onPress={handlePress}
        accessibilityRole="checkbox"
        accessibilityState={{
          checked: indeterminate ? "mixed" : isChecked,
          disabled: Boolean(disabled),
        }}
        accessibilityLabel={accessibilityLabel ?? (typeof label === "string" ? label : undefined)}
        hitSlop={theme.interaction.hitSlop.sm}
        className={cn(
          "flex-row items-start gap-2.5",
          variant === "card" && "rounded-control border border-border bg-card p-3",
          variant === "card" && hasError && "border-destructive",
          disabled && "opacity-50",
        )}
      >
        <View
          className={cn(
            "mt-0.5 size-4 shrink-0 items-center justify-center rounded-[5px] border",
            active
              ? "border-primary bg-primary"
              : hasError
                ? "border-destructive bg-card"
                : "border-input bg-card",
          )}
        >
          {active && (
            <Text
              variant="micro"
              tone="primaryForeground"
              className="text-[11px] leading-[12px] font-bold"
            >
              {indeterminate ? "−" : "✓"}
            </Text>
          )}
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

      {hasError &&
        (typeof error === "string" || typeof error === "number" ? (
          <Text variant="caption" tone="destructive" className="pl-7">
            {error}
          </Text>
        ) : (
          error
        ))}
    </View>
  );
}
