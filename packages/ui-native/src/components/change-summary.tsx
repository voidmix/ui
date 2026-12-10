import { Fragment, type ReactNode } from "react";
import { View, type ViewProps } from "react-native";
import { cn } from "../lib/utils";
import { useVoidmixTheme } from "../theme";
import { Separator } from "./separator";
import { Text } from "./text";

export type MetricChange = {
  label: string;
  change: string;
  tone?: "good" | "bad" | "neutral";
  direction?: "up" | "down";
};

export type ChangeSummaryProps = Omit<ViewProps, "children"> & {
  title?: string;
  period?: string;
  icon?: ReactNode;
  changes: MetricChange[];
};

export function ChangeSummary({
  title = "What's changed",
  period,
  icon,
  changes,
  className,
  style,
  ...props
}: ChangeSummaryProps) {
  const theme = useVoidmixTheme();

  return (
    <View
      {...props}
      className={cn("overflow-hidden rounded-panel bg-card", className)}
      style={[theme.elevation.xs, style]}
    >
      <View className="flex-row items-center justify-between gap-3 px-4 py-3">
        <View className="min-w-0 flex-1 flex-row items-center gap-2">
          {icon != null && <View className="shrink-0 items-center justify-center">{icon}</View>}
          <Text variant="label" numberOfLines={1} className="min-w-0 flex-1">
            {title}
          </Text>
        </View>
        {period != null && period !== "" && (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {period}
          </Text>
        )}
      </View>

      {changes.length > 0 && (
        <View>
          {changes.map((item, idx) => {
            const tone = item.tone ?? "neutral";
            const direction = item.direction ?? (tone === "bad" ? "down" : "up");
            const badgeBg =
              tone === "good"
                ? "bg-success-soft"
                : tone === "bad"
                  ? "bg-destructive-soft"
                  : "bg-muted";
            const badgeTone =
              tone === "good" ? "success" : tone === "bad" ? "destructive" : "muted";

            return (
              <Fragment key={`${item.label}-${idx}`}>
                <Separator />
                <View className="flex-row items-center justify-between gap-3 px-4 py-2.5">
                  <Text variant="body" tone="muted" numberOfLines={1} className="min-w-0 flex-1">
                    {item.label}
                  </Text>
                  <View className="shrink-0 flex-row items-center gap-2">
                    <Text variant="label" tone={badgeTone} tabular>
                      {item.change}
                    </Text>
                    <View
                      className={cn("size-5 items-center justify-center rounded-badge", badgeBg)}
                    >
                      <Text variant="micro" tone={badgeTone}>
                        {direction === "down" ? "↓" : "↑"}
                      </Text>
                    </View>
                  </View>
                </View>
              </Fragment>
            );
          })}
        </View>
      )}
    </View>
  );
}
