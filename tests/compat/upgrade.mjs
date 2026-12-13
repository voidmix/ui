import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { createHash } from "node:crypto";
const [oldFile, newFile] = process.argv.slice(2);
const old = JSON.parse(readFileSync(oldFile));
const next = JSON.parse(readFileSync(newFile));
const ids = Object.keys(old.items).filter(
  (id) => !JSON.parse(next.blobs[next.items[id]["source.json"]]).workspace,
);
assert.equal(ids.length, 84);
const cwd = mkdtempSync(join(tmpdir(), "voidmix-legacy-"));
let body = JSON.stringify(old);
const server = createServer((_, res) => res.end(body));
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
try {
  const run = (...args) =>
    promisify(execFile)(
      "bun",
      [
        resolve("scripts/voidmix.ts"),
        "--registry",
        "http://127.0.0.1:" + server.address().port,
        ...args,
      ],
      { cwd, maxBuffer: 32e6 },
    );
  await run("init", "--write");
  await run("add", ...ids, "--write");
  body = JSON.stringify(next);
  await run("update", "--merge", "--write");
  const read = () => readFileSync(join(cwd, "voidmix.lock.json"), "utf8");
  const lock = read();
  const { items } = JSON.parse(lock);
  assert.equal(Object.keys(items).length, 84);
  for (const id of ids) {
    const entry = next.items[id];
    const meta = JSON.parse(next.blobs[entry["source.json"]]);
    assert.deepEqual(items[id].dependencies, meta.dependencies);
    for (const file of meta.files) {
      const blob = readFileSync(join(cwd, "src", file));
      assert.equal(createHash("sha256").update(blob).digest("hex"), entry[file], file);
    }
  }
  await run("update", "--merge", "--write");
  assert.equal(read(), lock);
  console.log(
    "Installed 84 legacy sources, upgraded all owners and verified bytes, dependencies and repeatability.",
  );
} finally {
  server.close();
  rmSync(cwd, { recursive: true, force: true });
}
