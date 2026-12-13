import { useState } from "react";
import { PlanComparison } from "@voidmix/ui/blocks/plan-comparison";
import { SettingsPage } from "@voidmix/ui/settings";
import { useVoidmix } from "@voidmix/ui/ui/voidmix-provider";
export function Subscription() {
  const zh = useVoidmix().locale.startsWith("zh");
  const [choice, set] = useState("");
  return (
    <SettingsPage
      title={zh ? "订阅" : "Subscription"}
      description={zh ? "仅模拟方案切换，不会产生费用。" : "Preview plan changes without billing."}
    >
      <PlanComparison
        title={zh ? "选择方案" : "Choose a plan"}
        subtitle={zh ? "按团队规模选择。" : "Choose the right capacity for your team."}
        plans={["Personal", "Team"].map((name, i) => ({
          id: name,
          name,
          price: { monthly: i * 12, yearly: i * 120 },
          pick: i,
          limits: [],
          sync: zh ? "本地示例" : "Local demo",
          features: [{ label: zh ? "共享项目" : "Shared projects", included: !!i }],
          cta: zh ? "预览" : "Preview",
          onSelect: (period) => set(name + " · " + period),
        }))}
      />
      <p role="status">{choice}</p>
    </SettingsPage>
  );
}
