import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build, preview } from "vite";
import { chromium } from "playwright";
import { initialChunks } from "./initial-chunks.mjs";
const root = resolve(import.meta.dirname, "../../..");
const temp = mkdtempSync(join(tmpdir(), "voidmix-vite-"));
let server, browser;
try {
  execFileSync(process.execPath, [join(root, "scripts/pack-starter.mjs"), temp], {
    cwd: root,
    stdio: "inherit",
  });
  const archive = readdirSync(temp).find((name) => name.endsWith(".tar.gz"));
  execFileSync("tar", ["-xzf", archive, "--strip-components=1"], { cwd: temp });
  for (const args of [
    ["install", "--prefer-offline", "--ignore-scripts"],
    ["run", "build"],
  ])
    execFileSync("bun", args, { cwd: temp, stdio: "inherit" });
  // Build the icon alone so the starter cannot preload Motion's lazy features.
  const input = join(temp, "icon.html");
  copyFileSync(join(import.meta.dirname, "fixtures/icon.html"), input);
  const { output } = await build({
    root: temp,
    configFile: false,
    logLevel: "error",
    base: "./",
    build: { outDir: "dist/icon", rolldownOptions: { input } },
  });
  server = await preview({
    configFile: false,
    root: temp,
    preview: { host: "127.0.0.1", port: 0 },
  });
  browser = await chromium.launch();
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(8000);
  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole("button", { name: "Edit name" }).click();
  await page.getByLabel("Workspace name").fill("Review team");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByText("Review team", { exact: true }).waitFor();
  console.log("Vite consumer passed rename and portal checks.");

  const icon = await browser.newPage({ reducedMotion: "no-preference" });
  icon.setDefaultTimeout(8000);
  const scripts = new Set();
  icon.on("request", (request) => {
    if (request.resourceType() === "script") scripts.add(request.url());
  });
  const url = new URL("icon/icon.html", server.resolvedUrls.local[0]);
  await icon.goto(url.href);
  await icon.locator("svg path").evaluate((path) => {
    const observer = new MutationObserver(() => {
      path.dataset.animated = "true";
      observer.disconnect();
    });
    observer.observe(path, { attributeFilter: ["stroke-dasharray"] });
  });
  await icon.getByRole("button", { name: "Confirm" }).hover();
  await icon.locator("path[data-animated]").waitFor({ state: "attached" });
  await icon.waitForLoadState("networkidle");
  const expected = initialChunks(output).map((chunk) => new URL(chunk.fileName, url).href);
  assert.deepEqual(scripts, new Set(expected));
  console.log("Icon hover animated without fetching lazy drag or layout code.");
} finally {
  await browser?.close();
  await server?.close();
  rmSync(temp, { recursive: true, force: true });
}
