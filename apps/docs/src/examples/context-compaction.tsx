import { useState } from "react";
import { ContextCompaction, type ContextEntry } from "@voidmix/ui/components/context-compaction";
import { DemoGlyph } from "./demo-glyph";
const ENTRIES: ContextEntry[] = [
  { id: "sys", kind: "system", label: "System prompt", tokens: 3_200 },
  {
    id: "tools",
    kind: "tools",
    label: "14 tools",
    tokens: 9_800,
    total: 14,
    apps: [
      { name: "GitHub", icon: <DemoGlyph name="GitHub" /> },
      { name: "Linear", icon: <DemoGlyph name="Linear" /> },
      { name: "Vercel", icon: <DemoGlyph name="Vercel" /> },
    ],
  },
  {
    id: "u1",
    kind: "user",
    label: "The cart total is off by a cent – can you fix it?",
    tokens: 400,
  },
  { id: "a1", kind: "assistant", label: "Looking at how the cart adds up", tokens: 1_800 },
  {
    id: "f1",
    kind: "file",
    label: "src/cart/proration.ts",
    tokens: 34_600,
    apps: [{ name: "GitHub", icon: <DemoGlyph name="GitHub" /> }],
  },
  {
    id: "f2",
    kind: "file",
    label: "src/billing/tax-rates.json",
    tokens: 48_200,
    apps: [{ name: "Database", icon: <DemoGlyph name="Database" /> }],
  },
  {
    id: "t1",
    kind: "tool",
    label: "run_tests · 48 checkout specs",
    tokens: 52_400,
    apps: [{ name: "Terminal", icon: <DemoGlyph name="Terminal" /> }],
  },
];

export default function Example() {
  const [compacted, setCompacted] = useState(false);

  const shown: ContextEntry[] = compacted
    ? [
        ...ENTRIES.slice(0, 3),
        {
          id: "summary",
          kind: "summary",
          label: "Cart rounding fix & 48 passing checkout specs",
          tokens: 5_400,
          before: 137_000,
          count: 4,
          replaces: ["a1", "f1", "f2", "t1"],
          apps: [
            { name: "GitHub", icon: <DemoGlyph name="GitHub" /> },
            { name: "Terminal", icon: <DemoGlyph name="Terminal" /> },
          ],
        },
      ]
    : ENTRIES;

  return (
    <div className="mx-auto grid w-full max-w-[440px] gap-2.5">
      <ContextCompaction
        title="Fix the cart total"
        model="Claude Sonnet"
        entries={shown}
        limit={200_000}
        threshold={0.8}
        onCompact={compacted ? undefined : () => setCompacted(true)}
      />
      {compacted && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setCompacted(false)}
            className="text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            Restore uncompacted turns
          </button>
        </div>
      )}
    </div>
  );
}
