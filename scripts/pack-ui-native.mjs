import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { build as tsdownBuild } from "tsdown";

const root = fileURLToPath(new URL("../", import.meta.url));
const pkgDir = join(root, "packages/ui-native");
const temp = mkdtempSync(join(tmpdir(), "voidmix-ui-native-pack-"));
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

async function compilePackage(distDir) {
  await tsdownBuild({
    cwd: pkgDir,
    entry: ["src/**/*.{ts,tsx}", "!src/**/*.d.ts"],
    unbundle: true,
    format: "esm",
    platform: "neutral",
    dts: true,
    clean: false,
    outDir: distDir,
    tsconfig: "tsconfig.json",
    deps: { neverBundle: [/\.css$/] },
    inputOptions: {
      onwarn(warning, defaultHandler) {
        if (warning.code === "MODULE_LEVEL_DIRECTIVE") return;
        defaultHandler(warning);
      },
    },
    logLevel: "warn",
  });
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

function rewriteManifestForDist(stage) {
  const pkgPath = join(stage, "package.json");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));

  pkg.files = (pkg.files ?? []).map((entry) => (entry === "src" ? "dist" : entry));

  const nextExports = {};
  for (const [subpath, target] of Object.entries(pkg.exports ?? {})) {
    if (target && typeof target === "object" && !Array.isArray(target)) {
      const { source: _source, ...rest } = target;
      nextExports[subpath] = rest;
      continue;
    }
    if (typeof target === "string" && target.startsWith("./src/") && target.endsWith(".css")) {
      nextExports[subpath] = target.replace(/^\.\/src\//, "./dist/");
      continue;
    }
    nextExports[subpath] = target;
  }
  pkg.exports = nextExports;
  delete pkg.scripts;

  writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
}

try {
  const stage = join(temp, "ui-native");
  extract(pack(pkgDir, temp), stage);
  const srcDir = join(stage, "src");
  const distDir = join(stage, "dist");
  mkdirSync(distDir, { recursive: true });
  await compilePackage(distDir);
  copyStylesheets(srcDir, distDir);
  rewriteManifestForDist(stage);
  rmSync(srcDir, { recursive: true, force: true });
  mkdirSync(output, { recursive: true });
  console.log(pack(stage, output));
} finally {
  rmSync(temp, { recursive: true, force: true });
}
