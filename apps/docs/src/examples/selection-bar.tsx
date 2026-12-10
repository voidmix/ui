import { useState } from "react";
import { SelectionBar } from "@voidmix/ui/components/selection-bar";

const ITEMS = [
  { id: "1", title: "Deploy edge worker bundle" },
  { id: "2", title: "Rotate Cloudflare KV API token" },
  { id: "3", title: "Review @voidmix/charts release notes" },
  { id: "4", title: "Sync mobile tokens with Uniwind" },
];

export default function Example() {
  const [selected, setSelected] = useState<string[]>(["1", "2"]);
  const [status, setStatus] = useState<string | null>(null);

  const toggle = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="mx-auto w-full max-w-[560px] space-y-4">
      <div className="divide-y divide-border rounded-panel border border-border bg-card">
        {ITEMS.map((item) => {
          const checked = selected.includes(item.id);
          return (
            <label
              key={item.id}
              className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-xs hover:bg-muted/40"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggle(item.id)}
                className="size-4 cursor-pointer accent-primary"
              />
              <span className="font-medium text-foreground">{item.title}</span>
            </label>
          );
        })}
      </div>

      <div className="flex min-h-12 items-center justify-center">
        <SelectionBar
          count={selected.length}
          total={ITEMS.length}
          onSelectAll={() => setSelected(ITEMS.map((i) => i.id))}
          onClear={() => setSelected([])}
          actions={[
            {
              id: "approve",
              label: "Approve",
              variant: "primary",
              onClick: () => setStatus(`Approved ${selected.length} item(s).`),
            },
            {
              id: "archive",
              label: "Archive",
              variant: "secondary",
              onClick: () => setStatus(`Archived ${selected.length} item(s).`),
            },
            {
              id: "delete",
              label: "Delete",
              variant: "destructive",
              onClick: () => {
                setStatus(`Deleted ${selected.length} item(s).`);
                setSelected([]);
              },
            },
          ]}
        />
      </div>

      {status && (
        <p role="status" className="m-0 text-center text-xs text-muted-foreground">
          {status}
        </p>
      )}
    </div>
  );
}
