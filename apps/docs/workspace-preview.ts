import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve, join } from "node:path";
import { promisify } from "node:util";
import { build, defaultClientConditions, type Plugin } from "vite";
import tailwind from "@tailwindcss/vite";
import { voidmix } from "../../packages/ui/src/vite.ts";
import { createZipBlob } from "./src/docs/mini-zip.ts";

export async function workspaceArchive(appDir: string) {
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
    return Buffer.from(await createZipBlob(entries).arrayBuffer());
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

async function compile(appDir: string) {
  const result = await build({
    root: resolve(appDir, "../../examples/workspace"),
    base: "/workspace/",
    configFile: false,
    envDir: false,
    logLevel: "error",
    resolve: { conditions: ["source", ...defaultClientConditions] },
    plugins: [voidmix(), tailwind()],
    build: { write: false },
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
  const [files, zip] = await Promise.all([compile(appDir), workspaceArchive(appDir)]);
  for (const [path, bytes] of files) {
    const dest = join(publicDir, "workspace", path);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, bytes);
  }
  mkdirSync(join(publicDir, "downloads"), { recursive: true });
  writeFileSync(join(publicDir, "downloads/workspace.zip"), zip);
}

export function workspacePreview(appDir: string): Plugin {
  let assets: ReturnType<typeof compile> | undefined;
  let archive: ReturnType<typeof workspaceArchive> | undefined;
  return {
    name: "voidmix:workspace",
    apply: "serve",
    configureServer(server) {
      server.watcher.on("all", (_, file) => {
        if (
          file.includes("/examples/workspace/") ||
          file.includes("/packages/ui/src/") ||
          file.endsWith("/scripts/voidmix.ts")
        ) {
          assets = undefined;
          archive = undefined;
        }
      });
      server.middlewares.use(async (req, res, next) => {
        const path = req.url?.split("?")[0];
        try {
          if (path === "/downloads/workspace.zip") {
            const file = await (archive ??= workspaceArchive(appDir));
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
          assets = undefined;
          next(error);
        }
      });
    },
  };
}
