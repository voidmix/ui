"use client";

import Tick01Icon from "@hugeicons/core-free-icons/Tick01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ComponentPropsWithoutRef } from "react";
import { useControllableState } from "../hooks";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";
import { Badge } from "./badge";
import { Button } from "./button";

export type BillingInterval = "monthly" | "annual";

export interface PlanTier {
  id: string;
  name: string;
  description: string;
  monthlyPrice: string;
  annualPrice?: string;
  unit?: string;
  badge?: string;
  highlighted?: boolean;
  current?: boolean;
  ctaLabel?: string;
  features: string[];
}

export interface PlanCardsProps extends Omit<ComponentPropsWithoutRef<"section">, "onSelect"> {
  plans: PlanTier[];
  interval?: BillingInterval;
  defaultInterval?: BillingInterval;
  onIntervalChange?: (interval: BillingInterval) => void;
  annualDiscountLabel?: string;
  showBillingToggle?: boolean;
  onSelectPlan?: (planId: string, interval: BillingInterval) => void;
}

export function PlanCards({
  plans,
  interval: controlledInterval,
  defaultInterval = "annual",
  onIntervalChange,
  annualDiscountLabel = "Save 20%",
  showBillingToggle = true,
  onSelectPlan,
  className,
  ...props
}: PlanCardsProps) {
  const [interval, setBillingInterval] = useControllableState<BillingInterval>({
    value: controlledInterval,
    defaultValue: defaultInterval,
    onChange: onIntervalChange,
  });

  return (
    <section data-slot="plan-cards" className={cn("space-y-4", className)} {...props}>
      {showBillingToggle && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Billing interval"
            className="inline-flex items-center rounded-control border border-border bg-muted/60 p-0.5"
          >
            {(
              [
                ["monthly", "Monthly"],
                ["annual", "Annual"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={interval === key}
                onClick={() => setBillingInterval(key)}
                className={cn(
                  "cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs",
                  focus,
                )}
              >
                {label}
              </button>
            ))}
          </div>
          {annualDiscountLabel && interval === "annual" && (
            <Badge tone="success">{annualDiscountLabel}</Badge>
          )}
        </div>
      )}

      <div className={cn("grid gap-4", plans.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3")}>
        {plans.map((plan) => {
          const price =
            interval === "annual" && plan.annualPrice ? plan.annualPrice : plan.monthlyPrice;
          return (
            <div
              key={plan.id}
              data-highlighted={plan.highlighted || undefined}
              className={cn(
                "flex flex-col justify-between gap-5 rounded-panel border bg-card p-5 text-card-foreground shadow-xs",
                plan.highlighted ? "border-primary shadow-card" : "border-border",
              )}
            >
              <div className="space-y-4">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="m-0 text-sm font-semibold text-foreground">{plan.name}</h3>
                    {plan.badge && (
                      <Badge tone={plan.highlighted ? "info" : "neutral"}>{plan.badge}</Badge>
                    )}
                  </div>
                  <p className="m-0 text-xs text-muted-foreground">{plan.description}</p>
                </div>

                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                    {price}
                  </span>
                  {plan.unit && <span className="text-xs text-muted-foreground">{plan.unit}</span>}
                </div>

                <ul className="m-0 grid list-none gap-2 border-t border-border p-0 pt-4 text-xs text-muted-foreground">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <HugeiconsIcon
                        icon={Tick01Icon}
                        size={14}
                        className="mt-0.5 shrink-0 text-success"
                        aria-hidden="true"
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Button
                type="button"
                variant={plan.current ? "secondary" : plan.highlighted ? "primary" : "secondary"}
                disabled={plan.current}
                className="w-full"
                onClick={() => onSelectPlan?.(plan.id, interval)}
              >
                {plan.current ? "Current plan" : (plan.ctaLabel ?? `Choose ${plan.name}`)}
              </Button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
