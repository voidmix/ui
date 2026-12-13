import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, writeFileSync, rmSync, copyFileSync } from "node:fs";
import { execFileSync, execFile } from "node:child_process";
import { promisify } from "node:util";
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { tmpdir } from "node:os";

test("standalone registry, read-only MCP and three-way updates", async (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "voidmix-source-"));
  const registry = JSON.parse(
    execFileSync("bun", ["scripts/voidmix.ts", "registry"], { maxBuffer: 16e6 }),
  );
  copyFileSync("scripts/voidmix.ts", join(cwd, "voidmix.ts"));
  const server = createServer((_, res) => res.end(JSON.stringify(registry)));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    server.close();
    rmSync(cwd, { recursive: true, force: true });
  });
  const run = async (...args) =>
    (
      await promisify(execFile)(
        "bun",
        ["voidmix.ts", "--registry", "http://127.0.0.1:" + server.address().port, ...args],
        { cwd },
      )
    ).stdout;
  assert.match(await run("list"), /blocks\/hero-section/);
  writeFileSync(join(cwd, "tsconfig.json"), '{"compilerOptions":{"paths":{"@/*":["./client/*"]}}}');
  writeFileSync(join(cwd, "package.json"), '{"dependencies":{"vite":"8.4.0"}}');
  await run("init", "--write");
  assert.equal(JSON.parse(readFileSync(join(cwd, "voidmix.json"))).source, "client");
  const id = "blocks/hero-section",
    path = id + ".tsx",
    file = join(cwd, "client", path);
  await run("add", id, "screens/developer", "screens/projects", "--deps", "--write");
  const deps = JSON.parse(readFileSync(join(cwd, "package.json"))).dependencies;
  assert.equal(deps["react-markdown"], "10");
  assert.ok(deps["@tanstack/react-form"]);
  assert.equal(deps["@voidmix/ui"], JSON.parse(readFileSync("packages/ui/package.json")).version);
  const pristine = readFileSync(file, "utf8");
  const replace = (content) => {
    const digest = createHash("sha256").update(content).digest("hex");
    registry.blobs[digest] = content;
    registry.items[id][path] = digest;
  };
  replace("// upstream\n" + pristine);
  writeFileSync(file, pristine + "\n// local\n");
  await run("update", "--merge", "--write");
  assert.equal(readFileSync(file, "utf8"), "// upstream\n" + pristine + "\n// local\n");
  replace("// upstream\n" + pristine + "\n// competing\n");
  await assert.rejects(run("update", "--merge", "--write"), /Manual merge required/);
  assert.match(readFileSync(file, "utf8"), /local/);
  registry.blobs[registry.items[id][path]] = "corrupt";
  await assert.rejects(run("diff"), /mismatch/);
  const reply = execFileSync("bun", ["scripts/voidmix.ts", "mcp"], {
    input:
      JSON.stringify({
        jsonrpc: "2.0",
        method: "tools/call",
        id: 4,
        params: { name: "get_source", arguments: { id } },
      }) + "\n",
    encoding: "utf8",
  });
  assert.match(JSON.parse(reply).result.content[0].text, /HeroSection/);
});
