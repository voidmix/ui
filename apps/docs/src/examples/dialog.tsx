import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { AlertDialog, Dialog } from "@voidmix/ui/components/dialog";
import { TextField } from "@voidmix/ui/components/text-field";

const initial = [
  {
    id: "notes",
    name: "Release notes writer",
    description: "Every Monday · posts to #eng-updates",
  },
  { id: "inbox", name: "Inbox triage", description: "Labels new messages and drafts replies" },
];
export default function Example() {
  const [agents, setAgents] = useState(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const editButtons = useRef(new Map<string, HTMLButtonElement>());
  const resetButton = useRef<HTMLButtonElement>(null);
  const focusAfterDelete = useRef<string | null | undefined>(undefined);

  useLayoutEffect(() => {
    const target = focusAfterDelete.current;
    if (target === undefined) return;
    focusAfterDelete.current = undefined;
    const button = target ? editButtons.current.get(target) : resetButton.current;
    button?.focus();
  }, [agents]);

  return (
    <div className="relative isolate mx-auto grid min-h-[320px] w-full max-w-[480px] content-start gap-2 rounded-xl bg-muted/40 p-3">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        Agents · {agents.length}
        {agents.length < initial.length && (
          <Button ref={resetButton} variant="ghost" size="sm" onClick={() => setAgents(initial)}>
            Reset
          </Button>
        )}
      </div>
      {agents.map((agent, index) => (
        <div
          key={agent.id}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-border/70 bg-card p-3"
        >
          <div className="min-w-0 flex-1 basis-36">
            <p className="truncate text-[13px] font-medium">{agent.name}</p>
            <p className="text-xs text-muted-foreground">{agent.description}</p>
          </div>
          <Dialog
            contained
            open={editing === agent.id}
            onOpenChange={(open) => {
              setEditing(open ? agent.id : null);
              if (open) setDraft(agent.name);
            }}
            trigger={
              <Button
                ref={(element) => {
                  if (element) editButtons.current.set(agent.id, element);
                  else editButtons.current.delete(agent.id);
                }}
                variant="secondary"
                size="sm"
              >
                Edit
              </Button>
            }
            title="Edit agent"
            description="Changes apply to its next run."
            footer={
              <>
                <Button variant="ghost" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button
                  disabled={!draft.trim()}
                  onClick={() => {
                    setAgents(
                      agents.map((a) => (a.id === agent.id ? { ...a, name: draft.trim() } : a)),
                    );
                    setEditing(null);
                  }}
                >
                  Save changes
                </Button>
              </>
            }
          >
            <TextField
              label="Agent name"
              value={draft}
              onChange={(e) => setDraft(e.currentTarget.value)}
              maxLength={40}
            />
          </Dialog>
          <AlertDialog
            contained
            title={`Delete ${agent.name}?`}
            description="This removes the agent from the preview."
            confirmLabel="Delete agent"
            danger
            trigger={
              <Button variant="ghost" size="sm" aria-label={`Delete ${agent.name}`}>
                Delete
              </Button>
            }
            onConfirm={() => {
              focusAfterDelete.current = (agents[index + 1] ?? agents[index - 1])?.id ?? null;
              setAgents((current) => current.filter((a) => a.id !== agent.id));
            }}
          />
        </div>
      ))}
    </div>
  );
}
