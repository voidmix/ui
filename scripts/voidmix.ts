#!/usr/bin/env bun
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import { join, resolve, dirname, relative } from "node:path";
import { parseArgs } from "node:util";
import { createScreenSourceCatalog } from "../apps/docs/screen-source-catalog.ts";
import { sourceBundles } from "../apps/docs/source-bundles.ts";
import { readImportSpecifiers } from "../apps/docs/source-imports.ts";

const root = resolve(import.meta.dir, "..");
const docs = join(root, "apps/docs");
const workspace = join(root, "examples/workspace");
const read = (path: string) => readFileSync(path, "utf8");
const json = (item: unknown) => JSON.stringify(item, null, 2) + "\n";
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const stat = (path: string) => lstatSync(path, { throwIfNoEntry: false });
const {
  positionals: [command, ...args],
  values,
} = parseArgs({
  args: process.argv.slice(2),
  allowPositionals: true,
  options: {
    cwd: { type: "string", default: "." },
    write: { type: "boolean" },
    update: { type: "boolean" },
    help: { type: "boolean" },
  },
});
const cwd = resolve(values.cwd);
const config = join(cwd, "voidmix.json");
const lock = join(cwd, "voidmix.lock.json");
type Entry = {
  version: string;
  files: Record<string, string>;
  dependencies: Record<string, string>;
};
type Manifest = { version: 1; items: Record<string, Entry> };
function regular(path: string) {
  if (stat(path) && !stat(path)?.isFile()) throw Error("Expected a regular file: " + path);
  return stat(path) ? read(path) : undefined;
}
function dest(path: string) {
  if (
    !/^[\w@.-]+(?:\/[\w@.-]+)*$/.test(path) ||
    path.split("/").some((p) => p === "." || p === ".." || p === ".git" || p === "node_modules")
  )
    throw Error("Unsafe path: " + path);
  let parent = cwd;
  for (const part of path.split("/").slice(0, -1)) {
    parent = join(parent, part);
    if (stat(parent) && !stat(parent)?.isDirectory())
      throw Error("Expected a directory: " + parent);
  }
  return join(cwd, path);
}
function templateFiles() {
  return readdirSync(workspace, { recursive: true, encoding: "utf8" })
    .filter((path) =>
      /^(src\/.*\.(tsx?|css)|index.html|package.json|tsconfig.json|vite.config.ts|README.md)$/.test(
        path,
      ),
    )
    .sort();
}
function templateItems() {
  const pkg = JSON.parse(read(join(workspace, "package.json")));
  const result = new Map<string, { path: string; content: string; entry: Entry }>();
  for (const file of templateFiles().filter((p) =>
    /^src\/(blocks|screens)\/[a-z0-9-]+\.tsx$/.test(p),
  )) {
    const path = file.slice(4);
    const name = path.replace(/\.tsx$/, "");
    const content = read(join(workspace, file));
    const imports = readImportSpecifiers(content);
    if (imports.includes("@voidmix/ui/integrations/tanstack-table"))
      imports.push("@tanstack/react-table", "@tanstack/react-virtual");
    if (imports.some((id) => id.startsWith("@voidmix/ui/integrations/tanstack-form")))
      imports.push("@tanstack/react-form");
    const dependencies = Object.fromEntries(
      Object.entries<string>(pkg.dependencies).filter(([id]) =>
        imports.some((specifier) => specifier === id || specifier.startsWith(id + "/")),
      ),
    );
    dependencies["@voidmix/ui"] = "workspace preview";
    const files = { [path]: hash(content) };
    result.set(name, {
      path,
      content,
      entry: { files, dependencies, version: hash(json([files, dependencies])).slice(0, 16) },
    });
  }
  return result;
}
function create() {
  const [name] = args;
  if (args.length !== 1 || !name || !/^[a-zA-Z0-9][\w-]*$/.test(name))
    throw Error("Use create <new-folder> in an existing parent directory");
  const target = dest(name);
  if (stat(target)) throw Error("Target already exists: " + target);
  const files = templateFiles();
  console.log(
    "Create " +
      target +
      " with " +
      files.length +
      " editable files and a local @voidmix/ui archive.",
  );
  if (!values.write) return console.log("Preview only. Pass --write to create.");
  mkdirSync(target);
  try {
    for (const file of files) {
      mkdirSync(dirname(join(target, file)), { recursive: true });
      writeFileSync(join(target, file), read(join(workspace, file)), { flag: "wx" });
    }
    const out = execFileSync("node", [join(root, "scripts/pack-ui.mjs"), target], {
      cwd: root,
      encoding: "utf8",
    });
    const archive = out.trim().split("\n").at(-1)!;
    renameSync(archive, join(target, "voidmix-ui.tgz"));
    writeFileSync(join(target, "voidmix.json"), json({ version: 1, source: "src" }), {
      flag: "wx",
    });
    const items = Object.fromEntries(
      [...templateItems()].map(([name, { entry }]) => [name, entry]),
    );
    writeFileSync(join(target, "voidmix.lock.json"), json({ version: 1, items }), { flag: "wx" });
    console.log("Run npm install and npm run dev in " + target);
  } catch (error) {
    console.error("Creation failed. Check the partially created folder " + target);
    throw error;
  }
}
async function run() {
  if (values.help || !command)
    return console.log(
      "voidmix init | list | add <id...> [--update] | diff [id...] | doctor | create <new-folder> [--cwd DIR] [--write]",
    );
  if (!stat(cwd)?.isDirectory()) throw Error("Expected an existing directory: " + cwd);
  if (values.update && command !== "add") throw Error("--update is only valid for add");
  if ((command === "init" || command === "doctor" || command === "list") && args.length)
    throw Error("Unexpected arguments for " + command);
  if (command === "create") return create();
  if (command === "init") {
    if (regular(config) !== undefined) return console.log("Already initialized: " + config);
    const content = json({ version: 1, source: "src" });
    console.log(config, content);
    if (values.write) writeFileSync(config, content, { flag: "wx" });
    else console.log("Preview only. Pass --write to initialize.");
    return;
  }
  const registry = sourceBundles(docs, await createScreenSourceCatalog(docs));
  const sources = new Map([...registry].filter(([name]) => name.includes("/")));
  for (const [name, { path, content, entry }] of templateItems()) {
    if (sources.has(name)) throw Error("Duplicate registry name " + name);
    sources.set(name, () => [
      { path, content },
      { path: "source.json", content: json({ files: [path], dependencies: entry.dependencies }) },
    ]);
  }
  if (command === "list") return console.log([...sources.keys()].sort().join("\n"));
  if (!["add", "diff", "doctor"].includes(command)) throw Error("Unknown command. Use --help.");
  const setup = JSON.parse(regular(config) ?? "null");
  if (setup?.version !== 1 || typeof setup.source !== "string")
    throw Error("Run init --write first. Expected version 1 and a source directory.");
  const previous = regular(lock);
  const state: Manifest = JSON.parse(previous ?? '{"version":1,"items":{}}');
  if (
    state.version !== 1 ||
    !state.items ||
    typeof state.items !== "object" ||
    Array.isArray(state.items)
  )
    throw Error("Invalid voidmix.lock.json");
  const ids = args.length ? args : Object.keys(state.items);
  if (!ids.length && command === "add") throw Error("Choose one or more ids with list");
  const planned = new Map<string, string>();
  const observed = new Map<string, string | undefined>();
  const deps = new Map<string, Set<string>>();
  let errors = 0;
  const report = (s: string) => {
    errors++;
    console.error(s);
  };
  for (const input of ids) {
    const names = [...sources.keys()].filter((id) => id === input || id.split("/")[1] === input);
    if (names.length !== 1) {
      report("Unknown or ambiguous id: " + input);
      continue;
    }
    const id = names[0]!;
    const files = sources.get(id)!();
    const manifest = JSON.parse(files.find((f) => f.path === "source.json")!.content);
    const entry: Entry = { version: "", files: {}, dependencies: manifest.dependencies };
    for (const [dep, ver] of Object.entries(entry.dependencies)) {
      if (!deps.has(dep)) deps.set(dep, new Set());
      deps.get(dep)!.add(ver);
    }
    const prior = state.items[id];
    for (const path of manifest.files) {
      const content = files.find((f) => f.path === path)!.content;
      const output = dest(setup.source + "/" + path);
      const local = regular(output);
      const origin = prior?.files[path];
      const incoming = hash(content);
      entry.files[path] = incoming;
      const same = local === content;
      const upstream = origin && origin !== incoming;
      const changed = local !== undefined && !same && (!origin || hash(local) !== origin);
      const status = same
        ? "unchanged"
        : local === undefined
          ? "missing"
          : changed
            ? upstream
              ? "conflict"
              : "local edits"
            : "upstream update";
      console.log(status, relative(cwd, output));
      if (command === "doctor" && local === undefined) report("Missing file " + path);
      if (command === "diff" && local !== undefined && !same) {
        const patch = Bun.spawnSync(["git", "diff", "--no-index", "--", output, "-"], {
          stdin: Buffer.from(content),
        });
        if (patch.exitCode === 1) process.stdout.write(patch.stdout);
      }
      if (command !== "add" || same) continue;
      if (changed || (local !== undefined && !values.update)) {
        report("Protected file: " + path);
        continue;
      }
      if (planned.has(output) && planned.get(output) !== content)
        report("Conflicting sources: " + path);
      planned.set(output, content);
      observed.set(output, local);
    }
    for (const path of Object.keys(prior?.files ?? {})) {
      if (!entry.files[path]) console.log("Removed upstream, kept locally:", path);
    }
    entry.version = hash(json([entry.files, entry.dependencies])).slice(0, 16);
    console.log(id, (prior?.version ?? "new") + " -> " + entry.version);
    state.items[id] = entry;
  }
  if (command === "doctor") {
    const app = JSON.parse(regular(join(cwd, "package.json")) ?? "null");
    if (!app) report("Missing package.json");
    if (deps.get("@voidmix/ui")?.has("workspace preview")) {
      const installed = join(cwd, "node_modules/@voidmix/ui/package.json");
      if (stat(installed) && !JSON.parse(read(installed)).exports?.["./settings"])
        report("Install the @voidmix/ui preview archive from the workspace ZIP.");
    }
    for (const dep of new Set([
      "react",
      "react-dom",
      "tailwindcss",
      "@voidmix/ui",
      ...deps.keys(),
    ])) {
      if (!app?.dependencies?.[dep] && !app?.devDependencies?.[dep])
        report("Undeclared dependency: " + dep);
      else if (!stat(join(cwd, "node_modules", dep, "package.json")))
        report("Dependency not installed locally: " + dep);
    }
  }
  for (const [dep, versions] of deps) console.log(dep, [...versions].join(", "));
  if (errors) throw Error(errors + " issue(s). No writes.");
  if (command !== "add") return;
  if (!values.write) return console.log("Preview only. Use --write to apply.");
  for (const [path, original] of observed)
    if (regular(path) !== original) throw Error("File changed during preview: " + path);
  if (regular(lock) !== previous) throw Error("Lock changed during preview");
  for (const [path, content] of planned) {
    mkdirSync(dirname(path), { recursive: true });
    if (!stat(path)) writeFileSync(path, content, { flag: "wx" });
    else {
      const tmp = path + "." + randomUUID();
      try {
        writeFileSync(tmp, content, { flag: "wx" });
        renameSync(tmp, path);
      } finally {
        rmSync(tmp, { force: true });
      }
    }
  }
  const tmp = lock + "." + randomUUID();
  try {
    writeFileSync(tmp, json(state), { flag: "wx" });
    renameSync(tmp, lock);
  } finally {
    rmSync(tmp, { force: true });
  }
  console.log(planned.size + " file(s) written");
}
run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
