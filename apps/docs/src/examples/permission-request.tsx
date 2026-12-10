import { useState } from "react";
import {
  PermissionRequest,
  type PermissionDecision,
  type PermissionPreviewItem,
} from "@voidmix/ui/components/permission-request";
import { DemoGlyph } from "./demo-glyph";
const PREVIEW: PermissionPreviewItem[] = [
  {
    id: "p1",
    label: "src/checkout/cart.ts",
    meta: (
      <span className="font-mono text-[11px]">
        <span className="text-success">+12</span> <span className="text-destructive">-4</span>
      </span>
    ),
  },
  {
    id: "p2",
    label: "tests/checkout.spec.ts",
    meta: (
      <span className="font-mono text-[11px]">
        <span className="text-success">+31</span> <span className="text-destructive">-2</span>
      </span>
    ),
  },
  {
    id: "p3",
    label: "Deploys to production after the merge",
    icon: <DemoGlyph name="Vercel" />,
  },
];

export default function Example() {
  const [decision, setDecision] = useState<PermissionDecision | null>(null);

  return (
    <div className="mx-auto w-full max-w-[440px]">
      <PermissionRequest
        agent={{ name: "Coder", model: "GPT-6 Sol", avatar: <DemoGlyph name="OpenAI" /> }}
        action="push to main"
        target="acme/web"
        toolIcon={<DemoGlyph name="GitHub" />}
        risk="risky"
        reason="The fix for the flaky checkout test passed review and all 214 checks."
        previewTitle="What will happen"
        preview={PREVIEW}
        scopes={["once", "timed", "always"]}
        defaultScope="once"
        duration={60 * 60_000}
        decision={decision}
        onDecisionChange={setDecision}
      />
    </div>
  );
}
