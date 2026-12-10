import type { ReactNode } from "react";
import { View, type ViewProps } from "react-native";
import { cn } from "../lib/utils";
import { useVoidmixTheme } from "../theme";
import { Text } from "./text";

export type EmptyStateProps = Omit<ViewProps, "children"> & {
  title: ReactNode;
  text?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  bare?: boolean;
};

export function EmptyState({
  title,
  text,
  icon,
  action,
  bare = false,
  className,
  style,
  ...props
}: EmptyStateProps) {
  const theme = useVoidmixTheme();
  const showIcon = icon != null && icon !== false;

  return (
    <View
      {...props}
      className={cn(
        "items-center justify-center",
        !bare && "rounded-panel border border-border bg-muted/40 px-5 py-8",
        className,
      )}
      style={[!bare ? { borderColor: theme.colors.border } : undefined, style]}
    >
      {showIcon && (
        <View className="mb-3.5 size-11 items-center justify-center rounded-xl bg-muted">
          {icon}
        </View>
      )}
      {typeof title === "string" || typeof title === "number" ? (
        <Text variant="heading" className="text-center text-[15px] leading-[21px]">
          {title}
        </Text>
      ) : (
        title
      )}
      {text != null &&
        text !== false &&
        text !== "" &&
        (typeof text === "string" || typeof text === "number" ? (
          <Text
            variant="body"
            tone="muted"
            className="mt-1.5 max-w-[280px] text-center text-[13px] leading-[19px]"
          >
            {text}
          </Text>
        ) : (
          <View className="mt-1.5">{text}</View>
        ))}
      {action != null && action !== false && (
        <View className="mt-4 flex-row flex-wrap items-center justify-center gap-2">{action}</View>
      )}
    </View>
  );
}
