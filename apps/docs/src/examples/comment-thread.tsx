import { CommentThread, type ThreadMessage } from "@voidmix/ui/components/comment-thread";
const NOW = Date.now();

const MESSAGES: ThreadMessage[] = [
  {
    id: "m1",
    author: { name: "Maya Lin" },
    createdAt: NOW - 14 * 60_000,
    text: "@Atlas can you tighten the Q2 pricing copy and verify the Pro seat cap matches Stripe?",
  },
  {
    id: "m2",
    author: { name: "Atlas", assistant: true },
    createdAt: NOW - 12 * 60_000,
    text: "Updated the Pro tier summary to 10 seats ($29/seat/mo) and synced the renewal footnote with Stripe price_1Q2Pro.",
    status: "Edited 2 sections",
    details: [
      "Checked Stripe product catalog (price_1Q2Pro → $29/seat, 10 included)",
      "Replaced 'unlimited seats' with 'up to 10 seats' in paragraph 2",
      "Added annual discount footnote (save 20% billed yearly)",
    ],
  },
  {
    id: "m3",
    author: { name: "Jonas Weber" },
    createdAt: NOW - 4 * 60_000,
    text: "Looks much cleaner — ready to publish once legal signs off.",
  },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[400px]">
      <CommentThread
        title="Comment"
        messages={MESSAGES}
        currentUser={{ name: "Maya Lin" }}
        assistant={{ name: "Atlas", assistant: true }}
        onReply={async (text) => {
          console.log(`Replied: ${text}`);
          await new Promise((r) => setTimeout(r, 700));
          return {
            id: `reply-${Date.now()}`,
            author: { name: "Atlas", assistant: true },
            createdAt: Date.now(),
            text: "Got it — I queued that follow-up in the Q2 Pricing draft and pinged legal in #approvals.",
            status: "Logged follow-up",
            details: ["Updated section checklist", "Posted summary to #approvals"],
          };
        }}
      />
    </div>
  );
}
