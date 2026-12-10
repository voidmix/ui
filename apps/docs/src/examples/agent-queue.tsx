import { useEffect, useState } from "react";
import {
  AgentQueue,
  type QueueJob,
  type QueueRateLimit,
  type QueueWorker,
} from "@voidmix/ui/components/agent-queue";
import { DemoGlyph } from "./demo-glyph";
const ALL_WORKERS: QueueWorker[] = [
  {
    id: "w-sonnet",
    name: "Sonnet 5.5",
    detail: "General reasoning",
    icon: <DemoGlyph name="Claude" />,
  },
  { id: "w-gpt", name: "GPT-6 Sol", detail: "Code & tools", icon: <DemoGlyph name="OpenAI" /> },
  {
    id: "w-gemini",
    name: "Gemini 3.8 Flash",
    detail: "Fast triage",
    icon: <DemoGlyph name="Gemini" />,
  },
  { id: "w-haiku", name: "Haiku 5", detail: "Classification", icon: <DemoGlyph name="Claude" /> },
  {
    id: "w-sonnet-2",
    name: "Sonnet 5.5 #2",
    detail: "Burst slot",
    icon: <DemoGlyph name="Claude" />,
  },
  { id: "w-gpt-2", name: "GPT-6 Mini", detail: "Burst slot", icon: <DemoGlyph name="OpenAI" /> },
];

const JOB_TEMPLATES: Array<{
  name: string;
  kind: QueueJob["kind"];
  priority?: QueueJob["priority"];
  icon?: string;
  detail: string;
  estimate: number;
}> = [
  {
    name: "Check the T-09 archive gap",
    kind: "llm",
    priority: "high",
    detail: "Recover three missing tide packets",
    estimate: 2400,
  },
  {
    name: "Send the morning crew brief",
    kind: "tool",
    icon: "Slack",
    detail: "dispatch.queue_message",
    estimate: 1800,
  },
  {
    name: "Classify 12 station updates",
    kind: "llm",
    icon: "Gmail",
    detail: "Separate calibration issues from routine observations",
    estimate: 2100,
  },
  {
    name: "Summarize Pier 4 discrepancy",
    kind: "llm",
    priority: "high",
    detail: "Compare primary and spare gauges",
    estimate: 2600,
  },
  {
    name: "Save route revision 42",
    kind: "tool",
    icon: "GitHub",
    detail: "station.save_revision",
    estimate: 1900,
  },
  {
    name: "Verify field access window",
    kind: "tool",
    icon: "Calendar",
    detail: "station.access_window",
    estimate: 2200,
  },
  {
    name: "Draft a wave warning bulletin",
    kind: "agent",
    icon: "Notion",
    detail: "Summarize forecasts from three stations",
    estimate: 3100,
  },
  {
    name: "Record the evening sampling window",
    kind: "tool",
    icon: "Linear",
    detail: "dispatch.reserve_window",
    estimate: 1700,
  },
];

function createInitialJobs(now: number): QueueJob[] {
  return [
    {
      id: "j-1",
      name: "Check the T-09 archive gap",
      kind: "llm",
      status: "running",
      priority: "high",
      enqueuedAt: now - 8_000,
      startedAt: now - 1_200,
      worker: "w-sonnet",
      progress: 0.62,
      estimate: 2600,
      detail: "Recover three missing tide packets",
    },
    {
      id: "j-2",
      name: "Send the morning crew brief",
      kind: "tool",
      status: "running",
      enqueuedAt: now - 6_500,
      startedAt: now - 900,
      worker: "w-gpt",
      progress: 0.48,
      estimate: 2200,
      icon: <DemoGlyph name="Slack" />,
      detail: "dispatch.queue_message",
    },
    {
      id: "j-3",
      name: "Classify 12 station updates",
      kind: "llm",
      status: "running",
      enqueuedAt: now - 5_000,
      startedAt: now - 600,
      worker: "w-haiku",
      progress: 0.34,
      estimate: 2400,
      icon: <DemoGlyph name="Gmail" />,
      detail: "Separate calibration issues from routine observations",
    },
    {
      id: "j-4",
      name: "Summarize Pier 4 discrepancy",
      kind: "llm",
      status: "queued",
      priority: "high",
      enqueuedAt: now - 3_200,
      estimate: 2500,
      detail: "Compare primary and spare gauges",
    },
    {
      id: "j-5",
      name: "Verify field access window",
      kind: "tool",
      status: "queued",
      enqueuedAt: now - 1_800,
      estimate: 2200,
      icon: <DemoGlyph name="Calendar" />,
      detail: "station.access_window",
    },
    {
      id: "j-6",
      name: "Save route revision 42",
      kind: "tool",
      status: "queued",
      enqueuedAt: now - 900,
      estimate: 1900,
      icon: <DemoGlyph name="GitHub" />,
      detail: "station.save_revision",
    },
  ];
}

