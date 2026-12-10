import {
  RunOperationsPanel,
  type MissionAgent,
  type MissionEvent,
} from "@voidmix/ui/blocks/run-operations-panel";
import { DemoGlyph } from "./demo-glyph";
const NOW = Date.now();
const SINCE = NOW - 45 * 60_000;

const AGENTS: MissionAgent[] = [
  {
    id: "launch-lead",
    name: "Field coordinator",
    model: "Opus 5.5",
    avatar: <DemoGlyph name="Claude" />,
    status: "running",
    task: "Close Pier 4 and publish a checked alternate route",
    cost: 2.15,
    started: NOW - 26 * 60_000,
    tools: [<DemoGlyph key="l" name="Linear" />, <DemoGlyph key="g" name="GitHub" />],
    children: [
      {
        id: "researcher",
        name: "Telemetry analyst",
        model: "Sonnet 5.5",
        avatar: <DemoGlyph name="Claude" />,
        status: "done",
        task: "Compare five pairs of tide readings",
        cost: 0.18,
        started: NOW - 26 * 60_000,
        ended: NOW - 11 * 60_000,
        tools: [<DemoGlyph key="c" name="Chrome" />, <DemoGlyph key="n" name="Notion" />],
      },
      {
        id: "writer",
        name: "Bulletin editor",
        model: "Sonnet 5.5",
        avatar: <DemoGlyph name="Claude" />,
        status: "running",
        task: "Draft a notice for the morning crew",
        cost: 0.21,
        started: NOW - 18 * 60_000,
        tools: [<DemoGlyph key="n" name="Notion" />],
      },
      {
        id: "release",
        name: "Duty lead",
        model: "GPT-5.3",
        avatar: <DemoGlyph name="OpenAI" />,
        status: "waiting",
        task: "Approve the alternate access route",
        ask: "Both routes passed inspection. Close the outer walkway until 13:00 UTC?",
        cost: 0.34,
        started: NOW - 14 * 60_000,
        tools: [<DemoGlyph key="g" name="GitHub" />],
      },
    ],
  },
  {
    id: "support-lead",
    name: "Archive coordinator",
    model: "Sonnet 5.5",
    avatar: <DemoGlyph name="Claude" />,
    status: "running",
    task: "Recover missing timestamps before publishing the tide series",
    cost: 1.02,
    started: NOW - 29 * 60_000,
    tools: [<DemoGlyph key="i" name="Intercom" />, <DemoGlyph key="s" name="Database" />],
    children: [
      {
        id: "billing-refund",
        name: "Restore observations from buoy T-09",
        model: "Sonnet 5.5",
        avatar: <DemoGlyph name="Database" />,
        status: "failed",
        task: "Restore observations from buoy T-09",
        error: "The relay returned measurements without timestamps",
        cost: 0.09,
        started: NOW - 12 * 60_000,
        tools: [<DemoGlyph key="s" name="Database" />],
      },
    ],
  },
  {
    id: "ops",
    name: "Harbor desk",
    model: "Gemini 3.8 Flash",
    avatar: <DemoGlyph name="Gemini" />,
    status: "waiting",
    task: "Reserve the evening launch window",
    ask: "Move the launch to 16:00 UTC to avoid the wind warning?",
    cost: 0.05,
    started: NOW - 11 * 60_000,
    tools: [<DemoGlyph key="k" name="Key" />, <DemoGlyph key="v" name="Vercel" />],
  },
];

const EVENTS: MissionEvent[] = [
  {
    id: "e1",
    agent: "researcher",
    at: SINCE + 6 * 60_000,
    kind: "done",
    title: "Verified the primary gauge discrepancy",
  },
  {
    id: "e2",
    agent: "support-lead",
    at: SINCE + 11 * 60_000,
    kind: "done",
    title: "Matched 14 archive packets against the field log",
  },
  {
    id: "e3",
    agent: "writer",
    at: SINCE + 24 * 60_000,
    kind: "done",
    title: "Drafted the closure bulletin",
  },
  {
    id: "e4",
    agent: "release",
    at: SINCE + 31 * 60_000,
    kind: "needs",
    title: "Approve the alternate access route",
  },
  {
    id: "e5",
    agent: "billing-refund",
    at: SINCE + 33 * 60_000,
    kind: "failed",
    title: "Restore observations from buoy T-09",
  },
  {
    id: "e6",
    agent: "ops",
    at: SINCE + 34 * 60_000,
    kind: "needs",
    title: "Reserve the evening launch window",
  },
  {
    id: "e7",
    agent: "launch-lead",
    at: SINCE + 38 * 60_000,
    kind: "done",
    title: "Checked the inland route on the station map",
  },
];

export default function Example() {
  return (
    <RunOperationsPanel
      title="Morning shift operations"
      agents={AGENTS}
      events={EVENTS}
      since={SINCE}
      now={NOW}
      onApprove={(a) => console.log(`Approved ${a.name}`)}
      onReject={(a) => console.log(`Rejected ${a.name}`)}
      onRetry={(a) => console.log(`Retried ${a.name}`)}
      onDismiss={(a) => console.log(`Dismissed ${a.name}`)}
    />
  );
}
