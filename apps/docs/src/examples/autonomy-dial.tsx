import { useState } from "react";
import {
  AutonomyDial,
  type AgentAction,
  type AutonomyLevel,
} from "@voidmix/ui/components/autonomy-dial";
import { DemoGlyph } from "./demo-glyph";
const ACTIONS: AgentAction[] = [
  {
    id: "read-docs",
    label: "Read files and docs",
    risk: "safe",
    icon: <DemoGlyph name="Notion" />,
  },
  { id: "draft-mail", label: "Draft emails", risk: "safe", icon: <DemoGlyph name="Gmail" /> },
  {
    id: "update-crm",
    label: "Update CRM records",
    risk: "risky",
    icon: <DemoGlyph name="HubSpot" />,
  },
  { id: "send-mail", label: "Send emails", risk: "risky", icon: <DemoGlyph name="Gmail" /> },
  {
    id: "delete-files",
    label: "Delete files",
    risk: "destructive",
    icon: <DemoGlyph name="Folder" />,
  },
  {
    id: "spend-money",
    label: "Spend money",
    risk: "destructive",
    icon: <DemoGlyph name="Stripe" />,
  },
];

export default function Example() {
  const [level, setLevel] = useState<AutonomyLevel>(1);
  const [pinned, setPinned] = useState<string[]>(["spend-money"]);

  return (
    <div className="mx-auto w-full max-w-[400px]">
      <AutonomyDial
        title="Sales agent"
        subtitle="What it may do without asking you"
        actions={ACTIONS}
        level={level}
        onLevelChange={setLevel}
        pinned={pinned}
        onPinnedChange={setPinned}
      />
    </div>
  );
}
