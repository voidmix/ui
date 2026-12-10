import { useEffect, useRef, useState } from "react";
import { Animated, Easing, View, type ViewProps } from "react-native";
import { formatElapsedSeconds } from "../lib/format";
import { cn } from "../lib/utils";
import { Text } from "./text";

export type ThinkingLoaderProps = Omit<ViewProps, "children"> & {
  phases?: string[];
  interval?: number;
  phase?: number;
  loop?: boolean;
  done?: boolean;
  doneLabel?: string | ((seconds: number) => string);
  size?: "sm" | "md";
  variant?: "pill" | "plain";
};

const DEFAULT_PHASES = ["Thinking", "Reading repository", "Running checks", "Writing summary"];

function PulsingDots({ active, small }: { active: boolean; small: boolean }) {
  const dot0 = useRef(new Animated.Value(0.35)).current;
  const dot1 = useRef(new Animated.Value(0.35)).current;
  const dot2 = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const dots = [dot0, dot1, dot2];
    if (!active) {
      for (const d of dots) d.setValue(1);
      return;
    }

    const anims = dots.map((dot, idx) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(idx * 180),
          Animated.timing(dot, {
            toValue: 1,
            duration: 420,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(dot, {
            toValue: 0.25,
            duration: 420,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.delay((2 - idx) * 180),
        ]),
      ),
    );
    for (const a of anims) a.start();
    return () => {
      for (const a of anims) a.stop();
    };
  }, [active, dot0, dot1, dot2]);

  const sizeClass = small ? "size-1" : "size-1.5";
  return (
    <View className="flex-row items-center gap-1">
      {[dot0, dot1, dot2].map((opacity, idx) => (
        <Animated.View
          key={idx}
          className={cn("rounded-full", active ? "bg-accent-foreground" : "bg-success", sizeClass)}
          style={{ opacity }}
        />
      ))}
    </View>
  );
}

export function ThinkingLoader({
  phases: phasesProp = DEFAULT_PHASES,
  interval: intervalProp = 2200,
  phase,
  loop = true,
  done = false,
  doneLabel = (seconds) => `Thought for ${formatElapsedSeconds(seconds)}`,
  size = "md",
  variant = "pill",
  className,
  ...props
}: ThinkingLoaderProps) {
  const phases = phasesProp.length > 0 ? phasesProp : DEFAULT_PHASES.slice(0, 1);
  const interval = Math.max(200, intervalProp);
  const [step, setStep] = useState(0);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [finishedSeconds, setFinishedSeconds] = useState<number | null>(null);

  useEffect(() => {
    if (done) {
      setFinishedSeconds(
        (prev) => prev ?? Math.max(1, Math.round((Date.now() - startedAt) / 1000)),
      );
    } else {
      setFinishedSeconds(null);
      setStartedAt(Date.now());
      setStep(0);
    }
  }, [done, startedAt]);

  useEffect(() => {
    if (done || phase !== undefined || phases.length < 2) return;
    const timer = setInterval(() => {
      setStep((prev) => (prev + 1 < phases.length ? prev + 1 : loop ? 0 : prev));
    }, interval);
    return () => clearInterval(timer);
  }, [done, phase, phases.length, interval, loop]);

  const index = Math.min(Math.max(phase ?? step, 0), phases.length - 1);
  const elapsed = finishedSeconds ?? Math.max(1, Math.round((Date.now() - startedAt) / 1000));
  const label = done
    ? typeof doneLabel === "function"
      ? doneLabel(elapsed)
      : doneLabel
    : phases[index];

  const small = size === "sm";

  return (
    <View
      {...props}
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
      className={cn(
        "flex-row items-center self-start gap-2",
        variant === "pill" &&
          (small
            ? "rounded-full border border-border bg-card px-2.5 py-1"
            : "rounded-full border border-border bg-card px-3 py-1.5"),
        className,
      )}
    >
      <PulsingDots active={!done} small={small} />
      <Text
        variant={small ? "caption" : "label"}
        tone={done ? "muted" : "default"}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}
