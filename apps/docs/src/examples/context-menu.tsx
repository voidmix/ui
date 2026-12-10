import { ContextMenu } from "@voidmix/ui/components/context-menu";
import { useState } from "react";
const files = [
  ["Weekly support summary.pdf", "Agents · 412 KB"],
  ["export.ts", "Agents · 3 KB"],
  ["cost-report-w45.csv", "Evals · 48 KB"],
  ["latency-by-model.png", "Experiments · 96 KB"],
];
export default function Example() {
  const [pinned, setPinned] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  return (
    <div className="mx-auto grid w-full max-w-[400px] gap-1 rounded-xl border border-border/70 bg-card p-3">
      <div className="px-2 py-1 text-xs text-muted-foreground">Files · {files.length}</div>
      {files.map(([file, info]) => {
        const pin = pinned.includes(file);
        return (
          <ContextMenu
            key={file}
            title={file}
            items={[
              { label: "View details", onSelect: () => setNotice(file + " · " + info) },
              {
                label: "Pin file",
                type: "checkbox",
                checked: pin,
                onSelect: () =>
                  setPinned(pin ? pinned.filter((f) => f !== file) : [...pinned, file]),
              },
              {
                label: "Move to",
                submenu: ["Agents", "Evals", "Experiments"].map((name) => ({
                  label: name,
                  onSelect: () => setNotice(`Selected ${name} for ${file}`),
                })),
              },
            ]}
          >
            <button
              type="button"
              className="grid min-w-0 gap-1 rounded-md px-2 py-1.5 text-start text-[13px] hover:bg-muted focus-visible:outline-ring"
              onClick={() => setNotice(file + " · " + info)}
            >
              <span className="truncate">
                {pin && "★ "}
                {file}
              </span>
              <span className="text-xs text-muted-foreground">{info}</span>
            </button>
          </ContextMenu>
        );
      })}
      <div role="status" className="px-2 pt-1 text-xs text-muted-foreground">
        {notice || "Right-click a file or press Shift + F10 for actions."}
      </div>
    </div>
  );
}
