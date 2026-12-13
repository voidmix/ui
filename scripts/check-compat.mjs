import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const base = read("tests/compat/0.5.json");
const pkg = read("packages/ui/package.json");
const limits = read("size-budget.json");
for (const key of base.exports) assert.ok(pkg.exports[key], "Removed entry: " + key);
for (const [key, files] of Object.entries(base.wildcards)) {
  const target = pkg.exports[key];
  const source = typeof target === "string" ? target : target.source;
  const dir = source.slice(0, source.lastIndexOf("/") + 1);
  for (const file of files)
    assert.ok(existsSync("packages/ui/" + dir + file), "Removed wildcard export " + file);
}
for (const [key, cap] of Object.entries(base.budgets))
  assert.ok(limits[key] <= cap, "Missing or relaxed budget: " + key);
const ids = new Set(
  execFileSync("bun", ["scripts/voidmix.ts", "list"], { encoding: "utf8" }).trim().split("\n"),
);
for (const id of base.sources) assert.ok(ids.has(id), "Removed source: " + id);
for (const name of base.templates)
  execFileSync("bun", ["scripts/voidmix.ts", "create", "compat-" + name, "--template", name]);
console.log(
  "Preserved " +
    base.exports.length +
    " export paths, " +
    base.sources.length +
    " source IDs and " +
    base.templates.length +
    " creation commands from " +
    base.version,
);
