import { useState } from "react";
import { TreeView, type TreeNode } from "@voidmix/ui/components/tree-view";

const ITEMS: TreeNode[] = [
  {
    id: "prompts",
    label: "prompts",
    meta: "3",
    children: [
      { id: "prompts/system.md", label: "system.md", meta: "2.1 KB" },
      { id: "prompts/citations.md", label: "citations.md", meta: "1.4 KB" },
      { id: "prompts/triage.md", label: "triage.md", meta: "980 B" },
    ],
  },
  {
    id: "runs",
    label: "runs",
    meta: "2",
    children: [
      { id: "runs/2026-04-20.json", label: "2026-04-20.json", meta: "18 KB" },
      { id: "runs/2026-04-21.json", label: "2026-04-21.json", meta: "24 KB" },
    ],
  },
  {
    id: "memory",
    label: "memory",
    children: [
      { id: "memory/preferences.json", label: "preferences.json" },
      { id: "memory/glossary.md", label: "glossary.md" },
    ],
  },
  {
    id: "knowledge",
    label: "knowledge",
    children: [
      { id: "knowledge/pricing-q2.md", label: "pricing-q2.md" },
      { id: "knowledge/security-faq.md", label: "security-faq.md" },
    ],
  },
  { id: "agent.yaml", label: "agent.yaml" },
  { id: "README.md", label: "README.md" },
];

export default function Example() {
  const [selected, setSelected] = useState<string | null>("prompts/system.md");

  return (
    <div className="mx-auto w-full max-w-[340px]">
      <div className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-xs">
        <div className="flex items-center gap-1.5 border-b border-border/60 px-3.5 py-2.5 text-xs">
          <span className="font-medium text-foreground">Workspace</span>
          <span className="text-muted-foreground">research-agent</span>
        </div>
        <div className="p-2">
          <TreeView
            items={ITEMS}
            defaultExpanded={["prompts"]}
            selected={selected}
            onSelect={(id, node) => {
              setSelected(id);
              console.log(`Selected ${node.label}`);
            }}
            aria-label="Workspace files"
          />
        </div>
        <div className="border-t border-border/60 bg-muted/25 px-3.5 py-2 text-xs text-muted-foreground">
          {selected ?? "Pick a file"}
        </div>
      </div>
    </div>
  );
}
