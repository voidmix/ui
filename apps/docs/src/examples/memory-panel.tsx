import { useState } from "react";
import { MemoryPanel, type Memory } from "@voidmix/ui/components/memory-panel";
const INITIAL_MEMORIES: Memory[] = [
  {
    id: "m1",
    text: "Prefers TypeScript examples over plain JavaScript",
    category: "Preferences",
    source: "From chat",
    date: "Oct 12",
  },
  {
    id: "m2",
    text: "Likes short answers first, details only when asked",
    category: "Preferences",
    source: "You added",
    date: "Oct 2",
  },
  {
    id: "m3",
    text: "Designs with Inter and a 4px spacing grid",
    category: "Preferences",
    source: "From Figma",
    date: "Oct 7",
  },
  {
    id: "m4",
    text: "Product designer and front-end developer at a small studio",
    category: "Work",
    source: "From chat",
    date: "Sep 28",
  },
  {
    id: "m5",
    text: "Uses Bun and Tailwind v4 for new web apps",
    category: "Work",
    source: "From GitHub",
    date: "Oct 15",
  },
  {
    id: "m6",
    text: "Reviews release checklists every Thursday afternoon",
    category: "Work",
    source: "From Calendar",
    date: "Oct 18",
  },
  {
    id: "m7",
    text: "Pricing page v2 launches Friday with Free, Pro, and Team tiers",
    category: "Projects",
    source: "From Notion",
    date: "Oct 21",
  },
  {
    id: "m8",
    text: "Migrating billing webhooks to Postgres 17 in eu-west",
    category: "Projects",
    source: "From Linear",
    date: "Oct 22",
  },
];

export default function Example() {
  const [memories, setMemories] = useState<Memory[]>(INITIAL_MEMORIES);
  const [enabled, setEnabled] = useState(true);

  return (
    <div className="mx-auto w-full max-w-[440px]">
      <MemoryPanel
        title="Memory"
        memories={memories}
        categories={["Preferences", "Work", "Projects"]}
        enabled={enabled}
        onEnabledChange={setEnabled}
        onChange={setMemories}
      />
    </div>
  );
}
