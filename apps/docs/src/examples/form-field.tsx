import { useState } from "react";
import { FormField } from "@voidmix/ui/components/form-field";
import { Select } from "@voidmix/ui/components/select";

const control =
  "min-h-9 w-full rounded-control border border-input bg-card px-3 py-1.5 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive";
export default function Example() {
  const [name, setName] = useState("Release notes writer");
  const [budget, setBudget] = useState("140");
  const [brief, setBrief] = useState("Summarise merged pull requests for the changelog.");
  return (
    <div className="mx-auto grid w-full max-w-[360px] gap-4">
      <FormField
        label="Agent name"
        required
        counter={`${name.length}/40`}
        error={name.trim() ? undefined : "Enter an agent name."}
      >
        <input
          className={control}
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
          maxLength={40}
          required
        />
      </FormField>
      <FormField label="Model" hint="Opus allows more time for reasoning and costs more.">
        {({ id }) => (
          <Select
            id={id}
            aria-label="Model"
            defaultValue="sonnet"
            options={[
              { label: "Claude Sonnet", value: "sonnet" },
              { label: "Claude Opus", value: "opus" },
              { label: "Claude Haiku", value: "haiku" },
            ]}
          />
        )}
      </FormField>
      <FormField
        label="Budget per run"
        error={
          Number(budget) > 100 || Number(budget) < 0 ? "Enter a budget from $0 to $100." : undefined
        }
      >
        <input
          type="number"
          min={0}
          max={100}
          className={control}
          value={budget}
          onChange={(e) => setBudget(e.currentTarget.value)}
        />
      </FormField>
      <FormField label="Brief" optional counter={`${brief.length}/280`}>
        <textarea
          className={control}
          rows={3}
          value={brief}
          onChange={(e) => setBrief(e.currentTarget.value)}
          maxLength={280}
        />
      </FormField>
    </div>
  );
}
