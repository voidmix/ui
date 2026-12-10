import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join, resolve } from "node:path";
import type { Plugin } from "vite";
import { readImportSpecifiers, resolveLocalFile } from "./source-imports.ts";

const moduleName = "virtual:voidmix-shadow-styles";
const virtualId = `\0${moduleName}`;
const devPrefix = "/__voidmix-shadow-css/";
const shadowSections = ["components", "blocks", "illustrations", "motion"] as const;
const shadowSectionSet = new Set<string>(shadowSections);
const slugPattern = /^[a-z0-9-]+$/;

function parseShadowEntryId(entryId: string): { section: string; slug: string } | null {
  const parts = entryId.split("/");
  if (parts.length !== 2) return null;
  const [section, slug] = parts;
  if (!shadowSectionSet.has(section) || !slugPattern.test(slug)) return null;
  return { section, slug };
}

const require = createRequire(import.meta.url);
const twRequire = createRequire(require.resolve("@tailwindcss/vite"));
const { compile, optimize } = twRequire("@tailwindcss/node") as {
  compile: (
    css: string,
    opts: { base: string; onDependency: (path: string) => void },
  ) => Promise<{ build: (candidates: string[]) => string }>;
  optimize: (css: string, opts: { minify?: boolean }) => { code: string };
};
const { Scanner } = twRequire("@tailwindcss/oxide") as {
  Scanner: new (opts: { sources: Array<{ base: string; pattern: string; negated: boolean }> }) => {
    scan: () => string[];
  };
};

const namedCssExports: Record<string, string> = {
  "styles.css": "styles/index.css",
  "theme.css": "styles/theme.css",
  "prompt-glow.css": "styles/prompt-glow.css",
  "patterns.css": "styles/patterns.css",
  "patterns-motion.css": "styles/patterns-motion.css",
  "motion/utils": "ui/motion-utils.ts",
};

function resolveImport(specifier: string, fromFile: string, uiSrcDir: string): string | null {
  if (specifier.startsWith(".")) {
    return resolveLocalFile(resolve(dirname(fromFile), specifier));
  }
  if (specifier === "@voidmix/ui") {
    return resolveLocalFile(join(uiSrcDir, "index.ts"));
  }
  if (specifier.startsWith("@voidmix/ui/")) {
    const subpath = specifier.slice("@voidmix/ui/".length);
    const mapped = namedCssExports[subpath] ?? subpath;
    return resolveLocalFile(join(uiSrcDir, mapped));
  }
  return null;
}

function collectEntrySources(entryId: string, appDir: string, uiSrcDir: string) {
  const parsed = parseShadowEntryId(entryId);
  if (!parsed) return { tsFiles: [] as string[], cssFiles: [] as string[] };
  const { section, slug } = parsed;

  const examplesDir = join(appDir, "src/examples");
  const roots = [join(examplesDir, `${slug}.tsx`), join(uiSrcDir, section, `${slug}.tsx`)].filter(
    (file) => existsSync(file),
  );

  const visited = new Set<string>();
  const tsFiles: string[] = [];
  const cssFiles: string[] = [];
  const queue = [...roots];

  while (queue.length > 0) {
    const file = queue.pop()!;
    if (visited.has(file)) continue;
    visited.add(file);

    if (file.endsWith(".css")) {
      if (!file.endsWith("styles/theme.css")) cssFiles.push(file);
      continue;
    }

    tsFiles.push(file);
    const code = readFileSync(file, "utf8");
    for (const specifier of readImportSpecifiers(code)) {
      const target = resolveImport(specifier, file, uiSrcDir);
      if (target && !visited.has(target)) queue.push(target);
    }
  }

  return { tsFiles: tsFiles.sort(), cssFiles: cssFiles.sort() };
}

function listShadowEntries(uiSrcDir: string): string[] {
  const ids: string[] = [];
  for (const section of shadowSections) {
    const dir = join(uiSrcDir, section);
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir)) {
      if (!file.endsWith(".tsx")) continue;
      ids.push(`${section}/${file.slice(0, -4)}`);
    }
  }
  return ids.sort();
}

function fingerprintFiles(files: string[]): string {
  return files
    .map((file) => {
      try {
        return `${file}:${statSync(file).mtimeMs}`;
      } catch {
        return `${file}:0`;
      }
    })
    .join("|");
}

