import { RewindBranches, type RewindBranch } from "@voidmix/ui/components/rewind-branches";
import { DemoGlyph } from "./demo-glyph";
const BRANCHES: RewindBranch[] = [
  {
    id: "attempt-1",
    name: "Attempt 1",
    tasks: [
      {
        id: "read",
        label: "Read schema",
        start: 0,
        end: 6,
        tokens: 18_000,
        tool: <DemoGlyph name="Database" />,
      },
      {
        id: "write",
        label: "Write migration",
        start: 6,
        end: 13,
        tokens: 13_000,
        tool: <DemoGlyph name="GitHub" />,
      },
      {
        id: "drop",
        label: "Drop legacy table",
        start: 13,
        end: 19,
        failed: true,
        tokens: 9_000,
        tool: <DemoGlyph name="Stripe" />,
      },
    ],
    checkpoints: [{ id: "written", at: 13, label: "Migration written" }],
    result: { ok: false, label: "12 tests fail" },
  },
  {
    id: "attempt-2",
    name: "Attempt 2",
    parent: "attempt-1",
    checkpoint: "written",
    tasks: [
      {
        id: "backfill",
        label: "Add dual-write backfill",
        start: 13,
        end: 21,
        tokens: 14_000,
        tool: <DemoGlyph name="Database" />,
      },
      {
        id: "smoke",
        label: "Run webhook smoke",
        start: 21,
        end: 26,
        failed: true,
        tokens: 8_000,
        tool: <DemoGlyph name="Terminal" />,
      },
    ],
    checkpoints: [{ id: "backfilled", at: 21, label: "Backfill ready" }],
    result: { ok: false, label: "Webhook 400" },
  },
  {
    id: "attempt-3",
    name: "Attempt 3",
    parent: "attempt-2",
    checkpoint: "backfilled",
    tasks: [
      {
        id: "map-ids",
        label: "Map legacy price IDs",
        start: 21,
        end: 27,
        tokens: 11_000,
        tool: <DemoGlyph name="Stripe" />,
      },
      {
        id: "test-all",
        label: "Verify all 142 tests",
        start: 27,
        end: 33,
        tokens: 10_000,
        tool: <DemoGlyph name="Terminal" />,
      },
    ],
    result: { ok: true, label: "All tests pass" },
  },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[680px]">
      <RewindBranches title="Migrate billing to Stripe v2" branches={BRANCHES} agentId="migrator" />
    </div>
  );
}
