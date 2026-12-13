#!/usr/bin/env bun
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import { join, resolve, dirname, relative } from "node:path";
import { parseArgs } from "node:util";
import { tmpdir } from "node:os";
import { createInterface } from "node:readline";

const root = resolve(import.meta.dir, "..");
const docs = join(root, "apps/docs");
const workspace = join(root, "examples/workspace");
const read = (path: string) => readFileSync(path, "utf8");
const json = (item: unknown) => JSON.stringify(item, null, 2) + "\n";
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const stat = (path: string) => lstatSync(path, { throwIfNoEntry: false });
const {
  positionals: [requested, ...args],
  values,
} = parseArgs({
  args: process.argv.slice(2),
  allowPositionals: true,
  options: {
    cwd: { type: "string", default: "." },
    write: { type: "boolean" },
    update: { type: "boolean" },
    deps: { type: "boolean" },
    merge: { type: "boolean" },
    prune: { type: "boolean" },
    file: { type: "string" },
    registry: { type: "string" },
    template: { type: "string" },
    kind: { type: "string" },
    query: { type: "string" },
    help: { type: "boolean" },
  },
});
const command = requested === "update" ? "add" : requested;
if (requested === "update") values.update = true;
const cwd = resolve(values.cwd);
const config = join(cwd, "voidmix.json");
const lock = join(cwd, "voidmix.lock.json");
type Entry = {
  version: string;
  base?: Record<string, string>;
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
function localUiVersion(): string {
  return JSON.parse(read(join(root, "packages/ui/package.json"))).version;
}
async function templateItems() {
  const { readImportSpecifiers } = await import("../apps/docs/source-imports.ts");
  const pkg = JSON.parse(read(join(workspace, "package.json")));
  const uiVersion = localUiVersion();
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
    if (imports.includes("@voidmix/ui/integrations/markdown")) imports.push("react-markdown");
    if (imports.includes("@voidmix/ui/integrations/rich-text"))
      imports.push("@tiptap/react", "@tiptap/starter-kit");
    if (imports.includes("@voidmix/ui/integrations/code-editor"))
      imports.push("@uiw/react-codemirror", "@codemirror/lang-javascript");
    const dependencies = Object.fromEntries(
      Object.entries<string>(pkg.dependencies).filter(([id]) =>
        imports.some((specifier) => specifier === id || specifier.startsWith(id + "/")),
      ),
    );
    dependencies["@voidmix/ui"] = uiVersion;
    const files = { [path]: hash(content) };
    result.set(name, {
      path,
      content,
      entry: {
        files,
        dependencies,
        base: { [path]: content },
        version: hash(json([files, dependencies])).slice(0, 16),
      },
    });
  }
  return result;
}
async function create() {
  const [name] = args;
  if (args.length !== 1 || !name || !/^[a-zA-Z0-9][\w-]*$/.test(name))
    throw Error("Use create <new-folder> in an existing parent directory");
  const target = dest(name);
  if (stat(target)) throw Error("Target already exists: " + target);
  const preset = values.template ?? "workspace";
  if (
    ![
      "workspace",
      "admin",
      "agent-console",
      "agent",
      "saas",
      "chat",
      "projects",
      "developer",
      "marketing",
    ].includes(preset)
  )
    throw Error("Unknown template " + preset);
  if (values.registry) {
    const asset =
      preset === "workspace"
        ? "workspace.zip"
        : preset === "marketing"
          ? "product-page.zip"
          : "templates/" + preset + ".zip";
    const url = new URL(asset, registryURL(values.registry));
    console.log("Create", target, "from", url.href);
    if (!values.write) return console.log("Preview only. Pass --write to create.");
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw Error("Template returned " + response.status);
    const data = Buffer.from(await response.arrayBuffer());
    if (data.length > 16 * 1024 * 1024) throw Error("Template archive too large");
    const tmp = mkdtempSync(join(tmpdir(), "voidmix-template-"));
    try {
      const path = join(tmp, "app.zip");
      writeFileSync(path, data);
      const entries = execFileSync("unzip", ["-Z1", path], { encoding: "utf8" })
        .trimEnd()
        .split("\n");
      if (
        !entries.includes("package.json") ||
        !entries.includes("src/main.tsx") ||
        entries.length > 500 ||
        new Set(entries).size !== entries.length
      )
        throw Error("Invalid template archive");
      const files = new Map<string, Buffer>();
      let bytes = 0;
      for (const file of entries) {
        if (
          !/^(?:src\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+(?:\.test)?\.(?:tsx?|css)|README\.md|LICENSE|index\.html|package\.json|tsconfig\.json|vite\.config\.ts|voidmix-ui\.tgz|voidmix(?:\.lock)?\.json|\.gitignore)$/.test(
            file,
          )
        )
          throw Error("Unexpected template file " + file);
        const body = execFileSync("unzip", ["-p", path, file], { maxBuffer: 8 * 1024 * 1024 });
        bytes += body.length;
        if (bytes > 32 * 1024 * 1024) throw Error("Expanded template too large");
        files.set(dest(name + "/" + file), body);
      }
      mkdirSync(target);
      try {
        for (const [file, body] of files) {
          mkdirSync(dirname(file), { recursive: true });
          writeFileSync(file, body, { flag: "wx" });
        }
      } catch (error) {
        rmSync(target, { recursive: true, force: true });
        throw error;
      }
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
    return;
  }
  if (preset === "marketing") {
    const { sourceBundles } = await import("../apps/docs/source-bundles.ts");
    const { createScreenSourceCatalog } = await import("../apps/docs/screen-source-catalog.ts");
    const files = sourceBundles(docs, await createScreenSourceCatalog(docs)).get("product-page")!();
    console.log("Product page with " + files.length + " editable files");
    if (!values.write) return;
    mkdirSync(target);
    for (const file of files) {
      const path = dest(name + "/" + file.path);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, file.content, { flag: "wx" });
    }
    return;
  }
  const starter =
    preset === "workspace" ? null : (await import("./starter-files.ts")).starterFiles(root, preset);
  const files = starter ? [...starter.keys()] : templateFiles();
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
      writeFileSync(
        join(target, file),
        starter
          ? starter.get(file)!
          : file === "src/preset.ts"
            ? "export const preset:string=" + json(preset)
            : read(join(workspace, file)),
        { flag: "wx" },
      );
    }
    const out = execFileSync("node", [join(root, "scripts/pack-ui.mjs"), target], {
      cwd: root,
      encoding: "utf8",
    });
    const archive = out.trim().split("\n").at(-1)!;
    renameSync(archive, join(target, "voidmix-ui.tgz"));
    if (!starter) {
      writeFileSync(join(target, "voidmix.json"), json({ version: 1, source: "src" }), {
        flag: "wx",
      });
      const items = Object.fromEntries(
        [...(await templateItems())].map(([name, { entry }]) => [name, entry]),
      );
      writeFileSync(join(target, "voidmix.lock.json"), json({ version: 1, items }), { flag: "wx" });
    }
    console.log("Run npm install and npm run dev in " + target);
  } catch (error) {
    rmSync(target, { recursive: true, force: true });
    throw error;
  }
}
type Sources = Map<string, () => { path: string; content: string }[]>;
async function localSources(): Promise<Sources> {
  const { createScreenSourceCatalog } = await import("../apps/docs/screen-source-catalog.ts");
  const { sourceBundles } = await import("../apps/docs/source-bundles.ts");
  const registry = sourceBundles(docs, await createScreenSourceCatalog(docs), localUiVersion());
  const sources = new Map([...registry].filter(([name]) => name.includes("/")));
  for (const [name, { path, content, entry }] of await templateItems()) {
    if (sources.has(name)) throw Error("Duplicate registry name " + name);
    sources.set(name, () => [
      { path, content },
      {
        path: "source.json",
        content: json({ workspace: true, files: [path], dependencies: entry.dependencies }),
      },
    ]);
  }
  const { solutions } = await import("./solutions.ts");
  for (const [id, load] of solutions(root, localUiVersion())) sources.set(id, load);
  return sources;
}
function registryURL(input: string) {
  const url = new URL(input);
  if (
    url.protocol !== "https:" &&
    !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
  )
    throw Error("Expected HTTPS registry");
  return url;
}
async function remoteSources(input: string): Promise<Sources> {
  const url = registryURL(input);
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw Error("Registry returned " + response.status);
  const payload = await response.json();
  if (payload.version !== 1 || !payload.items || !payload.blobs) throw Error("Invalid registry");
  const entries: Sources = new Map();
  const extended = payload.solutions ?? {};
  for (const id of Object.keys(extended))
    if (!id.startsWith("solution/") || Object.hasOwn(payload.items, id))
      throw Error("Invalid extension " + id);
  const records = { ...payload.items, ...extended };
  for (const id of Object.keys(records)) {
    if (!/^(blocks|screens|solution)\/[a-z0-9-]+$/.test(id)) throw Error("Invalid entry " + id);
    entries.set(id, () =>
      Object.entries(records[id]).map(([path, digest]) => {
        if (
          path !== "source.json" &&
          !/^(blocks|screens|internal|ui|lib|hooks|features)\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+(?:\.test)?\.(tsx?|css|md)$/.test(
            path,
          )
        )
          throw Error("Unsafe registry file " + path);
        const content = typeof digest === "string" ? payload.blobs[digest] : undefined;
        if (typeof content !== "string" || hash(content) !== digest)
          throw Error("Registry file mismatch " + path);
        return { path, content };
      }),
    );
  }
  return entries;
}
async function mcp(sources: Sources) {
  const tools = [
    {
      name: "plan_install",
      description: "Preview editable files, dependencies and routes without writing",
      inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
    },
    {
      name: "list_sources",
      description: "List editable Voidmix blocks, screens and solutions",
      inputSchema: { type: "object", properties: {} },
    },
    {
      name: "get_source",
      description: "Read a Voidmix item and its dependencies",
      inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
    },
  ];
  for await (const line of createInterface({ input: process.stdin })) {
    let id: unknown = null;
    try {
      const msg = JSON.parse(line);
      if (msg.id === undefined) continue;
      id = msg.id;
      let result: unknown;
      if (msg.method === "initialize")
        result = {
          protocolVersion: "2025-06-18",
          serverInfo: {
            name: "voidmix",
            version:
              metadata(sources, sources.keys().next().value ?? "")?.dependencies?.["@voidmix/ui"] ??
              "0.5.0",
          },
          capabilities: { tools: {} },
        };
      else if (msg.method === "ping") result = {};
      else if (msg.method === "tools/list") result = { tools };
      else if (msg.method === "tools/call") {
        const value =
          msg.params.name === "list_sources"
            ? [...sources.keys()].sort()
            : msg.params.name === "plan_install"
              ? sources.has(msg.params.arguments?.id)
                ? resolveIds(sources, [msg.params.arguments.id]).map((id) => ({
                    id,
                    ...metadata(sources, id),
                  }))
                : undefined
              : msg.params.name === "get_source"
                ? sources.get(msg.params.arguments?.id)?.()
                : undefined;
        result = {
          isError: !value,
          content: [
            { type: "text", text: value ? JSON.stringify(value) : "Unknown source or tool" },
          ],
        };
      } else {
        console.log(
          JSON.stringify({
            jsonrpc: "2.0",
            id,
            error: { code: -32601, message: "Unknown method" },
          }),
        );
        continue;
      }
      console.log(JSON.stringify({ jsonrpc: "2.0", id, result }));
    } catch {
      console.log(
        JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32600, message: "Invalid request" } }),
      );
    }
  }
}
function mergeFile(local: string, base: string, next: string) {
  const tmp = mkdtempSync(join(tmpdir(), "voidmix-merge-"));
  try {
    const files = [local, base, next].map((body, i) => {
      const path = join(tmp, String(i));
      writeFileSync(path, body);
      return path;
    });
    const result = Bun.spawnSync(["git", "merge-file", "-p", ...files]);
    if (result.exitCode === 0) return result.stdout.toString();
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
function detect() {
  const pkg = JSON.parse(regular(join(cwd, "package.json")) ?? "{}");
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const framework =
    ["@tanstack/react-start", "next", "vite", "react"].find((name) => deps[name]) ?? "unknown";
  const manager =
    ["pnpm-lock.yaml", "bun.lock", "yarn.lock", "package-lock.json"]
      .find((name) => stat(join(cwd, name)))
      ?.split(/[.-]/)[0] ?? "npm";
  const tsconfig = regular(join(cwd, "tsconfig.json")) ?? regular(join(cwd, "jsconfig.json"));
  let source: string | undefined;
  if (tsconfig)
    try {
      const paths = Bun.JSONC.parse(tsconfig)?.compilerOptions?.paths;
      const alias = paths?.["@/*"]?.[0] ?? paths?.["~/*"]?.[0];
      if (typeof alias === "string" && alias.endsWith("/*")) {
        const relative = alias.slice(0, -2).replace(/^\.\//, "");
        if (relative && !relative.split("/").some((p) => p.startsWith("."))) {
          dest(relative + "/probe");
          source = relative;
        }
      }
    } catch {
      /* A nonstandard config can be mapped manually in voidmix.json. */
    }
  return {
    framework,
    manager: manager === "package" ? "npm" : manager,
    ...(source ? { source } : {}),
  };
}
function metadata(sources: Sources, id: string) {
  const files = sources.get(id)?.();
  if (!files) return;
  const raw = files.find((f) => f.path === "source.json");
  if (!raw) throw Error("Missing metadata: " + id);
  return JSON.parse(raw.content);
}
function resolveIds(sources: Sources, inputs: string[]) {
  const pending = new Set<string>(),
    seen = new Set<string>();
  function visit(input: string) {
    const names = [...sources.keys()].filter(
      (id) => id === input || (!id.startsWith("solution/") && id.split("/")[1] === input),
    );
    if (names.length !== 1) throw Error("Unknown or ambiguous id: " + input);
    const id = names[0]!;
    if (pending.has(id)) throw Error("Circular source dependency: " + id);
    if (seen.has(id)) return;
    pending.add(id);
    const meta = metadata(sources, id);
    if (id.startsWith("solution/")) {
      if (
        meta.id !== id ||
        meta.kind !== "solution" ||
        !Array.isArray(meta.tags) ||
        meta.tags.some(
          (tag: unknown) => typeof tag !== "string" || !tag.trim() || tag.trim() !== tag,
        ) ||
        new Set(meta.tags.map((tag: string) => tag.normalize("NFKC").toLowerCase())).size !==
          meta.tags.length ||
        !Array.isArray(meta.routes) ||
        !meta.routes.length ||
        meta.routes.some(
          (r: unknown) =>
            typeof r !== "string" ||
            !/^(?:[a-z0-9-]+|:[a-z][a-z0-9-]*)(?:\/(?:[a-z0-9-]+|:[a-z][a-z0-9-]*))*$/.test(r),
        ) ||
        new Set(meta.routes.map((r: string) => r.replace(/:[^/]+/g, ":"))).size !==
          meta.routes.length ||
        !meta.files?.includes(meta.entry)
      )
        throw Error("Invalid solution routes, tags or entry: " + id);
    }
    if (meta.schemaVersion !== undefined && meta.schemaVersion !== 1)
      throw Error("Unsupported source schema " + id);
    if (meta.requires !== undefined && !Array.isArray(meta.requires))
      throw Error("Invalid dependency list " + id);
    for (const dep of meta.requires ?? []) visit(dep);
    pending.delete(id);
    seen.add(id);
  }
  inputs.forEach(visit);
  return [...seen];
}
function commit(planned: Map<string, string | null>, observed: Map<string, string | undefined>) {
  const journal: { path: string; backup?: string }[] = [];
  const token = randomUUID();
  try {
    for (const [path, content] of planned) {
      const original = observed.get(path);
      if (regular(path) !== original) throw Error("File changed during update: " + path);
      mkdirSync(dirname(path), { recursive: true });
      const tmp = path + "." + token;
      const backup = original === undefined ? undefined : tmp + ".bak";
      try {
        if (content !== null) writeFileSync(tmp, content, { flag: "wx", mode: stat(path)?.mode });
        if (backup) renameSync(path, backup);
        journal.push({ path, backup });
        if (content !== null) renameSync(tmp, path);
      } finally {
        rmSync(tmp, { force: true });
      }
    }
  } catch (e) {
    for (const { path, backup } of journal.reverse()) {
      if (backup) renameSync(backup, path);
      else rmSync(path, { force: true });
    }
    throw e;
  }
  for (const { backup } of journal) if (backup) rmSync(backup, { force: true });
}
async function run() {
  if (values.help || !command)
    return console.log(
      "voidmix init | list [--kind TYPE] [--query TEXT] | inspect <id> [--file PATH] | add <id...> | update [id...] [--merge] [--prune] | diff [id...] | doctor | mcp | create <new-folder> [--template NAME] [--registry URL] [--cwd DIR] [--write]",
    );
  if (!stat(cwd)?.isDirectory()) throw Error("Expected an existing directory: " + cwd);
  if (values.update && command !== "add") throw Error("--update is only valid for add");
  if ((command === "init" || command === "doctor" || command === "list") && args.length)
    throw Error("Unexpected arguments for " + command);
  if (values.prune && requested !== "update") throw Error("Use update --prune");
  if (values.file !== undefined && command !== "inspect") throw Error("Use inspect --file");
  if (values.merge && !values.update) throw Error("Use update --merge");
  if (values.deps && command !== "add") throw Error("Use --deps with add or update");
  if (command === "create") return create();
  if (command === "init") {
    if (regular(config) !== undefined) return console.log("Already initialized: " + config);
    const project = detect();
    console.log(project.framework, project.manager);
    const content = json({
      version: 1,
      source: stat(join(cwd, "app")) && !stat(join(cwd, "src")) ? "app" : "src",
      ...project,
    });
    console.log(config, content);
    if (values.write) writeFileSync(config, content, { flag: "wx" });
    else console.log("Preview only. Pass --write to initialize.");
    return;
  }
  const sources = values.registry ? await remoteSources(values.registry) : await localSources();
  if (command === "mcp") return mcp(sources);
  if (command === "registry") {
    const blobs: Record<string, string> = {},
      items: Record<string, Record<string, string>> = {};
    for (const [id, load] of sources) {
      const files = load();
      const meta = JSON.parse(files.find((f) => f.path === "source.json")!.content);
      items[id] = {};
      for (const file of files) {
        if (file.path !== "source.json" && !meta.files.includes(file.path)) continue;
        const key = hash(file.content);
        blobs[key] = file.content;
        items[id][file.path] = key;
      }
    }
    // v1 clients validate every key under items, even when installing a single block.
    const solutions: typeof items = {};
    for (const id of Object.keys(items))
      if (id.startsWith("solution/")) {
        solutions[id] = items[id]!;
        delete items[id];
      }
    process.stdout.write(JSON.stringify({ version: 1, items, solutions, blobs }));
    return;
  }
  if (command === "inspect" && values.file !== undefined) {
    const files = resolveIds(sources, args)
      .flatMap((id) => sources.get(id)!())
      .filter((f) => f.path === values.file);
    if (!files.length || files.some((f) => f.content !== files[0]!.content))
      throw Error("Missing or ambiguous source file");
    return process.stdout.write(files[0]!.content);
  }
  if (command === "inspect")
    return console.log(
      json(resolveIds(sources, args).map((id) => ({ id, ...metadata(sources, id) }))),
    );
  if (command === "list")
    return console.log(
      [...sources.keys()]
        .filter((id) => !values.kind || id.startsWith(values.kind + "/"))
        .filter(
          (id) =>
            !values.query ||
            [id, ...(metadata(sources, id).tags ?? [])]
              .join(" ")
              .toLowerCase()
              .includes(values.query.toLowerCase()),
        )
        .sort()
        .join("\n"),
    );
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
  const ids = resolveIds(sources, args.length ? args : Object.keys(state.items));
  if (!ids.length && command === "add") throw Error("Choose one or more ids with list");
  const incomingFiles = new Map<string, string>();
  const planned = new Map<string, string | null>();
  const retired = new Map<string, string>();
  const observed = new Map<string, string | undefined>();
  const deps = new Map<string, Set<string>>();
  let errors = 0;
  const report = (s: string) => {
    errors++;
    console.error(s);
  };
  for (const id of ids) {
    const files = sources.get(id)!();
    const manifest = JSON.parse(files.find((f) => f.path === "source.json")!.content);
    const entry: Entry = { version: "", files: {}, base: {}, dependencies: manifest.dependencies };
    if (
      !Array.isArray(manifest.files) ||
      !manifest.files.length ||
      manifest.files.includes("source.json")
    )
      throw Error("Invalid source list");

    for (const [dep, ver] of Object.entries(entry.dependencies)) {
      if (!deps.has(dep)) deps.set(dep, new Set());
      deps.get(dep)!.add(ver);
    }
    const prior = state.items[id];
    if (new Set(manifest.files).size !== manifest.files.length)
      throw Error("Duplicate file in " + id);

    for (const path of manifest.files) {
      const content = files.find((f) => f.path === path)!.content;
      const output = dest(setup.source + "/" + path);
      const local = regular(output);
      const origin = prior?.files[path];
      const incoming = hash(content);
      if (manifest.digests && manifest.digests[path] !== incoming)
        throw Error("Source digest mismatch " + path);
      entry.files[path] = incoming;
      entry.base![path] = content;
      if (incomingFiles.has(output) && incomingFiles.get(output) !== content) {
        report("Conflicting sources: " + path);
        continue;
      }
      incomingFiles.set(output, content);
      for (const [owner, record] of Object.entries(state.items)) {
        if (!ids.includes(owner) && record.files[path] && record.files[path] !== incoming)
          report("Shared file conflict: " + path + " also used by " + owner);
      }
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
      if (changed && values.merge && local !== undefined) {
        const base = prior?.base?.[path];
        if (typeof base === "string" && hash(base) === origin) {
          if (!upstream) continue;
          const merged = mergeFile(local, base, content);
          if (merged !== undefined) {
            planned.set(output, merged);
            observed.set(output, local);
            console.log("Merged", path);
            continue;
          }
        }
        report("Manual merge required: " + path);
        continue;
      }
      if (changed || (local !== undefined && !values.update)) {
        report("Protected file: " + path);
        continue;
      }
      planned.set(output, content);
      observed.set(output, local);
    }
    for (const path of Object.keys(prior?.files ?? {})) {
      if (entry.files[path]) continue;
      if (!values.prune) {
        console.log("Removed upstream, kept locally:", path);
        continue;
      }
      const priorHash = prior!.files[path]!;
      if (retired.has(path) && retired.get(path) !== priorHash)
        report("Inconsistent shared base: " + path);
      retired.set(path, priorHash);
    }
    entry.version = hash(json([entry.files, entry.dependencies])).slice(0, 16);
    console.log(id, (prior?.version ?? "new") + " -> " + entry.version);
    state.items[id] = entry;
  }
  for (const [path, original] of retired) {
    if (Object.values(state.items).some((item) => Object.hasOwn(item.files, path))) {
      console.log("Still shared:", path);
      continue;
    }
    const output = dest(setup.source + "/" + path);
    const local = regular(output);
    if (local === undefined) continue;
    if (hash(local) !== original) {
      report("Protected retired file: " + path);
      continue;
    }
    console.log("Remove unmodified file:", path);
    planned.set(output, null);
    observed.set(output, local);
  }
  if (command === "doctor") {
    const app = JSON.parse(regular(join(cwd, "package.json")) ?? "null");
    console.log("Project", detect());
    if (!app) report("Missing package.json");
    if (deps.has("@voidmix/ui")) {
      const installed = join(cwd, "node_modules/@voidmix/ui/package.json");
      if (stat(installed)) {
        const pkg = JSON.parse(read(installed));
        const available = Object.keys(pkg.exports ?? {});
        const imports = new Set<string>();
        for (const [path, incoming] of incomingFiles) {
          const source = regular(path) ?? incoming;
          for (const match of source.matchAll(
            /(?:from\s*|import\s*\(?\s*)["']@voidmix\/ui\/([^"']+)["']/g,
          )) {
            imports.add("./" + match[1]);
          }
        }
        for (const path of imports) {
          if (
            !available.some((entry) => {
              if (entry === path) return true;
              const [start, end] = entry.split("*");
              return end !== undefined && path.startsWith(start!) && path.endsWith(end);
            })
          ) {
            report(
              "Missing export @voidmix/ui/" +
                path.slice(2) +
                " in " +
                pkg.version +
                ". Upgrade the installed UI or use the bundled archive.",
            );
          }
        }
      }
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
  if (values.deps) {
    const path = join(cwd, "package.json");
    const original = regular(path);
    if (!original) throw Error("Missing package.json");
    const pkg = JSON.parse(original);
    pkg.dependencies ??= {};
    const missing = [];
    for (const [dep, versions] of deps) {
      if (pkg.dependencies[dep] || pkg.devDependencies?.[dep]) continue;
      const version = [...versions][0];
      if (
        versions.size !== 1 ||
        !/^(@[a-z0-9_-]+\/)?[a-z0-9][a-z0-9._-]*$/.test(dep) ||
        !/^(\d+|[~^]?\d+\.\d+\.\d+|>=\d+\.\d+\.\d+ <\d+)$/.test(version)
      ) {
        report("Resolve dependency manually: " + dep);
        continue;
      }
      pkg.dependencies[dep] = version;
      missing.push(dep);
    }
    if (missing.length) {
      console.log("Declare", missing.join(", "), "then run", detect().manager, "install");
      observed.set(path, original);
      planned.set(path, json(pkg));
    }
  }
  for (const [dep, versions] of deps)
    if (versions.size > 1)
      report("Incompatible requirements for " + dep + ": " + [...versions].join(", "));
  if (errors) throw Error(errors + " issue(s). No writes.");
  if (command !== "add") return;
  if (!values.write) return console.log("Preview only. Use --write to apply.");
  for (const [path, original] of observed)
    if (regular(path) !== original) throw Error("File changed during preview: " + path);
  if (regular(lock) !== previous) throw Error("Lock changed during preview");
  observed.set(lock, previous);
  commit(new Map([...planned, [lock, json(state)]]), observed);
  console.log(planned.size + " file(s) written");
}
run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
