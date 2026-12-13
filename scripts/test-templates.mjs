import { verifyTemplate } from "./template-flows.mjs";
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
    "agent-console": "Overview",
    chat: "New conversation",
    marketing: "Orchard",
  })) {
    const temp = mkdtempSync(join(tmpdir(), "voidmix-" + id + "-"));
    const cwd = join(temp, "app");
    let server, page, context;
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

      if (id !== "marketing") {
        const files = execFileSync("unzip", ["-Z1", file], { encoding: "utf8" }).split("\n");
        const deps = JSON.parse(readFileSync(join(cwd, "package.json"))).dependencies;
        assert.ok(!files.includes("src/preset.ts"));
        const expected = {
          admin: "members",
          saas: "auth",
          chat: "chat",
          projects: "projects",
          developer: "developer",
          agent: "agent-ops",
          "agent-console": "agent-ops",
        };
        assert.ok(files.includes("src/features/" + expected[id] + ".tsx"));
        if (id !== "developer") assert.ok(!deps["@tiptap/react"]);
        if (id === "chat")
          assert.ok(!files.some((f) => /billing|members|subscription|team-directory/.test(f)));
        if (id !== "chat") assert.ok(!files.includes("src/features/chat.tsx"));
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
      context = await browser.newContext({
        viewport: { width: 390, height: 800 },
        reducedMotion: "reduce",
      });
      page = await context.newPage();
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
      await verifyTemplate(id, page);
      assert.deepEqual(errors, []);
      console.log(id, "passed standalone build, mobile smoke and workflow checks");
    } finally {
      await context?.close();
      await server?.close();
      rmSync(temp, { recursive: true, force: true });
    }
  }
} finally {
  await browser.close();
}
