import type { BudgetModel, BudgetRun } from "@voidmix/ui/components/token-budget";

export const budgetLimit = 100_000;

export const budgetModels: BudgetModel[] = [
  { id: "sonnet", name: "Sonnet" },
  { id: "opus", name: "Opus" },
  { id: "haiku", name: "Haiku" },
];

export const budgetRuns: BudgetRun[] = [
  46, 38, 73, 54, 82, 61, 40, 287, 17, 59, 81, 67, 106, 76, 56, 118,
].map((tokens, index) => ({
  id: String(1280 + index),
  label: `#${1280 + index}`,
  tokens: tokens * 1_000,
  model: budgetModels[index % budgetModels.length].id,
}));
