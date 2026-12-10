import { useEffect, useState } from "react";
import { ParallelWorkGrid, type FanoutTask } from "@voidmix/ui/components/parallel-work-grid";
const COMPANIES = [
  "Northwind",
  "Tailspin",
  "Linear",
  "Acme",
  "Meridian",
  "Helios",
  "Cinder",
  "Vantage",
  "Kestrel",
  "Mosaic",
  "Harbor",
  "Strata",
  "Beacon",
  "Alder",
  "Summit",
  "Loomis",
];

function buildInitialTasks(now: number): FanoutTask[] {
  return Array.from({ length: 240 }, (_, i) => {
    const company = `${COMPANIES[i % COMPANIES.length]} #${i + 1}`;
    if (i < 138) {
      const failed = i === 41 || i === 93 || i === 127;
      return {
        id: `lead-${i + 1}`,
        label: company,
        status: failed ? "failed" : "done",
        worker: `worker-${(i % 16) + 1}`,
        start: now - (140 - i) * 180,
        end: now - (138 - i) * 180,
        cost: 0.0014,
        attempts: failed ? 3 : i % 17 === 0 ? 2 : 1,
        result: failed ? undefined : "Enriched domain, headcount & LinkedIn",
        error: failed ? "HTTP 429 rate limited by Clearbit" : undefined,
      };
    }
    if (i < 154) {
      return {
        id: `lead-${i + 1}`,
        label: company,
        status: i === 144 || i === 151 ? "retrying" : "running",
        worker: `worker-${(i % 16) + 1}`,
        start: now - 900,
        cost: 0.0006,
        attempts: i === 144 || i === 151 ? 2 : 1,
      };
    }
    return {
      id: `lead-${i + 1}`,
      label: company,
      status: "queued",
    };
  });
}

export default function Example() {
  const [now, setNow] = useState(() => Date.now());
  const [tasks, setTasks] = useState<FanoutTask[]>(() => buildInitialTasks(Date.now()));

  useEffect(() => {
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      setTasks((prev) => {
        let finished = 0;
        let started = 0;
        const next = prev.map((task) => {
          if ((task.status === "running" || task.status === "retrying") && finished < 4) {
            finished += 1;
            return {
              ...task,
              status: "done" as const,
              end: t,
              cost: 0.0014,
              result: "Enriched domain, headcount & LinkedIn",
            };
          }
          if (task.status === "queued" && started < 4) {
            started += 1;
            return {
              ...task,
              status: "running" as const,
              start: t,
              worker: `worker-${started}`,
              cost: 0.0006,
            };
          }
          return task;
        });
        if (
          !next.some(
            (x) => x.status === "queued" || x.status === "running" || x.status === "retrying",
          )
        ) {
          return buildInitialTasks(t);
        }
        return next;
      });
    }, 900);
    return () => window.clearInterval(timer);
  }, []);

  const handleRetry = (ids: string[]) => {
    const t = Date.now();
    setTasks((prev) =>
      prev.map((task) =>
        ids.includes(task.id)
          ? {
              ...task,
              status: "retrying",
              error: undefined,
              start: t,
              end: undefined,
              attempts: (task.attempts ?? 1) + 1,
            }
          : task,
      ),
    );
  };

  return (
    <div className="mx-auto w-full max-w-[700px]">
      <ParallelWorkGrid
        title="Fan-out"
        job="Enrich 240 leads"
        workers={16}
        tasks={tasks}
        now={now}
        onRetry={handleRetry}
      />
    </div>
  );
}
