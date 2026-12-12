import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { dirname, extname, join, relative, resolve } from "node:path";

export type VoidmixViteOptions = {
  /**
   * Extra directories or files to scan for `@voidmix/ui` and `@voidmix/charts`
   * imports (relative to the Vite root or absolute). By default the plugin
   * scans the Vite root and any local directories referenced by CSS `@import`
   * / `@source` directives.
   */
  include?: string[];
  /**
   * Package names to optimize. Defaults to `["@voidmix/ui", "@voidmix/charts"]`.
   */
  packages?: string[];
};

type AliasEntry = {
  find: string | RegExp;
  replacement: string;
};

type MinimalResolvedConfig = {
  root: string;
  cacheDir: string;
};

type MinimalWatcher = {
  add: (paths: string | readonly string[]) => void;
};

type MinimalModuleNode = {
  importers?: Set<MinimalModuleNode>;
};

type MinimalModuleGraph = {
  getModulesByFile: (file: string) => Set<MinimalModuleNode> | undefined;
  invalidateModule: (mod: MinimalModuleNode) => void;
};

type MinimalDevServer = {
  watcher: MinimalWatcher;
  moduleGraph: MinimalModuleGraph;
  ws: { send: (payload: { type: string }) => void };
};

type MinimalVitePlugin = {
  name: string;
  config?: (
    userConfig: { root?: string; cacheDir?: string },
    env: { command: string; mode: string },
  ) => { resolve?: { alias?: AliasEntry[] } };
  configResolved?: (config: MinimalResolvedConfig) => void;
  configureServer?: (server: MinimalDevServer) => void;
  watchChange?: (id: string, change: { event: "create" | "update" | "delete" }) => void;
};

const DEFAULT_PACKAGES = ["@voidmix/ui", "@voidmix/charts"] as const;

const SOURCE_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mts",
  ".mjs",
  ".cts",
  ".cjs",
  ".mdx",
]);

const IGNORED_DIRS = new Set([
  ".git",
  ".next",
  ".nuxt",
  ".output",
  ".source",
  ".svelte-kit",
  ".turbo",
  ".vite",
  ".wrangler",
  "build",
  "coverage",
  "dist",
  "node_modules",
  "playwright-report",
  "target",
  "test-results",
]);

