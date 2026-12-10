import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { compile } from "tailwindcss";

const root = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(import.meta.url);
const temp = mkdtempSync(join(tmpdir(), "voidmix-ui-pack-"));
const output = resolve(process.argv[2] ?? join(root, "dist"));

function pack(dir, destination) {
  const result = execFileSync("npm", ["pack", "--json", "--pack-destination", destination], {
    cwd: dir,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  const parsed = JSON.parse(result);
  const archive = Array.isArray(parsed)
    ? parsed[0]
    : typeof parsed?.filename === "string"
      ? parsed
      : Object.values(parsed ?? {})[0];
  if (!archive?.filename) {
    throw new Error(`Unexpected npm pack --json output: ${result}`);
  }
  return join(destination, archive.filename);
}

function extract(tarball, dir) {
  mkdirSync(dir, { recursive: true });
  execFileSync("tar", ["-xzf", tarball, "-C", dir, "--strip-components=1"]);
}

function resolveStylesheet(id, base) {
  if (id.startsWith(".") || id.startsWith("/")) {
    return resolve(base, id);
  }
  return require.resolve(id, { paths: [base, join(root, "packages/ui"), root] });
}

function compileTypeScript(distDir) {
  const tscBin = join(root, "node_modules/typescript/bin/tsc");
  execFileSync(
    process.execPath,
    [
      tscBin,
      "-p",
      join(root, "packages/ui/tsconfig.json"),
      "--noEmit",
      "false",
      "--declaration",
      "--outDir",
      distDir,
      "--rootDir",
      join(root, "packages/ui/src"),
      "--allowImportingTsExtensions",
      "false",
    ],
    { cwd: root, stdio: "inherit" },
  );
}

function copyStylesheets(srcDir, distDir) {
  for (const name of readdirSync(srcDir, { recursive: true })) {
    if (!name.endsWith(".css")) continue;
    const from = join(srcDir, name);
    const to = join(distDir, name);
    mkdirSync(dirname(to), { recursive: true });
    cpSync(from, to);
  }
}

function rewriteRelativeSpecifiers(distDir) {
  const specifierRe = /(from\s+["']|import\s+["']|import\s*\(\s*["'])(\.\.?\/[^"']+)(["'])/g;

  for (const name of readdirSync(distDir, { recursive: true })) {
    if (!name.endsWith(".js") && !name.endsWith(".d.ts")) continue;
    const file = join(distDir, name);
    const dir = dirname(file);
    const original = readFileSync(file, "utf8");
    const rewritten = original.replace(specifierRe, (full, prefix, spec, suffix) => {
      if (/\.(?:[cm]?js|css|json|d\.ts)$/.test(spec)) {
        return full;
      }
      const target = resolve(dir, spec);
      if (existsSync(`${target}.js`) || existsSync(`${target}.d.ts`)) {
        return `${prefix}${spec}.js${suffix}`;
      }
      if (existsSync(join(target, "index.js")) || existsSync(join(target, "index.d.ts"))) {
        return `${prefix}${spec}/index.js${suffix}`;
      }
      return full;
    });
    if (rewritten !== original) {
      writeFileSync(file, rewritten);
    }
  }
}

// The CSS subpath exports can also be consumed directly without a Tailwind pass.
async function compileComponentStyles(distDir) {
  for (const name of readdirSync(distDir, { recursive: true })) {
    if (!name.endsWith(".css")) continue;
    const file = join(distDir, name);
    const source = readFileSync(file, "utf8");
    if (!source.includes("@variant dark")) continue;
    const compiler = await compile(source, {
      base: dirname(file),
      async loadStylesheet(id, base) {
        const path = resolveStylesheet(id, base);
        return { path, base: dirname(path), content: readFileSync(path, "utf8") };
      },
    });
    writeFileSync(file, compiler.build([]));
  }
}

function rewriteManifestForDist(stage) {
  const pkgPath = join(stage, "package.json");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));

  pkg.files = (pkg.files ?? []).map((entry) => (entry === "src" ? "dist" : entry));

  const nextExports = {};
  for (const [subpath, target] of Object.entries(pkg.exports ?? {})) {
    if (typeof target !== "string" || !target.startsWith("./src/")) {
      nextExports[subpath] = target;
      continue;
    }
    if (target.endsWith(".css")) {
      nextExports[subpath] = target.replace(/^\.\/src\//, "./dist/");
      continue;
    }
    if (/\.tsx?$/.test(target)) {
      const base = target.replace(/^\.\/src\//, "./dist/").replace(/\.tsx?$/, "");
      nextExports[subpath] = {
        types: `${base}.d.ts`,
        default: `${base}.js`,
      };
      continue;
    }
    nextExports[subpath] = target;
  }
  pkg.exports = nextExports;

  writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
}

try {
  // Pack from released file layouts with precompiled ESM JS, .d.ts, and compiled CSS subpaths.
  const stage = join(temp, "ui");
  extract(pack(join(root, "packages/ui"), temp), stage);
  const srcDir = join(stage, "src");
  const distDir = join(stage, "dist");
  mkdirSync(distDir, { recursive: true });
  compileTypeScript(distDir);
  copyStylesheets(srcDir, distDir);
  rewriteRelativeSpecifiers(distDir);
  await compileComponentStyles(distDir);
  rewriteManifestForDist(stage);
  rmSync(srcDir, { recursive: true, force: true });
  mkdirSync(output, { recursive: true });
  console.log(pack(stage, output));
} finally {
  rmSync(temp, { recursive: true, force: true });
}
