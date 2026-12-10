import { useEffect, useState } from "react";
import {
  ParallelFindings,
  type Finding,
  type FindingAgent,
} from "@voidmix/ui/components/parallel-findings";
import { DemoGlyph } from "./demo-glyph";
const BASE_AGENTS: FindingAgent[] = [
  {
    id: "auditor",
    name: "Gauge analyst",
    model: "Claude Opus 5.5",
    avatar: <DemoGlyph name="Claude" />,
    step: "Comparing paired tide readings",
    done: 8,
    total: 24,
    status: "running",
  },
  {
    id: "fuzzer",
    name: "Route reviewer",
    model: "GPT-6 Sol",
    avatar: <DemoGlyph name="OpenAI" />,
    step: "Checking each approach path",
    done: 6,
    total: 18,
    status: "running",
  },
  {
    id: "prover",
    name: "Archive verifier",
    model: "Gemini 3.8 Pro",
    avatar: <DemoGlyph name="Gemini" />,
    step: "Validating the timestamp sequence",
    done: 4,
    total: 12,
    status: "running",
  },
  {
    id: "gas",
    name: "Bulletin editor",
    model: "Claude Sonnet 5.5",
    avatar: <DemoGlyph name="Claude" />,
    step: "Checking outgoing notices",
    done: 5,
    total: 10,
    status: "running",
  },
];

const SCRIPTED_STEPS: {
  agentId: string;
  step: string;
  finding?: Omit<Finding, "at">;
}[] = [
  {
    agentId: "fuzzer",
    step: "Checking step-free access",
    finding: {
      id: "f-3",
      agentId: "fuzzer",
      title: "The east ramp crosses the temporary boundary",
      severity: "warning",
      location: "Map revision 42 · east ramp",
    },
  },
  {
    agentId: "prover",
    step: "Comparing relay and archive clocks",
    finding: {
      id: "f-4",
      agentId: "prover",
      title: "The relay clock leads the archive by four minutes",
      severity: "critical",
      location: "Buoy T-09 · 04:30 UTC",
    },
  },
  {
    agentId: "gas",
    step: "Checking the closure notice against the gateway",
    finding: {
      id: "f-5",
      agentId: "gas",
      title: "Move detailed calibration notes to the field log",
      severity: "note",
      location: "Notice TG-044 · line 3",
    },
  },
  {
    agentId: "auditor",
    step: "Reviewing the previous calibration baseline",
    finding: {
      id: "f-6",
      agentId: "auditor",
      title: "The bracket replacement has no follow-up reading",
      severity: "warning",
      location: "Pier 4 calibration log",
    },
  },
];

export default function Example() {
  const [now, setNow] = useState(() => Date.now());
  const [agents, setAgents] = useState<FindingAgent[]>(BASE_AGENTS);
  const [findings, setFindings] = useState<Finding[]>(() => {
    const t = Date.now();
    return [
      {
        id: "f-1",
        agentId: "auditor",
        title: "Paired water levels differ by 19 cm",
        severity: "critical",
        location: "Pier 4 · 06:18 UTC",
        at: t - 3_000,
      },
      {
        id: "f-2",
        agentId: "gas",
        title: "The harbor desk requests an alternate route",
        severity: "note",
        location: "Morning shift briefing",
        at: t - 42_000,
      },
    ];
  });
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    let tick = 0;
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      tick += 1;
      setAgents((prev) =>
        prev.map((a, idx) => {
          if (a.done >= a.total) return { ...a, status: "done" };
          const bump = (tick + idx) % 2 === 0 ? 1 : 0;
          const nextDone = Math.min(a.total, a.done + bump);
          return {
            ...a,
            done: nextDone,
            status: nextDone >= a.total ? "done" : "running",
          };
        }),
      );
      if (tick % 3 === 0) {
        const script = SCRIPTED_STEPS[Math.floor(tick / 3 - 1)];
        if (script) {
          setAgents((prev) =>
            prev.map((a) => (a.id === script.agentId ? { ...a, step: script.step } : a)),
          );
          if (script.finding) {
            const nextFinding: Finding = { ...script.finding, at: t };
            setFindings((prev) =>
              prev.some((f) => f.id === nextFinding.id) ? prev : [nextFinding, ...prev],
            );
          }
        }
      }
    }, 1800);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="mx-auto w-full max-w-[540px]">
      <ParallelFindings
        title="Morning survey findings"
        agents={agents}
        findings={findings}
        now={now}
        onOpen={(f: Finding) => setSelected(`${f.title}${f.location ? ` (${f.location})` : ""}`)}
      />
      {selected && (
        <p className="mt-2.5 text-center text-xs text-muted-foreground">
          Opened finding: <span className="font-medium text-foreground">{selected}</span>
        </p>
      )}
    </div>
  );
}
