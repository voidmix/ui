import { useState } from "react";
import { Breadcrumb } from "@voidmix/ui/components/breadcrumb";

const path = [
  "Acme",
  "Workspace",
  "Support agent",
  "Runs",
  "Run #4821 · Summarise support tickets and investigate the export timeout",
];
export default function Example() {
  const [level, setLevel] = useState(path.length - 1);
  return (
    <div className="mx-auto grid w-full max-w-[460px] gap-4">
      <Breadcrumb
        maxItems={3}
        items={path.slice(0, level + 1).map((label, i) => ({ label, onClick: () => setLevel(i) }))}
      />
      <div className="rounded-xl border border-border/70 bg-card p-4 text-[13px]">
        <p className="font-medium">{path[level]}</p>
        {level === path.length - 1 ? (
          <p className="mt-1 text-xs text-muted-foreground">Finished 4 min ago · 23 tool calls</p>
        ) : (
          <button
            type="button"
            className="mt-2 text-xs text-info hover:underline"
            onClick={() => setLevel(level + 1)}
          >
            {path[level + 1]} →
          </button>
        )}
      </div>
    </div>
  );
}
