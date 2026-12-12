import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { RunRecap } from "../src/components/run-recap";
import { VoidmixProvider, useVoidmix } from "../src/ui/voidmix-provider";
import { decisionStatus, requestRevision } from "../src/lib/agent-run";
import { measure, timelineDensity } from "../src/internal/network-timing";
test("same agent can issue distinct decisions", () => {
  const a = { id: "a", status: "waiting" as const, requestId: "1" };
  expect(requestRevision(a)).not.toBe(requestRevision({ ...a, requestId: "2" }));
  expect(decisionStatus.retry).toBe("running");
});
test("SSR formatting respects inherited locale, message overrides and timezone", () => {
  function Probe() {
    const ui = useVoidmix();
    return (
      <>
        {ui.messages.approve}/{ui.messages.retry}/{ui.formatDate(0, { year: "numeric" })}/
        {ui.formatNumber(1234)}
      </>
    );
  }
  const html = renderToStaticMarkup(
    <VoidmixProvider locale="zh-CN" timeZone="America/Los_Angeles">
      <VoidmixProvider messages={{ approve: "允许" }}>
        <Probe />
      </VoidmixProvider>
    </VoidmixProvider>,
  );
  expect(html).toBe("允许/重试/1969年/1,234");
});
test("queued and waiting phases never overrun duration", () => {
  const row = measure(
    {
      id: "1",
      agent: "a",
      name: "check",
      kind: "llm",
      start: 1,
      end: 7,
      phases: { queued: 4, waiting: 9 },
      status: "done",
    },
    0,
    7,
  );
  expect([row.q, row.w, row.rest]).toEqual([4, 2, 0]);
});
test("dense timelines count overlap, failed calls and zero-length events", () => {
  const input = {
    id: "a",
    agent: "x",
    name: "read",
    start: 0,
    end: 20,
    kind: "tool",
    status: "done",
  } as const;
  const density = timelineDensity(
    [measure(input, 0, 20), measure({ ...input, status: "failed", start: 10, end: 10 }, 1, 20)],
    20,
    2,
  );
  expect(density.peak).toBe(2);
  expect(density.paths[2]).toContain("M1 1h1v1");
});

test("recap keeps hourly detail and bounds long-range grid lines", () => {
  const count = (since: number, until: number) => {
    const html = renderToStaticMarkup(<RunRecap events={[]} since={since} until={until} />);
    return (html.match(/<line /g) ?? []).length;
  };
  // Three horizontal guides, with two hour boundaries on a three-hour run.
  expect(count(0, 3 * 3_600_000)).toBe(5);
  const historical = count(0, Date.UTC(2026, 11, 12));
  expect(historical).toBeGreaterThan(3);
  expect(historical).toBeLessThanOrEqual(27);
  expect(count(Number.NaN, Date.UTC(2026, 11, 12))).toBe(3);
});
