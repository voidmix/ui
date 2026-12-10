import { useState } from "react";
import { AgentStarter } from "@voidmix/ui/components/agent-starter";

const AGENTS = [
  { id: "rune", name: "Rune", role: "Workspace triage", accent: "var(--chart-1)" },
  { id: "aether", name: "Aether", role: "Revenue analyst", accent: "var(--chart-2)" },
  { id: "syntax", name: "Syntax", role: "Code reviewer", accent: "var(--chart-3)" },
];

export default function Example() {
  const [lastAction, setLastAction] = useState<string | null>(null);

  return (
    <div className="mx-auto w-full max-w-[760px] space-y-3">
      <AgentStarter
        greeting="Good morning, Jane"
        subtitle="Where should we start today?"
        agents={AGENTS}
        actions={[
          {
            id: "overdue",
            label: "Chase overdue invoices",
            prompt: "List customers with overdue invoices and draft gentle follow-ups.",
          },
          {
            id: "contract",
            label: "Summarize contract",
            prompt: "Extract renewal terms and pricing caps from the Acme Enterprise MSA.",
          },
          {
            id: "triage",
            label: "Triage urgent tickets",
            prompt: "Group open P1 tickets by root cause and suggest next owners.",
          },
        ]}
        recentChats={[
          {
            id: "c1",
            title: "Generate Q2 pipeline forecast for enterprise renewals",
            updatedAt: "14m ago",
            agentId: "aether",
          },
          {
            id: "c2",
            title: "Audit webhook retry failures on checkout events",
            updatedAt: "2h ago",
            agentId: "syntax",
          },
          {
            id: "c3",
            title: "Prepare weekly ops review deck from solved tickets",
            updatedAt: "Yesterday",
            agentId: "rune",
          },
        ]}
        onSubmitPrompt={(prompt, agentId) => setLastAction(`Dispatched to ${agentId}: "${prompt}"`)}
        onSelectRecent={(chat) => setLastAction(`Resumed session: "${chat.title}"`)}
      />
      {lastAction && (
        <p role="status" className="m-0 text-center text-xs text-muted-foreground">
          {lastAction}
        </p>
      )}
    </div>
  );
}
