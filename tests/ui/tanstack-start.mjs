import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

const root = resolve(import.meta.dirname, "../..");
const template = join(root, "examples/tanstack-start-starter");
const cwd = mkdtempSync(join(tmpdir(), "voidmix-start-"));
let server;
let browser;
try {
  // Use the same standalone app with the current checkout's public package exports.
  for (const file of ["src", "vite.config.ts", "tsconfig.json"]) {
    cpSync(join(template, file), join(cwd, file), {
      recursive: true,
      filter: (path) => !path.endsWith("routeTree.gen.ts"),
    });
  }
  const pkg = JSON.parse(readFileSync(join(template, "package.json"), "utf8"));
  const archive = execFileSync(process.execPath, [join(root, "scripts/pack-ui.mjs"), cwd], {
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .at(-1);
  pkg.dependencies["@voidmix/ui"] = "file:" + archive;
  writeFileSync(join(cwd, "package.json"), JSON.stringify(pkg));
  execFileSync("bun", ["install", "--prefer-offline", "--ignore-scripts"], {
    cwd,
    stdio: "inherit",
  });
  execFileSync("bun", ["run", "build"], { cwd, stdio: "inherit" });

  server = spawn(process.execPath, [".output/server/index.mjs"], {
    cwd,
    env: { ...process.env, NITRO_HOST: "127.0.0.1", NITRO_PORT: "0" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const origin = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Nitro startup timed out")), 15000);
    let output = "";
    server.stdout.on("data", (data) => {
      output += data;
      const url = output.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
      if (url) {
        clearTimeout(timer);
        resolve(url);
      }
    });
    server.once("exit", () => {
      clearTimeout(timer);
      reject(new Error("Nitro exited before startup: " + output));
    });
  });

  const response = await fetch(origin, { headers: { cookie: "theme=dark" } });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control") ?? "", /private/);
  const html = await response.text();
  assert.match(html, /<html[^>]+data-theme="dark"/);
  assert.match(html, /<h1[^>]*>Approval inbox<\/h1>/);
  assert.equal(html.match(/data-slot="approval-card"/g)?.length, 2);

  browser = await chromium.launch();
  const page = await browser.newPage({ colorScheme: "light", reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto(origin, { waitUntil: "networkidle" });
  const background = () =>
    page.locator("body").evaluate((body) => getComputedStyle(body).backgroundColor);
  const light = await background();
  const cards = page.locator('[data-slot="approval-card"]');
  await cards
    .first()
    .getByRole("button", { name: /^Approve/ })
    .click();
  await cards.last().getByRole("button", { name: /^Deny/ }).click();
  await page.getByText("All reviewed").waitFor();
  assert.equal(await cards.first().getAttribute("data-status"), "approved");
  assert.equal(await cards.last().getAttribute("data-status"), "denied");
  await page.getByRole("button", { name: "Reset demo" }).click();
  await page.getByText("2 pending").waitFor();

  await page.getByRole("button", { name: /^dark$/i }).click();
  await page.locator('html[data-theme="dark"]').waitFor();
  await page.setViewportSize({ width: 375, height: 812 });
  const reload = await page.reload({ waitUntil: "networkidle" });
  assert.match(await reload.text(), /<html[^>]+data-theme="dark"/);
  assert.notEqual(await background(), light);
  await page.getByRole("button", { name: /^system$/i }).click();
  await page.locator('html[data-theme="light"]').waitFor();
  assert.equal(await background(), light);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(errors, []);
  console.log("TanStack Start SSR, hydration, approvals and persisted theme passed.");
} finally {
  await browser?.close();
  server?.kill();
  rmSync(cwd, { recursive: true, force: true });
}
