import { testAgentApi } from "./test-agent-api.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
  existsSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const source = resolve("dist/downloads");
const scratch = mkdtempSync(join(tmpdir(), "voidmix-examples-"));
function extract(name) {
  const dir = join(scratch, name);
  if (existsSync(join(dir, "source.json"))) return dir;
  mkdirSync(dir, { recursive: true });
  execFileSync("unzip", ["-q", join(source, name + ".zip"), "-d", dir]);
  return dir;
}
const read = (path) => readFileSync(path, "utf8");
const run = (cwd, ...args) => execFileSync("bun", args, { cwd, stdio: "inherit" });
const install = (cwd) => run(cwd, "install", "--prefer-offline", "--ignore-scripts");
async function testStarter(name) {
  const cwd = extract(name);
  install(cwd);
  run(cwd, "run", "build");
  const vitePath = createRequire(join(cwd, "package.json")).resolve("vite");
  const { preview } = await import(pathToFileURL(vitePath).href);
  const server = await preview({
    root: cwd,
    configFile: false,
    preview: { host: "127.0.0.1", port: 0 },
  });
  let browser;
  try {
    browser = await chromium.launch();
    const page = await browser.newPage({ reducedMotion: "reduce" });
    page.setDefaultTimeout(8000);
    await page.goto(server.resolvedUrls.local[0]);
    const button = (name) => page.getByRole("button", { name, exact: true });
    if (name === "react") {
      const field = page.getByLabel("Workspace name");
      const saved = page.getByRole("status");
      await button("Edit name").click();
      await field.fill("   ");
      assert.ok(await button("Save").isDisabled());
      assert.equal(await field.getAttribute("aria-invalid"), "true");
      await field.fill("Discard this");
      await field.press("Escape");
      await page.getByRole("dialog").waitFor({ state: "hidden" });
      assert.equal(await saved.textContent(), "Studio workspace");
      await button("Edit name").click();
      assert.equal(await field.inputValue(), "Studio workspace");
      await field.fill("  My project  ");
      await page.evaluate(() => {
        const original = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          if (key !== "voidmix.settings.name") return original.call(this, key, value);
          Storage.prototype.setItem = original;
          throw new DOMException("Full", "QuotaExceededError");
        };
      });
      await field.press("Enter");
      await page.getByText(/Could not save the name/).waitFor();
      assert.equal(await field.inputValue(), "  My project  ");
      await button("Save").click();
      await page.getByText("My project", { exact: true }).waitFor();
      await button("Dark").click();
      await page.getByRole("combobox", { name: "Color palette" }).click();
      await page.getByRole("option", { name: "Iris" }).click();
      const themed = page.locator('main[data-palette="iris"][data-theme="dark"]');
      await themed.waitFor();
      await page.reload();
      await themed.waitFor();
      assert.equal(await saved.textContent(), "My project");
      await button("Edit name").click();
      await themed.getByRole("dialog").waitFor();
      assert.equal(
        await button("Save").evaluate((el) => getComputedStyle(el).backgroundColor),
        "rgb(214, 182, 250)",
      );
    } else if (name === "product-page") {
      for (const slug of ["hero-section", "feature-bento"]) {
        assert.equal(
          read(join(cwd, "src/blocks", slug + ".tsx")),
          read(join(extract("blocks/" + slug), "blocks", slug + ".tsx")),
        );
      }
      await page.setViewportSize({ width: 320, height: 700 });
      await button("Next palette").click();
      await button("Switch to dark").click();
      await page.getByText("Harbor · Dark").waitFor();
      assert.equal(await page.getByRole("tablist").count(), 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        button("Download CSS").click(),
      ]);
      assert.equal(download.suggestedFilename(), "harbor-dark.css");
      const css = read(await download.path());
      assert.equal(css, ".palette {\n" + (await page.locator("pre").textContent()) + "\n}\n");
      assert.match(css, /--primary: #74b6ef;/);
      assert.equal(
        await button("Download Harbor CSS").evaluate((el) => getComputedStyle(el).backgroundColor),
        "rgb(116, 182, 239)",
      );
    } else {
      await page.getByPlaceholder("Request a task").fill("Review changes");
      await page.getByRole("button", { name: "Send message" }).click();
      const queued = page.locator('[data-slot="agent-inbox-card-main"]');
      await queued.waitFor();
      await page
        .locator('[data-slot="approval-card"]')
        .getByRole("button", { name: /^Approve/ })
        .click();
      await page.getByText("No pending approvals").waitFor();
      await queued.waitFor({ state: "detached" });
      await page.getByPlaceholder("Request a task").fill("Check a second change");
      await page.getByRole("button", { name: "Send message" }).click();
      await queued.waitFor();
      await page
        .locator('[data-slot="approval-card"]')
        .getByRole("button", { name: /^Deny/ })
        .click();
      await page.getByText("No pending approvals").waitFor();
      if ((await queued.getAttribute("aria-expanded")) !== "true") await queued.click();
      await page
        .locator('[data-slot="agent-inbox"]')
        .getByRole("button", { name: "Retry", exact: true })
        .click();
      await queued.waitFor({ state: "detached" });
      assert.ok(existsSync(join(cwd, "src/blocks/run-operations-panel.tsx")));
      await testAgentApi(browser, cwd);
    }
  } finally {
    await browser?.close();
    await server.close();
  }
  return cwd;
}
try {
  const project = await testStarter("react");
  await testStarter("product-page");
  await testStarter("agent-workflows");
  const src = join(project, "src");
  const pkg = JSON.parse(read(join(project, "package.json")));
  let count = 0;
  for (const section of ["blocks", "screens"]) {
    const names = readdirSync(join(source, section)).filter((name) => name.endsWith(".zip"));
    const folder = section === "blocks" ? "packages/ui/src/blocks" : "apps/docs/src/screens";
    assert.deepEqual(
      names.sort(),
      readdirSync(folder)
        .filter((f) => f.endsWith(".tsx"))
        .map((f) => f.replace(".tsx", ".zip"))
        .sort(),
    );
    for (const filename of names) {
      const dir = extract(section + "/" + filename.slice(0, -4));
      const { files, dependencies } = JSON.parse(read(join(dir, "source.json")));
      Object.assign(pkg.dependencies, dependencies);
      const add = (...args) =>
        execFileSync(process.execPath, [join(dir, "add-source.mjs"), src, ...args], {
          encoding: "utf8",
          stdio: "pipe",
        });
      const entry = join(src, files[0]);
      if (!count) {
        add();
        assert.ok(!existsSync(entry));
      }
      add("--write");
      for (const path of files) {
        const content = read(join(src, path));
        assert.equal(content, read(join(dir, path)));
        assert.doesNotMatch(content, /packages\/ui\/src|from ["']@\//);
      }
      count++;
    }
  }
  const block = join(scratch, "blocks/run-operations-panel");
  const add = () =>
    execFileSync(process.execPath, [join(block, "add-source.mjs"), src, "--write"], {
      encoding: "utf8",
      stdio: "pipe",
    });
  assert.match(add(), /unchanged/);
  const hook = join(src, "internal/use-request-actions.ts");
  const entry = join(src, "blocks/run-operations-panel.tsx");
  const original = read(hook);
  writeFileSync(hook, "// user code");
  rmSync(entry);
  assert.throws(add, /Local changes detected/);
  assert.equal(read(hook), "// user code");
  assert.ok(!existsSync(entry));
  rmSync(hook);
  symlinkSync(join(project, "package.json"), hook);
  assert.throws(add, /Local changes detected/);
  rmSync(hook);
  add();
  assert.equal(read(hook), original);
  writeFileSync(join(project, "package.json"), JSON.stringify(pkg));
  install(project);
  run(project, "run", "tsc", "--noEmit");
  console.log("Verified three standalone projects and", count, "editable bundles.");
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
