import {
  ScheduledRuns,
  type ScheduledAgent,
  type ScheduledTask,
} from "@voidmix/ui/components/scheduled-runs";
import { DemoGlyph } from "./demo-glyph";
const AGENTS: ScheduledAgent[] = [
  { name: "Claude Code", logo: <DemoGlyph name="Claude" /> },
  { name: "Codex", logo: <DemoGlyph name="OpenAI" /> },
  { name: "Gemini CLI", logo: <DemoGlyph name="Gemini" /> },
];

const TASKS: ScheduledTask[] = [
  {
    id: "react19",
    title: "Upgrade to React 19",
    agent: "Claude Code",
    detail: "Bump every workspace package",
    usage: 30,
    logo: <DemoGlyph name="GitHub" />,
    stats: [
      { icon: "files", value: 48 },
      { icon: "pr", value: 1 },
    ],
    at: { day: 0, session: 0 },
  },
  {
    id: "triage",
    title: "Triage 120 open issues",
    agent: "Codex",
    detail: "Label, size and group duplicates",
    usage: 25,
    logo: <DemoGlyph name="Linear" />,
    stats: [{ icon: "issues", value: 120 }],
    at: { day: 1, session: 0 },
  },
  {
    id: "v3",
    title: "Ship the v3.0 release",
    agent: "Claude Code",
    detail: "Changelog, tags and smoke checks",
    usage: 60,
    logo: <DemoGlyph name="GitHub" />,
    stats: [
      { icon: "files", value: 14 },
      { icon: "tests", value: 22 },
    ],
    at: { day: 2, session: 0 },
  },
  {
    id: "metrics",
    title: "Q4 metrics report",
    agent: "Claude Code",
    detail: "Signups, activation and retention",
    usage: 40,
    logo: <DemoGlyph name="Excel" />,
    stats: [
      { icon: "files", value: 6 },
      { icon: "messages", value: 3 },
    ],
    at: { day: 0, session: 1 },
  },
  {
    id: "help",
    title: "Rebuild help center search",
    agent: "Gemini CLI",
    detail: "Index 340 guides and FAQs",
    usage: 20,
    logo: <DemoGlyph name="Notion" />,
    stats: [
      { icon: "files", value: 340 },
      { icon: "links", value: 50 },
    ],
    at: { day: 1, session: 2 },
  },
  {
    id: "oauth",
    title: "Migrate auth to OAuth 2.1",
    agent: "Claude Code",
    detail: "Move every login flow to PKCE",
    usage: 140,
    logo: <DemoGlyph name="GitHub" />,
    stats: [
      { icon: "files", value: 63 },
      { icon: "tests", value: 210 },
    ],
  },
  {
    id: "api-ref",
    title: "Public API reference",
    agent: "Codex",
    detail: "Every endpoint with curl & TS examples",
    usage: 45,
    logo: <DemoGlyph name="Notion" />,
    stats: [
      { icon: "files", value: 38 },
      { icon: "links", value: 52 },
    ],
  },
  {
    id: "flaky",
    title: "Fix the flaky checkout suite",
    agent: "Claude Code",
    detail: "Find why 12 tests time out on Safari",
    usage: 35,
    logo: <DemoGlyph name="GitHub" />,
    stats: [
      { icon: "tests", value: 12 },
      { icon: "pr", value: 1 },
    ],
  },
  {
    id: "support",
    title: "Support themes for October",
    agent: "Gemini CLI",
    detail: "Cluster 480 tickets by root cause",
    usage: 25,
    logo: <DemoGlyph name="Slack" />,
    stats: [{ icon: "messages", value: 480 }],
  },
  {
    id: "billing",
    title: "Split billing into a service",
    agent: "Claude Code",
    detail: "Move invoices, usage and Stripe webhooks",
    usage: 90,
    logo: <DemoGlyph name="Linear" />,
    stats: [
      { icon: "files", value: 112 },
      { icon: "pr", value: 3 },
    ],
  },
  {
    id: "changelog",
    title: "November changelog",
    agent: "Gemini CLI",
    detail: "Everything merged since v2.4",
    usage: 20,
    logo: <DemoGlyph name="Notion" />,
    stats: [{ icon: "pr", value: 46 }],
  },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[760px]">
      <ScheduledRuns
        title="This week"
        note="5-hour sessions"
        days={[
          { name: "TUE", date: 27 },
          { name: "WED", date: 28 },
          { name: "THU", date: 29 },
        ]}
        sessions={["07:00", "12:00", "17:00"]}
        now={{ day: 0, session: 1 }}
        agents={AGENTS}
        tasks={TASKS}
        defaultMode="auto"
      />
    </div>
  );
}
