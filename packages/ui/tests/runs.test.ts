import { test, expect } from "bun:test";
import { sseTransport, readEvent } from "../src/agent/transport";
import { append, thread } from "../src/agent/conversation";
import { executeWorkflow, replay } from "../src/agent/workflow";
test("SSE recovers at a frame boundary and suppresses replayed ids", async () => {
  const cursors = [];
  const frame = 'id: 1\r\ndata: {"type":"text","delta":"好"}\r\n\r\n';
  const transport = sseTransport("/test", {
    request: async (_, init) => {
      cursors.push(init.headers.get("Last-Event-ID"));
      const bytes = new TextEncoder().encode(
        frame +
          (cursors.length === 1
            ? "data: {"
            : 'id: 2\ndata: {"type":"text","delta":"!"}\n\ndata: [DONE]\n\n'),
      );
      return new Response(
        new ReadableStream({
          start(c) {
            for (const b of bytes) c.enqueue(new Uint8Array([b]));
            c.close();
          },
        }),
      );
    },
  });
  const events = [];
  for await (const e of transport({ id: "1", prompt: "hi" }, new AbortController().signal))
    events.push(e);
  expect(cursors).toEqual([null, "1"]);
  expect(events.map((e) => e.delta)).toEqual(["好", "!"]);
  expect(() => readEvent({ type: "approval", requestId: "" })).toThrow();
});
test("conversation forks preserve earlier responses and guard cycles", () => {
  const a = append(
    { head: null, messages: [] },
    { role: "user", parent: null, id: "a", text: "one" },
  );
  const b = append(a, { role: "assistant", id: "b", parent: "a", text: "two" });
  const c = append(b, { role: "assistant", id: "c", parent: "a", text: "three" });
  expect(thread(c).map((m) => m.text)).toEqual(["one", "three"]);
  expect(thread({ ...c, head: "b" })).toEqual(b.messages);
  expect(() => thread({ head: "a", messages: [{ ...a.messages[0], parent: "a" }] })).toThrow();
});
test("branches skip unselected tasks and replay events without re-executing", async () => {
  const called: string[] = [];
  const events = await executeWorkflow(
    [
      {
        kind: "branch",
        id: "gate",
        title: "Check",
        paths: ["yes", "no"].map((id) => ({
          id,
          label: id,
          steps: [{ kind: "agent", id, title: id }],
        })),
      },
    ],
    async (step) => {
      called.push(step.id);
      return "yes";
    },
  );
  expect(replay(events, 1)).toEqual({ gate: "running" });
  expect(replay(events)).toEqual({ gate: "done", yes: "done", no: "skipped" });
  expect(called).toEqual(["gate", "yes"]);
});
import { createApprovalQueue, runPool } from "../src/agent/queue";
test("parallel runs stop scheduling and keep the original order", async () => {
  const ctrl = new AbortController();
  const calls: number[] = [];
  const result = await runPool(
    [1, 2, 3],
    async (value) => {
      calls.push(value);
      if (value === 2) ctrl.abort();
      return value;
    },
    { signal: ctrl.signal, concurrency: 1 },
  );
  expect(calls).toEqual([1, 2]);
  expect(result.map((r) => r.status)).toEqual(["done", "stopped", "stopped"]);
});
test("batch reviews reject duplicates before submission and report expired requests separately", async () => {
  const sent: string[] = [];
  const decide = createApprovalQueue(async (d) => {
    sent.push(d.requestId);
  });
  const request = { type: "approval" as const, requestId: "r", title: "Test" };
  await expect(decide([request, request], true)).rejects.toThrow();
  const result = await decide([{ ...request, requestId: "old", expiresAt: 1 }, request], true);
  expect(sent).toEqual(["r"]);
  expect(result.map((r) => r.status)).toEqual(["failed", "done"]);
});
