import { ExecutionInspector, type RunSpan } from "@voidmix/ui/blocks/execution-inspector";
import { DemoGlyph } from "./demo-glyph";
const RUN: RunSpan = {
  id: "orchestrator",
  name: "Field coordinator",
  kind: "agent",
  status: "done",
  start: 0,
  end: 21_400,
  model: "claude-opus-4",
  task: "Recover missing observations for buoy T-09 and notify the harbor desk",
  icon: <DemoGlyph name="Claude" />,
  children: [
    {
      id: "plan",
      name: "claude-opus-4",
      kind: "llm",
      status: "done",
      start: 150,
      end: 2_800,
      model: "claude-opus-4",
      detail: "Plan recovery and cross-check",
      tokensIn: 5_200,
      tokensOut: 640,
      cost: 0.042,
      input:
        "Recover three 10-minute intervals missing from the relay. Do not interpolate readings.",
      output: "Compare the coastal archive with the calibration log in parallel.",
    },
    {
      id: "reviewer",
      name: "Archive reviewer",
      kind: "agent",
      status: "done",
      start: 2_900,
      end: 10_600,
      model: "claude-sonnet-4",
      task: "Confirm that restored readings belong to the target interval",
      icon: <DemoGlyph name="GitHub" />,
      children: [
        {
          id: "gh-pulls",
          name: "archive.read_station",
          kind: "tool",
          status: "done",
          start: 3_050,
          end: 4_300,
          tool: "archive.read_station",
          icon: <DemoGlyph name="GitHub" />,
          args: { station: "T-09", window: "04:00–05:00 UTC" },
          result: { recovered: 3, clock_offset_minutes: 4 },
        },
        {
          id: "diff-llm",
          name: "claude-sonnet-4",
          kind: "llm",
          status: "done",
          start: 4_450,
          end: 10_400,
          model: "claude-sonnet-4",
          detail: "Compare six primary and backup observations",
          tokensIn: 21_400,
          tokensOut: 1_620,
          cost: 0.088,
          output:
            "Three archived readings can fill the gap after correcting a four-minute relay offset.",
        },
      ],
    },
    {
      id: "tester",
      name: "Relay verifier",
      kind: "agent",
      status: "failed",
      start: 10_800,
      end: 19_200,
      model: "gemini-2.5-pro",
      task: "Read live relay and verify the restored series",
      icon: <DemoGlyph name="Terminal" />,
      children: [
        {
          id: "stripe-replay",
          name: "telemetry.read_buoy",
          kind: "tool",
          status: "failed",
          start: 11_000,
          end: 13_400,
          tool: "telemetry.read_buoy",
          icon: <DemoGlyph name="Database" />,
          args: { buoy: "T-09", include_timestamps: true },
          error: "Relay packet has a level reading without a timestamp",
        },
        {
          id: "run-tests",
          name: "archive.verify_window",
          kind: "tool",
          status: "done",
          start: 13_600,
          end: 19_000,
          tool: "archive.verify_window",
          icon: <DemoGlyph name="Terminal" />,
          args: { station: "T-09", checks: "sequence, time zone, plausible change" },
          result: { passed: 18, failed: 0, durationMs: 5400 },
        },
      ],
    },
    {
      id: "slack-summary",
      name: "slack.post_message",
      kind: "tool",
      status: "done",
      start: 19_500,
      end: 21_200,
      tool: "slack.post_message",
      icon: <DemoGlyph name="Slack" />,
      args: {
        channel: "#field-desk",
        text: "3 tide packets restored. Keep T-09 live relay flagged.",
      },
      result: { ok: true },
    },
  ],
};

export default function Example() {
  return (
    <ExecutionInspector
      run={RUN}
      now={21_400}
      startedAt={0}
      onSelectedChange={(id) => id && console.log(`Selected agent: ${id}`)}
      onCallChange={(id) => id && console.log(`Inspecting call: ${id}`)}
    />
  );
}
