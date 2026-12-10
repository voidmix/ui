import { useState } from "react";
import {
  acceptSuggestion,
  AgentCursors,
  type AgentCursor,
  type CursorAgent,
  type DocBlock,
  type DocComment,
  type DocSuggestion,
} from "@voidmix/ui/components/agent-cursors";

const AGENTS: CursorAgent[] = [
  { id: "claude", name: "Claude", color: "var(--info)", cost: 0.14 },
  { id: "codex", name: "Codex", color: "var(--ui-pink)", cost: 0.09 },
  { id: "gemini", name: "Gemini", color: "var(--ui-teal)", cost: 0.05 },
];

const INITIAL_DOC_BLOCKS: DocBlock[] = [
  { id: "title", kind: "title", text: "Checkout v2 launch notes" },
  {
    id: "intro",
    kind: "paragraph",
    text: "The updated checkout pipeline validates empty carts before tax calculation and streams receipt status in real time.",
  },
  { id: "h-checks", kind: "heading", text: "Rollout guardrails" },
  {
    id: "item-1",
    kind: "item",
    text: "Reject zero-item payloads with HTTP 422 before calling the tax provider.",
  },
  {
    id: "item-2",
    kind: "item",
    text: "Keep idempotency keys scoped per workspace and payment intent.",
  },
  {
    id: "code-1",
    kind: "code",
    text: `if (cart.items.length === 0) {\n  return Response.json({ error: "empty_cart" }, { status: 422 });\n}`,
  },
];

const INITIAL_TABLE_BLOCKS: DocBlock[] = [
  { id: "tbl-title", kind: "title", text: "Rollout readiness" },
  {
    id: "tbl-1",
    kind: "table",
    addRow: true,
    rows: [
      [
        { id: "th-1", text: "Check" },
        { id: "th-2", text: "Owner" },
        { id: "th-3", text: "Status" },
      ],
      [
        { id: "r1-1", text: "Empty cart guard" },
        { id: "r1-2", text: "Claude" },
        { id: "r1-3", text: "Ready", tone: "green" },
      ],
      [
        { id: "r2-1", text: "Tax retry backoff" },
        { id: "r2-2", text: "Codex" },
        { id: "r2-3", text: "In review", tone: "blue" },
      ],
      [
        { id: "r3-1", text: "Staging DB snapshot" },
        { id: "r3-2", text: "Gemini" },
        { id: "r3-3", text: "Waiting", tone: "amber" },
      ],
    ],
  },
];

const INITIAL_SUGGESTIONS: DocSuggestion[] = [
  {
    id: "sug-1",
    agent: "codex",
    block: "intro",
    at: 52,
    remove: 15,
    insert: "tax estimation",
    note: "Matches the billing API terminology used in the SDK docs.",
  },
  {
    id: "sug-2",
    agent: "claude",
    block: "item-2",
    at: 64,
    insert: " (TTL 24h)",
    note: "Clarifies retry window for webhook consumers.",
  },
];

const INITIAL_COMMENTS: DocComment[] = [
  {
    id: "cm-1",
    agent: "gemini",
    block: "code-1",
    at: 32,
    text: "Double-checked the error code against the mobile client enum — matches `empty_cart`.",
  },
];

const DOC_CURSORS: Record<string, AgentCursor> = {
  claude: { block: "intro", at: 12, select: 17, doing: "Checking phrasing" },
  codex: { block: "item-1", at: 44, typing: true, doing: "Editing HTTP status" },
  gemini: { block: "code-1", at: 58, doing: "Verifying error code" },
};

const TABLE_CURSORS: Record<string, AgentCursor> = {
  claude: { block: "r1-1", at: 6, doing: "Confirming guard" },
  codex: { block: "r2-3", at: 2, doing: "Reviewing backoff" },
  gemini: { block: "tbl-1:add", at: 0, doing: "Adding smoke check" },
};

export default function Example() {
  const [tab, setTab] = useState("doc");
  const [docBlocks, setDocBlocks] = useState(INITIAL_DOC_BLOCKS);
  const [suggestions, setSuggestions] = useState(INITIAL_SUGGESTIONS);
  const [comments, setComments] = useState(INITIAL_COMMENTS);

  const handleAccept = (s: DocSuggestion) => {
    const next = acceptSuggestion(docBlocks, suggestions, s.id);
    setDocBlocks(next.blocks);
    setSuggestions(next.suggestions);
  };

  const handleReject = (s: DocSuggestion) => {
    setSuggestions((prev) => prev.filter((x) => x.id !== s.id));
  };

  const handleAcceptAll = () => {
    let blocks = docBlocks;
    let list = suggestions;
    for (const s of suggestions) {
      const next = acceptSuggestion(blocks, list, s.id);
      blocks = next.blocks;
      list = next.suggestions;
    }
    setDocBlocks(blocks);
    setSuggestions(list);
  };

  return (
    <AgentCursors
      title="checkout-v2-release.md"
      agents={AGENTS}
      tabs={[
        { id: "doc", label: "Document" },
        { id: "table", label: "Rollout table" },
      ]}
      tab={tab}
      onTabChange={setTab}
      blocks={tab === "doc" ? docBlocks : INITIAL_TABLE_BLOCKS}
      suggestions={tab === "doc" ? suggestions : []}
      comments={tab === "doc" ? comments : []}
      cursors={tab === "doc" ? DOC_CURSORS : TABLE_CURSORS}
      onAccept={handleAccept}
      onReject={handleReject}
      onAcceptAll={handleAcceptAll}
      onReply={(cm: DocComment, text: string) =>
        setComments((prev) =>
          prev.map((item) =>
            item.id === cm.id ? { ...item, text: `${item.text}\nYou: ${text}` } : item,
          ),
        )
      }
      onResolveComment={(cm: DocComment) =>
        setComments((prev) => prev.filter((item) => item.id !== cm.id))
      }
    />
  );
}
