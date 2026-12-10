import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { normalizePath, type Plugin } from "vite";
import { createScreenSourceCatalog } from "./screen-source-catalog.ts";
import { buildFullShadcnRegistry } from "./shadcn-registry.ts";

const moduleName = "virtual:voidmix-screen-sources";
const virtualId = "\0" + moduleName;
const filePrefix = "virtual:voidmix-screen-source/";
const registryModuleName = "virtual:voidmix-registry";
const registryVirtualId = "\0" + registryModuleName;

function registryReaderModule(fixedDir?: string) {
  if (!fixedDir) {
    // Production builds serve /r/*.json directly from Cloudflare Static Assets.
    return "export async function readRegistryItem() { return null; }\n";
  }

  return `import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const routePattern = /^(?:index|registry|theme|(?:(?:components|blocks|illustrations|motion|screens)\\/)?[a-z0-9-]+)\\.json$/;
const registryDir = ${JSON.stringify(fixedDir)};

export async function readRegistryItem(rawPath) {
  const rel = rawPath.replace(/^\\/+|\\/+$/g, "");
  if (!routePattern.test(rel)) return null;
  const abs = join(registryDir, rel);
  return existsSync(abs) ? readFileSync(abs, "utf8") : null;
}
`;
}

function bundleSources(sources: Map<string, string>, emitGroup: (json: string) => string) {
  // Keep the manifest small by grouping text files into cacheable assets.
  const maxBytes = 192 * 1024;
  const urls = new Map<string, string>();
  let group: Record<string, string> = {};
  let bytes = 0;

  function flush() {
    const paths = Object.keys(group);
    if (paths.length === 0) return;
    const url = emitGroup(JSON.stringify(group));
    for (const path of paths) urls.set(path, url);
    group = {};
    bytes = 0;
  }

  for (const [path, source] of sources) {
    const size = Buffer.byteLength(source);
    if (bytes + size > maxBytes) flush();
    group[path] = source;
    bytes += size;
  }
  flush();
  return urls;
}

export function screenSourcesPlugin(appDir: string): Plugin {
  let catalog: ReturnType<typeof createScreenSourceCatalog> | undefined;
  let devRegistryWritten: Promise<string> | undefined;
  const watched = new Set<string>();
  const sourceDirectories = ["screens", "examples"].map(
    (dir) => normalizePath(join(appDir, "src", dir)) + "/",
  );
  const uiSrcDirectory = normalizePath(resolve(appDir, "../../packages/ui/src")) + "/";
  let sourcePaths: string[] = [];

  function getCatalog(watch?: (file: string) => void) {
    catalog ??= createScreenSourceCatalog(appDir, (file) => {
      watched.add(normalizePath(file));
      watch?.(file);
    });
    return catalog;
  }

  function ensureDevRegistry(cacheDir: string) {
    const outDir = join(cacheDir, "voidmix-registry");
    devRegistryWritten ??= getCatalog()
      .then(({ filesByScreen, sources }) => buildFullShadcnRegistry(appDir, filesByScreen, sources))
      .then(({ files }) => {
        for (const [relPath, content] of files) {
          const dest = join(outDir, relPath);
          mkdirSync(dirname(dest), { recursive: true });
          writeFileSync(dest, content);
        }
        return outDir;
      });
    return devRegistryWritten;
  }

  return {
    name: "voidmix:screen-sources",
    resolveId(id) {
      if (id === moduleName || id === registryModuleName || id.startsWith(filePrefix)) {
        return "\0" + id;
      }
    },
    async load(id) {
      if (id === registryVirtualId) {
        if (this.environment.name === "client") {
          return "export async function readRegistryItem() { return null; }";
        }
        if (this.environment.mode === "dev") {
          const dir = await ensureDevRegistry(this.environment.config.cacheDir);
          return registryReaderModule(dir);
        }
        return registryReaderModule();
      }

      const fileModule = id.startsWith("\0" + filePrefix);
      if (!fileModule && id !== virtualId) return;
      if (this.environment.name !== "client") {
        return "export const filesByScreen = {}, loadSource = {};";
      }

      const { filesByScreen, sources } = await getCatalog((file) => this.addWatchFile(file));
      sourcePaths = Array.from(sources.keys());
      if (fileModule) {
        const path = id.slice(filePrefix.length + 1);
        const code = sources.get(path);
        if (code === undefined) throw new Error("Unknown Screen source " + path);
        return "export default " + JSON.stringify(code) + ";";
      }

      const build = this.environment.mode === "build";
      const urls = build
        ? bundleSources(sources, (source) => {
            const hash = createHash("sha256").update(source).digest("hex").slice(0, 16);
            const filename = `${this.environment.config.build.assetsDir}/screen-sources-${hash}.json`;
            this.emitFile({ type: "asset", fileName: filename, source });
            return this.environment.config.base + filename;
          })
        : undefined;
      const sourceEntries = sourcePaths.map((path) => {
        if (urls) {
          return `  ${JSON.stringify(path)}: () => fetchSource(${JSON.stringify(urls.get(path))}, ${JSON.stringify(path)}),`;
        }
        return `  ${JSON.stringify(path)}: () => import(${JSON.stringify(filePrefix + path)}).then((module) => module.default),`;
      });
      return [
        build
          ? `const groups = new Map();
async function fetchSource(url, path) {
  if (!groups.has(url)) {
    groups.set(url, fetch(url).then((response) => {
      if (!response.ok) throw new Error(\`Source request failed (\${response.status})\`);
      return response.json();
    }).catch((error) => {
      groups.delete(url);
      throw error;
    }));
  }
  const source = (await groups.get(url))[path];
  if (typeof source !== "string") throw new Error("Source file is missing");
  return source;
}`
          : "",
        `export const filesByScreen = ${JSON.stringify(filesByScreen)};`,
        "export const loadSource = {",
        ...sourceEntries,
        "};",
      ].join("\n");
    },
    hotUpdate({ file, modules, type }) {
      const path = normalizePath(file);
      const uiChanged = path.startsWith(uiSrcDirectory);
      const newSource =
        type === "create" &&
        /\.(tsx?|css)$/.test(path) &&
        sourceDirectories.some((dir) => path.startsWith(dir));
      const screenChanged = newSource || watched.has(path);

      if (uiChanged || screenChanged) {
        devRegistryWritten = undefined;
      }
      if (this.environment.name === "ssr" && (uiChanged || screenChanged)) {
        const mod = this.environment.moduleGraph.getModuleById(registryVirtualId);
        if (mod) return [...new Set([...modules, mod])];
        return;
      }
      if (this.environment.name !== "client" || !screenChanged) return;
      catalog = undefined;
      const graph = this.environment.moduleGraph;
      const affected = [
        ...modules,
        graph.getModuleById(virtualId),
        ...sourcePaths.map((path) => graph.getModuleById("\0" + filePrefix + path)),
      ];
      return [...new Set(affected.filter((module) => module !== undefined))];
    },
  };
}
