import { strict as assert } from "node:assert";
import { createServer } from "node:http";
import { promisify } from "node:util";
import { execFile, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { preview } from "vite";
import { chromium } from "playwright";

const downloads = resolve(process.argv[2] ?? "apps/docs/.output/public/downloads");
const registry = JSON.parse(readFileSync(join(downloads, "registry.json"), "utf8"));
assert.ok(registry.items["screens/projects"]);
assert.ok(registry.items["screens/developer"]);
const browser = await chromium.launch();
try {
  for (const [id, text] of Object.entries({
    saas: "Sample sign-in",
    admin: "Members",
    projects: "New task",
    developer: "Validate JSON",
    agent: "Run task",
    chat: "New conversation",
    marketing: "Orchard",
  })) {
    const temp = mkdtempSync(join(tmpdir(), "voidmix-" + id + "-"));
    const cwd = join(temp, "app");
    let server, page;
    try {
      const file = join(
        downloads,
        id === "marketing" ? "product-page.zip" : "templates/" + id + ".zip",
      );
      const archive = readFileSync(file);
      const registryServer = createServer((req, res) => {
        if (
          req.url !==
          "/" + (id === "marketing" ? "product-page.zip" : "templates/" + id + ".zip")
        ) {
          res.writeHead(404);
          res.end();
          return;
        }
        res.end(archive);
      });
      await new Promise((resolve) => registryServer.listen(0, "127.0.0.1", resolve));
      try {
        await promisify(execFile)(
          "bun",
          [
            join(downloads, "voidmix.ts"),
            "create",
            "app",
            "--template",
            id,
            "--registry",
            "http://127.0.0.1:" + registryServer.address().port + "/registry.json",
            "--write",
          ],
          { cwd: temp },
        );
      } finally {
        registryServer.close();
      }

      execFileSync("bun", ["install", "--prefer-offline", "--ignore-scripts"], {
        cwd,
        stdio: "pipe",
      });
      execFileSync("bun", ["run", "build"], { cwd, stdio: "pipe" });
      server = await preview({
        configFile: false,
        root: cwd,
        preview: { host: "127.0.0.1", port: 0 },
      });
      page = await browser.newPage({
        viewport: { width: 390, height: 800 },
        reducedMotion: "reduce",
      });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(server.resolvedUrls.local[0]);
      await page
        .getByText(text, { exact: false })
        .filter({ visible: true })
        .first()
        .waitFor({ timeout: 10000 });
      assert.deepEqual(errors, []);
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        true,
        id + " overflows",
      );
      console.log(id, "passed standalone build and mobile smoke");
    } finally {
      await page?.close();
      await server?.close();
      rmSync(temp, { recursive: true, force: true });
    }
  }
} finally {
  await browser.close();
}
