import { useEffect, useMemo, useState } from "react";
import { ExecutionFlameGraph, type FlameNode } from "@voidmix/ui/components/execution-flame-graph";
import { Button } from "@voidmix/ui/components/button";
const ClaudeIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M8 1.5v13M1.5 8h13M3.4 3.4l9.2 9.2M12.6 3.4l-9.2 9.2"
      stroke="#d97757"
      strokeWidth="1.65"
      strokeLinecap="round"
    />
  </svg>
);

const OpenAIIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="5.4" stroke="currentColor" strokeWidth="1.35" />
    <circle cx="8" cy="8" r="2.1" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

const TerminalIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M3 5l3.5 3L3 11M8 11h5"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const GitHubIcon = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M8 1.6a6.4 6.4 0 0 0-2.02 12.47c.32.06.44-.14.44-.31v-1.1c-1.79.39-2.16-.86-2.16-.86-.29-.74-.72-.94-.72-.94-.59-.4.04-.39.04-.39.65.05 1 .67 1 .67.58 1 1.52.71 1.89.54.06-.42.23-.71.41-.87-1.43-.16-2.93-.71-2.93-3.17 0-.7.25-1.28.66-1.73-.07-.16-.29-.81.06-1.69 0 0 .54-.17 1.77.66a6.1 6.1 0 0 1 3.22 0c1.23-.83 1.77-.66 1.77-.66.35.88.13 1.53.06 1.69.41.45.66 1.03.66 1.73 0 2.47-1.5 3.01-2.94 3.17.23.2.44.59.44 1.19v1.77c0 .17.12.37.44.31A6.4 6.4 0 0 0 8 1.6Z"
    />
  </svg>
);

const SearchToolIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="7.2" cy="7.2" r="4.2" stroke="currentColor" strokeWidth="1.5" />
    <path d="M10.5 10.5L13.5 13.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

