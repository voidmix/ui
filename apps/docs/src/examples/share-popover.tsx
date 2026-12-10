import { useState } from "react";
import { SharePopover, type ShareCollaborator } from "@voidmix/ui/components/share-popover";

export default function Example() {
  const [collaborators, setCollaborators] = useState<ShareCollaborator[]>([
    { id: "1", name: "Jane Moore", email: "jane@voidmix.com", role: "owner" },
    { id: "2", name: "Alex Chen", email: "alex@voidmix.com", role: "editor" },
  ]);

  return (
    <div className="mx-auto flex w-full max-w-md items-center justify-between rounded-panel border border-border bg-card px-4 py-3">
      <div>
        <div className="text-xs font-semibold text-foreground">Q2 Architecture Spec</div>
        <div className="text-[11px] text-muted-foreground">
          {collaborators.length} people have access
        </div>
      </div>
      <SharePopover
        title="Share Q2 Architecture Spec"
        shareUrl="https://ui.voidmix.com/docs/theming"
        collaborators={collaborators}
        onInvite={(email, role) => {
          setCollaborators((prev) => [
            ...prev,
            { id: String(Date.now()), name: email.split("@")[0], email, role },
          ]);
        }}
        onRoleChange={(id, role) => {
          setCollaborators((prev) => prev.map((c) => (c.id === id ? { ...c, role } : c)));
        }}
      />
    </div>
  );
}
