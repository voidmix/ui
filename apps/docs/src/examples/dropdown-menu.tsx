import { DropdownMenu } from "@voidmix/ui/components/dropdown-menu";
import { useState } from "react";

const runs = [
  ["Nightly evals", "14:02 · 6m 32s · $1.84"],
  ["Docs sync", "13:50 · 2m 05s · $0.31"],
  ["Release notes", "13:10 · 45s · $0.12"],
];
const trigger =
  "rounded-md border border-border/70 bg-card px-2 py-1 text-xs shadow-xs hover:bg-muted focus-visible:outline-ring";
export default function Example() {
  const [sort, setSort] = useState("Newest");
  const [notify, setNotify] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  return (
    <div className="mx-auto grid min-h-[300px] w-full max-w-[420px] content-start gap-2 text-[13px]">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        Runs
        <DropdownMenu
          align="end"
          items={["Newest", "Oldest"].map((label) => ({
            label,
            type: "radio",
            checked: sort === label,
            onSelect: () => setSort(label),
          }))}
          trigger={({ triggerProps }) => (
            <button type="button" className={trigger} {...triggerProps}>
              Sort · {sort}
            </button>
          )}
        />
      </div>
      {(sort === "Newest" ? runs : [...runs].reverse()).map(([name, meta]) => (
        <div
          key={name}
          className="flex items-center justify-between gap-2 border-b border-border/60 py-2"
        >
          <div>
            {name}
            <div className="text-xs text-muted-foreground">Today {meta}</div>
          </div>
          <DropdownMenu
            align="end"
            items={[
              { label: "Rerun", onSelect: () => setNotice(`${name} queued in preview`) },
              { label: "Show details", onSelect: () => setNotice(name + " · " + meta) },
              {
                label: "Move to",
                submenu: ["Personal", "Team"].map((folder) => ({
                  label: folder,
                  onSelect: () => setNotice(`${name} · ${folder}`),
                })),
              },
              {
                label: "Notify when done",
                type: "checkbox",
                checked: notify.includes(name),
                onSelect: () =>
                  setNotify(
                    notify.includes(name) ? notify.filter((n) => n !== name) : [...notify, name],
                  ),
              },
            ]}
            trigger={({ triggerProps }) => (
              <button
                type="button"
                aria-label={`Actions for ${name}`}
                className={trigger}
                {...triggerProps}
              >
                •••
              </button>
            )}
          />
        </div>
      ))}
      <div role="status" className="text-xs text-muted-foreground">
        {notice}
      </div>
    </div>
  );
}
