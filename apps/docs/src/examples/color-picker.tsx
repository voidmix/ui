import { useState } from "react";
import { ColorPicker } from "@voidmix/ui/components/color-picker";
const PRESETS = [
  { value: "#2563EB", label: "Blue" },
  { value: "#0EA5E9", label: "Sky" },
  { value: "#10B981", label: "Emerald" },
  { value: "#22C55E", label: "Green" },
  { value: "#EAB308", label: "Yellow" },
  { value: "#F97316", label: "Orange" },
  { value: "#EC4899", label: "Pink" },
  { value: "#A651F0", label: "Violet" },
];

export default function Example() {
  const [color, setColor] = useState("#A651F0");

  return (
    <div className="mx-auto w-full max-w-[380px] pb-[290px]">
      <div className="rounded-xl border border-border/70 bg-card p-3.5 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="grid size-8 flex-none place-items-center rounded-lg text-xs font-semibold"
              style={{ backgroundColor: `${color}1f`, color }}
            >
              ::
            </span>
            <div className="min-w-0">
              <div className="truncate text-[13px] font-medium text-foreground">Research agent</div>
              <div className="truncate text-xs text-muted-foreground">
                Its color on runs, mentions and the board
              </div>
            </div>
          </div>
          <ColorPicker
            value={color}
            onValueChange={(next) => {
              setColor(next);
              console.log(`Color set to ${next}`);
            }}
            presets={PRESETS}
            defaultOpen
            align="end"
          />
        </div>
        <div className="mt-3 flex items-center gap-1.5 border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Research agent</span>
          <span>finished 12 source checks in 18s</span>
        </div>
      </div>
    </div>
  );
}
