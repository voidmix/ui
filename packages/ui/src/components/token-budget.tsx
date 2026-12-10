"use client";

import { TokenBudgetView, type TokenBudgetProps } from "../ui/token-budget";

export type { BudgetModel, BudgetRun, TokenBudgetProps } from "../ui/token-budget";

export function TokenBudget(props: TokenBudgetProps) {
  return <TokenBudgetView {...props} />;
}
