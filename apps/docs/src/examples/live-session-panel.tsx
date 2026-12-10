import { useState } from "react";
import { LiveSessionPanel, type SessionStep } from "@voidmix/ui/blocks/live-session-panel";
import type { StreamAgent, StreamMessage } from "@voidmix/ui/components/collaboration-stream";
import { DemoGlyph } from "./demo-glyph";
const AGENTS: StreamAgent[] = [
  { id: "planner", name: "Planner", model: "Claude Sonnet 4", avatar: <DemoGlyph name="Claude" /> },
  { id: "coder", name: "Coder", model: "Claude Opus 4", avatar: <DemoGlyph name="Claude" /> },
  {
    id: "tester",
    name: "Test Runner",
    model: "Gemini 2.5 Pro",
    avatar: <DemoGlyph name="Gemini" />,
  },
];

const INITIAL_MESSAGES: StreamMessage[] = [
  {
    id: "m1",
    from: "you",
    to: "planner",
    kind: "ask",
    at: "14:02",
    text: "Fix the zero-amount coupon crash in checkout and verify Stripe webhook replay.",
  },
  {
    id: "m2",
    from: "planner",
    to: "coder",
    kind: "handoff",
    at: "14:02",
    text: "Root cause isolated to `applyCouponDiscount` dividing by `subtotal` when a 100% coupon reduces the invoice to $0.",
    attachments: [
      { label: "apps/api/checkout.ts", kind: "file", meta: "L142" },
      { label: "Linear · ENG-482", kind: "tool" },
    ],
  },
  {
    id: "m3",
    from: "coder",
    to: "tester",
    kind: "share",
    at: "14:04",
    text: "Patched `apps/api/checkout.ts` with a zero-subtotal guard and added 3 unit tests. Running the Stripe webhook replay now.",
    attachments: [
      { label: "GitHub · PR #482", kind: "tool" },
      { label: "Stripe · test webhook", kind: "tool" },
    ],
  },
  {
    id: "m4",
    from: "tester",
    to: "you",
    kind: "reply",
    at: "14:05",
    text: "42/42 checkout tests green. Staging preview deployed on Vercel — ready for your merge check.",
    attachments: [{ label: "Vercel · preview", kind: "link" }],
  },
];

const STEPS: SessionStep[] = [
  { id: "s1", title: "Reproduce $0 coupon crash", status: "done", duration: 24, agent: "planner" },
  { id: "s2", title: "Guard zero-subtotal division", status: "done", duration: 68, agent: "coder" },
  { id: "s3", title: "Replay Stripe webhook fixtures", status: "active", agent: "tester" },
  { id: "s4", title: "Merge & tag v2.4.1", status: "pending", agent: "planner" },
];

const LOGOS = {
  GitHub: <DemoGlyph name="GitHub" />,
  Linear: <DemoGlyph name="Linear" />,
  Terminal: <DemoGlyph name="Terminal" />,
  Stripe: <DemoGlyph name="Stripe" />,
  Vercel: <DemoGlyph name="Vercel" />,
};

export default function Example() {
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [status, setStatus] = useState<"running" | "paused">("running");
  const [startedAt] = useState(() => Date.now() - 220_000);

  return (
    <LiveSessionPanel
      agents={AGENTS}
      messages={messages}
      task="Fix checkout zero-coupon crash"
      steps={STEPS}
      status={status}
      startedAt={startedAt}
      live={status === "running"}
      logos={LOGOS}
      context={{
        model: "Claude Opus 4",
        modelIcon: <DemoGlyph name="Claude" />,
        limit: 200_000,
        parts: [
          { id: "sys", label: "System & tools", tokens: 18_400 },
          { id: "repo", label: "Repository files", tokens: 52_600 },
          { id: "thread", label: "Conversation", tokens: 24_200 },
          { id: "traces", label: "Test output", tokens: 14_800 },
        ],
      }}
      onSend={({ text, to }) => {
        setMessages((prev) => [
          ...prev,
          {
            id: `u-${Date.now()}`,
            from: "you",
            to: to.length ? to : ["planner"],
            kind: "ask",
            at: "Now",
            text,
          },
        ]);
        console.log(`Steered session: "${text}"`);
      }}
      onPause={() => {
        setStatus("paused");
        console.log("Session paused");
      }}
      onResume={() => {
        setStatus("running");
        console.log("Session resumed");
      }}
    />
  );
}
