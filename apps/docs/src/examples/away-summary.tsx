import { useState } from "react";
import { AwaySummary, type AwayItem } from "@voidmix/ui/components/away-summary";
const NOW = Date.now();
const SINCE = NOW - (2 * 60 + 14) * 60_000;

const INITIAL_ITEMS: AwayItem[] = [
  {
    id: "ingest",
    title: "Ingest pipeline",
    kind: "needs-you",
    detail: "Waiting on: Which queue – Kafka or SQS?",
    action: "Decide",
  },
  {
    id: "weekly",
    title: "Weekly report",
    kind: "needs-you",
    detail: "Waiting on: Send it to Dana or the whole team?",
    action: "Decide",
  },
  {
    id: "billing",
    title: "Billing sync",
    kind: "failed",
    detail: "Failed: rate limit on Stripe after 1,284 invoices",
    action: "Retry",
  },
  {
    id: "auth",
    title: "Auth refactor",
    kind: "done",
    detail: "Opened PR #482 · on staging",
    action: "Open",
  },
  {
    id: "usage",
    title: "Usage page",
    kind: "done",
    detail: "Shipped to Northwind",
    action: "Open",
  },
  {
    id: "docs",
    title: "SDK migration notes",
    kind: "done",
    detail: "Published v2.4 guide to Notion",
    action: "Open",
  },
  {
    id: "tests",
    title: "Checkout regression suite",
    kind: "done",
    detail: "All 142 specs green on CI",
    action: "Open",
  },
  {
    id: "digest",
    title: "Support triage digest",
    kind: "done",
    detail: "Grouped 31 tickets in #support",
    action: "Open",
  },
];

export default function Example() {
  const [items, setItems] = useState<AwayItem[]>(INITIAL_ITEMS);
  const [collapsed, setCollapsed] = useState(false);

  const handleAction = (id: string, item: AwayItem) => {
    if (item.kind === "needs-you" || item.kind === "failed") {
      setItems((prev) =>
        prev.map((x) =>
          x.id === id
            ? {
                ...x,
                kind: "done",
                detail:
                  item.kind === "failed"
                    ? "Retried and synced cleanly"
                    : "Decision recorded — resumed",
                action: "Open",
              }
            : x,
        ),
      );
      console.log(`${item.title} updated`);
    } else {
      console.log(`Opened ${item.title}`);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[520px]">
      <AwaySummary
        since={SINCE}
        now={NOW}
        items={items}
        limit={5}
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
        onAction={handleAction}
        onDismiss={() => setCollapsed(true)}
      />
    </div>
  );
}
