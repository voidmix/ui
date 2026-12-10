import { NumberInput } from "@voidmix/ui/components/number-input";

export default function Example() {
  return (
    <div className="mx-auto grid w-full max-w-[360px] gap-5">
      <NumberInput
        label="Max tokens per run"
        defaultValue={32000}
        min={1000}
        max={200000}
        step={1000}
        largeStep={10000}
        unit="tokens"
        hint="Page Up increases the limit by 10,000."
      />
      <NumberInput
        label="Budget per run"
        prefix="$"
        defaultValue={25}
        min={0}
        max={100}
        step={0.5}
        formatOptions={{ minimumFractionDigits: 2 }}
        hint="Your plan allows up to $100."
      />
      <div className="grid grid-cols-2 gap-3">
        <NumberInput label="Parallel agents" defaultValue={3} min={1} max={8} hint="Up to 8" />
        <NumberInput
          label="Temperature"
          defaultValue={0.7}
          min={0}
          max={2}
          step={0.1}
          hint="0 to 2"
        />
      </div>
    </div>
  );
}
