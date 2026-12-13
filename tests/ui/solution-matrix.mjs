import assert from "node:assert/strict";
import { resolve } from "node:path";
import { chromium, firefox, webkit } from "playwright";
import { preview } from "vite";

// Distinct landmarks prevent a passing result from the previous hash route.
const pages = {
  auth: "Sample sign-in",
  members: "Invite",
  settings: "Display name",
  "settings/workspace": "Workspace address",
  "settings/notifications": "Weekly activity digest",
  files: "File library",
  "files/upload": "Upload files",
  "data-workspace": "Advanced filters",
  chat: "New conversation",
  billing: "Switch to Team",
  "billing/invoices": "No invoices",
  projects: "New task",
  "projects/task/1": "Post comment",
  "projects/timeline": "Timeline",
  "approvals/review/run-42": "Decision reason",
  "approvals/history": "Decision history",
  "agent-ops/overview": "Spend by model",
  "agent-ops/runs": "Run explorer",
  "agent-ops/runs/run-42": "Trace · run-42",
  "agent-ops/failures": "Timeouts",
  "agent-ops/approvals": "Awaiting review",
  "agent-ops/tools": "Permission matrix",
  "agent-ops/memory": "Project memory",
  "agent-ops/providers": "Model connections",
  "agent-ops/routing": "First available provider",
  "agent-ops/evals": "Evaluation",
  "agent-ops/costs": "Usage · $2.56",
  "agent-ops/flags": "New report renderer",
  "components/fields": "New project",
  "components/symbols": "Copy JSX",
};
const args = process.argv.slice(2);
const full = args.includes("--full");
const root = resolve(args.find((arg) => arg !== "--full") ?? "apps/docs/.output/public");
const server = await preview({
  root: resolve(root, ".."),
  configFile: false,
  build: { outDir: root },
  preview: { host: "127.0.0.1", port: 0 },
});
const base = server.resolvedUrls.local[0] + "workspace/library.html#";
const failures = [];
async function inspect(browser, engine, { width, dark, rtl, reducedMotion }) {
  const page = await browser.newPage({
    viewport: { width, height: 860 },
    reducedMotion,
    hasTouch: full && width === 390,
  });
  page.setDefaultTimeout(8000);
  page.on("pageerror", (error) => failures.push([engine, width, page.url(), error.message]));
  try {
    await page.goto(base + "solution/auth");
    await page.getByText("Sample sign-in", { exact: true }).waitFor();
    if (dark) await page.getByRole("button", { name: "Dark", exact: true }).click();
    if (rtl) await page.getByRole("button", { name: "RTL", exact: true }).click();
    await page.waitForFunction(
      ({ rtl, dark }) =>
        document.documentElement.dir === (rtl ? "rtl" : "ltr") &&
        document.documentElement.classList.contains("dark") === dark,
      { rtl, dark },
    );
    if (engine === "chromium")
      await page.addScriptTag({ path: resolve("node_modules/axe-core/axe.min.js") });
    for (const [key, landmark] of Object.entries(pages)) {
      const id = key.startsWith("components/") ? key : "solution/" + key;
      try {
        await page.goto(base + id);
        await page
          .locator(
            'nav a[aria-current="page"][href="#' + id.split("/").slice(0, 2).join("/") + '"]',
          )
          .waitFor();
        await page.locator("section").first().getByText(landmark, { exact: true }).last().waitFor();
        const overflow = await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
          return document.documentElement.scrollWidth - innerWidth;
        });
        assert.ok(overflow <= 0, "Horizontal overflow by " + overflow + "px");
        if (engine === "chromium") {
          const issues = await page.evaluate(async () => {
            const { violations } = await window.axe.run(document, {
              runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
            });
            return violations.map(({ id, nodes }) => [id, nodes.map((n) => n.target)]);
          });
          assert.deepEqual(issues, []);
        }
      } catch (error) {
        failures.push([engine, width, id, error.message]);
        console.error(engine, width, id, error.message.slice(0, 200));
      }
    }
    console.log(
      engine,
      width,
      [dark ? "dark" : "light", rtl ? "RTL" : "LTR"].join(" "),
      Object.keys(pages).length,
      "routes checked",
    );
  } finally {
    await page.close();
  }
}
// Keep the original reduced-motion checks in both modes.
const scenarios = [
  { width: 390, dark: true, rtl: true, reducedMotion: "reduce" },
  { width: 1280, dark: false, rtl: false, reducedMotion: "reduce" },
];
if (full) {
  for (const width of [390, 1280]) {
    for (const dark of [false, true])
      for (const rtl of [false, true]) {
        if (!scenarios.some((s) => s.width === width && s.dark === dark && s.rtl === rtl))
          scenarios.push({ width, dark, rtl, reducedMotion: "no-preference" });
      }
  }
}
try {
  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch();
    try {
      for (const scenario of scenarios) await inspect(browser, engine.name(), scenario);
    } finally {
      await browser.close();
    }
  }
  assert.deepEqual(failures, []);
} finally {
  await server.close();
}
