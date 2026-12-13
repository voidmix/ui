import { expect, test } from "bun:test";
import { layoutIcons } from "../src/components/run-artifact-browser/layout";

test("artifact icons respect saved positions and keep spatial keyboard order", () => {
  const items = [{ id: "root/a" }, { id: "root/b" }, { id: "c" }];
  const saved = { "root/a": { x: 999, y: 250 }, "root/b": { x: -1, y: -1 } };
  const layout = layoutIcons(items, 320, saved);
  expect(layout.at.get("root/a")).toEqual({ x: 320 - layout.cw, y: 250 });
  expect(layout.at.get("root/b")).toEqual({ x: 0, y: 0 });
  expect(layout.sorted.map((item) => item.id)).toEqual(["root/b", "c", "root/a"]);
  expect(saved["root/a"].x).toBe(999);
});
