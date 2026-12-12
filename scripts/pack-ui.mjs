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
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { compile } from "tailwindcss";
import { build as tsdownBuild } from "tsdown";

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

async function compilePackage(distDir) {
  await tsdownBuild({
    cwd: join(root, "packages/ui"),
    entry: ["src/**/*.{ts,tsx}", "!src/**/*.d.ts"],
    unbundle: true,
    format: "esm",
    platform: "neutral",
    dts: true,
    clean: false,
    outDir: distDir,
    tsconfig: "tsconfig.json",
    deps: { neverBundle: [/\.css$/, /^node:/] },
    inputOptions: {
      onwarn(warning, defaultHandler) {
        if (warning.code === "MODULE_LEVEL_DIRECTIVE") return;
        defaultHandler(warning);
      },
    },
    logLevel: "warn",
  });
  await compileMotionTypes(distDir);
}

// Motion 14 inherits pathLength from both CSSProperties (string in csstype 3.2.4)
// and SVGPathProperties (number). Bundle just the affected declarations, keeping
// the SVG animation type and leaving the runtime and React's CSS types untouched.
async function compileMotionTypes(distDir) {
  const cwd = join(root, "packages/ui");
  const ui = createRequire(join(cwd, "package.json"));
  const motion = createRequire(ui.resolve("motion/package.json"));
  const framerDir = dirname(motion.resolve("framer-motion/package.json"));
  await tsdownBuild({
    cwd,
    entry: [
      "src/icons/*.{ts,tsx}",
      "src/motion/{auto-height,highlight,sliding-number}.tsx",
      "src/ui/motion-utils.ts",
    ],
    format: "esm",
    platform: "neutral",
    dts: { dtsOnly: true },
    clean: false,
    outDir: distDir,
    tsconfig: "tsconfig.json",
    deps: { dts: { alwaysBundle: [/^@animate-ui\//, /^motion\/react$/, /^framer-motion$/] } },
    plugins: [
      {
        name: "voidmix-motion-types",
        enforce: "pre",
        load(id) {
          if (id.endsWith("/motion/dist/react.d.ts")) {
            // Select named types so the React barrel doesn't pull in the entire library.
            return `
              export { HTMLMotionProps, SVGMotionProps, UseInViewOptions } from "framer-motion";
              export { LegacyAnimationControls, Variants, SpringOptions, Transition, TargetAndTransition } from "motion";
            `;
          }
          if (!id.endsWith("/framer-motion/dist/index.d.ts")) return;
          const source = readFileSync(id, "utf8");
          const fixed = source.replace(
            "type MotionCSS = MakeMotion<Omit<CSSProperties,",
            "type MotionCSS = MakeMotion<Omit<CSSProperties, keyof SVGPathProperties |",
          );
          if (fixed === source)
            throw new Error("Review the MotionStyle compatibility fix after upgrading Motion.");
          // The public motion entry re-exports both modules, even in isolated installs.
          return fixed.replaceAll(/from ['"]motion-(?:dom|utils)['"]/g, 'from "motion"');
        },
      },
    ],
    logLevel: "warn",
  });
  const animateDir = dirname(ui.resolve("@animate-ui/react/package.json"));
  cpSync(join(animateDir, "LICENSE.md"), join(distDir, "LICENSE-animate-ui.md"));
  cpSync(join(framerDir, "LICENSE.md"), join(distDir, "LICENSE-framer-motion.md"));
}

// Native Node ESM has no CSS loader. Keep browser imports static for CSS extraction.
function mapStyleImports(distDir) {
  for (const name of readdirSync(distDir, { recursive: true })) {
    if (!name.endsWith(".js")) continue;
    const file = join(distDir, name);
    const source = readFileSync(file, "utf8");
    const mapped = source.replace(/^import ["'](\.\.?\/[^"']+\.css)["'];/gm, (_, specifier) => {
      const target = relative(distDir, resolve(dirname(file), specifier)).replaceAll("\\", "/");
      return 'import "#voidmix-css/' + target + '";';
    });
    if (mapped !== source) writeFileSync(file, mapped);
  }
  writeFileSync(join(distDir, "no-css.js"), "export {};\n");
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
  pkg.imports = {
    ...pkg.imports,
    "#voidmix-css/*.css": {
      browser: "./dist/*.css",
      node: "./dist/no-css.js",
      default: "./dist/*.css",
    },
  };

  writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
}

try {
  // Pack from released file layouts with precompiled ESM JS, .d.ts, and compiled CSS subpaths.
  const stage = join(temp, "ui");
  extract(pack(join(root, "packages/ui"), temp), stage);
  const srcDir = join(stage, "src");
  const distDir = join(stage, "dist");
  mkdirSync(distDir, { recursive: true });
  await compilePackage(distDir);
  copyStylesheets(srcDir, distDir);
  mapStyleImports(distDir);
  await compileComponentStyles(distDir);
  rewriteManifestForDist(stage);
  rmSync(srcDir, { recursive: true, force: true });
  mkdirSync(output, { recursive: true });
  console.log(pack(stage, output));
} finally {
  rmSync(temp, { recursive: true, force: true });
}
