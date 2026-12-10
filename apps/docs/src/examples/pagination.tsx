import { Pagination } from "@voidmix/ui/components/pagination";
import { ScrollArea } from "@voidmix/ui/components/scroll-area";
import { useState } from "react";

const tasks = [
  "Summarise support tickets",
  "Translate onboarding emails",
  "Tag new tickets",
  "Prepare release notes",
  "Review the weekly report",
];
const total = 1284;
export default function Example() {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(25);
  const start = (page - 1) * size;
  return (
    <div className="mx-auto grid w-full max-w-[660px] gap-3 text-[13px]">
      <h3 className="font-medium">
        Runs <span className="text-muted-foreground">1,284</span>
      </h3>
      <ScrollArea key={start} maxHeight={222} fade aria-label="Run history">
        <ol className="divide-y divide-border/60">
          {Array.from({ length: Math.min(size, total - start) }, (_, idx) => {
            const i = start + idx;
            return (
              <li key={i} className="flex items-center gap-3 py-2.5 pe-2">
                <span className="font-mono text-xs text-muted-foreground">#{4821 - i}</span>
                <span className="min-w-0 flex-1 truncate">{tasks[i % tasks.length]}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {18 + ((i * 37) % 98)}s
                </span>
              </li>
            );
          })}
        </ol>
      </ScrollArea>
      <Pagination
        page={page}
        onPageChange={setPage}
        pageSize={size}
        pageSizes={[25, 50, 100]}
        total={total}
        onPageSizeChange={setSize}
      />
    </div>
  );
}
