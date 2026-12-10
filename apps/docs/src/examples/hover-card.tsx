import { HoverCard } from "@voidmix/ui/components/hover-card";
import { useState } from "react";
const activity = [
  {
    name: "Scout",
    role: "Research agent",
    detail: "Finds billing issues and prepares a first patch.",
    event: "opened a pull request",
    status: "Running · 2 of 3 tasks",
    runs: "41 runs",
  },
  {
    name: "Maya Chen",
    role: "Product designer",
    detail: "Reviews checkout changes with the billing team.",
    event: "reviewed the new payment form",
    status: "Available",
    runs: "14 reviews",
  },
  {
    name: "Relay",
    role: "Release agent",
    detail: "Checks deployment logs and sends a short release summary.",
    event: "published a preview",
    status: "Idle",
    runs: "26 runs",
  },
];
export default function Example() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="mx-auto grid min-h-[310px] w-full max-w-[420px] content-start gap-3 text-[13px]">
      <h3 className="text-xs font-medium text-muted-foreground uppercase">Activity</h3>
      {activity.map((a) => (
        <div key={a.name} className="border-b border-border/70 pb-3 text-muted-foreground">
          <HoverCard
            width={260}
            open={open === a.name}
            onOpenChange={(next) =>
              setOpen((current) => (next ? a.name : current === a.name ? null : current))
            }
            content={
              <div className="grid gap-2 p-3 text-[13px]">
                <b>{a.name}</b>
                <span className="text-xs text-muted-foreground">{a.role}</span>
                <p>{a.detail}</p>
                <span className="text-xs">
                  {a.status} · {a.runs} this week
                </span>
              </div>
            }
          >
            <button
              type="button"
              className="font-medium text-foreground hover:underline"
              onClick={() => setOpen(open === a.name ? null : a.name)}
            >
              {a.name}
            </button>
          </HoverCard>{" "}
          {a.event}
        </div>
      ))}
    </div>
  );
}