function createShadowCssCompiler(appDir: string, uiSrcDir: string) {
  const compiledLocalCss = new Map<string, { mtime: number; css: string }>();
  const entryCache = new Map<string, { fingerprint: string; css: string }>();
  const utilHeader = [
    "@layer theme, base, components, utilities;",
    '@import "tailwindcss/theme.css" layer(theme);',
    '@import "tailwindcss/utilities.css" layer(utilities) source(none);',
    '@reference "@voidmix/ui/theme.css";',
  ].join("\n");
  const baseHeader = [
    '@import "tailwindcss" source(none);',
    '@import "@voidmix/ui/theme.css";',
    '@import "@voidmix/ui/palettes.css";',
  ].join("\n");
  const docsBase = join(appDir, "src/docs");

  async function buildBaseCss(): Promise<string> {
    const demoFile = join(docsBase, "demo.tsx");
    const scanner = new Scanner({
      sources: [{ base: docsBase, pattern: basename(demoFile), negated: false }],
    });
    const candidates = [...scanner.scan(), "text-foreground"];
    const baseCompiler = await compile(baseHeader, { base: docsBase, onDependency() {} });
    return optimize(baseCompiler.build(candidates), { minify: true }).code;
  }

  async function compileLocalCss(file: string): Promise<string> {
    const mtime = statSync(file).mtimeMs;
    const cached = compiledLocalCss.get(file);
    if (cached && cached.mtime === mtime) return cached.css;
    const raw = readFileSync(file, "utf8");
    const compiled = await compile(raw, { base: dirname(file), onDependency() {} });
    const css = optimize(compiled.build([]), { minify: true }).code;
    compiledLocalCss.set(file, { mtime, css });
    return css;
  }

  async function buildEntryCss(entryId: string, useCache = false): Promise<string | null> {
    const { tsFiles, cssFiles } = collectEntrySources(entryId, appDir, uiSrcDir);
    if (tsFiles.length === 0 && cssFiles.length === 0) return null;
    const allFiles = [...tsFiles, ...cssFiles];
    const fingerprint = useCache ? fingerprintFiles(allFiles) : "";
    if (useCache) {
      const cached = entryCache.get(entryId);
      if (cached && cached.fingerprint === fingerprint) return cached.css;
    }

    const scanner = new Scanner({
      sources: tsFiles.map((file) => ({
        base: dirname(file),
        pattern: basename(file),
        negated: false,
      })),
    });
    const candidates = scanner.scan();
    const parts: string[] = [];
    if (candidates.length > 0) {
      // Tailwind v4's compiler.build() accumulates candidates on the same instance,
      // so compile fresh per entry to keep each stylesheet strictly scoped.
      const utilCompiler = await compile(utilHeader, { base: docsBase, onDependency() {} });
      parts.push(optimize(utilCompiler.build(candidates), { minify: true }).code);
    }
    for (const cssFile of cssFiles) {
      parts.push(await compileLocalCss(cssFile));
    }
    const css = parts.filter(Boolean).join("\n");
    if (useCache) entryCache.set(entryId, { fingerprint, css });
    return css;
  }

  return { buildBaseCss, buildEntryCss };
}

export function shadowStylesPlugin(appDir: string): Plugin {
  const uiSrcDir = resolve(appDir, "../../packages/ui/src");
  const built = new Map<string, { fileName: string; hash: string; css: string }>();
  let builtBaseCss = "";
  let isBuild = false;

  return {
    name: "voidmix:shadow-styles",
    configResolved(config) {
      isBuild = config.command === "build";
    },
    resolveId(id) {
      if (id === moduleName) return virtualId;
    },
    async buildStart() {
      if (!isBuild || this.environment.name !== "client" || built.size > 0) return;
      const { buildBaseCss, buildEntryCss } = createShadowCssCompiler(appDir, uiSrcDir);
      builtBaseCss = await buildBaseCss();
      for (const entryId of listShadowEntries(uiSrcDir)) {
        const css = (await buildEntryCss(entryId)) ?? "";
        const hash = createHash("sha256").update(css).digest("hex").slice(0, 8);
        const safeName = entryId.replaceAll("/", "-");
        built.set(entryId, {
          fileName: `assets/shadow-${safeName}-${hash}.css`,
          hash,
          css,
        });
      }
    },
    async load(id) {
      if (id !== virtualId) return;
      if (!isBuild) {
        const { buildBaseCss } = createShadowCssCompiler(appDir, uiSrcDir);
        const baseCss = await buildBaseCss();
        return [
          `let _base = ${JSON.stringify(baseCss)};`,
          `export function getShadowBaseCss() { return _base; }`,
          `export function getShadowEntryStyleUrl(id) { return ${JSON.stringify(devPrefix)} + id + ".css"; }`,
        ].join("\n");
      }
      if (this.environment.name !== "client") {
        return [
          `export function getShadowBaseCss() { return ""; }`,
          `export function getShadowEntryStyleUrl() { return undefined; }`,
        ].join("\n");
      }
      const prefix = this.environment.config.base + "assets/shadow-";
      const hashes = Object.fromEntries(
        [...built.entries()].map(([entryId, item]) => [entryId, item.hash]),
      );
      return [
        // Keep base CSS in a single mutable binding so bundlers never inline-duplicate it.
        `let _base = ${JSON.stringify(builtBaseCss)};`,
        `export function getShadowBaseCss() { return _base; }`,
        `const hashes = ${JSON.stringify(hashes)};`,
        `export function getShadowEntryStyleUrl(id) {
          if (!Object.hasOwn(hashes, id)) return;
          return ${JSON.stringify(prefix)} + id.replaceAll("/", "-") + "-" + hashes[id] + ".css";
        }`,
      ].join("\n");
    },
    generateBundle() {
      if (!isBuild || this.environment.name !== "client") return;
      for (const { fileName, css } of built.values()) {
        this.emitFile({ type: "asset", fileName, source: css });
      }
    },
    configureServer(server) {
      const compiler = createShadowCssCompiler(appDir, uiSrcDir);
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split("?")[0];
        if (!url || !url.startsWith(devPrefix) || !url.endsWith(".css")) {
          next();
          return;
        }
        const entryId = url.slice(devPrefix.length, -".css".length);
        if (!parseShadowEntryId(entryId)) {
          res.statusCode = 404;
          res.end();
          return;
        }
        try {
          const css = await compiler.buildEntryCss(entryId, true);
          if (css === null) {
            res.statusCode = 404;
            res.end();
            return;
          }
          res.statusCode = 200;
          res.setHeader("content-type", "text/css; charset=utf-8");
          res.setHeader("cache-control", "no-store");
          res.end(css);
        } catch (error) {
          next(error);
        }
      });
    },
  };
}