export default function Example() {
  const [now, setNow] = useState(() => Date.now());
  const [paused, setPaused] = useState(false);
  const [concurrency, setConcurrency] = useState(4);
  const [jobs, setJobs] = useState<QueueJob[]>(() => createInitialJobs(Date.now()));
  const [totals, setTotals] = useState({ done: 136, failed: 3 });

  const workers = ALL_WORKERS.slice(0, concurrency);
  const rateLimits: QueueRateLimit[] = [
    { from: now - 76_000, until: now - 62_000, label: "Burst throttle" },
    { from: now - 34_000, until: now - 22_000, label: "TPM ceiling" },
  ];

  useEffect(() => {
    if (paused) return;
    let seq = 10;
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      const activeIds = ALL_WORKERS.slice(0, concurrency).map((w) => w.id);

      setJobs((prev) => {
        let doneDelta = 0;
        let failDelta = 0;
        const next: QueueJob[] = [];
        const busy = new Set<string>();

        for (const job of prev) {
          if (job.status === "running") {
            const p = (job.progress ?? 0.2) + 0.34;
            if (p >= 1) {
              const failed = seq % 19 === 0;
              if (failed) failDelta += 1;
              else doneDelta += 1;
              next.push({
                ...job,
                status: failed ? "failed" : "done",
                progress: 1,
                endedAt: t,
                error: failed ? "Upstream tool returned 429" : undefined,
              });
            } else {
              if (job.worker) busy.add(job.worker);
              next.push({ ...job, progress: Math.min(0.96, p) });
            }
          } else if (job.status === "done" || job.status === "failed") {
            if (t - (job.endedAt ?? t) < 12_000) next.push(job);
          } else {
            next.push(job);
          }
        }

        // Dispatch queued jobs into free workers
        for (let i = 0; i < next.length; i++) {
          const j = next[i];
          if (j.status !== "queued") continue;
          const free = activeIds.find((id) => !busy.has(id));
          if (!free) break;
          busy.add(free);
          next[i] = { ...j, status: "running", worker: free, startedAt: t, progress: 0.14 };
        }

        // Keep queue lightly populated
        const queuedCount = next.filter((j) => j.status === "queued").length;
        if (queuedCount < 3) {
          seq += 1;
          const tpl = JOB_TEMPLATES[seq % JOB_TEMPLATES.length];
          next.push({
            id: `j-${seq}`,
            name: tpl.name,
            kind: tpl.kind,
            priority: tpl.priority,
            status: "queued",
            enqueuedAt: t,
            estimate: tpl.estimate,
            detail: tpl.detail,
            icon: tpl.icon ? <DemoGlyph name={tpl.icon} /> : undefined,
          });
        }

        if (doneDelta || failDelta) {
          setTotals((tot) => ({ done: tot.done + doneDelta, failed: tot.failed + failDelta }));
        }
        return next;
      });
    }, 1400);
    return () => window.clearInterval(timer);
  }, [paused, concurrency]);

  const handlePromote = (job: QueueJob) => {
    setJobs((prev) =>
      prev.map((j) =>
        j.id === job.id ? { ...j, priority: "high", enqueuedAt: Date.now() - 60_000 } : j,
      ),
    );
  };

  const handleCancel = (job: QueueJob) => {
    setJobs((prev) => prev.filter((j) => j.id !== job.id));
  };

  return (
    <div className="mx-auto w-full max-w-[680px]">
      <AgentQueue
        title="Observatory job queue"
        name="morning-shift"
        jobs={jobs}
        workers={workers}
        now={now}
        rateLimits={rateLimits}
        paused={paused}
        onPausedChange={setPaused}
        onConcurrencyChange={setConcurrency}
        minConcurrency={1}
        maxConcurrency={6}
        totals={totals}
        onPromote={handlePromote}
        onCancel={handleCancel}
      />
    </div>
  );
}
