import { useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { CountUp } from "@voidmix/ui/motion/count-up";
const PRESETS = [
  { label: "7D", value: 4820 },
  { label: "30D", value: 18940 },
  { label: "90D", value: 64310 },
];

export default function Example() {
  const [value, setValue] = useState(18940);

  return (
    <div className="mx-auto flex w-full max-w-[360px] flex-col items-center gap-4 rounded-xl border border-border/70 bg-card p-6 shadow-xs">
      <div className="text-xs text-muted-foreground">Completed agent runs</div>
      <div className="text-4xl font-semibold tracking-tight text-foreground tabular-nums">
        <CountUp value={value} />
      </div>
      <div className="flex items-center gap-1.5">
        {PRESETS.map((p) => (
          <Button
            key={p.label}
            size="sm"
            variant={value === p.value ? "primary" : "secondary"}
            onClick={() => setValue(p.value)}
          >
            {p.label}
          </Button>
        ))}
        <Button size="sm" variant="ghost" onClick={() => setValue((v) => v + 250)}>
          +250
        </Button>
      </div>
    </div>
  );
}
