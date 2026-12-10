import { Kbd } from "@voidmix/ui/components/kbd";
const SHORTCUTS = [
  { label: "Command palette", keys: ["mod", "K"] },
  { label: "Run current agent", keys: ["mod", "Enter"] },
  { label: "Toggle sidebar", keys: ["mod", "B"] },
  { label: "Approve selected", keys: ["Shift", "A"] },
  { label: "Close panel", keys: ["Esc"] },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[340px]">
      <div className="rounded-xl border border-border/70 bg-card p-3.5 shadow-xs">
        <div className="mb-2 text-xs font-medium text-muted-foreground">Keyboard shortcuts</div>
        <ul className="m-0 flex list-none flex-col divide-y divide-border/50 p-0">
          {SHORTCUTS.map((s) => (
            <li
              key={s.label}
              className="flex items-center justify-between gap-3 py-2 text-[13px] text-foreground"
            >
              <span>{s.label}</span>
              <Kbd keys={s.keys} size="md" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
