import { useState } from "react";
import { ConditionBuilder, type ConditionGroup } from "@voidmix/ui/components/condition-builder";

const FIELDS = [
  {
    value: "risk",
    label: "Risk level",
    options: [
      { value: "low", label: "Low" },
      { value: "medium", label: "Medium" },
      { value: "high", label: "High" },
    ],
  },
  {
    value: "channel",
    label: "Channel",
    options: [
      { value: "production", label: "Production" },
      { value: "staging", label: "Staging" },
    ],
  },
  { value: "amount", label: "Spend amount ($)", placeholder: "500" },
  { value: "owner", label: "Assignee email", placeholder: "ops@acme.dev" },
];

export default function Example() {
  const [group, setGroup] = useState<ConditionGroup>({
    combinator: "all",
    rules: [
      { id: "r1", field: "risk", operator: "equals", value: "high" },
      { id: "r2", field: "amount", operator: "gt", value: "500" },
    ],
  });

  return (
    <div className="mx-auto w-full max-w-[740px]">
      <ConditionBuilder
        title="Require human approval"
        fields={FIELDS}
        value={group}
        onChange={setGroup}
      />
    </div>
  );
}
