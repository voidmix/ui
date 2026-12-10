import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const dryRun = process.argv.includes("--dry-run");
const pkg = JSON.parse(readFileSync(join(root, "packages/ui-native/package.json"), "utf8"));
const spec = `${pkg.name}@${pkg.version}`;

if (process.env.GITHUB_REF_TYPE === "tag") {
  const expectedTag = `${pkg.name}@${pkg.version}`;
  if (process.env.GITHUB_REF_NAME !== expectedTag) {
    throw new Error(
      `Git tag "${process.env.GITHUB_REF_NAME}" does not match packages/ui-native/package.json version "${pkg.version}" (expected "${expectedTag}").`,
    );
  }
}

function isPublished(packageSpec) {
  try {
    const out = execFileSync("npm", ["view", packageSpec, "version"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return out === pkg.version;
  } catch {
    return false;
  }
}

if (!dryRun && isPublished(spec)) {
  console.log(`${spec} is already published on npm; skipping publish.`);
  process.exit(0);
}

const temp = mkdtempSync(join(tmpdir(), "voidmix-ui-native-release-"));
try {
  const tarball = execFileSync(process.execPath, [join(root, "scripts/pack-ui-native.mjs"), temp], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  })
    .trim()
    .split(/\r?\n/)
    .at(-1);

  if (!tarball) {
    throw new Error("scripts/pack-ui-native.mjs did not output a tarball path.");
  }

  const args = ["publish", tarball, "--access", "public"];
  if (process.env.ACTIONS_ID_TOKEN_REQUEST_URL) {
    args.push("--provenance");
  }
  if (dryRun) {
    args.push("--dry-run");
  }

  execFileSync("npm", args, { cwd: root, stdio: "inherit" });
} finally {
  rmSync(temp, { recursive: true, force: true });
}
