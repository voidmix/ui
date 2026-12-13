import { expect, test } from "bun:test";
import { buildFlowGraph } from "../src/components/token-flow/graph";
test("flow grouping keeps the first node and aggregates valid adjacent links", () => {
  const graph = buildFlowGraph({
    sources: [
      { id: "s", label: "Original" },
      { id: "s", label: "Duplicate" },
    ],
    models: [{ id: "m", label: "Model", price: 2 }],
    outcomes: [{ id: "o", label: "Answer" }],
    links: [
      { from: "s", to: "m", tokens: 500000 },
      { from: "s", to: "m", tokens: 10, cost: 3 },
      { from: "s", to: "o", tokens: 50 },
      { from: "missing", to: "m", tokens: 200 },
    ],
  });
  expect(graph.src.map((x) => x.label)).toEqual(["Original"]);
  expect(graph.flows).toHaveLength(1);
  expect(graph.flows[0]).toMatchObject({ tokens: 500010, cost: 4 });
});
