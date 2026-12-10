import { useState, type ReactNode } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";
import { useControllableState } from "../hooks/use-controllable-state";
import { cn } from "../lib/utils";
import { useHaptics, useVoidmixTheme } from "../theme";
import type { ControlSize } from "../tokens";
import { Text } from "./text";

export type TextFieldProps = Omit<TextInputProps, "onChange"> & {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  prefix?: ReactNode;
  suffix?: ReactNode;
  size?: ControlSize;
  optional?: boolean;
  optionalLabel?: string;
  clearable?: boolean;
  counter?: boolean;
  disabled?: boolean;
  onClear?: () => void;
  className?: string;
  fieldClassName?: string;
  inputClassName?: string;
};

export function TextField({
  label,
  hint,
  error,
  prefix,
  suffix,
  size = "md",
  optional = false,
  optionalLabel = "Optional",
  clearable = false,
  counter = false,
  disabled = false,
  editable,
  value,
  defaultValue = "",
  onChangeText,
  onClear,
  onFocus,
  onBlur,
  maxLength,
  placeholderTextColor,
  selectionColor,
  className,
  fieldClassName,
  inputClassName,
  ...props
}: TextFieldProps) {
  const theme = useVoidmixTheme();
  const triggerHaptic = useHaptics();
  const [focused, setFocused] = useState(false);
  const [text, setText] = useControllableState<string>({
    value,
    defaultValue,
    onChange: onChangeText,
  });

  const isEditable = editable ?? !disabled;
  const hasError = error != null && error !== false && error !== "";
  const message = hasError ? error : hint != null && hint !== false && hint !== "" ? hint : null;
  const showClear = clearable && isEditable && text.length > 0;
  const showCount = counter && typeof maxLength === "number";
  const height = theme.density.fieldHeight[size];

  const handleClear = () => {
    triggerHaptic("tap");
    setText("");
    onClear?.();
  };

  return (
    <View className={cn("min-w-0 gap-1.5", disabled && "opacity-55", className)}>
      {label != null && label !== false && label !== "" && (
        <View className="flex-row items-center justify-between gap-2">
          {typeof label === "string" || typeof label === "number" ? (
            <Text variant="label">{label}</Text>
          ) : (
            label
          )}
          {optional && (
            <Text variant="caption" tone="muted">
              {optionalLabel}
            </Text>
          )}
        </View>
      )}

      <View
        className={cn(
          "flex-row items-center gap-2 rounded-control border bg-card px-3",
          hasError ? "border-destructive" : focused ? "border-ring" : "border-input",
          fieldClassName,
        )}
        style={{
          minHeight: props.multiline ? height * 2 : height,
          paddingVertical: props.multiline ? 10 : 0,
          alignItems: props.multiline ? "flex-start" : "center",
        }}
      >
        {prefix != null && <View className="shrink-0 items-center justify-center">{prefix}</View>}
        <TextInput
          {...props}
          value={text}
          editable={isEditable}
          maxLength={maxLength}
          onChangeText={setText}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          placeholderTextColor={placeholderTextColor ?? theme.colors.mutedForeground}
          selectionColor={selectionColor ?? theme.colors.ring}
          className={cn(
            "min-w-0 flex-1 text-[13px] leading-[18px] text-card-foreground",
            inputClassName,
          )}
          style={[props.multiline ? { textAlignVertical: "top" } : undefined, props.style]}
        />
        {showClear && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear text"
            hitSlop={theme.interaction.hitSlop.sm}
            onPress={handleClear}
            className="size-5 items-center justify-center rounded-full bg-muted"
          >
            <Text variant="micro" tone="muted">
              ×
            </Text>
          </Pressable>
        )}
        {suffix != null && <View className="shrink-0 items-center justify-center">{suffix}</View>}
      </View>

      {(message != null || showCount) && (
        <View className="flex-row items-center justify-between gap-2">
          <View className="min-w-0 flex-1">
            {message != null &&
              (typeof message === "string" || typeof message === "number" ? (
                <Text variant="caption" tone={hasError ? "destructive" : "muted"}>
                  {message}
                </Text>
              ) : (
                message
              ))}
          </View>
          {showCount && (
            <Text variant="caption" tone="muted" tabular>
              {text.length}/{maxLength}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}