// Totals: 2m 14s (134s) · 182.4K tokens · $3.12
const run: FlameNode = {
  id: "orchestrator",
  name: "Orchestrator",
  kind: "agent",
  model: "claude-opus-4.5",
  start: 0,
  end: 134_000,
  children: [
    {
      id: "o-init",
      name: "claude-opus-4.5",
      kind: "llm",
      icon: <ClaudeIcon />,
      start: 200,
      end: 3_800,
      tokens: 8_200,
      cost: 0.16,
      detail: "Decompose v2.4 release ticket into planning, research, coding, and docs",
      children: [
        {
          id: "o-init-tool",
          name: "github.get_issue",
          kind: "tool",
          tool: "GitHub",
          icon: <GitHubIcon />,
          start: 1_100,
          end: 2_300,
        },
      ],
    },
    {
      id: "planner",
      name: "Planner",
      kind: "agent",
      model: "claude-sonnet-4.5",
      start: 4_200,
      end: 20_600,
      children: [
        {
          id: "p-llm-1",
          name: "claude-sonnet-4.5",
          kind: "llm",
          icon: <ClaudeIcon />,
          start: 4_500,
          end: 10_600,
          tokens: 14_600,
          cost: 0.24,
          detail: "Map affected workspace packages and API routes",
          children: [
            {
              id: "p-t1",
              name: "repo.glob",
              kind: "tool",
              tool: "Search",
              icon: <SearchToolIcon />,
              start: 6_800,
              end: 8_100,
            },
            {
              id: "p-t2",
              name: "github.list_prs",
              kind: "tool",
              tool: "GitHub",
              icon: <GitHubIcon />,
              start: 8_500,
              end: 9_800,
            },
          ],
        },
        {
          id: "p-llm-2",
          name: "claude-sonnet-4.5",
          kind: "llm",
          icon: <ClaudeIcon />,
          start: 11_200,
          end: 20_200,
          tokens: 16_800,
          cost: 0.28,
          detail: "Produce step-by-step migration & test plan",
          children: [
            {
              id: "p-t3",
              name: "repo.read_file",
              kind: "tool",
              tool: "GitHub",
              icon: <GitHubIcon />,
              start: 17_200,
              end: 18_700,
            },
          ],
        },
      ],
    },
    {
      id: "researcher",
      name: "Researcher",
      kind: "agent",
      model: "claude-sonnet-4.5",
      start: 21_200,
      end: 52_200,
      children: [
        {
          id: "r-t0",
          name: "web.search",
          kind: "tool",
          tool: "Search",
          icon: <SearchToolIcon />,
          start: 21_800,
          end: 24_800,
        },
        {
          id: "r-llm-1",
          name: "claude-sonnet-4.5",
          kind: "llm",
          icon: <ClaudeIcon />,
          start: 25_400,
          end: 32_600,
          tokens: 15_400,
          cost: 0.25,
          detail: "Compare webhook idempotency headers across SDK versions",
          children: [
            {
              id: "r-t1",
              name: "web.fetch",
              kind: "tool",
              tool: "Search",
              icon: <SearchToolIcon />,
              start: 29_000,
              end: 30_200,
            },
            {
              id: "r-t2",
              name: "web.fetch",
              kind: "tool",
              tool: "Search",
              icon: <SearchToolIcon />,
              start: 30_600,
              end: 31_900,
            },
          ],
        },
        {
          id: "docs-sub",
          name: "Docs reader",
          kind: "agent",
          model: "claude-haiku-4.5",
          start: 33_200,
          end: 45_200,
          children: [
            {
              id: "d-t1",
              name: "docs.fetch",
              kind: "tool",
              tool: "Search",
              icon: <SearchToolIcon />,
              start: 33_800,
              end: 35_400,
            },
            {
              id: "d-llm-1",
              name: "claude-haiku-4.5",
              kind: "llm",
              icon: <ClaudeIcon />,
              start: 35_800,
              end: 41_400,
              tokens: 11_200,
              cost: 0.14,
              detail: "Extract Stripe retry window and error codes",
              children: [
                {
                  id: "d-t2",
                  name: "docs.grep",
                  kind: "tool",
                  tool: "Search",
                  icon: <SearchToolIcon />,
                  start: 37_200,
                  end: 38_400,
                },
                {
                  id: "d-t3",
                  name: "docs.grep",
                  kind: "tool",
                  tool: "Search",
                  icon: <SearchToolIcon />,
                  start: 38_800,
                  end: 40_000,
                },
              ],
            },
            {
              id: "d-sum",
              name: "summarize",
              kind: "agent",
              start: 42_000,
              end: 44_600,
              children: [
                {
                  id: "d-sum-llm",
                  name: "claude-haiku-4.5",
                  kind: "llm",
                  icon: <ClaudeIcon />,
                  start: 42_200,
                  end: 44_200,
                  tokens: 4_800,
                  cost: 0.06,
                  children: [
                    {
                      id: "d-sum-t",
                      name: "notes.save",
                      kind: "tool",
                      start: 42_700,
                      end: 43_800,
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          id: "r-t3",
          name: "repo.grep",
          kind: "tool",
          tool: "Search",
          icon: <SearchToolIcon />,
          start: 45_800,
          end: 47_600,
        },
        {
          id: "r-llm-2",
          name: "claude-sonnet-4.5",
          kind: "llm",
          icon: <ClaudeIcon />,
          start: 48_200,
          end: 51_800,
          tokens: 9_600,
          cost: 0.15,
          detail: "Hand off research brief to Coder",
        },
      ],
    },
    {
      id: "coder",
      name: "Coder",
      kind: "agent",
      model: "claude-opus-4.5",
      start: 52_600,
      end: 123_600,
      children: [
        {
          id: "c-llm-1",
          name: "claude-opus-4.5",
          kind: "llm",
          icon: <ClaudeIcon />,
          start: 53_200,
          end: 63_800,
          tokens: 24_200,
          cost: 0.48,
          detail: "Write idempotency key guard and migration across 9 files",
          children: [
            {
              id: "c-t1",
              name: "github.get_file",
              kind: "tool",
              tool: "GitHub",
              icon: <GitHubIcon />,
              start: 55_000,
              end: 56_600,
            },
            {
              id: "c-t2",
              name: "repo.edit_file",
              kind: "tool",
              tool: "GitHub",
              icon: <GitHubIcon />,
              start: 57_000,
              end: 58_600,
            },
            {
              id: "c-t3",
              name: "repo.edit_file",
              kind: "tool",
              tool: "GitHub",
              icon: <GitHubIcon />,
              start: 61_200,
              end: 62_800,
            },
          ],
        },
        {
          id: "c-t4",
          name: "shell.typecheck",
          kind: "tool",
          tool: "Terminal",
          icon: <TerminalIcon />,
          start: 64_600,
          end: 71_400,
        },
        {
          id: "test-runner",
          name: "Test Runner",
          kind: "agent",
          model: "gpt-5",
          start: 72_600,
          end: 112_600,
          children: [
            {
              id: "tr-fail",
              name: "shell.vitest",
              kind: "tool",
              tool: "Terminal",
              icon: <TerminalIcon />,
              status: "failed",
              error: "3 specs failed in billing-refunds.test.ts (duplicate intent race)",
              start: 73_200,
              end: 80_200,
            },
            {
              id: "fixer",
              name: "Fixer",
              kind: "agent",
              model: "claude-sonnet-4.5",
              start: 80_800,
              end: 106_400,
              children: [
                {
                  id: "repro",
                  name: "Repro",
                  kind: "agent",
                  model: "claude-haiku-4.5",
                  start: 81_200,
                  end: 95_400,
                  children: [
                    {
                      id: "repro-llm",
                      name: "claude-haiku-4.5",
                      kind: "llm",
                      icon: <ClaudeIcon />,
                      start: 81_400,
                      end: 84_800,
                      tokens: 7_400,
                      cost: 0.11,
                      children: [
                        {
                          id: "repro-t1",
                          name: "shell.run",
                          kind: "tool",
                          tool: "Terminal",
                          icon: <TerminalIcon />,
                          start: 82_000,
                          end: 84_200,
                        },
                      ],
                    },
                    {
                      id: "bisect",
                      name: "Bisect",
                      kind: "agent",
                      model: "gpt-5",
                      start: 85_400,
                      end: 95_000,
                      children: [
                        {
                          id: "bi-llm-1",
                          name: "gpt-5",
                          kind: "llm",
                          icon: <OpenAIIcon />,
                          start: 85_600,
                          end: 88_400,
                          tokens: 8_900,
                          cost: 0.17,
                          children: [
                            {
                              id: "bi-t1",
                              name: "git.bisect",
                              kind: "tool",
                              start: 86_200,
                              end: 88_000,
                            },
                          ],
                        },
                        {
                          id: "bi-sub",
                          name: "Diff check",
                          kind: "agent",
                          start: 89_000,
                          end: 94_800,
                          children: [
                            {
                              id: "bi-sub-llm",
                              name: "claude-haiku-4.5",
                              kind: "llm",
                              icon: <ClaudeIcon />,
                              start: 89_200,
                              end: 91_800,
                              tokens: 6_200,
                              cost: 0.09,
                              children: [
                                {
                                  id: "bi-sub-t1",
                                  name: "shell.run",
                                  kind: "tool",
                                  start: 89_600,
                                  end: 91_400,
                                },
                              ],
                            },
                            {
                              id: "bi-sub-llm2",
                              name: "claude-haiku-4.5",
                              kind: "llm",
                              icon: <ClaudeIcon />,
                              start: 92_200,
                              end: 94_600,
                              tokens: 5_800,
                              cost: 0.08,
                              children: [
                                {
                                  id: "bi-sub-t2",
                                  name: "repo.patch",
                                  kind: "tool",
                                  start: 92_600,
                                  end: 94_400,
                                },
                              ],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
                {
                  id: "fix-llm",
                  name: "claude-sonnet-4.5",
                  kind: "llm",
                  icon: <ClaudeIcon />,
                  start: 96_000,
                  end: 102_200,
                  tokens: 15_200,
                  cost: 0.28,
                  detail: "Wrap refund upsert in advisory transaction lock",
                  children: [
                    {
                      id: "fix-t1",
                      name: "repo.edit_file",
                      kind: "tool",
                      start: 96_800,
                      end: 98_200,
                    },
                    {
                      id: "fix-t2",
                      name: "shell.vitest",
                      kind: "tool",
                      start: 100_200,
                      end: 101_800,
                    },
                  ],
                },
                {
                  id: "fix-t3",
                  name: "shell.lint",
                  kind: "tool",
                  tool: "Terminal",
                  icon: <TerminalIcon />,
                  start: 102_800,
                  end: 106_000,
                },
              ],
            },
            {
              id: "tr-pass",
              name: "shell.vitest",
              kind: "tool",
              tool: "Terminal",
              icon: <TerminalIcon />,
              start: 107_200,
              end: 112_200,
            },
          ],
        },
        {
          id: "c-build",
          name: "shell.build",
          kind: "tool",
          tool: "Terminal",
          icon: <TerminalIcon />,
          start: 113_400,
          end: 117_800,
          children: [
            {
              id: "c-build-t1",
              name: "vite.bundle",
              kind: "tool",
              start: 113_800,
              end: 115_200,
            },
            {
              id: "c-build-t2",
              name: "tsc.check",
              kind: "tool",
              start: 115_600,
              end: 117_200,
            },
          ],
        },
        {
          id: "c-llm-2",
          name: "claude-sonnet-4.5",
          kind: "llm",
          icon: <ClaudeIcon />,
          start: 118_600,
          end: 123_200,
          tokens: 14_100,
          cost: 0.26,
          detail: "Verify diff summary & open draft PR",
          children: [
            {
              id: "c-pr",
              name: "github.create_pr",
              kind: "tool",
              tool: "GitHub",
              icon: <GitHubIcon />,
              start: 119_400,
              end: 121_400,
            },
          ],
        },
      ],
    },
    {
      id: "writer",
      name: "Writer",
      kind: "agent",
      model: "claude-haiku-4.5",
      start: 124_400,
      end: 133_600,
      children: [
        {
          id: "w-llm-1",
          name: "claude-haiku-4.5",
          kind: "llm",
          icon: <ClaudeIcon />,
          start: 124_800,
          end: 128_800,
          tokens: 12_200,
          cost: 0.21,
          detail: "Draft v2.4 changelog & rollout checklist",
          children: [
            {
              id: "w-t1",
              name: "github.diff",
              kind: "tool",
              start: 125_400,
              end: 127_400,
            },
          ],
        },
        {
          id: "w-t2",
          name: "docs.publish",
          kind: "tool",
          tool: "GitHub",
          icon: <GitHubIcon />,
          start: 129_400,
          end: 131_600,
          children: [
            {
              id: "w-llm-2",
              name: "claude-haiku-4.5",
              kind: "llm",
              icon: <ClaudeIcon />,
              start: 129_600,
              end: 131_400,
              tokens: 7_800,
              cost: 0.14,
            },
          ],
        },
        {
          id: "w-t3",
          name: "slack.notify",
          kind: "tool",
          start: 132_000,
          end: 133_400,
        },
      ],
    },
  ],
};

function sliceRun(node: FlameNode, atMs: number): FlameNode | null {
  if (node.start > atMs) return null;
  const finished = node.end !== undefined && node.end <= atMs;
  const kids = (node.children ?? [])
    .map((c) => sliceRun(c, atMs))
    .filter((c): c is FlameNode => c !== null);
  const ratio =
    node.end !== undefined && node.end > node.start
      ? Math.min(1, Math.max(0.05, (atMs - node.start) / (node.end - node.start)))
      : 1;
  return {
    ...node,
    end: finished ? node.end : undefined,
    status: finished ? node.status : "running",
    tokens: node.tokens !== undefined ? Math.round(node.tokens * ratio) : undefined,
    cost: node.cost !== undefined ? Number((node.cost * ratio).toFixed(3)) : undefined,
    children: kids.length ? kids : undefined,
  };
}

const TOTAL_MS = 134_000;

export default function Example() {
  const [replayKey, setReplayKey] = useState(0);
  const [liveAt, setLiveAt] = useState<number | null>(null);
  const phase = liveAt === null ? "idle" : liveAt >= TOTAL_MS ? "done" : "running";

  useEffect(() => {
    if (phase === "idle") return;
    if (phase === "done") {
      const doneTimer = window.setTimeout(() => setLiveAt(null), 500);
      return () => window.clearTimeout(doneTimer);
    }
    const id = window.setInterval(() => {
      setLiveAt((cur) => (cur === null ? null : Math.min(TOTAL_MS, cur + 1_600)));
    }, 80);
    return () => window.clearInterval(id);
  }, [phase]);

  const activeRoot = useMemo<FlameNode>(() => {
    if (liveAt === null) return run;
    return (
      sliceRun(run, liveAt) ?? { ...run, end: undefined, status: "running" as const, children: [] }
    );
  }, [liveAt]);

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setLiveAt(null);
            setReplayKey((k) => k + 1);
          }}
        >
          Replay top-down
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            if (liveAt !== null) {
              setLiveAt(null);
            } else {
              setReplayKey((k) => k + 1);
              setLiveAt(3_200);
            }
          }}
        >
          {liveAt !== null ? "Show complete" : "Play live run"}
        </Button>
      </div>
      <ExecutionFlameGraph
        key={replayKey}
        title="Ship v2.4"
        root={activeRoot}
        now={liveAt ?? undefined}
      />
    </div>
  );
}
