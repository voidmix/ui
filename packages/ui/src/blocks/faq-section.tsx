"use client";

import { Accordion } from "@base-ui/react/accordion";
import { useMemo, useState } from "react";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";

export type FaqItem = {
  id: string;
  category: string;
  question: string;
  answer: string;
};

export type FaqSectionProps = {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  items?: FaqItem[];
  supportTitle?: string;
  supportDescription?: string;
  supportLabel?: string;
  onSupportClick?: () => void;
  className?: string;
};

const defaultItems: FaqItem[] = [
  {
    id: "shadcn-cli",
    category: "Installation",
    question: "Can I install individual components with the shadcn CLI?",
    answer:
      "Yes. Every component, block, illustration, motion primitive, and screen is published in the Voidmix shadcn registry. Files install cleanly under components/voidmix/ without overwriting your existing components/ui/ primitives or lib/utils.ts.",
  },
  {
    id: "base-ui",
    category: "Installation",
    question: "Does Voidmix UI depend on Radix UI?",
    answer:
      "No. All interactive primitives are built directly on @base-ui/react and Tailwind CSS v4 with zero Radix dependencies, keeping your bundle lean and consistent across React 19 apps.",
  },
  {
    id: "theming",
    category: "Theming",
    question: "Will adding Voidmix tokens override my existing shadcn theme?",
    answer:
      "No. The /r/theme.json style extension only registers Voidmix semantic status tokens (--info, --success, --warning, --destructive-soft), control sizing, shadows, and keyframes while inheriting your base --background, --primary, and --border palette.",
  },
  {
    id: "approvals",
    category: "Security",
    question: "How do human-in-the-loop approvals work in production?",
    answer:
      "Pair ApprovalCard, PermissionRequest, and GuardrailFunnel with your backend policy engine. High-risk tool invocations pause in a pending state until a reviewer approves, edits parameters, or denies the action with an audit reason.",
  },
  {
    id: "licensing",
    category: "Billing",
    question: "Can I use these components in commercial SaaS products?",
    answer:
      "Yes. Voidmix UI is open-source under the Apache 2.0 license—you can ship components, blocks, and adapted screens in commercial applications, internal consoles, and client deliverables.",
  },
];

export function FaqSection({
  eyebrow = "FAQ",
  title = "Frequently asked questions",
  subtitle = "Clear answers about installation, Base UI primitives, theming, and production usage.",
  items = defaultItems,
  supportTitle = "Still have questions?",
  supportDescription = "Reach out to our engineering team for architecture guidance or custom enterprise setups.",
  supportLabel = "Contact support",
  onSupportClick,
  className,
}: FaqSectionProps) {
  const categories = useMemo(() => {
    const unique = Array.from(new Set(items.map((item) => item.category)));
    return unique.length > 1 ? ["All", ...unique] : [];
  }, [items]);

  const [category, setCategory] = useState("All");
  const [contacted, setContacted] = useState(false);

  const visibleItems = useMemo(
    () => (category === "All" ? items : items.filter((item) => item.category === category)),
    [items, category],
  );

  return (
    <section
      data-slot="faq-section"
      className={cn("@container/faq mx-auto w-full max-w-[960px] text-foreground", className)}
    >
      <div className="grid grid-cols-1 gap-6 @min-[580px]/faq:grid-cols-[0.88fr_1.35fr] @min-[580px]/faq:items-start">
        <div className="space-y-5">
          <div className="space-y-2">
            {eyebrow && (
              <p className="font-mono text-[11px] font-medium tracking-wider uppercase text-muted-foreground">
                {eyebrow}
              </p>
            )}
            <h2 className="text-2xl font-semibold tracking-tight text-balance text-foreground">
              {title}
            </h2>
            {subtitle && <p className="text-sm leading-6 text-muted-foreground">{subtitle}</p>}
          </div>

          {categories.length > 0 && (
            <div
              role="group"
              aria-label="Filter questions by category"
              className="flex flex-wrap gap-1.5"
            >
              {categories.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setCategory(option)}
                  aria-pressed={category === option}
                  data-active={category === option || undefined}
                  className={cn(
                    "h-7 cursor-pointer rounded-full border border-border bg-card px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground data-[active]:border-foreground data-[active]:bg-foreground data-[active]:text-background",
                    focus,
                  )}
                >
                  {option}
                </button>
              ))}
            </div>
          )}

          <div className="rounded-panel border border-border bg-muted/30 p-4">
            <h3 className="text-sm font-semibold text-foreground">{supportTitle}</h3>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{supportDescription}</p>
            <button
              type="button"
              onClick={() => {
                setContacted(true);
                onSupportClick?.();
              }}
              className={cn(
                "mt-3 inline-flex h-8 cursor-pointer items-center rounded-control border border-border bg-card px-3 text-xs font-medium text-foreground shadow-xs transition-colors hover:bg-muted",
                focus,
              )}
            >
              {contacted ? "Message queued — we'll reply shortly" : supportLabel}
            </button>
          </div>
        </div>

        <Accordion.Root
          defaultValue={items[0] ? [items[0].id] : []}
          className="divide-y divide-border overflow-hidden rounded-panel border border-border bg-card"
        >
          {visibleItems.map((item) => (
            <Accordion.Item key={item.id} value={item.id} data-slot="faq-item" className="group">
              <Accordion.Header className="m-0">
                <Accordion.Trigger
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/35",
                    focus,
                  )}
                >
                  <span>{item.question}</span>
                  <span
                    aria-hidden="true"
                    className="inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-transform duration-200 group-data-[open]:rotate-45 group-data-[open]:text-foreground"
                  >
                    <svg viewBox="0 0 12 12" width="11" height="11" fill="none">
                      <path
                        d="M6 2.25v7.5M2.25 6h7.5"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel className="overflow-hidden text-xs leading-6 text-muted-foreground data-[closed]:animate-accordion-up data-[open]:animate-accordion-down">
                <div className="px-5 pt-0 pb-4">{item.answer}</div>
              </Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion.Root>
      </div>
    </section>
  );
}
