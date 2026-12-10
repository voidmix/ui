import { useState } from "react";
import {
  CollaborationStream,
  type StreamAgent,
  type StreamMessage,
} from "@voidmix/ui/components/collaboration-stream";
import { DemoGlyph } from "./demo-glyph";
const AGENTS: StreamAgent[] = [
  { id: "orchestrator", name: "Orchestrator", model: "Opus 5.5" },
  { id: "researcher", name: "Researcher", model: "Sonnet 5.5" },
  { id: "writer", name: "Writer", model: "Sonnet 5.5" },
];

const INITIAL_MESSAGES: StreamMessage[] = [
  {
    id: "m1",
    from: "you",
    to: "orchestrator",
    kind: "ask",
    text: "Launch the new pricing page by Friday – per-seat plans, keep a free tier.",
    at: "14:02",
  },
  {
    id: "m2",
    from: "orchestrator",
    to: "researcher",
    kind: "spawn",
    text: "Find out what Linear, Notion and Figma charge per seat, and what their free tiers allow.",
    at: "14:02",
  },
  {
    id: "m3",
    from: "orchestrator",
    to: "writer",
    kind: "spawn",
    text: "Draft the copy for Free, Pro and Team – short, one line per plan.",
    at: "14:02",
  },
  {
    id: "m4",
    from: "researcher",
    to: "orchestrator",
    kind: "reply",
    replyTo: "m2",
    text: "Linear $10, Notion $12, Figma $15 per seat. All three keep a free tier.",
    at: "14:04",
    attachments: [
      { label: "web_search ×6", kind: "tool", meta: "1.4s" },
      { label: "pricing-table.csv", kind: "table", meta: "14 rows" },
    ],
    details: {
      facts: [
        { label: "Median Pro seat", value: "$12 / month" },
        { label: "Annual discount", value: "20% across all 3 peers" },
      ],
    },
  },
  {
    id: "m5",
    from: "writer",
    to: "orchestrator",
    kind: "reply",
    replyTo: "m3",
    text: "Drafting Free, Pro ($10), and Team ($15) headline cards and FAQ copy...",
    at: "14:05",
    typing: true,
  },
];

const LOGOS = {
  Linear: <DemoGlyph name="Linear" />,
  Notion: <DemoGlyph name="Notion" />,
  Figma: <DemoGlyph name="Chrome" />,
};

export default function Example() {
  const [messages, setMessages] = useState<StreamMessage[]>(INITIAL_MESSAGES);

  const handleSend = (payload: { text: string; to: string[]; replyTo?: string }) => {
    const id = `m-${Date.now()}`;
    const time = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    setMessages((prev) => [
      ...prev.map((m) =>
        m.typing
          ? {
              ...m,
              typing: false,
              text: "Drafted all three plan cards and shared pricing-copy.md.",
            }
          : m,
      ),
      {
        id,
        from: "you",
        to: payload.to.length ? payload.to : "orchestrator",
        kind: "ask",
        text: payload.text,
        replyTo: payload.replyTo,
        at: time,
      },
    ]);
  };

  return (
    <div className="mx-auto w-full max-w-[600px]">
      <CollaborationStream
        title="Pricing launch"
        agents={AGENTS}
        messages={messages}
        logos={LOGOS}
        live
        maxHeight={460}
        onSend={handleSend}
      />
    </div>
  );
}
