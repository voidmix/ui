import { measure, timelineDensity } from "../src/internal/network-timing.ts";
import assert from "node:assert/strict";
const calls = Array.from({ length: 50000 }, (_, i) => ({
  id: String(i),
  name: "Tool",
  kind: "tool",
  status: "done",
  agent: "A",
  start: i,
  end: i + 5,
  phases: { queued: 1 },
}));
const samples = [];
for (let i = 0; i < 21; i++) {
  const start = performance.now();
  const rows = calls.map((call, index) => measure(call, index, 0));
  assert.equal(rows.at(-1).rest, 4);
  assert.ok(timelineDensity(rows, 50005, 960).peak > 1);
  if (i) samples.push(performance.now() - start);
}
const p95 = samples.sort((a, b) => a - b)[18];
console.log("50k network measurements p95", p95.toFixed(2), "ms");
assert.ok(p95 < 250);
