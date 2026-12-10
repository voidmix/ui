import { useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { SlidingNumber } from "@voidmix/ui/motion/sliding-number";

export default function Example() {
  const [tokens, setTokens] = useState(124_850);
  const [cost, setCost] = useState(1.48);

  return (
    <div className="mx-auto grid w-full max-w-md justify-items-center gap-5">
      <div className="grid w-full grid-cols-2 gap-3">
        <div className="rounded-panel border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Tokens processed</div>
          <SlidingNumber
            number={tokens}
            fromNumber={120_000}
            thousandSeparator=","
            className="mt-1 text-2xl font-semibold tracking-tight text-foreground"
          />
        </div>
        <div className="rounded-panel border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Estimated cost</div>
          <div className="mt-1 flex items-baseline text-2xl font-semibold tracking-tight text-foreground">
            <span>$</span>
            <SlidingNumber number={cost} decimalPlaces={2} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setTokens((n) => n + 4_320);
            setCost((c) => Number((c + 0.14).toFixed(2)));
          }}
        >
          +4,320 tokens
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setTokens(124_850);
            setCost(1.48);
          }}
        >
          Reset
        </Button>
      </div>
    </div>
  );
}
