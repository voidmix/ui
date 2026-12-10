import { useState } from "react";
import { Select } from "@voidmix/ui/components/select";

const options = (values: string[]) => values.map((label) => ({ label, value: label }));
export default function Example() {
  const [zone, setZone] = useState<string | null>(null);
  return (
    <div className="mx-auto grid w-full max-w-[360px] gap-5">
      <Select
        label="Role"
        defaultValue="Design"
        options={options(["Design", "Engineering", "Product", "Operations"])}
        hint="Suggestions adapt to your role."
      />
      <Select
        label="Default model"
        defaultValue="Auto"
        options={[
          { value: "Auto", label: "Auto", description: "Choose a model for each task" },
          ...options(["Claude Sonnet", "GPT-6 Sol", "Gemini Pro"]),
          { value: "custom", label: "Custom endpoint", disabled: true },
        ]}
      />
      <Select
        label="Time zone"
        options={options([
          "America/New_York",
          "Europe/Vienna",
          "Asia/Shanghai",
          "Asia/Tokyo",
          "UTC",
        ])}
        value={zone}
        onChange={setZone}
        placeholder="Choose a time zone"
        error={zone ? undefined : "Select a time zone for your reminders."}
      />
    </div>
  );
}
