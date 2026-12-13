import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

// Run against the locally built site after npm availability is confirmed.
const root = resolve(process.argv[2] ?? "apps/docs/.output/public/downloads");
const read = (name) => JSON.parse(readFileSync(join(root, name), "utf8"));
const version = JSON.parse(readFileSync("packages/ui/package.json", "utf8")).version;
const registry = read("registry.json");
const rows = read("library.json");
const digest = (data) => createHash("sha256").update(data).digest("hex");
const get = (archive, file) =>
  execFileSync("unzip", ["-p", join(root, archive + ".zip"), file], {
    maxBuffer: 16 * 1024 * 1024,
  });
const verify = (name, pkg) =>
  assert.equal(pkg.dependencies["@voidmix/ui"], version, name + " UI version");
assert.equal(new Set(rows.map((r) => r.id)).size, rows.length, "Duplicate source in library");
const ids = new Map(rows.map((r) => [r.id, r]));
const sources = { ...registry.items, ...registry.solutions };
assert.equal(
  Object.keys(sources).length,
  Object.keys(registry.items).length + Object.keys(registry.solutions).length,
);
const packs = new Set();
for (const [id, entry] of Object.entries(sources)) {
  const meta = JSON.parse(registry.blobs[entry["source.json"]]);
  verify(id, meta);
  const solution = id.startsWith("solution/");
  const archive = meta.workspace ? "workspace" : id;
  assert.equal(ids.get(id)?.download, "/downloads/" + archive + ".zip", id);
  const files = new Map();
  function collect(key, parents) {
    assert.ok(!parents.includes(key), "Cycle at " + key);
    const record = sources[key];
    assert.ok(record, "Missing source " + key);
    const raw = registry.blobs[record["source.json"]];
    assert.equal(digest(raw), record["source.json"], key);
    const info = JSON.parse(raw);
    for (const dep of info.requires ?? []) collect(dep, [...parents, key]);
    for (const file of info.files) {
      const hash = record[file];
      if (files.has(file)) assert.equal(files.get(file), hash, "Conflicting file " + file);
      assert.equal(digest(registry.blobs[hash]), hash, key + " " + file);
      if (info.digests) assert.equal(info.digests[file], hash, file);
      files.set(file, hash);
    }
  }
  collect(id, []);
  if (!meta.workspace) {
    const bundled = JSON.parse(get(id, "source.json"));
    verify(id, bundled);
    assert.deepEqual([...bundled.files].sort(), [...files.keys()].sort(), id + " file list");
    packs.add(id);
  }
  for (const [name, hash] of files)
    assert.equal(
      digest(get(archive, (solution || meta.workspace ? "src/" : "") + name)),
      hash,
      id + " " + name,
    );
}
for (const app of ["react", "product-page", "agent-workflows"]) {
  verify(app, JSON.parse(get(app, "package.json")));
  packs.add(app);
}
const ui = get("workspace", "voidmix-ui.tgz");
const installed = JSON.parse(
  execFileSync("tar", ["-xzOf", "-", "package/package.json"], { input: ui }),
);
assert.equal(installed.name, "@voidmix/ui");
assert.equal(installed.version, version);
const templates = [
  "workspace",
  "templates/agent",
  ...rows
    .filter((r) => r.id.startsWith("templates/") && r.id !== "templates/marketing")
    .map((r) => r.id),
];
for (const name of templates) {
  assert.equal(
    JSON.parse(get(name, "package.json")).dependencies["@voidmix/ui"],
    "file:./voidmix-ui.tgz",
    name,
  );
  assert.equal(digest(get(name, "voidmix-ui.tgz")), digest(ui), name);
}
console.log(
  "Checked",
  Object.keys(sources).length,
  "source IDs,",
  packs.size,
  "versioned ZIPs and",
  templates.length,
  "embedded UI packages for",
  version,
);

// The source registry and the instructions shipped to assistants must agree.
const command =
  "bun voidmix.ts inspect solution/approvals --file features/decisions.ts --registry https://ui.voidmix.com/downloads/registry.json";
assert.ok(sources["solution/approvals"]["features/decisions.ts"]);
const manifest = JSON.parse(readFileSync("packages/ui/package.json", "utf8"));
const keys = Object.keys(manifest.exports);
for (const file of [
  "packages/ui/README.md",
  "packages/ui/skills/voidmix-ui/SKILL.md",
  resolve(root, "../llms.txt"),
  resolve(root, "../llms/workspace.md"),
]) {
  const doc = readFileSync(file, "utf8");
  if (file.endsWith("workspace.md")) {
    assert.ok(doc.includes("bun voidmix.ts inspect solution/approvals"), file);
    assert.ok(doc.includes("bun voidmix.ts add solution/approvals"), file);
  } else assert.ok(doc.includes(command), file);
  for (const [, entry] of doc.matchAll(/from\s+["']@voidmix\/ui\/([a-zA-Z0-9./_-]+)["']/g)) {
    assert.ok(
      keys.some(
        (key) =>
          key === "./" + entry ||
          (key.endsWith("/*") && ("./" + entry).startsWith(key.slice(0, -1))),
      ),
      file + " invalid import " + entry,
    );
  }
  for (const [, pin] of doc.matchAll(
    /(?:npm|bun|pnpm|yarn)\s+(?:i|install|add)\b[^\n`]*?@voidmix\/ui@(\d+\.\d+\.\d+)/g,
  ))
    assert.equal(pin, version, file);
}
console.log("Checked assistant instructions and published workflow documentation");
