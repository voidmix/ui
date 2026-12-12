import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { preview } from "vite";
import { chromium } from "playwright";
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
} finally {
  await browser?.close();
  await server?.close();
  rmSync(temp, { recursive: true, force: true });
}
