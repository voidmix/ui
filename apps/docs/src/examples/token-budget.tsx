import { useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { TokenBudget, type BudgetRun } from "@voidmix/ui/components/token-budget";
import { budgetLimit, budgetModels, budgetRuns } from "./agent-budget";

export default function Example() {
  const [runs, setRuns] = useState(budgetRuns);

  function addRun() {
    setRuns((previous) => {
      const id = String(Number(previous.at(-1)?.id ?? 1295) + 1);
      const next: BudgetRun = { id, label: `#${id}`, tokens: 124_000, model: "opus" };
      return [...previous.slice(1), next];
    });
  }

  return (
    <div className="grid w-full max-w-xl min-w-0 justify-items-start gap-4">
      <TokenBudget
        runs={runs}
        limit={budgetLimit}
        models={budgetModels}
        onAction={() => console.log("Opened token budget")}
      />
      <Button variant="secondary" size="sm" onClick={addRun}>
        Add a run
      </Button>
    </div>
  );
}
