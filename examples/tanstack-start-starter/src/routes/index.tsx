import { createFileRoute } from "@tanstack/react-router";
import { useTheme } from "@voidmix/themes/tanstack";
import {
  ApprovalCard,
  type ApprovalCardProps,
  type ApprovalStatus,
} from "@voidmix/ui/components/approval-card";
import { Badge } from "@voidmix/ui/components/badge";
import { Button } from "@voidmix/ui/components/button";
import { useState } from "react";

export const Route = createFileRoute("/")({
  loader: () =>
    [
      {
        id: "weekly-digest",
        title: "Share the weekly digest",
        description: "Atlas wants to post the sprint summary to the team channel.",
        risk: "low",
        details: [
          { label: "Channel", value: "#product-updates" },
          { label: "Attachment", value: "Sprint review.pdf" },
        ],
      },
      {
        id: "invite-reviewer",
        title: "Invite an external reviewer",
        description: "Scout wants to give a contractor access to the prototype.",
        risk: "medium",
        details: [
          { label: "Guest", value: "kai@example.com" },
          { label: "Access", value: "View only for 7 days" },
        ],
      },
    ] satisfies (ApprovalCardProps & { id: string })[],
  component: Inbox,
});

function Inbox() {
  const requests = Route.useLoaderData();
  const { theme, setTheme } = useTheme();
  const [decisions, setDecisions] = useState<Partial<Record<string, ApprovalStatus>>>({});
  const remaining = requests.filter(({ id }) => !decisions[id]).length;

  return (
    <main className="mx-auto max-w-2xl px-4 py-6 sm:px-8 sm:py-10">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
        <div className="flex items-center gap-2 font-semibold tracking-tight">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 fill-current">
            <path d="M1 4h6l5 10 5-10h6L12 23z" />
            <path d="M9 4h6l-3 6z" />
          </svg>
          Voidmix
        </div>
        <div role="group" aria-label="Appearance" className="flex gap-1">
          {(["system", "light", "dark"] as const).map((mode) => (
            <Button
              key={mode}
              size="sm"
              variant={theme === mode ? "secondary" : "ghost"}
              aria-pressed={theme === mode}
              onClick={() => setTheme(mode)}
              className="capitalize [@media(pointer:coarse)]:min-h-10"
            >
              {mode}
            </Button>
          ))}
        </div>
      </header>

      <div className="mt-9 mb-5 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Approval inbox</h1>
        <span role="status">
          <Badge dot tone={remaining ? "warning" : "success"}>
            {remaining ? `${remaining} pending` : "All reviewed"}
          </Badge>
        </span>
      </div>
      <div className="grid gap-4">
        {requests.map(({ id, ...request }) => {
          const decide = (status: ApprovalStatus) =>
            setDecisions((previous) => ({ ...previous, [id]: status }));
          return (
            <ApprovalCard
              key={id}
              {...request}
              status={decisions[id] ?? "pending"}
              allowAlways={false}
              onApprove={() => decide("approved")}
              onDeny={() => decide("denied")}
            />
          );
        })}
      </div>
      <footer className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Demo only. Reload to start over.</p>
        <Button
          variant="secondary"
          disabled={remaining === requests.length}
          onClick={() => setDecisions({})}
        >
          Reset demo
        </Button>
      </footer>
    </main>
  );
}
