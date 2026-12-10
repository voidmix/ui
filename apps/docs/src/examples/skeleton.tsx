import { useState } from "react";
import { Avatar } from "@voidmix/ui/components/avatar";
import { Badge } from "@voidmix/ui/components/badge";
import { Loading, Skeleton } from "@voidmix/ui/components/skeleton";
const RUNS = [
  {
    name: "Sync invoices to billing-api",
    sub: "2 min ago · 14.2k tokens",
    tone: "success" as const,
    status: "Done",
  },
  {
    name: "Draft replies for 14 tickets",
    sub: "5 min ago · 8.4k tokens",
    tone: "warning" as const,
    status: "Needs you",
  },
  {
    name: "Weekly usage report",
    sub: "18 min ago · 31.1k tokens",
    tone: "info" as const,
    status: "Running",
  },
];

export default function Example() {
  const [loading, setLoading] = useState(true);

  return (
    <div className="mx-auto w-full max-w-[400px]">
      <div className="rounded-xl border border-border/70 bg-card p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-foreground">Recent runs</span>
          <div className="inline-flex rounded-md bg-muted/60 p-0.5 text-xs">
            {[
              { label: "Data", val: false },
              { label: "Loading", val: true },
            ].map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => setLoading(opt.val)}
                className={
                  loading === opt.val
                    ? "cursor-pointer rounded-[5px] bg-card px-2 py-0.5 font-medium text-foreground shadow-xs"
                    : "cursor-pointer rounded-[5px] px-2 py-0.5 text-muted-foreground hover:text-foreground"
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <Loading label="Loading recent runs" className="flex flex-col divide-y divide-border/50">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3 py-2.5">
                <Skeleton width={28} height={28} radius={8} />
                <div className="flex flex-1 flex-col gap-1.5">
                  <Skeleton width={i === 1 ? "68%" : "78%"} height={12} />
                  <Skeleton width="48%" height={10} />
                </div>
                <Skeleton width={54} height={20} radius={6} />
              </div>
            ))}
          </Loading>
        ) : (
          <ul className="m-0 flex list-none flex-col divide-y divide-border/50 p-0">
            {RUNS.map((r) => (
              <li key={r.name} className="flex items-center gap-3 py-2.5">
                <Avatar name={r.name} kind="agent" size={24} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-medium text-foreground">{r.name}</div>
                  <div className="truncate text-xs text-muted-foreground">{r.sub}</div>
                </div>
                <Badge tone={r.tone}>{r.status}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
