import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync, copyFileSync } from "node:fs";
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
  assert.equal(Object.keys(registry.solutions).length, 10);
  assert.ok(Object.keys(registry.items).every((id) => /^(blocks|screens)\//.test(id)));
  const plan = JSON.parse(await run("inspect", "solution/agent-ops"));
  assert.deepEqual(
    plan.map((r) => r.id),
    ["solution/approvals", "solution/agent-ops"],
  );
  assert.match(await run("list", "--kind", "solution", "--query", "审批"), /solution\/approvals/);
  const root = registry.solutions["solution/approvals"];
  const key = root["source.json"];
  for (const patch of [
    { routes: ["review/:id", "review/:key"] },
    { tags: ["审批", "审批"] },
    { tags: ["Review", "review"] },
  ]) {
    const body = JSON.stringify({ ...JSON.parse(registry.blobs[key]), ...patch });
    const sum = createHash("sha256").update(body).digest("hex");
    registry.blobs[sum] = body;
    root["source.json"] = sum;
    await assert.rejects(run("add", "solution/approvals", "--write"), /Invalid solution/);
  }
  root["source.json"] = key;
  const cyclic = JSON.stringify({
    ...JSON.parse(registry.blobs[key]),
    requires: ["solution/agent-ops"],
  });
  const digest = createHash("sha256").update(cyclic).digest("hex");
  registry.blobs[digest] = cyclic;
  root["source.json"] = digest;
  await assert.rejects(run("add", "solution/agent-ops", "--write"), /Circular/);
  root["source.json"] = key;
  await run("add", "solution/agent-ops", "--write");
  await run("add", "solution/files", "--write");
  const installed = join(cwd, "node_modules/@voidmix/ui");
  mkdirSync(installed, { recursive: true });
  writeFileSync(
    join(installed, "package.json"),
    JSON.stringify({
      version: "0.5.0",
      exports: { "./controls": {}, "./components/*": {} },
    }),
  );
  await assert.rejects(run("doctor"), /Missing export @voidmix\/ui\/upload in 0.5.0/);
  const record = JSON.parse(readFileSync(join(cwd, "voidmix.lock.json")));
  for (const row of plan) assert.ok(record.items[row.id].files["features/service.ts"]);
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

test("source previews and explicit pruning keep edits, shared files and lock atomic", async (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "voidmix-retired-"));
  const cli = join(cwd, "voidmix.ts");
  copyFileSync("scripts/voidmix.ts", cli);
  const blobs = {},
    items = {};
  function blob(content) {
    const key = createHash("sha256").update(content).digest("hex");
    blobs[key] = content;
    return key;
  }
  const shared = "blocks/shared.tsx",
    old = "screens/old.tsx",
    next = "screens/new.tsx";
  function entry(name, paths) {
    items["screens/" + name] = {
      "source.json": blob(JSON.stringify({ dependencies: {}, files: Object.keys(paths) })),
      ...Object.fromEntries(Object.entries(paths).map(([p, c]) => [p, blob(c)])),
    };
  }
  entry("a", { [old]: "initial", [shared]: "shared" });
  entry("b", { [shared]: "shared" });
  let offline = false;
  const server = createServer((_, res) => {
    if (offline) res.writeHead(503);
    res.end(JSON.stringify({ blobs, items, version: 1 }));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => {
    server.close();
    rmSync(cwd, { recursive: true, force: true });
  });
  const run = (...args) =>
    promisify(execFile)(
      "bun",
      [cli, "--registry", "http://127.0.0.1:" + server.address().port, ...args],
      { cwd },
    );
  const read = (p) => readFileSync(join(cwd, p), "utf8");
  await run("init", "--write");
  assert.equal((await run("inspect", "screens/a", "--file", old)).stdout, "initial");
  await run("add", "screens/a", "screens/b", "--write");
  const previous = read("voidmix.lock.json");
  const update = () => run("update", "screens/a", "--merge", "--prune", "--write");
  offline = true;
  await assert.rejects(update(), /503/);
  offline = false;
  entry("a", { [next]: "initial" });
  writeFileSync(join(cwd, "src", old), "my changes");
  await assert.rejects(update(), /Protected retired file/);
  assert.equal(read("src/" + old), "my changes");
  assert.throws(() => read("src/" + next), /ENOENT/);
  assert.equal(read("voidmix.lock.json"), previous);
  writeFileSync(join(cwd, "src", old), "initial");
  // Simulate an I/O failure committing the final lock after file replacement and removal.
  const original = read("voidmix.ts");
  const injected = original.replace(
    "renameSync(tmp, path);",
    '(()=>{if(path===lock) throw Error("Injected failure"); renameSync(tmp,path)})();',
  );
  assert.notEqual(original, injected);
  writeFileSync(cli, injected);
  await assert.rejects(update(), /Injected failure/);
  assert.equal(read("src/" + old), "initial");
  assert.throws(() => read("src/" + next), /ENOENT/);
  assert.equal(read("voidmix.lock.json"), previous);
  writeFileSync(cli, original);
  await update();
  const after = read("voidmix.lock.json");
  assert.throws(() => read("src/" + old), /ENOENT/);
  assert.equal(read("src/" + next), "initial");
  assert.equal(read("src/" + shared), "shared");
  await update();
  assert.equal(read("voidmix.lock.json"), after);
});
