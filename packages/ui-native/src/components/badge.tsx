import { cva } from "class-variance-authority";
import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, View, type ViewProps } from "react-native";
import { formatBadgeCount } from "../lib/format";
import { cn } from "../lib/utils";
import { Text } from "./text";

export { formatBadgeCount };

export type BadgeTone = "neutral" | "info" | "success" | "warning" | "danger" | "purple";

export type BadgeProps = ViewProps & {
  tone?: BadgeTone;
  size?: "sm" | "md";
  dot?: boolean;
  live?: boolean;
  icon?: ReactNode;
  count?: number;
  max?: number;
  textClassName?: string;
  children?: ReactNode;
};

const TONES: readonly BadgeTone[] = ["neutral", "info", "success", "warning", "danger", "purple"];

const badgeContainerVariants = cva("flex-row items-center self-start shrink-0", {
  variants: {
    tone: {
      neutral: "bg-muted",
      info: "bg-info-soft",
      success: "bg-success-soft",
      warning: "bg-warning-soft",
      danger: "bg-destructive-soft",
      purple: "bg-chart-5/15",
    },
    size: {
      sm: "h-5 gap-1 rounded-badge px-2",
      md: "h-[22px] gap-1.5 rounded-sm px-2.5",
    },
  },
  defaultVariants: {
    tone: "neutral",
    size: "sm",
  },
});

const badgeTextVariants = cva("font-medium", {
  variants: {
    tone: {
      neutral: "text-muted-foreground",
      info: "text-info",
      success: "text-success",
      warning: "text-warning",
      danger: "text-destructive",
      purple: "text-chart-5",
    },
    size: {
      sm: "text-[11px] leading-[14px]",
      md: "text-[12px] leading-[16px]",
    },
  },
  defaultVariants: {
    tone: "neutral",
    size: "sm",
  },
});

const badgeDotVariants = cva("size-1.5 rounded-full shrink-0", {
  variants: {
    tone: {
      neutral: "bg-muted-foreground/60",
      info: "bg-info",
      success: "bg-success",
      warning: "bg-warning",
      danger: "bg-destructive",
      purple: "bg-chart-5",
    },
  },
  defaultVariants: {
    tone: "neutral",
  },
});

function LiveDot({ tone, live }: { tone: BadgeTone; live: boolean }) {
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!live) {
      pulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.35,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [live, pulse]);

  return <Animated.View className={badgeDotVariants({ tone })} style={{ opacity: pulse }} />;
}

export function Badge({
  tone = "neutral",
  size = "sm",
  dot = false,
  live = false,
  icon,
  count,
  max = 99,
  className,
  textClassName,
  children,
  ...props
}: BadgeProps) {
  const hue = TONES.includes(tone) ? tone : "neutral";
  const scale = size === "md" ? "md" : "sm";
  const isCount = typeof count === "number" && Number.isFinite(count);
  const lead = isCount
    ? null
    : live || dot
      ? "dot"
      : icon != null && icon !== false
        ? "icon"
        : null;
  const empty = !isCount && !lead && (children == null || children === false || children === "");

  if (empty) return null;

  return (
    <View
      {...props}
      className={cn(
        badgeContainerVariants({ tone: hue, size: scale }),
        lead && (scale === "md" ? "pl-[7px]" : "pl-1.5"),
        isCount && [
          "justify-center rounded-full px-1.5",
          scale === "md" ? "min-w-[22px]" : "min-w-5",
        ],
        className,
      )}
    >
      {lead === "dot" && <LiveDot tone={hue} live={live} />}
      {lead === "icon" && <View className="shrink-0 items-center justify-center">{icon}</View>}
      {isCount ? (
        <Text
          tabular
          numberOfLines={1}
          className={cn(badgeTextVariants({ tone: hue, size: scale }), textClassName)}
        >
          {formatBadgeCount(count, max)}
        </Text>
      ) : typeof children === "string" || typeof children === "number" ? (
        <Text
          tabular
          numberOfLines={1}
          className={cn(badgeTextVariants({ tone: hue, size: scale }), textClassName)}
        >
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}
