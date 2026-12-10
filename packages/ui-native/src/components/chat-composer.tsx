import { useState, type ReactNode } from "react";
import { Pressable, TextInput, View, type ViewProps } from "react-native";
import { useControllableState } from "../hooks/use-controllable-state";
import { cn } from "../lib/utils";
import { useHaptics, useVoidmixTheme } from "../theme";
import { Button } from "./button";
import { Text } from "./text";

export type ChatModel = {
  id: string;
  name: string;
  description?: string;
};

export type ChatAttachment = {
  id: string;
  name: string;
  onRemove?: () => void;
};

export type ChatComposerProps = Omit<ViewProps, "children"> & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  models?: ChatModel[];
  modelId?: string;
  defaultModelId?: string;
  onModelChange?: (model: ChatModel) => void;
  attachments?: ChatAttachment[];
  sending?: boolean;
  sendDisabled?: boolean;
  allowEmpty?: boolean;
  onSend?: (message: string, details: { model: string }) => unknown;
  onStop?: () => void;
  onAttach?: () => void;
  onVoice?: () => void;
  footerLeading?: ReactNode;
};

const DEFAULT_MODELS: ChatModel[] = [
  { id: "auto", name: "Auto" },
  { id: "fast", name: "Fast" },
  { id: "deep", name: "Deep" },
];

export function ChatComposer({
  value,
  defaultValue = "",
  onValueChange,
  placeholder = "Ask an agent to run checks, review diffs…",
  models = DEFAULT_MODELS,
  modelId,
  defaultModelId,
  onModelChange,
  attachments,
  sending = false,
  sendDisabled = false,
  allowEmpty = false,
  onSend,
  onStop,
  onAttach,
  onVoice,
  footerLeading,
  className,
  style,
  ...props
}: ChatComposerProps) {
  const theme = useVoidmixTheme();
  const triggerHaptic = useHaptics();
  const [focused, setFocused] = useState(false);

  const [draft, setDraft] = useControllableState<string>({
    value,
    defaultValue,
    onChange: onValueChange,
  });

  const [selectedModelId, setSelectedModelId] = useControllableState<string>({
    value: modelId,
    defaultValue: defaultModelId ?? models[0]?.id ?? "auto",
  });

  const currentModel = models.find((m) => m.id === selectedModelId) ?? models[0];
  const trimmed = draft.trim();
  const canSend = !sendDisabled && (allowEmpty || trimmed.length > 0);

  const cycleModel = () => {
    if (models.length < 2) return;
    triggerHaptic("selection");
    const idx = models.findIndex((m) => m.id === currentModel?.id);
    const next = models[(idx + 1) % models.length];
    if (!next) return;
    setSelectedModelId(next.id);
    onModelChange?.(next);
  };

  const handleSend = () => {
    if (sending) {
      triggerHaptic("destructive");
      onStop?.();
      return;
    }
    if (!canSend) return;
    triggerHaptic("confirm");
    const result = onSend?.(trimmed, { model: currentModel?.id ?? "auto" });
    if (result !== false) {
      setDraft("");
    }
  };

  return (
    <View
      {...props}
      className={cn(
        "rounded-panel border bg-card p-3 gap-2.5",
        focused ? "border-ring" : "border-border",
        className,
      )}
      style={[theme.elevation.card, style]}
    >
      {attachments && attachments.length > 0 && (
        <View className="flex-row flex-wrap items-center gap-1.5">
          {attachments.map((file) => (
            <Pressable
              key={file.id}
              onPress={file.onRemove}
              disabled={!file.onRemove}
              accessibilityRole={file.onRemove ? "button" : undefined}
              className="flex-row items-center gap-1 rounded-badge bg-muted px-2 py-1"
            >
              <Text variant="caption" numberOfLines={1} className="max-w-[160px]">
                {file.name}
              </Text>
              {file.onRemove && (
                <Text variant="micro" tone="muted">
                  ×
                </Text>
              )}
            </Pressable>
          ))}
        </View>
      )}

      <TextInput
        multiline
        value={draft}
        onChangeText={setDraft}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.mutedForeground}
        selectionColor={theme.colors.ring}
        className="min-h-[44px] max-h-[120px] text-[14px] leading-[20px] text-foreground"
        style={{ textAlignVertical: "top" }}
      />

      <View className="flex-row items-center justify-between gap-2">
        <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
          {onAttach && (
            <Button
              size="sm"
              variant="ghost"
              accessibilityLabel="Attach file"
              onPress={onAttach}
              icon={
                <Text variant="label" tone="muted">
                  +
                </Text>
              }
            />
          )}
          {models.length > 0 && currentModel && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Model: ${currentModel.name}`}
              onPress={cycleModel}
              className="flex-row items-center gap-1 rounded-control bg-muted px-2.5 py-1"
            >
              <Text variant="caption" className="font-medium text-foreground">
                {currentModel.name}
              </Text>
              {models.length > 1 && (
                <Text variant="micro" tone="muted">
                  ▾
                </Text>
              )}
            </Pressable>
          )}
          {footerLeading}
        </View>

        <View className="shrink-0 flex-row items-center gap-1.5">
          {onVoice && !sending && (
            <Button size="sm" variant="ghost" onPress={onVoice}>
              Voice
            </Button>
          )}
          {sending ? (
            <Button size="sm" variant="destructive" onPress={handleSend}>
              Stop
            </Button>
          ) : (
            <Button size="sm" variant="primary" disabled={!canSend} onPress={handleSend}>
              Send
            </Button>
          )}
        </View>
      </View>
    </View>
  );
}
