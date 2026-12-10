import { useState } from "react";
import {
  ExecutionSequence,
  type SeqMessage,
  type SeqParticipant,
} from "@voidmix/ui/components/execution-sequence";
import { Button } from "@voidmix/ui/components/button";
import { Switch } from "@voidmix/ui/components/switch";
import { DemoGlyph } from "./demo-glyph";
import { usePreviewSteps } from "./use-preview-steps";

const participants: SeqParticipant[] = [
  { id: "you", name: "You", kind: "person", description: "Reported an empty-cart checkout crash." },
  {
    id: "lead",
    name: "Lead",
    kind: "agent",
    description: "Coordinates the repair and reviews the preview.",
  },
  {
    id: "research",
    name: "Researcher",
    kind: "agent",
    description: "Looks for the crash site in the repository.",
  },
  {
    id: "coder",
    name: "Coder",
    kind: "agent",
    description: "Patches the cart and deploys a preview.",
  },
  { id: "github", name: "GitHub", kind: "tool", logo: <DemoGlyph name="GitHub" /> },
  { id: "vercel", name: "Vercel", kind: "tool", logo: <DemoGlyph name="Vercel" /> },
];

const messages: SeqMessage[] = [
  {
    id: "request",
    from: "you",
    to: "lead",
    label: "Fix the checkout crash",
    at: 0,
    detail: "Opening checkout with an empty cart throws an exception.",
  },
  { id: "plan", from: "lead", to: "lead", label: "Plan the patch and preview", at: 2000 },
  { id: "trace", from: "lead", to: "research", frame: "PAR", label: "Trace the crash", at: 3000 },
  { id: "branch", from: "lead", to: "coder", frame: "PAR", label: "Create a branch", at: 3000 },
  {
    id: "search",
    from: "research",
    to: "github",
    frame: "PAR",
    label: 'search_code("emptyCart")',
    at: 5000,
  },
  {
    id: "matches",
    from: "github",
    to: "research",
    kind: "reply",
    replyTo: "search",
    frame: "PAR",
    label: "3 matches",
    at: 6000,
  },
  {
    id: "ready",
    from: "coder",
    to: "lead",
    kind: "reply",
    replyTo: "branch",
    frame: "PAR",
    label: "fix/empty-cart ready",
    at: 8000,
  },
  {
    id: "cause",
    from: "research",
    to: "lead",
    kind: "reply",
    replyTo: "trace",
    frame: "PAR",
    label: "Null total in cart.ts:42",
    at: 11000,
    detail: "The total is null when there are no line items.",
  },
  { id: "patch", from: "lead", to: "coder", label: "Handle empty carts", at: 12000 },
  {
    id: "deploy",
    from: "coder",
    to: "vercel",
    frame: "RETRY",
    label: "deploy_preview()",
    at: 31000,
  },
  {
    id: "failure",
    from: "vercel",
    to: "coder",
    kind: "reply",
    replyTo: "deploy",
    status: "failed",
    frame: "RETRY",
    label: "Build failed",
    at: 49000,
    detail: "The build found an outdated cart fixture. Update the fixture and retry.",
  },
  {
    id: "retry",
    from: "coder",
    to: "vercel",
    frame: "RETRY",
    label: "deploy_preview()",
    at: 52000,
  },
  {
    id: "preview",
    from: "vercel",
    to: "coder",
    kind: "reply",
    replyTo: "retry",
    frame: "RETRY",
    label: "Preview ready",
    at: 68000,
  },
  {
    id: "pull",
    from: "coder",
    to: "lead",
    kind: "reply",
    replyTo: "patch",
    label: "Opened PR #482",
    at: 70000,
  },
  {
    id: "complete",
    from: "lead",
    to: "you",
    kind: "reply",
    replyTo: "request",
    label: "PR #482 is ready for review",
    at: 72000,
    detail: "The preview passes checkout tests for empty and populated carts.",
  },
];

export default function Example() {
  const [manual, setManual] = useState<number | null>(null);
  const [times, setTimes] = useState(true);
  const [selected, setSelected] = useState(false);
  const { ref, step } = usePreviewSteps(messages.length, 850, {
    repeatAfter: 4200,
    paused: manual !== null || selected,
  });
  const count = manual ?? step;
  const complete = count === messages.length;
  return (
    <div
      ref={ref}
      className="mx-auto grid w-full max-w-[760px] grid-cols-1 content-start gap-4 min-h-[640px]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Switch
          label="Timestamps"
          size="sm"
          checked={times}
          onChange={(e) => setTimes(e.target.checked)}
        />
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setManual(0);
              setSelected(false);
            }}
          >
            Reset
          </Button>
          <Button
            size="sm"
            variant="primary"
            disabled={complete}
            onClick={() => setManual(count + 1)}
          >
            {complete ? "Complete" : "Next step"}
          </Button>
        </div>
      </div>
      <ExecutionSequence
        title="Fix the checkout crash"
        participants={participants}
        messages={messages.slice(0, count)}
        running={!complete}
        times={times}
        onSelect={(message) => setSelected(!!message)}
      />
    </div>
  );
}
