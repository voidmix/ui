import { Badge } from "@voidmix/ui/components/badge";
const ROWS = [
  {
    title: "Sync invoices to billing-api",
    sub: "Started 2 min ago",
    badge: (
      <Badge tone="info" live>
        Running
      </Badge>
    ),
  },
  {
    title: "Draft replies for 14 tickets",
    sub: "Waiting since 10:42",
    badge: (
      <Badge tone="warning" dot>
        Needs you
      </Badge>
    ),
  },
  {
    title: "Weekly usage report",
    sub: "Finished in 3m 12s",
    badge: <Badge tone="success">Done</Badge>,
  },
  {
    title: "Migrate webhooks to v2",
    sub: "Rate limited by GitHub",
    badge: <Badge tone="danger">Failed</Badge>,
  },
  {
    title: "Re-index the help center",
    sub: "Tomorrow at 06:00",
    badge: <Badge tone="neutral">Scheduled</Badge>,
  },
  {
    title: "Clean up stale branches",
    sub: "Paused by Mara",
    badge: <Badge tone="neutral">Paused</Badge>,
  },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[380px]">
      <div className="rounded-xl border border-border/70 bg-card p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5 font-medium tracking-wider uppercase">
            <span>Runs</span>
            <Badge tone="neutral" count={6} />
          </div>
          <div className="flex items-center gap-1.5">
            <span>Needs you</span>
            <Badge tone="warning" count={128} max={99} />
          </div>
        </div>
        <ul className="m-0 flex list-none flex-col divide-y divide-border/50 p-0">
          {ROWS.map((row) => (
            <li
              key={row.title}
              className="flex items-center justify-between gap-3 py-2.5 first:pt-1"
            >
              <div className="min-w-0">
                <div className="truncate text-[13px] font-medium text-foreground">{row.title}</div>
                <div className="truncate text-xs text-muted-foreground">{row.sub}</div>
              </div>
              {row.badge}
            </li>
          ))}
        </ul>
        <div className="mt-2 flex items-center gap-2 border-t border-border/50 pt-3 text-xs text-muted-foreground">
          <span>Triage agent</span>
          <Badge tone="purple">Beta</Badge>
        </div>
      </div>
    </div>
  );
}
