import { useState } from "react";
import { IntegrationPicker, type Integration } from "@voidmix/ui/components/integration-picker";
import { DemoGlyph } from "./demo-glyph";
const INITIAL_INTEGRATIONS: Integration[] = [
  {
    id: "linear",
    name: "Linear",
    domain: "linear.app",
    category: "Project management",
    description: "Turn requests from chat into issues and keep their status in sync both ways.",
    features: ["Create issues from any message", "Two-way status sync", "Link issues to customers"],
    icon: <DemoGlyph name="Linear" />,
    connected: true,
  },
  {
    id: "notion",
    name: "Notion",
    domain: "notion.so",
    category: "Docs & wiki",
    description: "Search team specs, launch briefs, and meeting notes directly inside agent runs.",
    features: [
      "Index workspace pages in real time",
      "Draft and update release briefs",
      "Respect page permissions",
    ],
    icon: <DemoGlyph name="Notion" />,
    connected: true,
  },
  {
    id: "stripe",
    name: "Stripe",
    domain: "stripe.com",
    category: "Payments",
    description:
      "Inspect invoices, subscriptions, and refund requests with strict approval guardrails.",
    features: [
      "Read customer billing history",
      "Draft refunds with approval gates",
      "Track MRR and churn",
    ],
    icon: <DemoGlyph name="Stripe" />,
    connected: true,
  },
  {
    id: "github",
    name: "GitHub",
    domain: "github.com",
    category: "Engineering",
    description:
      "Search repositories, open pull requests, and monitor CI runs from your agent fleet.",
    features: ["Branch and patch diffs", "PR review summaries", "CI failure triage"],
    icon: <DemoGlyph name="GitHub" />,
    connected: false,
  },
  {
    id: "hubspot",
    name: "HubSpot",
    domain: "hubspot.com",
    category: "CRM",
    description: "Enrich inbound leads, deduplicate contacts, and attach call summaries to deals.",
    features: ["Auto-enrich new signups", "Log meeting notes on deals", "Flag renewal risks"],
    icon: <DemoGlyph name="HubSpot" />,
    connected: false,
  },
  {
    id: "slack",
    name: "Slack",
    domain: "slack.com",
    category: "Messaging",
    description:
      "Post daily digests, triage support threads, and collect one-click human approvals.",
    features: [
      "Interactive approval messages",
      "Channel thread summaries",
      "Incident war-room alerts",
    ],
    icon: <DemoGlyph name="Slack" />,
    connected: false,
  },
  {
    id: "gmail",
    name: "Gmail",
    domain: "mail.google.com",
    category: "Email",
    description:
      "Draft replies in your tone and summarize long customer threads without auto-sending.",
    features: [
      "Context-aware reply drafts",
      "Thread action extraction",
      "PII redaction before send",
    ],
    icon: <DemoGlyph name="Gmail" />,
    connected: false,
  },
  {
    id: "vercel",
    name: "Vercel",
    domain: "vercel.com",
    category: "Hosting",
    description: "Trigger preview builds, inspect deployment logs, and roll back failed releases.",
    features: ["Preview URL notifications", "Build log diagnostics", "One-click rollback"],
    icon: <DemoGlyph name="Vercel" />,
    connected: false,
  },
];

export default function Example() {
  const [items, setItems] = useState<Integration[]>(INITIAL_INTEGRATIONS);

  return (
    <div className="mx-auto w-full max-w-[660px]">
      <IntegrationPicker
        appName="Voidmix"
        integrations={items}
        defaultSelected="linear"
        onToggle={(id: string, connected: boolean) => {
          setItems((prev) => prev.map((x) => (x.id === id ? { ...x, connected } : x)));
          console.log(`${id} ${connected ? "connected" : "disconnected"}`);
        }}
        onExplore={(id: string) => console.log(`Explore ${id} integration`)}
      />
    </div>
  );
}
