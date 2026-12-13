import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve, join } from "node:path";
import { promisify } from "node:util";
import { build, defaultClientConditions, type Plugin } from "vite";
import tailwind from "@tailwindcss/vite";
import { voidmix } from "../../packages/ui/src/vite.ts";
import { createZipBlob } from "./src/docs/mini-zip.ts";

import { catalog } from "../../scripts/solutions.ts";
import { presets, starterFiles, templates } from "../../scripts/starter-files.ts";
async function registryAssets(appDir: string) {
  const root = resolve(appDir, "../..");
  const { stdout } = await promisify(execFile)("bun", ["scripts/voidmix.ts", "registry"], {
    cwd: root,
    maxBuffer: 32 * 1024 * 1024,
  });
  const assets = new Map<string, Buffer>([
    ["registry.json", Buffer.from(stdout)],
    ["voidmix.ts", readFileSync(join(root, "scripts/voidmix.ts"))],
  ]);
  const { items, solutions, blobs } = JSON.parse(stdout);
  const rows: {
    id: string;
    title: string;
    tags: string[];
    name?: string;
    files?: string[];
    download: string;
  }[] = [];
  for (const [slug, spec] of Object.entries(catalog)) {
    const id = "solution/" + slug;
    const files = new Map<string, string>(),
      dependencies: Record<string, string> = {},
      collected = new Set<string>();
    function collect(name: string) {
      if (collected.has(name)) return;
      collected.add(name);
      const record = solutions[name];
      const meta = JSON.parse(blobs[record["source.json"]]);
      for (const dep of meta.requires) collect(dep);
      for (const file of meta.files) {
        const source = blobs[record[file]];
        if (files.has(file) && files.get(file) !== source)
          throw Error("Conflicting source " + file);
        files.set(file, source);
      }
      Object.assign(dependencies, meta.dependencies);
    }
    collect(id);
    const path = id + ".zip";
    rows.push({
      id,
      title: spec.title,
      name: spec.name,
      tags: spec.tags,
      files: [...files.keys()],
      download: "/downloads/" + path,
    });
    const readme = [
      "# " + spec.title,
      "Copy the src tree into your app after checking for existing files, or use the CLI for conflict protection.",
      "Install the dependencies from source.json. Provide React 19, Tailwind 4, the Voidmix theme and a VoidmixProvider.",
      "Import " +
        spec.name +
        " from ./features/" +
        slug +
        " and supply page (a route string), go (navigate) and scope (unique demo namespace).",
      "Routes: " + spec.routes.join(", "),
      "Use fictional data only. Replace local storage and simulated actions with authenticated services.",
    ].join("\n\n");
    const content = [
      ...[...files].map(([file, content]) => ({ path: "src/" + file, content })),
      { path: "README.md", content: readme },
      {
        path: "source.json",
        content: JSON.stringify(
          { id, dependencies, files: [...files.keys()], routes: spec.routes },
          null,
          2,
        ),
      },
    ];
    assets.set(path, Buffer.from(await createZipBlob(content).arrayBuffer()));
  }
  for (const slug of ["fields", "symbols"])
    rows.push({
      id: "components/" + slug,
      title: slug === "fields" ? "Form controls" : "Symbol library",
      tags:
        slug === "fields"
          ? ["表单", "wizard", "autocomplete", "phone", "cascader"]
          : ["图标", "icons"],
      download: "/docs/workspace",
    });
  for (const [slug, spec] of Object.entries(templates))
    rows.push({
      id: "templates/" + slug,
      title: spec.title,
      tags: spec.modules,
      download: "/downloads/templates/" + slug + ".zip",
    });
  rows.push({
    id: "templates/marketing",
    title: "Marketing",
    tags: ["官网"],
    download: "/downloads/product-page.zip",
  });
  for (const id of Object.keys(items).sort()) {
    if (id.startsWith("solution/")) continue;
    const info = JSON.parse(blobs[items[id]["source.json"]]);
    rows.push({
      id,
      title: id.split("/")[1].replaceAll("-", " "),
      tags: id.split(/[-/]/).flatMap((word) => {
        const aliases: Record<string, string> = {
          blocks: "区块",
          screens: "页面",
          auth: "认证",
          login: "登录",
          settings: "设置",
          dashboard: "仪表盘",
          agent: "智能体",
          chat: "聊天",
          projects: "项目",
          team: "团队",
          directory: "通讯录",
          files: "文件",
          billing: "账单",
          pricing: "价格",
          hero: "首页",
          account: "账户",
          approval: "审批",
          history: "历史",
          calendar: "日历",
          task: "任务",
          developer: "开发者",
          keys: "密钥",
          table: "表格",
          form: "表单",
          members: "成员",
          inbox: "收件箱",
          search: "搜索",
          notifications: "通知",
        };
        return aliases[word] ? [aliases[word]] : [];
      }),
      files: info.files,
      download: !info.workspace ? "/downloads/" + id + ".zip" : "/downloads/workspace.zip",
    });
  }
  assets.set("library.json", Buffer.from(JSON.stringify(rows)));
  return assets;
}
async function workspaceFiles(appDir: string) {
  const temp = mkdtempSync(join(tmpdir(), "voidmix-archive-"));
  try {
    await promisify(execFile)(
      "bun",
      ["scripts/voidmix.ts", "create", "workspace", "--cwd", temp, "--write"],
      { cwd: resolve(appDir, "../..") },
    );
    const src = join(temp, "workspace");
    const entries = readdirSync(src, { recursive: true, encoding: "utf8", withFileTypes: true })
      .filter((file) => file.isFile())
      .map((file) => {
        const path = join(file.parentPath, file.name);
        return {
          path: path.slice(src.length + 1).replaceAll("\\", "/"),
          content: readFileSync(path),
        };
      });
    return entries;
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

type WorkspaceFiles = Awaited<ReturnType<typeof workspaceFiles>>;
async function archivePreset(appDir: string, files: WorkspaceFiles, preset: string) {
  if (preset === "workspace") return Buffer.from(await createZipBlob(files).arrayBuffer());
  const entries = [...starterFiles(resolve(appDir, "../.."), preset)].map(([path, content]) => ({
    path,
    content: Buffer.from(content),
  }));
  entries.push(files.find((f) => f.path === "voidmix-ui.tgz")!);
  return Buffer.from(await createZipBlob(entries).arrayBuffer());
}
export async function workspaceArchive(appDir: string) {
  return archivePreset(appDir, await workspaceFiles(appDir), "workspace");
}
async function compile(appDir: string) {
  const result = await build({
    root: resolve(appDir, "../../examples/workspace"),
    base: "/workspace/",
    configFile: false,
    envDir: false,
    logLevel: "error",
    resolve: { conditions: ["source", ...defaultClientConditions] },
    plugins: [
      {
        name: "solution-screens",
        enforce: "pre",
        transform(code, id) {
          if (id.endsWith("/examples/workspace/src/styles.css"))
            return code + '\n@source "../../solutions";';
        },
        resolveId(id, importer) {
          if (importer?.includes("/examples/solutions/") && /^\.\.\/(screens|blocks)\//.test(id))
            return resolve(appDir, "../../examples/workspace/src", id.slice(3) + ".tsx");
        },
      },
      voidmix(),
      tailwind(),
    ],
    build: {
      write: false,
      cssCodeSplit: false,
      rolldownOptions: {
        output: {
          assetFileNames: (asset) =>
            asset.names.some((n) => n.endsWith(".css"))
              ? "assets/index-[hash].css"
              : "assets/[name]-[hash][extname]",
        },
        input: ["index.html", "library.html"].map((path) =>
          resolve(appDir, "../../examples/workspace", path),
        ),
      },
    },
  });
  if (Array.isArray(result) || !("output" in result))
    throw Error("Expected a single workspace build");
  const files = new Map<string, Buffer>();
  for (const asset of result.output) {
    files.set(asset.fileName, Buffer.from(asset.type === "asset" ? asset.source : asset.code));
  }
  return files;
}

export async function writeWorkspace(appDir: string, publicDir: string) {
  const [files, entries, registry] = await Promise.all([
    compile(appDir),
    workspaceFiles(appDir),
    registryAssets(appDir),
  ]);
  for (const [path, bytes] of files) {
    const dest = join(publicDir, "workspace", path);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, bytes);
  }
  mkdirSync(join(publicDir, "downloads"), { recursive: true });
  for (const preset of ["workspace", ...presets]) {
    const file = join(
      publicDir,
      "downloads",
      preset === "workspace" ? "workspace.zip" : "templates/" + preset + ".zip",
    );
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, await archivePreset(appDir, entries, preset));
  }
  for (const [name, body] of registry) {
    const file = join(publicDir, "downloads", name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, body);
  }
}

export function workspacePreview(appDir: string): Plugin {
  let assets: ReturnType<typeof compile> | undefined;
  let archive: ReturnType<typeof workspaceFiles> | undefined;
  let registry: ReturnType<typeof registryAssets> | undefined;
  return {
    name: "voidmix:workspace",
    apply: "serve",
    configureServer(server) {
      server.watcher.on("all", (_, file) => {
        if (
          file.includes("/examples/workspace/") ||
          file.includes("/examples/solutions/") ||
          file.endsWith("/scripts/solutions.ts") ||
          file.endsWith("/scripts/starter-files.ts") ||
          file.includes("/packages/ui/src/") ||
          file.endsWith("/scripts/voidmix.ts")
        ) {
          assets = undefined;
          archive = undefined;
          registry = undefined;
        }
      });
      server.middlewares.use(async (req, res, next) => {
        const path = req.url?.split("?")[0];
        try {
          if (
            path &&
            /^\/downloads\/(?:registry\.json|library\.json|voidmix\.ts|solution\/[a-z-]+\.zip)$/.test(
              path,
            )
          ) {
            const key = path.slice("/downloads/".length);
            const body = (await (registry ??= registryAssets(appDir))).get(key);
            if (!body) return next();
            res.setHeader(
              "Content-Type",
              key.endsWith(".zip")
                ? "application/zip"
                : key.endsWith(".ts")
                  ? "text/plain"
                  : "application/json",
            );
            res.end(body);
          } else if (
            path === "/downloads/workspace.zip" ||
            presets.some((id) => path === "/downloads/templates/" + id + ".zip")
          ) {
            const preset = path!.split("/").at(-1)!.slice(0, -4);
            const file = await archivePreset(
              appDir,
              await (archive ??= workspaceFiles(appDir)),
              preset,
            );
            res.setHeader("Content-Type", "application/zip");
            res.end(file);
          } else if (path?.startsWith("/workspace/")) {
            const name = path.slice("/workspace/".length) || "index.html";
            const file = (await (assets ??= compile(appDir))).get(name);
            if (!file) return next();
            res.setHeader(
              "Content-Type",
              name.endsWith(".css")
                ? "text/css"
                : name.endsWith(".js")
                  ? "text/javascript"
                  : name.endsWith(".woff2")
                    ? "font/woff2"
                    : "text/html",
            );
            res.end(file);
          } else next();
        } catch (error) {
          archive = undefined;
          registry = undefined;
          assets = undefined;
          next(error);
        }
      });
    },
  };
}
