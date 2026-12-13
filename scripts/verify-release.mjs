import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const dir = process.argv[2];
assert.ok(["ui", "ui-native", "charts"].includes(dir));
const manifest = (path) => JSON.parse(readFileSync(join(path, "package.json"), "utf8"));
const { name, version } = manifest("packages/" + dir);
const spec = name + "@" + version;
const cwd = mkdtempSync(join(tmpdir(), "voidmix-registry-"));
try {
  for (let attempt = 0; ; attempt++) {
    try {
      execFileSync(
        "npm",
        [
          "install",
          "--legacy-peer-deps",
          "--ignore-scripts",
          "--no-audit",
          "--no-fund",
          "--prefer-online",
          "--fetch-retries=1",
          "--prefix",
          cwd,
          spec,
        ],
        { cwd, stdio: "inherit" },
      );
      break;
    } catch (error) {
      // Allow for registry propagation after the publish step succeeds.
      if (attempt >= 21) throw error;
      await sleep(Math.min(30000, 5000 * (attempt + 1)));
    }
  }
  const root = join(cwd, "node_modules", name);
  const published = manifest(root);
  assert.equal(published.name, name);
  assert.equal(published.version, version);
  const entry = published.exports["."];
  for (const field of ["types", "default"]) assert.ok(existsSync(join(root, entry[field])), field);
  console.log("Verified registry installation of", spec);
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
