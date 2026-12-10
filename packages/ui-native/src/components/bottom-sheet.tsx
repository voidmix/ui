import type { ReactNode } from "react";
import { Modal, Pressable, View, type ViewProps } from "react-native";
import { cn } from "../lib/utils";
import { useHaptics, useVoidmixTheme } from "../theme";
import { Separator } from "./separator";
import { Text } from "./text";

export type BottomSheetProps = ViewProps & {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  title?: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  dismissOnBackdrop?: boolean;
  /** Render inside the current container instead of a native full-screen Modal (useful for embedded previews). */
  inline?: boolean;
  children?: ReactNode;
};

export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  footer,
  dismissOnBackdrop = true,
  inline = false,
  className,
  children,
  ...props
}: BottomSheetProps) {
  const theme = useVoidmixTheme();
  const triggerHaptic = useHaptics();

  if (!open) return null;

  const close = () => {
    triggerHaptic("tap");
    onOpenChange?.(false);
  };

  const hasHeader =
    (title != null && title !== false && title !== "") ||
    (description != null && description !== false && description !== "");

  const sheetBody = (
    <View
      className={cn("flex-1 justify-end", inline && "absolute inset-0 z-50")}
      style={{ backgroundColor: "rgba(0, 0, 0, 0.42)" }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss sheet"
        disabled={!dismissOnBackdrop}
        onPress={dismissOnBackdrop ? close : undefined}
        className="flex-1"
      />

      <View
        {...props}
        className={cn("w-full rounded-t-sheet bg-popover px-4 pt-2.5 pb-5 gap-3", className)}
        style={[
          theme.elevation.float,
          {
            borderBottomWidth: 0,
            borderTopLeftRadius: theme.radius.sheet,
            borderTopRightRadius: theme.radius.sheet,
          },
          props.style,
        ]}
      >
        <View className="items-center pb-1">
          <View className="h-1 w-10 rounded-full bg-border" />
        </View>

        {hasHeader && (
          <View className="gap-0.5">
            {title != null &&
              title !== false &&
              title !== "" &&
              (typeof title === "string" || typeof title === "number" ? (
                <Text variant="heading">{title}</Text>
              ) : (
                title
              ))}
            {description != null &&
              description !== false &&
              description !== "" &&
              (typeof description === "string" || typeof description === "number" ? (
                <Text variant="caption" tone="muted" className="text-[13px] leading-[18px]">
                  {description}
                </Text>
              ) : (
                description
              ))}
          </View>
        )}

        {children != null && <View className="min-w-0 gap-3">{children}</View>}

        {footer != null && (
          <>
            <Separator />
            <View className="flex-row items-center justify-end gap-2">{footer}</View>
          </>
        )}
      </View>
    </View>
  );

  if (inline) return sheetBody;

  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={close}
    >
      {sheetBody}
    </Modal>
  );
}
