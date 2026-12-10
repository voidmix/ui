import { useEffect, useState, type ReactNode } from "react";
import { Pressable, View, type ViewProps } from "react-native";
import { cn } from "../lib/utils";
import { useHaptics } from "../theme";
import { Card } from "./card";
import { Text } from "./text";

export type ProgressStep = {
  id: string;
  label: string;
  done?: boolean;
  icon?: ReactNode;
};

export type ProgressTrackerProps = Omit<ViewProps, "children"> & {
  title?: string;
  steps: ProgressStep[];
  autoPlay?: boolean;
  interval?: number;
  onChange?: (steps: ProgressStep[]) => void;
};

export function ProgressTracker({
  title = "Run progress",
  steps,
  autoPlay = false,
  interval = 2200,
  onChange,
  className,
  ...props
}: ProgressTrackerProps) {
  const triggerHaptic = useHaptics();
  const [doneIds, setDoneIds] = useState<Set<string>>(
    () => new Set(steps.filter((step) => step.done).map((step) => step.id)),
  );
  const [playing, setPlaying] = useState(autoPlay);

  const total = steps.length;
  const completed = steps.filter((step) => doneIds.has(step.id)).length;
  const ratio = total > 0 ? completed / total : 0;

  const toggle = (id: string) => {
    setPlaying(false);
    triggerHaptic("selection");
    setDoneIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      onChange?.(steps.map((step) => ({ ...step, done: next.has(step.id) })));
      return next;
    });
  };

  useEffect(() => {
    if (!playing || total === 0) return;
    const nextPending = steps.find((step) => !doneIds.has(step.id));
    const timer = setTimeout(
      () => {
        if (nextPending) {
          setDoneIds((prev) => new Set([...prev, nextPending.id]));
        } else {
          setDoneIds(new Set(steps.filter((step) => step.done).map((step) => step.id)));
        }
      },
      nextPending ? interval : interval * 2,
    );
    return () => clearTimeout(timer);
  }, [playing, doneIds, steps, interval, total]);

  return (
    <Card {...props} elevation="card" className={cn("gap-3", className)}>
      <View className="gap-2">
        <View className="flex-row items-baseline justify-between gap-3">
          <Text variant="heading" className="min-w-0 flex-1 text-[14px] leading-[20px]">
            {title}
          </Text>
          <Text variant="caption" tone="muted" tabular>
            {completed}/{total}
          </Text>
        </View>
        <View className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <View
            className={cn("h-full rounded-full", completed === total ? "bg-success" : "bg-primary")}
            style={{ width: `${Math.round(ratio * 100)}%` }}
          />
        </View>
      </View>

      <View className="gap-1">
        {steps.map((step) => {
          const isDone = doneIds.has(step.id);
          return (
            <Pressable
              key={step.id}
              onPress={() => toggle(step.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isDone }}
              className="flex-row items-center gap-2.5 rounded-control px-2 py-2"
            >
              <View
                className={cn(
                  "size-[18px] shrink-0 items-center justify-center rounded-full border",
                  isDone ? "border-success bg-success" : "border-input bg-card",
                )}
              >
                {isDone && (
                  <Text
                    variant="micro"
                    className="text-[10px] leading-[12px] font-bold text-success-foreground"
                  >
                    ✓
                  </Text>
                )}
              </View>
              {step.icon != null && (
                <View className="shrink-0 items-center justify-center">{step.icon}</View>
              )}
              <Text
                variant="label"
                tone={isDone ? "muted" : "default"}
                className={cn("min-w-0 flex-1", isDone && "line-through")}
              >
                {step.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}
