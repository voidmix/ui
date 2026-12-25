import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

const root = process.cwd();
const budgetPath = path.join(root, "size-budget.json");
const update = process.argv.includes("--update");

const externals = [
  "react",
  "react-dom",
  "react/jsx-runtime",
  "react/jsx-dev-runtime",
  "@animate-ui/react",
  "@base-ui/react",
  "@hugeicons/core-free-icons",
  "@hugeicons/core-free-icons/*",
  "@hugeicons/react",
  "@voidmix/themes",
  "base-cmdk",
  "class-variance-authority",
  "clsx",
  "motion",
  "tailwind-merge",
];

const uiEntries = [
  ["@voidmix/ui/components/button", "packages/ui/src/components/button.tsx"],
  ["@voidmix/ui/components/dialog", "packages/ui/src/components/dialog.tsx"],
  ["@voidmix/ui/components/select", "packages/ui/src/components/select.tsx"],
  ["@voidmix/ui/components/command-menu", "packages/ui/src/components/command-menu.tsx"],
  ["@voidmix/ui/components/approval-card", "packages/ui/src/components/approval-card.tsx"],
  ["@voidmix/ui/components/tree-view", "packages/ui/src/components/tree-view.tsx"],
  ["@voidmix/ui/components/data-table", "packages/ui/src/components/data-table.tsx"],
  ["@voidmix/ui/components/drawer", "packages/ui/src/components/drawer.tsx"],
];

function gzipBytes(data) {
  return gzipSync(data, { level: 9 }).byteLength;
}

function findSingleAsset(dir, pattern) {
  const matches = fs.readdirSync(dir).filter((name) => pattern.test(name));
  if (matches.length !== 1) {
    throw new Error(`Expected 1 match for ${pattern} in ${dir}, found ${matches.length}`);
  }
  return path.join(dir, matches[0]);
}

async function measureUiEntry(relPath) {
  const result = await Bun.build({
    entrypoints: [path.join(root, relPath)],
    target: "browser",
    minify: true,
    external: externals,
    loader: { ".css": "text" },
  });
  if (!result.success) {
    throw new AggregateError(result.logs, `Failed to bundle ${relPath}`);
  }
  const bytes = new Uint8Array(await result.outputs[0].arrayBuffer());
  return gzipBytes(bytes);
}

const measured = {};

// 1. Docs production bundle budgets (if built)
const docsAssetsDir = path.join(root, "apps/docs/.output/public/assets");
const docsWorkerEntry = path.join(root, "apps/docs/.output/cf/worker.mjs");
const docsSsrDir = path.join(root, "apps/docs/node_modules/.nitro/vite/services/ssr/assets");
if (fs.existsSync(docsAssetsDir)) {
  const appCss = findSingleAsset(docsAssetsDir, /^index-.*\.css$/);
  measured["docs:app.css (gzip)"] = gzipBytes(fs.readFileSync(appCss));

  const indexJs = findSingleAsset(docsAssetsDir, /^index-.*\.js$/);
  measured["docs:index.js (gzip)"] = gzipBytes(fs.readFileSync(indexJs));

  const screenCss = fs
    .readdirSync(docsAssetsDir)
    .find((name) => /^screen-commands-.*\.css$/.test(name));
  if (screenCss) {
    measured["docs:screen-commands.css (gzip)"] = gzipBytes(
      fs.readFileSync(path.join(docsAssetsDir, screenCss)),
    );
  }

  const shadowJs = fs
    .readdirSync(docsAssetsDir)
    .find((name) => /^shadow-preview-.*\.js$/.test(name));
  if (shadowJs) {
    measured["docs:shadow-preview.js (gzip)"] = gzipBytes(
      fs.readFileSync(path.join(docsAssetsDir, shadowJs)),
    );
  }

  const buttonShadowCss = fs
    .readdirSync(docsAssetsDir)
    .find((name) => /^shadow-components-button-.*\.css$/.test(name));
  if (buttonShadowCss) {
    measured["docs:shadow-components-button.css (gzip)"] = gzipBytes(
      fs.readFileSync(path.join(docsAssetsDir, buttonShadowCss)),
    );
  }

  if (fs.existsSync(docsWorkerEntry)) {
    measured["docs:cf/worker.mjs (gzip)"] = gzipBytes(fs.readFileSync(docsWorkerEntry));
  }

  if (fs.existsSync(docsSsrDir)) {
    const leakedShadow = fs
      .readdirSync(docsSsrDir)
      .filter((name) => /^shadow-preview-.*\.m?js$/.test(name));
    if (leakedShadow.length > 0) {
      throw new Error(
        `Client-only ShadowPreview leaked into SSR output: ${leakedShadow.join(", ")}`,
      );
    }
  }
}

// 2. Representative @voidmix/ui public entrypoint budgets (gzipped)
measured["@voidmix/ui/theme.css (gzip)"] = gzipBytes(
  fs.readFileSync(path.join(root, "packages/ui/src/styles/theme.css")),
);
for (const [label, relPath] of uiEntries) {
  measured[`${label} (gzip)`] = await measureUiEntry(relPath);
}

if (update) {
  // Add ~8% headroom rounded to nearest 100 bytes so minor refactors don't flake.
  const next = {};
  for (const [key, bytes] of Object.entries(measured)) {
    next[key] = Math.ceil((bytes * 1.08) / 100) * 100;
  }
  fs.writeFileSync(budgetPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  console.log(
    `Updated ${path.relative(root, budgetPath)} with ${Object.keys(next).length} entries.`,
  );
  for (const [key, bytes] of Object.entries(measured)) {
    console.log(`  ${key.padEnd(44)} ${String(bytes).padStart(7)} B -> budget ${next[key]} B`);
  }
  process.exit(0);
}

if (!fs.existsSync(budgetPath)) {
  console.error("Missing size-budget.json. Run `bun run size -- --update` first.");
  process.exit(1);
}

const hasDocsBuild = fs.existsSync(docsAssetsDir);
const budgets = JSON.parse(fs.readFileSync(budgetPath, "utf8"));
const failures = [];

for (const [key, limit] of Object.entries(budgets)) {
  const actual = measured[key];
  if (actual === undefined) {
    if (hasDocsBuild || !key.startsWith("docs:")) {
      failures.push(`${key}: missing measured asset (budget ${limit} B)`);
    }
    continue;
  }
  const delta = actual - limit;
  const pct = ((actual / limit) * 100).toFixed(1);
  const status = delta > 0 ? "OVER" : "OK  ";
  console.log(
    `  [${status}] ${key.padEnd(44)} ${String(actual).padStart(7)} / ${String(limit).padStart(7)} B (${pct}%)`,
  );
  if (delta > 0) {
    failures.push(`${key}: ${actual} B exceeds budget ${limit} B (+${delta} B)`);
  }
}

if (failures.length > 0) {
  console.error(`\nSize budget exceeded (${failures.length}):`);
  for (const fail of failures) console.error(`  - ${fail}`);
  console.error("Run `bun run size -- --update` only if the increase is intentional.");
  process.exit(1);
}

console.log(`Size budgets passed (${Object.keys(measured).length} checked).`);
