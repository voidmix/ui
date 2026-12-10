import { useState } from "react";
import { PlanCards, type PlanTier } from "@voidmix/ui/components/plan-cards";

const PLANS: PlanTier[] = [
  {
    id: "starter",
    name: "Starter",
    description: "For solo builders prototyping agent workflows.",
    monthlyPrice: "$0",
    annualPrice: "$0",
    unit: "/ mo",
    current: true,
    features: ["Up to 3 workspaces", "Standard shadcn registry", "Community support"],
  },
  {
    id: "pro",
    name: "Pro",
    description: "For product teams shipping production AI apps.",
    monthlyPrice: "$29",
    annualPrice: "$24",
    unit: "/ seat",
    badge: "Popular",
    highlighted: true,
    features: [
      "Unlimited custom themes",
      "Hosted Remote MCP server",
      "Web + React Native tokens",
      "Audit logs & RBAC",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    description: "Dedicated governance, SSO, and SLA guarantees.",
    monthlyPrice: "$99",
    annualPrice: "$79",
    unit: "/ seat",
    ctaLabel: "Contact sales",
    features: ["SAML SSO & SCIM", "Custom data residency", "99.99% uptime SLA"],
  },
];

export default function Example() {
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <div className="mx-auto w-full max-w-[780px] space-y-3">
      <PlanCards
        plans={PLANS}
        onSelectPlan={(planId, interval) => setSelected(`Selected ${planId} (${interval} billing)`)}
      />
      {selected && (
        <p role="status" className="m-0 text-xs text-muted-foreground">
          {selected}
        </p>
      )}
    </div>
  );
}
