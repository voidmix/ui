import { useState } from "react";
import {
  ActiveAgentOverview,
  type FleetAction,
  type FleetAgent,
} from "@voidmix/ui/components/active-agent-overview";
import { DemoGlyph } from "./demo-glyph";
const NOW = Date.now();
const MIN = 60_000;

function createInitialFleet(): FleetAgent[] {
  return [
    {
      id: "launch-lead",
      name: "Field coordinator",
      model: "Opus 5.5",
      avatar: <DemoGlyph name="Claude" />,
      tools: [
        <DemoGlyph key="li" name="Linear" />,
        <DemoGlyph key="gh" name="GitHub" />,
        <DemoGlyph key="sl" name="Slack" />,
      ],
      task: "Prepare a revised approach route for Pier 4",
      status: "running",
      cost: 0.37,
      started: NOW - 14 * MIN - 1_000,
      children: [
        {
          id: "researcher",
          name: "Telemetry analyst",
          model: "Sonnet 5.5",
          avatar: <DemoGlyph name="Claude" />,
          tools: [<DemoGlyph key="ch" name="Chrome" />, <DemoGlyph key="no" name="Notion" />],
          task: "Compare five paired tide observations",
          status: "done",
          cost: 0.31,
          started: NOW - 13 * MIN,
          ended: NOW - 6 * MIN,
          steps: [
            {
              title: "Scrape 5 competitor pricing pages",
              status: "done",
              tool: <DemoGlyph name="Chrome" />,
              took: 92_000,
            },
            {
              title: "Normalize annual vs monthly seat tiers",
              status: "done",
              tool: <DemoGlyph name="Notion" />,
              took: 68_000,
            },
            {
              title: "Extract enterprise add-on limits",
              status: "done",
              tool: <DemoGlyph name="Notion" />,
              took: 110_000,
            },
            {
              title: "Write comparison matrix",
              status: "done",
              tool: <DemoGlyph name="Notion" />,
              took: 150_000,
            },
          ],
        },
        {
          id: "writer",
          name: "Bulletin editor",
          model: "Sonnet 5.5",
          avatar: <DemoGlyph name="Claude" />,
          tools: [<DemoGlyph key="no" name="Notion" />, <DemoGlyph key="sl" name="Slack" />],
          task: "Draft the closure notice for the morning shift",
          status: "waiting",
          ask: "Should the notice include the backup ramp if the inland gate becomes busy?",
          cost: 0.18,
          started: NOW - 12 * MIN - 1_000,
          steps: [
            {
              title: "Draft Starter, Pro, and Scale taglines",
              status: "done",
              tool: <DemoGlyph name="Notion" />,
              took: 84_000,
            },
            {
              title: "Confirm compliance placement with PM",
              status: "waiting",
              tool: <DemoGlyph name="Slack" />,
            },
          ],
        },
        {
          id: "coder",
          name: "Registry editor",
          model: "GPT-6 Sol",
          avatar: <DemoGlyph name="OpenAI" />,
          tools: [
            <DemoGlyph key="gh" name="GitHub" />,
            <DemoGlyph key="st" name="Stripe" />,
            <DemoGlyph key="vc" name="Vercel" />,
          ],
          task: "Stage the closure boundary in map revision 42",
          status: "running",
          cost: 0.77,
          started: NOW - 11 * MIN - 1_000,
          steps: [
            {
              title: "Implement responsive pricing grid",
              status: "done",
              tool: <DemoGlyph name="GitHub" />,
              took: 185_000,
            },
            {
              title: "Connect annual billing toggle",
              status: "done",
              tool: <DemoGlyph name="Stripe" />,
              took: 142_000,
            },
            {
              title: "Add seat calculator slider",
              status: "running",
              tool: <DemoGlyph name="GitHub" />,
            },
            {
              title: "Deploy staging preview",
              status: "queued",
              tool: <DemoGlyph name="Vercel" />,
            },
          ],
          children: [
            {
              id: "tester",
              name: "Route reviewer",
              model: "GPT-6 Mini",
              avatar: <DemoGlyph name="OpenAI" />,
              tools: [<DemoGlyph key="tm" name="Terminal" />, <DemoGlyph key="ch" name="Chrome" />],
              task: "Check the two step-free routes past the closure",
              status: "running",
              cost: 0.08,
              started: NOW - 3 * MIN - 1_000,
              steps: [
                {
                  title: "Verify Stripe coupon codes",
                  status: "done",
                  tool: <DemoGlyph name="Stripe" />,
                  took: 44_000,
                },
                {
                  title: "Run mobile viewport Playwright suite",
                  status: "running",
                  tool: <DemoGlyph name="Chrome" />,
                },
                {
                  title: "Check webhook idempotency",
                  status: "queued",
                  tool: <DemoGlyph name="Terminal" />,
                },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "support-lead",
      name: "Archive coordinator",
      model: "Sonnet 5.5",
      avatar: <DemoGlyph name="Claude" />,
      tools: [<DemoGlyph key="gm" name="Gmail" />, <DemoGlyph key="sl" name="Slack" />],
      task: "Reconcile the 48 observations from the last shift",
      status: "running",
      cost: 0.24,
      started: NOW - 26 * MIN - 1_000,
      children: [
        {
          id: "billing-triage",
          name: "Packet analyst",
          model: "Sonnet 5.5",
          avatar: <DemoGlyph name="Claude" />,
          tools: [<DemoGlyph key="st" name="Stripe" />],
          task: "Find timestamps for 14 incomplete packets",
          status: "running",
          cost: 0.21,
          started: NOW - 19 * MIN,
        },
        {
          id: "sso-helper",
          name: "Gauge verifier",
          model: "GPT-6 Mini",
          avatar: <DemoGlyph name="OpenAI" />,
          tools: [<DemoGlyph key="gm" name="Gmail" />],
          task: "Check the spare gauge calibration dates",
          status: "running",
          cost: 0.16,
          started: NOW - 15 * MIN,
        },
        {
          id: "bug-router",
          name: "Incident router",
          model: "Gemini 3.8 Pro",
          avatar: <DemoGlyph name="Gemini" />,
          tools: [<DemoGlyph key="li" name="Linear" />],
          task: "Route suspected equipment faults to field maintenance",
          status: "done",
          cost: 0.12,
          started: NOW - 24 * MIN,
          ended: NOW - 8 * MIN,
        },
        {
          id: "docs-linker",
          name: "Source linker",
          model: "Sonnet 5.5",
          avatar: <DemoGlyph name="Claude" />,
          tools: [<DemoGlyph key="no" name="Notion" />],
          task: "Attach field notes to each matched packet",
          status: "done",
          cost: 0.11,
          started: NOW - 22 * MIN,
          ended: NOW - 11 * MIN,
        },
      ],
    },
    {
      id: "release-manager",
      name: "Launch coordinator",
      model: "GPT-6 Sol",
      avatar: <DemoGlyph name="OpenAI" />,
      tools: [<DemoGlyph key="gh" name="GitHub" />, <DemoGlyph key="vc" name="Vercel" />],
      task: "Open the evening sampling window",
      status: "running",
      cost: 0.18,
      started: NOW - 38 * MIN - 1_000,
      children: [
        {
          id: "changelog",
          name: "Forecast analyst",
          model: "Sonnet 5.5",
          avatar: <DemoGlyph name="Claude" />,
          tools: [<DemoGlyph key="gh" name="GitHub" />],
          task: "Compare forecasts from the harbor and lighthouse",
          status: "done",
          cost: 0.14,
          started: NOW - 34 * MIN,
          ended: NOW - 20 * MIN,
        },
        {
          id: "signing",
          name: "Ramp verifier",
          model: "GPT-6 Mini",
          avatar: <DemoGlyph name="OpenAI" />,
          tools: [<DemoGlyph key="tm" name="Terminal" />],
          task: "Verify the inland ramp remains free of debris",
          status: "failed",
          error: "The ramp camera returned an earlier frame on all three checks.",
          cost: 0.15,
          started: NOW - 25 * MIN,
          ended: NOW - 18 * MIN,
        },
        {
          id: "rollout",
          name: "Harbor dispatcher",
          model: "GPT-6 Mini",
          avatar: <DemoGlyph name="OpenAI" />,
          tools: [<DemoGlyph key="vc" name="Vercel" />],
          task: "Hold the crew announcement until the ramp is verified",
          status: "queued",
          cost: 0.11,
        },
      ],
    },
    {
      id: "market-analyst",
      name: "Shift recorder",
      model: "Gemini 3.8 Pro",
      avatar: <DemoGlyph name="Gemini" />,
      tools: [<DemoGlyph key="se" name="Search" />, <DemoGlyph key="no" name="Notion" />],
      task: "Draft the weekly observation summary",
      status: "done",
      cost: 0.28,
      started: NOW - 42 * MIN,
      ended: NOW - 2 * MIN,
      children: [
        {
          id: "news-crawl",
          name: "Report collector",
          model: "Gemini 3.8 Pro",
          avatar: <DemoGlyph name="Gemini" />,
          tools: [<DemoGlyph key="se" name="Search" />],
          task: "Collect field logs and verified bulletins",
          status: "done",
          cost: 0.19,
          started: NOW - 40 * MIN,
          ended: NOW - 26 * MIN,
        },
        {
          id: "win-loss",
          name: "Observation reviewer",
          model: "Sonnet 5.5",
          avatar: <DemoGlyph name="Claude" />,
          tools: [<DemoGlyph key="hs" name="HubSpot" />],
          task: "Group 42 observations by station and condition",
          status: "done",
          cost: 0.21,
          started: NOW - 35 * MIN,
          ended: NOW - 14 * MIN,
        },
        {
          id: "brief-pub",
          name: "Briefing editor",
          model: "Sonnet 5.5",
          avatar: <DemoGlyph name="Claude" />,
          tools: [<DemoGlyph key="sl" name="Slack" />],
          task: "Post the verified summary to the harbor desk",
          status: "done",
          cost: 0.14,
          started: NOW - 12 * MIN,
          ended: NOW - 2 * MIN,
        },
      ],
    },
  ];
}

function updateAgentTree(
  list: FleetAgent[],
  targetId: string,
  updater: (agent: FleetAgent) => FleetAgent,
): FleetAgent[] {
  return list.map((agent) => {
    const next = agent.id === targetId ? updater(agent) : agent;
    if (!next.children?.length) return next;
    return {
      ...next,
      children: updateAgentTree(next.children, targetId, updater),
    };
  });
}

export default function Example() {
  const [agents, setAgents] = useState<FleetAgent[]>(createInitialFleet);

  const handleResolve = (agent: FleetAgent, action: FleetAction) => {
    setAgents((prev) =>
      updateAgentTree(prev, agent.id, (cur) => {
        if (action === "approve" || action === "retry") {
          return {
            ...cur,
            status: "running",
            ask: undefined,
            error: undefined,
            ended: undefined,
            steps: cur.steps?.map((s) => (s.status === "waiting" ? { ...s, status: "done" } : s)),
          };
        }
        return {
          ...cur,
          status: "stopped",
          ask: undefined,
          error: undefined,
          ended: Date.now(),
        };
      }),
    );
  };

  return (
    <div className="mx-auto w-full max-w-[740px]">
      <ActiveAgentOverview
        title="Observatory field teams"
        agents={agents}
        defaultOpen="launch-lead"
        onResolve={handleResolve}
      />
    </div>
  );
}
