import { Children, Fragment, type ReactNode } from "react";
import {
  Pressable,
  View,
  type GestureResponderEvent,
  type PressableProps,
  type ViewProps,
} from "react-native";
import { cn } from "../lib/utils";
import { useHaptics, useVoidmixTheme } from "../theme";
import { Badge, type BadgeTone } from "./badge";
import { Separator } from "./separator";
import { Text } from "./text";

export type ListGroupProps = ViewProps & {
  title?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
};

export function ListGroup({ title, footer, className, children, ...props }: ListGroupProps) {
  const theme = useVoidmixTheme();
  const items = Children.toArray(children).filter(Boolean);

  return (
    <View {...props} className={cn("min-w-0 gap-1.5", className)}>
      {title != null &&
        title !== false &&
        title !== "" &&
        (typeof title === "string" || typeof title === "number" ? (
          <Text variant="caption" tone="muted" className="px-1 font-medium uppercase tracking-wide">
            {title}
          </Text>
        ) : (
          title
        ))}

      <View className="overflow-hidden rounded-panel bg-card" style={theme.elevation.xs}>
        {items.map((child, index) => (
          <Fragment key={index}>
            {index > 0 && <Separator className="ml-4" />}
            {child}
          </Fragment>
        ))}
      </View>

      {footer != null &&
        footer !== false &&
        footer !== "" &&
        (typeof footer === "string" || typeof footer === "number" ? (
          <Text variant="caption" tone="muted" className="px-1">
            {footer}
          </Text>
        ) : (
          footer
        ))}
    </View>
  );
}

export type ListRowProps = Omit<PressableProps, "children"> & {
  title: ReactNode;
  description?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  badge?: ReactNode;
  badgeTone?: BadgeTone;
  chevron?: boolean;
  selected?: boolean;
  destructive?: boolean;
};

export function ListRow({
  title,
  description,
  leading,
  trailing,
  badge,
  badgeTone = "neutral",
  chevron = false,
  selected = false,
  destructive = false,
  disabled = false,
  onPress,
  className,
  style,
  ...props
}: ListRowProps) {
  const theme = useVoidmixTheme();
  const triggerHaptic = useHaptics();
  const interactive = Boolean(onPress) && !disabled;

  const content = (
    <>
      {leading != null && <View className="shrink-0 items-center justify-center">{leading}</View>}
      <View className="min-w-0 flex-1 gap-0.5">
        {typeof title === "string" || typeof title === "number" ? (
          <Text
            variant="label"
            tone={destructive ? "destructive" : "default"}
            className="text-[14px] leading-[20px]"
            numberOfLines={1}
          >
            {title}
          </Text>
        ) : (
          title
        )}
        {description != null &&
          description !== false &&
          description !== "" &&
          (typeof description === "string" || typeof description === "number" ? (
            <Text variant="caption" tone="muted" numberOfLines={2}>
              {description}
            </Text>
          ) : (
            description
          ))}
      </View>
      {badge != null && badge !== false && badge !== "" && (
        <Badge tone={badgeTone} size="sm">
          {badge}
        </Badge>
      )}
      {trailing != null && <View className="shrink-0 items-center justify-center">{trailing}</View>}
      {chevron && (
        <Text variant="label" tone="muted" className="ml-0.5 text-[16px] leading-[18px]">
          ›
        </Text>
      )}
    </>
  );

  const rowClass = cn(
    "flex-row items-center gap-3 px-4 py-3",
    selected && "bg-muted",
    disabled && "opacity-50",
    className,
  );

  if (!onPress) {
    return (
      <View
        className={rowClass}
        style={[
          { minHeight: theme.density.rowMinHeight },
          typeof style === "function" ? undefined : style,
        ]}
      >
        {content}
      </View>
    );
  }

  const handlePress = (event: GestureResponderEvent) => {
    if (!interactive) return;
    triggerHaptic(destructive ? "destructive" : "tap");
    onPress(event);
  };

  return (
    <Pressable
      {...props}
      disabled={disabled}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled), selected }}
      className={rowClass}
      style={(state) => [
        { minHeight: theme.density.rowMinHeight },
        state.pressed && interactive ? { backgroundColor: theme.colors.muted } : undefined,
        typeof style === "function" ? style(state) : style,
      ]}
    >
      {content}
    </Pressable>
  );
}
