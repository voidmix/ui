import { useState } from "react";
import { ContextWindow, type ContextPart } from "@voidmix/ui/components/context-window";
import { DemoGlyph } from "./demo-glyph";

const INITIAL_PARTS: ContextPart[] = [
  { id: "system", label: "Review instructions", tokens: 8_100, locked: true },
  { id: "tools", label: "Tool schemas", tokens: 6_400, locked: true },
  {
    id: "files",
    label: "Source material",
    items: [
      { id: "f1", label: "nr-021.en.vtt", tokens: 28_400 },
      { id: "f2", label: "shot-boundaries.csv", tokens: 19_900 },
      { id: "f3", label: "screening-rights.pdf", tokens: 9_300 },
    ],
  },
  { id: "history", label: "Projection notes", tokens: 15_600, compact: 3_200 },
  { id: "outputs", label: "Frame logs", tokens: 30_100, compact: 4_700 },
];

export default function Example() {
  const [parts, setParts] = useState<ContextPart[]>(INITIAL_PARTS);

  const handleRemoveItem = (partId: string, itemId: string) => {
    setParts((prev) =>
      prev.map((part) =>
        part.id === partId && part.items
          ? { ...part, items: part.items.filter((item) => item.id !== itemId) }
          : part,
      ),
    );
  };

  const handleCompact = (partId: string) => {
    setParts((prev) =>
      prev.map((part) => {
        if (part.id !== partId) return part;
        const target =
          typeof part.compact === "number" ? part.compact : Math.round((part.tokens ?? 0) * 0.25);
        return { ...part, tokens: target, compact: false };
      }),
    );
  };

  return (
    <div className="mx-auto flex w-full justify-center">
      <ContextWindow
        title="Caption review context"
        model="Claude Opus 5.5"
        modelIcon={<DemoGlyph name="Claude" />}
        limit={128_000}
        parts={parts}
        onRemoveItem={handleRemoveItem}
        onCompact={handleCompact}
        action={{
          label: "Reset",
          onClick: () => setParts(INITIAL_PARTS),
        }}
      />
    </div>
  );
}