const CSS_IMPORT_RE = /@import\s+(?:url\(\s*)?["']([^"']+)["']\s*\)?[^;]*;/g;
const CSS_SOURCE_RE = /@source\s+(?!not\b)(?!inline\()(["'])([^"']+)\1\s*;/g;
const RELATIVE_JS_IMPORT_RE = /(?:\bfrom\s*|\bimport\s*|\bimport\s*\(\s*)["'](\.\.?\/[^"']+)["']/g;

function toPosix(filePath: string): string {
  return filePath.replaceAll("\\", "/");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isInsideNodeModules(filePath: string): boolean {
  const normalized = toPosix(filePath);
  return normalized.includes("/node_modules/");
}

function safeRealpath(filePath: string): string {
  try {
    return realpathSync(filePath);
  } catch {
    return resolve(filePath);
  }
}

function isFile(filePath: string): boolean {
  try {
    return statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function isDirectory(filePath: string): boolean {
  try {
    return statSync(filePath).isDirectory();
  } catch {
    return false;
  }
}

function cacheDirForPackage(cacheDir: string, pkgName: string): string {
  return join(cacheDir, "voidmix-sources", pkgName.replace(/^@/, "").replaceAll("/", "-"));
}

function buildImportRegex(packages: readonly string[]): RegExp {
  const names = packages.map(escapeRegExp).join("|");
  return new RegExp(
    `\\b(?:import|export)\\b([^;'"\`]*?)["']((?:${names})(?:\\/[^"']+)?)["']|\\b(?:import|require)\\s*\\(\\s*["']((?:${names})(?:\\/[^"']+)?)["']\\s*\\)`,
    "g",
  );
}

function extractPackageSpecifiers(source: string, importRe: RegExp): Set<string> {
  const found = new Set<string>();
  importRe.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = importRe.exec(source)) !== null) {
    const clause = match[1];
    const spec = match[2] ?? match[3];
    if (!spec || spec.endsWith(".css") || spec.endsWith("/vite")) continue;
    // Skip pure `import type ...` and `export type ...` statements.
    if (clause !== undefined) {
      const decl = clause.trim();
      if (/^type(?:\s|\{)/.test(decl)) continue;
      const named = /^\{([^}]*)\}\s*from$/.exec(decl);
      if (
        named &&
        named[1]!.split(",").every((item) => !item.trim() || /^type\s+(?!as\b)/.test(item.trim()))
      )
        continue;
    }
    found.add(spec);
  }
  return found;
}

function walkFiles(
  entry: string,
  predicate: (filePath: string) => boolean,
  out: string[] = [],
  visitedDirs = new Set<string>(),
): string[] {
  if (!existsSync(entry)) return out;
  if (isFile(entry)) {
    if (predicate(entry)) out.push(entry);
    return out;
  }
  const realDir = safeRealpath(entry);
  if (visitedDirs.has(realDir)) return out;
  visitedDirs.add(realDir);

  let entries;
  try {
    entries = readdirSync(entry, { withFileTypes: true });
  } catch {
    return out;
  }

  for (const item of entries) {
    if (IGNORED_DIRS.has(item.name)) continue;
    const full = join(entry, item.name);
    if (item.isDirectory()) {
      walkFiles(full, predicate, out, visitedDirs);
    } else if (item.isFile() || (item.isSymbolicLink() && isFile(full))) {
      if (predicate(full)) out.push(full);
    }
  }
  return out;
}

function resolveCssImport(specifier: string, fromCssFile: string): string | null {
  if (specifier.startsWith("http://") || specifier.startsWith("https://")) return null;
  if (specifier.startsWith(".") || specifier.startsWith("/")) {
    const candidate = resolve(dirname(fromCssFile), specifier);
    return isFile(candidate) ? candidate : null;
  }
  try {
    const req = createRequire(fromCssFile);
    const resolved = req.resolve(specifier);
    return isFile(resolved) ? resolved : null;
  } catch {
    return null;
  }
}

function isSource(file: string) {
  return SOURCE_EXTENSIONS.has(extname(file)) && !/\.d\.[cm]?ts$/.test(file);
}

function discoverScanRoots(root: string, extraIncludes: readonly string[]) {
  const scanRoots = new Set<string>([resolve(root)]);
  for (const entry of extraIncludes) {
    const resolved = resolve(root, entry);
    if (existsSync(resolved)) scanRoots.add(resolved);
  }

  const visitedCss = new Set<string>();
  const files = walkFiles(root, (file) => file.endsWith(".css") || isSource(file));
  const queue = files.filter((file) => file.endsWith(".css"));

  while (queue.length > 0) {
    const cssFile = queue.pop()!;
    const realCss = safeRealpath(cssFile);
    if (visitedCss.has(realCss)) continue;
    visitedCss.add(realCss);

    let content: string;
    try {
      content = readFileSync(cssFile, "utf8");
    } catch {
      continue;
    }

    const cssDir = dirname(cssFile);

    CSS_SOURCE_RE.lastIndex = 0;
    let sourceMatch: RegExpExecArray | null;
    while ((sourceMatch = CSS_SOURCE_RE.exec(content)) !== null) {
      const target = sourceMatch[2];
      if (!target || target.includes("*")) continue;
      const resolvedTarget = resolve(cssDir, target);
      if (existsSync(resolvedTarget) && !isInsideNodeModules(safeRealpath(resolvedTarget))) {
        scanRoots.add(resolvedTarget);
      }
    }

    CSS_IMPORT_RE.lastIndex = 0;
    let importMatch: RegExpExecArray | null;
    while ((importMatch = CSS_IMPORT_RE.exec(content)) !== null) {
      const spec = importMatch[1];
      if (!spec || spec === "tailwindcss") continue;
      const resolvedImport = resolveCssImport(spec, cssFile);
      if (!resolvedImport) continue;
      const realImport = safeRealpath(resolvedImport);
      // Follow workspace CSS files (symlinked outside node_modules) so monorepo packages
      // such as `@app/ui/theme.css` have their local `@source` roots discovered automatically.
      if (!isInsideNodeModules(realImport)) {
        queue.push(realImport);
      }
    }
  }

  return { scanRoots, files };
}

type PackageManifest = {
  root: string;
  exports: Record<string, unknown>;
};

function findPackageRootFromFile(startFile: string, pkgName: string): string | null {
  let dir = dirname(safeRealpath(startFile));
  while (true) {
    const candidate = join(dir, "package.json");
    if (isFile(candidate)) {
      try {
        const parsed = JSON.parse(readFileSync(candidate, "utf8")) as { name?: string };
        if (parsed.name === pkgName) return dir;
      } catch {
        // Keep walking up.
      }
    }
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function findPackageRootInNodeModules(startDir: string, pkgName: string): string | null {
  let dir = resolve(startDir);
  while (true) {
    const candidate = join(dir, "node_modules", ...pkgName.split("/"), "package.json");
    if (isFile(candidate)) return dirname(safeRealpath(candidate));
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function loadPackageManifest(
  pkgName: string,
  fromPaths: readonly string[],
  cache: Map<string, PackageManifest | null>,
): PackageManifest | null {
  if (cache.has(pkgName)) return cache.get(pkgName) ?? null;

  let pkgRoot: string | null = null;
  for (const base of fromPaths) {
    try {
      const req = createRequire(join(base, "package.json"));
      const entry = req.resolve(pkgName);
      pkgRoot = findPackageRootFromFile(entry, pkgName);
      if (pkgRoot) break;
    } catch {
      // Fallback to direct node_modules lookup when "." is not exported.
    }
    pkgRoot = findPackageRootInNodeModules(base, pkgName);
    if (pkgRoot) break;
  }

  if (!pkgRoot) {
    cache.set(pkgName, null);
    return null;
  }

  try {
    const parsed = JSON.parse(readFileSync(join(pkgRoot, "package.json"), "utf8")) as {
      exports?: Record<string, unknown>;
    };
    const manifest: PackageManifest = {
      root: pkgRoot,
      exports: parsed.exports ?? {},
    };
    cache.set(pkgName, manifest);
    return manifest;
  } catch {
    cache.set(pkgName, null);
    return null;
  }
}

function unwrapExportTargets(target: unknown): string[] {
  if (typeof target === "string") return [target];
  if (target && typeof target === "object") {
    const record = target as Record<string, unknown>;
    return [
      ...unwrapExportTargets(record.import),
      ...unwrapExportTargets(record.default),
      ...unwrapExportTargets(record.module),
      ...unwrapExportTargets(record.source),
    ];
  }
  return [];
}

function resolvePackageSubpath(manifest: PackageManifest, subpath: string): string | null {
  const key = subpath ? `./${subpath}` : ".";

  for (const exact of unwrapExportTargets(manifest.exports[key])) {
    const resolved = resolve(manifest.root, exact);
    if (isFile(resolved)) return resolved;
  }

  for (const [pattern, rawTarget] of Object.entries(manifest.exports)) {
    const starIndex = pattern.indexOf("*");
    if (starIndex === -1) continue;
    const prefix = pattern.slice(0, starIndex);
    const suffix = pattern.slice(starIndex + 1);
    if (!key.startsWith(prefix) || !key.endsWith(suffix)) continue;
    const matched = key.slice(prefix.length, key.length - suffix.length);
    for (const target of unwrapExportTargets(rawTarget)) {
      const resolved = resolve(manifest.root, target.replaceAll("*", matched));
      if (isFile(resolved)) return resolved;
    }
  }

  return null;
}

function resolveRelativeJsFile(fromFile: string, specifier: string): string | null {
  const base = resolve(dirname(fromFile), specifier);
  const candidates = [
    base,
    `${base}.js`,
    `${base}.mjs`,
    `${base}.tsx`,
    `${base}.ts`,
    join(base, "index.js"),
    join(base, "index.mjs"),
    join(base, "index.tsx"),
    join(base, "index.ts"),
  ];
  for (const candidate of candidates) {
    if (isFile(candidate) && !candidate.endsWith(".d.ts")) return candidate;
  }
  return null;
}

function collectTransitivePackageFiles(
  entryFiles: readonly string[],
  pkgRoot: string,
  dependencyCache: Map<string, string[]>,
): string[] {
  const normalizedRoot = `${toPosix(pkgRoot)}/`;
  const visited = new Set<string>();
  const queue = [...entryFiles];

  while (queue.length > 0) {
    const current = queue.pop()!;
    const realCurrent = safeRealpath(current);
    if (visited.has(realCurrent)) continue;
    if (!toPosix(realCurrent).startsWith(normalizedRoot)) continue;
    visited.add(realCurrent);

    let deps = dependencyCache.get(realCurrent);
    if (!deps) {
      deps = [];
      try {
        const source = readFileSync(realCurrent, "utf8");
        RELATIVE_JS_IMPORT_RE.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = RELATIVE_JS_IMPORT_RE.exec(source)) !== null) {
          const spec = match[1];
          if (!spec || spec.endsWith(".css") || spec.endsWith(".json")) continue;
          const target = resolveRelativeJsFile(realCurrent, spec);
          if (target) deps.push(target);
        }
      } catch {
        // Ignore unreadable files.
      }
      dependencyCache.set(realCurrent, deps);
    }

    for (const dep of deps) {
      queue.push(dep);
    }
  }

  return [...visited].sort();
}

function renderPackageArtifacts(
  pkgName: string,
  pkgRoot: string | null,
  files: readonly string[],
): { css: string; scanJs: string } {
  const header = `/* Auto-generated by @voidmix/ui/vite for ${pkgName} — do not edit. */\n`;
  if (files.length === 0) {
    return {
      css: `${header}/* No ${pkgName} components imported yet. */\n`,
      scanJs: "// No components imported.\n",
    };
  }
  const labels = files.map((file) => (pkgRoot ? toPosix(relative(pkgRoot, file)) : toPosix(file)));
  const comment = `/* Sources:\n${labels.map((label) => ` * - ${label}`).join("\n")}\n */\n`;
  // Emit a single isolated scan file inside the cache folder instead of pointing
  // `@source` into `node_modules/@voidmix/ui/dist/`. Tailwind Oxide un-ignores
  // ancestor directories referenced by `@source`, which would otherwise cause a
  // default `**/*` root scan to walk every file in `dist/`.
  const scanChunks: string[] = [];
  for (let i = 0; i < files.length; i++) {
    try {
      scanChunks.push(`// ${labels[i]}\n${readFileSync(files[i]!, "utf8")}`);
    } catch {
      // Skip unreadable files.
    }
  }
  return {
    css: `${header}${comment}@source "./scan.js";\n`,
    scanJs: `${scanChunks.join("\n")}\n`,
  };
}

function writeIfChanged(filePath: string, content: string): boolean {
  mkdirSync(dirname(filePath), { recursive: true });
  if (existsSync(filePath)) {
    try {
      if (readFileSync(filePath, "utf8") === content) return false;
    } catch {
      // Fall through and rewrite.
    }
  }
  writeFileSync(filePath, content, "utf8");
  return true;
}

/**
 * Vite plugin that optimizes Tailwind CSS v4 scanning for `@voidmix/ui` (and
 * `@voidmix/charts`) by replacing `@import "@voidmix/ui/source.css"` with
 * exact per-file `@source` directives for only the components actually imported
 * by your application and their transitive internal helpers.
 *
 * Works in any position in the Vite `plugins` array and supports both `vite build`
 * and `vite dev` HMR.
 */
export function voidmix(options: VoidmixViteOptions = {}): MinimalVitePlugin {
  const packages = options.packages?.length ? options.packages : [...DEFAULT_PACKAGES];
  const extraIncludes = options.include ?? [];
  const importRe = buildImportRegex(packages);

  let root = process.cwd();
  let cacheDir = resolve(root, "node_modules/.vite");
  let outputByPackage = new Map<string, string>();
  let themeWrapperFile = "";
  let scanRoots = new Set<string>();
  const fileSpecifiers = new Map<string, Set<string>>();
  const manifestCache = new Map<string, PackageManifest | null>();
  const transitiveDepCache = new Map<string, string[]>();
  const scannedDependencies = new Set<string>();
  let devServer: MinimalDevServer | null = null;

  function initOutputPaths(nextRoot: string, nextCacheDir: string) {
    root = resolve(nextRoot);
    cacheDir = resolve(root, nextCacheDir);
    outputByPackage = new Map(
      packages.map((pkg) => [pkg, join(cacheDirForPackage(cacheDir, pkg), "index.css")]),
    );
    themeWrapperFile = join(cacheDirForPackage(cacheDir, "@voidmix/ui"), "theme.css");
  }

  function scanSingleFile(filePath: string): boolean {
    const key = resolve(filePath);
    if (!isFile(key)) {
      return fileSpecifiers.delete(key);
    }
    let nextSpecs: Set<string>;
    try {
      nextSpecs = extractPackageSpecifiers(readFileSync(key, "utf8"), importRe);
    } catch {
      nextSpecs = new Set();
    }
    const prevSpecs = fileSpecifiers.get(key);
    if (
      prevSpecs &&
      prevSpecs.size === nextSpecs.size &&
      [...nextSpecs].every((item) => prevSpecs.has(item))
    ) {
      return false;
    }
    if (nextSpecs.size === 0) {
      fileSpecifiers.delete(key);
      return Boolean(prevSpecs && prevSpecs.size > 0);
    }
    fileSpecifiers.set(key, nextSpecs);
    return true;
  }

  function emitSourceFiles(): string[] {
    const searchBases = [root, ...scanRoots].filter((dir) => isDirectory(dir));
    const entryFilesByPkg = new Map<string, Set<string>>(
      packages.map((pkg) => [pkg, new Set<string>()]),
    );

    for (const specs of fileSpecifiers.values()) {
      for (const spec of specs) {
        for (const pkg of packages) {
          if (spec !== pkg && !spec.startsWith(`${pkg}/`)) continue;
          const manifest = loadPackageManifest(pkg, searchBases, manifestCache);
          if (!manifest) continue;
          const subpath = spec === pkg ? "" : spec.slice(pkg.length + 1);
          const resolved = resolvePackageSubpath(manifest, subpath);
          if (resolved) entryFilesByPkg.get(pkg)?.add(resolved);
          break;
        }
      }
    }

    const changedOutputs: string[] = [];
    scannedDependencies.clear();
    for (const pkg of packages) {
      const outFile = outputByPackage.get(pkg);
      if (!outFile) continue;
      const manifest = loadPackageManifest(pkg, searchBases, manifestCache);
      const entries = [...(entryFilesByPkg.get(pkg) ?? [])];
      const transitive = manifest
        ? collectTransitivePackageFiles(entries, manifest.root, transitiveDepCache)
        : [];
      for (const file of transitive) scannedDependencies.add(file);
      const { css, scanJs } = renderPackageArtifacts(pkg, manifest?.root ?? null, transitive);
      const scanChanged = writeIfChanged(join(dirname(outFile), "scan.js"), scanJs);
      const cssChanged = writeIfChanged(outFile, css);
      if (cssChanged || scanChanged) {
        changedOutputs.push(outFile);
      }
    }

    if (packages.includes("@voidmix/ui") && themeWrapperFile) {
      const uiManifest = loadPackageManifest("@voidmix/ui", searchBases, manifestCache);
      const realThemeCss = uiManifest ? resolvePackageSubpath(uiManifest, "theme.css") : null;
      if (realThemeCss) {
        const themeDir = dirname(themeWrapperFile);
        const toRel = (target: string) => {
          const rel = toPosix(relative(themeDir, target));
          return rel.startsWith(".") ? rel : `./${rel}`;
        };
        const imports = [`@import "${toRel(realThemeCss)}";`];
        for (const pkg of packages) {
          const pkgSource = outputByPackage.get(pkg);
          if (pkgSource) imports.push(`@import "${toRel(pkgSource)}";`);
        }
        const wrapperCss = `/* Auto-generated by @voidmix/ui/vite — do not edit. */\n${imports.join("\n")}\n`;
        if (writeIfChanged(themeWrapperFile, wrapperCss)) {
          changedOutputs.push(themeWrapperFile);
        }
      }
    }

    return changedOutputs;
  }

  function fullScan(): string[] {
    const discovered = discoverScanRoots(root, extraIncludes);
    scanRoots = discovered.scanRoots;
    manifestCache.clear();
    transitiveDepCache.clear();
    fileSpecifiers.clear();
    const seen = new Set<string>();
    for (const entry of scanRoots) {
      const files = entry === root ? discovered.files.filter(isSource) : walkFiles(entry, isSource);
      for (const file of files) {
        const key = resolve(file);
        if (seen.has(key)) continue;
        seen.add(key);
        scanSingleFile(key);
      }
    }
    return emitSourceFiles();
  }

  function isInsideScanRoots(filePath: string): boolean {
    const resolved = toPosix(resolve(filePath));
    for (const entry of scanRoots) {
      const base = toPosix(resolve(entry));
      if (resolved === base || resolved.startsWith(`${base}/`)) return true;
    }
    return false;
  }

  function invalidateGeneratedOutputs(changedOutputs: readonly string[]) {
    if (!devServer || changedOutputs.length === 0) return;
    let invalidated = false;
    for (const file of changedOutputs) {
      const mods = devServer.moduleGraph.getModulesByFile(file);
      if (!mods) continue;
      for (const mod of mods) {
        devServer.moduleGraph.invalidateModule(mod);
        invalidated = true;
        if (mod.importers) {
          for (const importer of mod.importers) {
            devServer.moduleGraph.invalidateModule(importer);
          }
        }
      }
    }
    if (!invalidated) {
      // Tailwind CSS inlines @import dependencies into the root CSS module, so find
      // CSS modules in the graph and invalidate them to trigger a Tailwind rebuild.
      for (const entry of scanRoots) {
        for (const cssFile of walkFiles(entry, (file) => file.endsWith(".css"))) {
          const mods = devServer.moduleGraph.getModulesByFile(resolve(cssFile));
          if (!mods) continue;
          for (const mod of mods) {
            devServer.moduleGraph.invalidateModule(mod);
          }
        }
      }
    }
    devServer.ws.send({ type: "full-reload" });
  }

  return {
    name: "@voidmix/ui:vite",
    config(userConfig) {
      initOutputPaths(
        userConfig.root ?? process.cwd(),
        userConfig.cacheDir ?? "node_modules/.vite",
      );
      const aliases: AliasEntry[] = packages.map((pkg) => ({
        find: new RegExp(`^${escapeRegExp(pkg)}\\/source\\.css$`),
        replacement: outputByPackage.get(pkg)!,
      }));
      if (packages.includes("@voidmix/ui") && themeWrapperFile) {
        aliases.push({
          find: /^@voidmix\/ui\/theme\.css$/,
          replacement: themeWrapperFile,
        });
      }
      return {
        resolve: {
          alias: aliases,
        },
      };
    },
    configResolved(config) {
      // Ensure generated files exist before @tailwindcss/vite resolves `@import ".../source.css"`.
      if (resolve(config.root) !== root) {
        root = resolve(config.root);
      }
      fullScan();
    },
    configureServer(server) {
      devServer = server;
      const externalRoots = [...scanRoots].filter((dir) => {
        const rel = relative(root, dir);
        return rel.startsWith("..");
      });
      if (externalRoots.length > 0) {
        server.watcher.add(externalRoots);
      }
    },
    watchChange(id, { event }) {
      const resolved = resolve(id);
      if (isInsideNodeModules(resolved)) return;
      if (resolved.endsWith(".css") && isInsideScanRoots(resolved)) {
        invalidateGeneratedOutputs(fullScan());
        return;
      }
      if (!isSource(resolved)) return;
      // Linked workspace sources may live outside the application's scan roots.
      if (scannedDependencies.has(resolved)) {
        transitiveDepCache.delete(resolved);
        invalidateGeneratedOutputs(emitSourceFiles());
        return;
      }
      if (!isInsideScanRoots(resolved)) return;
      const changed =
        event === "delete" ? fileSpecifiers.delete(resolved) : scanSingleFile(resolved);
      if (changed) {
        invalidateGeneratedOutputs(emitSourceFiles());
      }
    },
  };
}

export default voidmix;
