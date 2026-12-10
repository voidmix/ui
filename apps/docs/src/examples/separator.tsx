import { Separator } from "@voidmix/ui/components/separator";
const history = [
  {
    day: "Today",
    runs: [
      ["Sync invoices", "14:02 · 3m 12s"],
      ["Draft 14 replies", "11:40 · 58s"],
    ],
  },
  {
    day: "Earlier",
    runs: [
      ["Weekly usage report", "Mon · 4m 05s"],
      ["Migrate webhooks", "Sun · failed"],
    ],
  },
];
export default function Example() {
  return (
    <div className="mx-auto grid w-full max-w-[400px] gap-3 rounded-xl border border-border/70 bg-card p-4 text-[13px]">
      <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Run history
      </h3>
      <div className="flex h-4 items-center gap-3 text-xs">
        12 runs <Separator orientation="vertical" />1 failed
        <Separator orientation="vertical" />
        41 min
      </div>
      {history.map(({ day, runs }) => (
        <div key={day} className="grid gap-2.5">
          <Separator label={day} decorative={false} />
          {runs.map(([task, time]) => (
            <div key={task} className="flex flex-wrap justify-between gap-1">
              <span>{task}</span>
              <span className="text-xs text-muted-foreground">{time}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
