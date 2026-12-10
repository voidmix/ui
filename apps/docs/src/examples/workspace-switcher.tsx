import { useState } from "react";
import { WorkspaceSwitcher, type WorkspaceOption } from "@voidmix/ui/components/workspace-switcher";

const WORKSPACES: WorkspaceOption[] = [
  { id: "voidmix", name: "Voidmix Labs", plan: "Pro", role: "Owner", accent: "var(--chart-1)" },
  { id: "kipivo", name: "Kipivo Cloud", plan: "Team", role: "Admin", accent: "var(--chart-2)" },
  { id: "sandbox", name: "Agent Sandbox", plan: "Free", role: "Member", accent: "var(--chart-3)" },
  {
    id: "enterprise",
    name: "Acme Corp",
    plan: "Enterprise",
    role: "Guest",
    accent: "var(--chart-4)",
  },
];

export default function Example() {
  const [active, setActive] = useState("voidmix");
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col items-start gap-3">
      <WorkspaceSwitcher
        workspaces={WORKSPACES}
        value={active}
        onChange={(id) => {
          setActive(id);
          setNotice(`Switched workspace to ${id}`);
        }}
        onCreateWorkspace={() => setNotice("Create workspace flow triggered")}
      />
      {notice && (
        <p role="status" className="m-0 text-xs text-muted-foreground">
          {notice}
        </p>
      )}
    </div>
  );
}
