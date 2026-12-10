import {
  RunActivityTimeline,
  type MissionAgent,
  type MissionEvent,
} from "@voidmix/ui/blocks/run-activity-timeline";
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
    task: "Verify and publish the Pier 4 closure",
    cost: 1.92,
    started: SINCE + 2 * 60_000,
    tasks: [
      {
        id: "t1",
        title: "Read paired gauge values",
        status: "done",
        start: SINCE + 2 * 60_000,
        end: SINCE + 14 * 60_000,
        tools: [<DemoGlyph key="c" name="Chrome" />],
      },
      {
        id: "t2",
        title: "Draft the closure notice",
        status: "done",
        start: SINCE + 15 * 60_000,
        end: SINCE + 29 * 60_000,
        tools: [<DemoGlyph key="n" name="Notion" />],
      },
      {
        id: "t3",
        title: "Check alternate route",
        status: "running",
        start: SINCE + 30 * 60_000,
        tools: [<DemoGlyph key="v" name="Vercel" />],
      },
    ],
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
    started: SINCE + 18 * 60_000,
    tasks: [
      {
        id: "t4",
        title: "Check accessible routes",
        status: "done",
        start: SINCE + 18 * 60_000,
        end: SINCE + 30 * 60_000,
        tools: [<DemoGlyph key="t" name="Terminal" />],
      },
      {
        id: "t5",
        title: "Await duty sign-off",
        status: "waiting",
        start: SINCE + 31 * 60_000,
        tools: [<DemoGlyph key="g" name="GitHub" />],
      },
    ],
  },
  {
    id: "support",
    name: "Archive coordinator",
    model: "Sonnet 5.5",
    avatar: <DemoGlyph name="Claude" />,
    status: "failed",
    task: "Restore buoy T-09 intervals",
    error: "The relay returned measurements without timestamps",
    cost: 0.78,
    started: SINCE + 6 * 60_000,
    tasks: [
      {
        id: "t6",
        title: "Check 14 archive packets",
        status: "done",
        start: SINCE + 6 * 60_000,
        end: SINCE + 26 * 60_000,
        tools: [<DemoGlyph key="i" name="Intercom" />],
      },
      {
        id: "t7",
        title: "Read the buoy relay",
        status: "failed",
        start: SINCE + 28 * 60_000,
        end: SINCE + 34 * 60_000,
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
    cost: 0.08,
    started: SINCE + 32 * 60_000,
    tasks: [
      {
        id: "t8",
        title: "Check updated forecast",
        status: "done",
        start: SINCE + 32 * 60_000,
        end: SINCE + 36 * 60_000,
        tools: [<DemoGlyph key="k" name="Key" />],
      },
      {
        id: "t9",
        title: "Hold a later slot",
        status: "waiting",
        start: SINCE + 36 * 60_000,
        tools: [<DemoGlyph key="v" name="Vercel" />],
      },
    ],
  },
];

const EVENTS: MissionEvent[] = [
  {
    id: "e1",
    agent: "launch-lead",
    at: SINCE + 14 * 60_000,
    kind: "done",
    title: "Verified paired gauge discrepancy",
  },
  {
    id: "e2",
    agent: "support",
    at: SINCE + 26 * 60_000,
    kind: "done",
    title: "Matched 14 archive packets",
  },
  {
    id: "e3",
    agent: "release",
    at: SINCE + 31 * 60_000,
    kind: "needs",
    title: "Closure ready for sign-off",
  },
  {
    id: "e4",
    agent: "support",
    at: SINCE + 34 * 60_000,
    kind: "failed",
    title: "Missing relay timestamps",
  },
  {
    id: "e5",
    agent: "ops",
    at: SINCE + 36 * 60_000,
    kind: "needs",
    title: "Request later launch time",
  },
];

export default function Example() {
  return (
    <RunActivityTimeline
      title="Morning shift timeline"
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
