"use client";

import { Tabs } from "@base-ui/react/tabs";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { useId, useState, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";

export type IntegrationRecipeStep = {
  id: string;
  tool: string;
  action: string;
  description?: string;
  icon?: ReactNode;
};

export type IntegrationRecipe = {
  id: string;
  label: string;
  title: string;
  description?: string;
  steps: readonly IntegrationRecipeStep[];
  result?: string;
};

export type IntegrationRecipesProps = {
  title: string;
  description?: string;
  recipes: readonly IntegrationRecipe[];
  className?: string;
};

export function IntegrationRecipes({
  title,
  description,
  recipes,
  className,
}: IntegrationRecipesProps) {
  const titleId = useId();
  const [selected, setSelected] = useState<string | null>(null);
  const active = recipes.find((recipe) => recipe.id === selected) ?? recipes[0];

  return (
    <section
      data-slot="integration-recipes"
      aria-labelledby={titleId}
      className={cn(
        "@container w-full min-w-0 rounded-panel border border-border bg-card text-card-foreground",
        className,
      )}
    >
      <header className="px-5 pt-6 pb-5 @lg:px-8 @lg:pt-8">
        <h2
          id={titleId}
          className="text-2xl font-semibold tracking-tight text-balance @lg:text-3xl"
        >
          {title}
        </h2>
        {description && (
          <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </header>
      {active ? (
        <Tabs.Root value={active.id} onValueChange={(value) => setSelected(String(value))}>
          <Tabs.List
            aria-label="Integration recipes"
            className="flex flex-wrap gap-1 border-y border-border bg-muted/40 px-4 py-2 @lg:px-7"
          >
            {recipes.map(({ id, label }) => (
              <Tabs.Tab
                key={id}
                value={id}
                className={cn(
                  "inline-flex min-h-9 cursor-pointer items-center rounded-control border border-transparent px-3 py-1.5 text-start text-sm font-medium text-muted-foreground transition-colors motion-reduce:transition-none hover:text-foreground data-[active]:border-border data-[active]:bg-card data-[active]:text-foreground",
                  focus,
                )}
              >
                {label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
          {recipes.map((recipe) => {
            const useRow = recipe.steps.length <= 3;
            return (
              <Tabs.Panel
                key={recipe.id}
                value={recipe.id}
                className={cn("grid min-w-0 gap-5 rounded-b-panel p-5 @lg:p-8", focus)}
              >
                <div>
                  <h3 className="text-lg font-semibold">{recipe.title}</h3>
                  {recipe.description && (
                    <p className="mt-1 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
                      {recipe.description}
                    </p>
                  )}
                </div>
                {recipe.steps.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No steps have been added to this recipe.
                  </p>
                ) : (
                  <ol
                    aria-label="Workflow steps"
                    className={cn(
                      "m-0 grid list-none rounded-control border border-border p-0",
                      useRow && "@2xl:grid-flow-col @2xl:auto-cols-fr",
                    )}
                  >
                    {recipe.steps.map((step, index) => (
                      <li
                        key={step.id}
                        className={cn(
                          "relative grid min-w-0 grid-cols-[2.25rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1 border-border px-4 py-3.5 not-last:border-b",
                          useRow &&
                            "@2xl:grid-cols-1 @2xl:gap-2 @2xl:py-4 @2xl:not-last:border-e @2xl:not-last:border-b-0",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className="grid size-9 shrink-0 place-items-center rounded-control bg-info-soft text-sm font-medium text-info [&>svg]:size-4.5"
                        >
                          {step.icon ?? index + 1}
                        </span>
                        <div className="min-w-0">
                          <span className="block text-xs font-medium text-muted-foreground wrap-anywhere">
                            {step.tool}
                          </span>
                          <span className="block text-sm font-semibold wrap-anywhere">
                            {step.action}
                          </span>
                          {step.description && (
                            <p className="mt-1 text-xs leading-relaxed text-muted-foreground wrap-anywhere">
                              {step.description}
                            </p>
                          )}
                        </div>
                        {useRow && index < recipe.steps.length - 1 && (
                          <span
                            aria-hidden="true"
                            className="absolute z-10 hidden size-6 place-items-center rounded-full border border-border bg-card text-muted-foreground @2xl:end-0 @2xl:top-5 @2xl:grid @2xl:translate-x-1/2 @2xl:rtl:-translate-x-1/2"
                          >
                            <HugeiconsIcon
                              icon={ArrowRight01Icon}
                              size={13}
                              className="rtl:rotate-180"
                            />
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
                {recipe.result && (
                  <p className="rounded-control bg-muted/60 px-3.5 py-2.5 text-sm leading-relaxed text-muted-foreground">
                    <span className="me-1.5 font-medium text-foreground">Result</span>
                    {recipe.result}
                  </p>
                )}
              </Tabs.Panel>
            );
          })}
        </Tabs.Root>
      ) : (
        <p className="border-t border-border px-5 py-6 text-sm text-muted-foreground @lg:px-8">
          No integration recipes are available.
        </p>
      )}
    </section>
  );
}
