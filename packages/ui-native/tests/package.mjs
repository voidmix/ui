import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dir, "../../..");
const temp = mkdtempSync(join(tmpdir(), "voidmix-ui-native-consumer-"));

try {
  execFileSync("node", [join(root, "scripts/pack-ui-native.mjs"), temp], { stdio: "inherit" });
  const { name, version } = JSON.parse(
    readFileSync(join(root, "packages/ui-native/package.json"), "utf8"),
  );
  const { devDependencies } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const tarball = `${name.replace(/^@/, "").replace("/", "-")}-${version}.tgz`;

  const files = execFileSync("tar", ["-tzf", tarball], { cwd: temp, encoding: "utf8" })
    .trim()
    .split("\n");

  for (const required of [
    "LICENSE",
    "README.md",
    "CHANGELOG.md",
    "dist/index.js",
    "dist/index.d.ts",
    "dist/styles/index.css",
    "dist/styles/theme.css",
    "dist/styles/palettes.css",
    "dist/tokens/index.js",
    "dist/tokens/index.d.ts",
    "dist/theme/provider.js",
    "dist/components/approval-card.js",
    "dist/components/approval-card.d.ts",
    "dist/components/button.js",
    "dist/components/button.d.ts",
  ]) {
    assert.ok(files.includes(`package/${required}`), `Missing ${required} in packed tarball`);
  }

  assert.ok(
    files.every(
      (file) =>
        !file.endsWith(".tsx") &&
        !file.includes("/node_modules/") &&
        !file.endsWith("/tsconfig.json"),
    ),
    "Tarball must contain only precompiled dist files without .tsx, node_modules, or tsconfig.json",
  );

  writeFileSync(
    join(temp, "package.json"),
    JSON.stringify({
      private: true,
      type: "module",
      dependencies: {
        [name]: `file:./${tarball}`,
        react: devDependencies.react,
        tailwindcss: devDependencies.tailwindcss,
      },
    }),
  );

  execFileSync("bun", ["install", "--prefer-offline", "--ignore-scripts"], {
    cwd: temp,
    stdio: "inherit",
  });

  writeFileSync(
    join(temp, "consumer.ts"),
    `
import assert from "node:assert/strict";
import { AGENT_RISK_TOKENS, resolveUiTheme } from "@voidmix/ui-native/tokens";
import { cn } from "@voidmix/ui-native/lib/utils";
import { formatApprovalRemaining, formatBadgeCount } from "@voidmix/ui-native/lib/format";

const darkLagoon = resolveUiTheme({ mode: "dark", palette: "lagoon", density: "compact" });
assert.equal(darkLagoon.uniwindTheme, "lagoon-dark");
assert.equal(darkLagoon.colors.background, "#101f21");
assert.equal(darkLagoon.density.controlHeight.md, 28);
assert.equal(AGENT_RISK_TOKENS.high.tone, "danger");
assert.equal(cn("px-2 py-1", "px-4"), "py-1 px-4");
assert.equal(formatBadgeCount(120, 99), "99+");
assert.equal(formatApprovalRemaining(65), "1m 05s");
assert.ok(import.meta.resolve("@voidmix/ui-native/styles.css").endsWith("/index.css"));
assert.ok(import.meta.resolve("@voidmix/ui-native/theme.css").endsWith("/theme.css"));
assert.ok(import.meta.resolve("@voidmix/ui-native/palettes.css").endsWith("/palettes.css"));
console.log("Packed @voidmix/ui-native passed isolated installation and subpath checks.");
`,
  );

  execFileSync("bun", ["run", "consumer.ts"], { cwd: temp, stdio: "inherit" });

  // Verify precompiled ESM works directly in Node.js without any TS transpiler.
  execFileSync(
    "node",
    [
      "--input-type=module",
      "-e",
      `import assert from "node:assert/strict";
       import { resolveUiTheme } from "@voidmix/ui-native/tokens";
       import { cn } from "@voidmix/ui-native/lib/utils";
       assert.equal(resolveUiTheme({ mode: "dark", palette: "iris" }).uniwindTheme, "iris-dark");
       assert.equal(cn("px-2", "px-4"), "px-4");`,
    ],
    { cwd: temp, stdio: "inherit" },
  );
} finally {
  rmSync(temp, { recursive: true, force: true });
}
