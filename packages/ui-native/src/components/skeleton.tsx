import { useEffect, useRef } from "react";
import { Animated, Easing, type DimensionValue, type ViewProps } from "react-native";
import { cn } from "../lib/utils";
import { useVoidmixTheme } from "../theme";

export type SkeletonProps = Omit<ViewProps, "children"> & {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  animated?: boolean;
};

export function Skeleton({
  width = "100%",
  height = 12,
  radius,
  animated = true,
  className,
  style,
  ...props
}: SkeletonProps) {
  const theme = useVoidmixTheme();
  const opacity = useRef(new Animated.Value(animated ? 0.55 : 0.85)).current;

  useEffect(() => {
    if (!animated) {
      opacity.setValue(0.85);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [animated, opacity]);

  return (
    <Animated.View
      {...props}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={cn("rounded-sm bg-muted", className)}
      style={[
        {
          width,
          height,
          borderRadius: radius ?? theme.radius.sm,
          opacity,
        },
        style,
      ]}
    />
  );
}
