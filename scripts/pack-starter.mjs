import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const template = join(root, "examples/vite-starter");
const { name, version } = JSON.parse(readFileSync(join(root, "packages/ui/package.json"), "utf8"));
const tarballName = `${name.replace(/^@/, "").replace("/", "-")}-${version}.tgz`;
const output = resolve(process.argv[2] ?? join(root, "dist"));
const folder = `voidmix-ui-vite-starter-${version}`;
const temp = mkdtempSync(join(tmpdir(), "voidmix-starter-"));
const stage = join(temp, folder);

try {
  mkdirSync(stage);
  for (const file of [
    ".gitignore",
    "README.md",
    "index.html",
    "package.json",
    "src",
    "tsconfig.json",
    "vite.config.ts",
  ]) {
    cpSync(join(template, file), join(stage, file), { recursive: true });
  }
  execFileSync(process.execPath, [join(root, "scripts/pack-ui.mjs"), stage], {
    cwd: root,
    stdio: ["ignore", "ignore", "inherit"],
  });
  // Keep the starter's local dependency path stable across Voidmix UI versions.
  renameSync(join(stage, tarballName), join(stage, "voidmix-ui.tgz"));
  mkdirSync(output, { recursive: true });
  const archive = join(output, `${folder}.tar.gz`);
  execFileSync("tar", ["-czf", archive, "-C", temp, folder]);
  console.log(archive);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
