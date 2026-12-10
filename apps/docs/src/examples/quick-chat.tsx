import { useState } from "react";
import { QuickChat, type QuickChatMode } from "@voidmix/ui/components/quick-chat";

export default function Example() {
  const [mode, setMode] = useState<QuickChatMode>("popover");

  return (
    <div className="mx-auto flex w-full max-w-[680px] flex-col items-center gap-4">
      <div className="inline-flex rounded-control border border-border bg-muted/60 p-0.5 text-xs">
        {(["pill", "popover", "drawer"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setMode(item)}
            className={`cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-3 py-1 font-medium capitalize transition-colors ${
              mode === item ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      <QuickChat
        assistantName="Rune"
        contextLabel="Release #418 · voidmix/ui"
        mode={mode}
        onModeChange={setMode}
        defaultMessages={[
          {
            id: "m1",
            role: "assistant",
            content:
              "All 24 verification checks are green. Ask me to summarize changes or draft release notes.",
            timestamp: "10:42 AM",
          },
        ]}
        suggestions={["Summarize diff", "Check bundle delta", "Draft release note"]}
      />
    </div>
  );
}
