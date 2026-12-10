import type { ReactNode } from "react";
import { Pressable, ScrollView, View, type ViewProps } from "react-native";
import { useControllableState } from "../hooks/use-controllable-state";
import { cn } from "../lib/utils";
import { useHaptics, useVoidmixTheme } from "../theme";
import type { ControlSize } from "../tokens";
import { Text } from "./text";

export type SegmentOption<T extends string = string> = {
  value: T;
  label?: ReactNode;
  icon?: ReactNode;
  count?: number | string;
  disabled?: boolean;
  accessibilityLabel?: string;
};

export type SegmentedControlProps<T extends string = string> = Omit<ViewProps, "children"> & {
  options: SegmentOption<T>[];
  value?: T;
  defaultValue?: T;
  onChange?: (value: T) => void;
  size?: ControlSize;
  variant?: "tray" | "underline";
  fullWidth?: boolean;
  disabled?: boolean;
};

export function SegmentedControl<T extends string = string>({
  options,
  value,
  defaultValue,
  onChange,
  size = "md",
  variant = "tray",
  fullWidth = false,
  disabled = false,
  className,
  ...props
}: SegmentedControlProps<T>) {
  const theme = useVoidmixTheme();
  const triggerHaptic = useHaptics();

  const firstEnabled = options.find((opt) => !opt.disabled)?.value ?? options[0]?.value;
  const [selected, setSelected] = useControllableState<T | undefined>({
    value,
    defaultValue: defaultValue ?? firstEnabled,
    onChange: (next) => {
      if (next !== undefined) onChange?.(next);
    },
  });

  const isTray = variant === "tray";
  const height = theme.density.controlHeight[size];
  const itemHeight = isTray ? height - 6 : height;
  const fontClass = size === "sm" ? "text-[12px] leading-[16px]" : "text-[13px] leading-[18px]";

  const handleSelect = (option: SegmentOption<T>) => {
    if (disabled || option.disabled || option.value === selected) return;
    triggerHaptic("selection");
    setSelected(option.value);
  };

  const items = options.map((option) => {
    const active = option.value === selected;
    const itemDisabled = Boolean(disabled || option.disabled);

    return (
      <Pressable
        key={option.value}
        disabled={itemDisabled}
        onPress={() => handleSelect(option)}
        accessibilityRole="tab"
        accessibilityState={{ selected: active, disabled: itemDisabled }}
        accessibilityLabel={
          option.accessibilityLabel ?? (typeof option.label === "string" ? option.label : undefined)
        }
        className={cn(
          "flex-row items-center justify-center gap-1.5 px-2.5",
          fullWidth && "flex-1",
          isTray ? "rounded-[6px]" : "border-b-2 px-3",
          isTray && active && "bg-card",
          !isTray && (active ? "border-primary" : "border-transparent"),
          itemDisabled && "opacity-45",
        )}
        style={[{ height: itemHeight }, isTray && active ? theme.elevation.xs : undefined]}
      >
        {option.icon != null && (
          <View className="shrink-0 items-center justify-center">{option.icon}</View>
        )}
        {option.label != null &&
          (typeof option.label === "string" || typeof option.label === "number" ? (
            <Text
              numberOfLines={1}
              className={cn(
                fontClass,
                active ? "font-medium text-foreground" : "font-normal text-muted-foreground",
              )}
            >
              {option.label}
            </Text>
          ) : (
            option.label
          ))}
        {option.count !== undefined && (
          <Text
            variant="micro"
            tone="muted"
            tabular
            className={cn(
              "rounded-badge px-1.5 py-0.5",
              active ? "bg-muted text-foreground" : "bg-transparent text-muted-foreground",
            )}
          >
            {option.count}
          </Text>
        )}
      </Pressable>
    );
  });

  if (fullWidth) {
    return (
      <View
        {...props}
        accessibilityRole="tablist"
        className={cn(
          "w-full flex-row items-center",
          isTray ? "rounded-control bg-muted p-[3px]" : "border-b border-border",
          disabled && "opacity-60",
          className,
        )}
      >
        {items}
      </View>
    );
  }

  return (
    <View
      {...props}
      accessibilityRole="tablist"
      className={cn(
        "self-start max-w-full",
        isTray ? "rounded-control bg-muted p-[3px]" : "border-b border-border",
        disabled && "opacity-60",
        className,
      )}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ flexDirection: "row", alignItems: "center" }}
      >
        {items}
      </ScrollView>
    </View>
  );
}
