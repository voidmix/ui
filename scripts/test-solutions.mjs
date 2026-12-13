import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { preview } from "vite";
import { chromium } from "playwright";
const root = resolve(process.argv[2] ?? "apps/docs/.output/public");
const rows = JSON.parse(readFileSync(join(root, "downloads/library.json"), "utf8"));
const solutions = rows.filter((r) => r.id.startsWith("solution/"));
assert.equal(solutions.length, 10);
for (const row of solutions) assert.ok(readFileSync(join(root, row.download)).length > 100);
const server = await preview({
  root: resolve(root, ".."),
  configFile: false,
  build: { outDir: root },
  preview: { host: "127.0.0.1", port: 0 },
});
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 880 },
    reducedMotion: "reduce",
  });
  const errors = [];
  context.on("page", (p) => {
    p.setDefaultTimeout(6500);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400 && !r.url().endsWith("favicon.ico")) errors.push(r.url());
    });
  });
  const url = server.resolvedUrls.local[0] + "workspace/library.html#";
  const page = await context.newPage();
  const button = (name, p = page) => p.getByRole("button", { name, exact: true }).first();
  const open = async (id, p = page) => {
    await p.goto(url + id);
    const sourceId = id.split("/").slice(0, 2).join("/");
    await p
      .locator('nav[aria-label="Sources"] a[aria-current="page"][href="#' + sourceId + '"]')
      .waitFor();
  };
  await open("solution/approvals");
  await page.getByRole("button", { name: /Retry report export/ }).click();
  await page.getByLabel("Decision reason").fill("Approved from detail");
  const other = await context.newPage();
  await open("solution/approvals/review/run-42", other);
  await other.getByLabel("Decision reason").fill("Stale");
  await button("Approve").click();
  await page.getByText("Decision history").waitFor();
  await other.getByText(/Approved from detail/).waitFor();
  assert.equal(await button("Reject", other).count(), 0);
  await other.close();
  await open("solution/approvals/review/run-44");
  await page.getByRole("status").filter({ hasText: "Expired" }).waitFor();
  assert.equal(await button("Approve").count(), 0);
  await open("solution/approvals/review/run-43");
  await page.getByLabel("Decision reason").fill("Budget limit");
  await button("Reject").click();
  await page.getByText("Decision history").waitFor();
  await page.reload();
  await page.getByRole("button", { name: /Increase project limit.*reject/ }).waitFor();
  await open("solution/agent-ops/runs/run-42");
  const replay = page.getByLabel("Replay recorded steps");
  await replay.press("Home");
  await page.waitForURL(url + "solution/agent-ops/runs/run-42/1");
  await page.reload();
  await replay.waitFor();
  assert.equal(await replay.inputValue(), "1");
  assert.equal(await page.getByText(/Export · Timeout/).count(), 0);
  await replay.press("End");
  await page.getByText(/Export · Timeout/).waitFor();
  const tools = await context.newPage();
  await open("solution/agent-ops/tools", tools);
  const permission = tools.getByLabel("Reviewer / Export");
  assert.equal(await permission.isChecked(), true);
  await permission.click();
  await page.getByText("permission · Reviewer / Export", { exact: true }).waitFor();
  await button("Retry run").click();
  await page.getByText(/Retry requires approval, export permission/).waitFor();
  assert.equal(await permission.isChecked(), false);
  await permission.click();
  await page.getByText("permission · Reviewer / Export", { exact: true }).nth(1).waitFor();
  await tools.close();
  await button("Retry run").click();
  await page.getByText("Trace · run-42-retry").waitFor();
  await page.reload();
  await button("Original run").click();
  await button("View retry").waitFor();
  await button("Overview").click();
  await page.getByRole("button", { name: /Usage.*2.92/ }).click();
  await page.getByText("Over budget").waitFor();
  const csv = page.getByRole("link", { name: "Export CSV" });
  const lines = async () =>
    decodeURIComponent((await csv.getAttribute("href")).split(",")[1])
      .trim()
      .split("\n")
      .slice(1);
  assert.deepEqual(await lines(), [
    "run-42-retry,Orbit,36",
    "run-42,Orbit,96",
    "run-41,Nova,118",
    "run-40,Nova,42",
  ]);
  await button("Overview").click();
  const choose = async (name, value) => {
    await page.getByRole("combobox", { name, exact: true }).click();
    await page.getByRole("option", { name: value, exact: true }).click();
  };
  await choose("Project", "Finance");
  await choose("Days", "7 days");
  await choose("Model", "Orbit");
  await page.getByRole("button", { name: /Usage.*1.32/ }).click();
  await page.getByText("Usage · $1.32").waitFor();
  assert.deepEqual(await lines(), ["run-42-retry,Orbit,36", "run-42,Orbit,96"]);
  await button("Evals").click();
  await page.getByText(/run-40 · Missing → 89/).waitFor();
  await button("run-42 · 93 → 0 Regression").click();
  await page.getByText("Trace · run-42", { exact: true }).waitFor();
  await button("Routing").click();
  await page.getByLabel("Priority, separated by commas").fill("Orbit, Orbit");
  await button("Save route").click();
  await page.getByText("Use unique, enabled providers").waitFor();
  await page.getByLabel("Priority, separated by commas").fill("Nova, Orbit");
  await button("Save route").click();
  await page.getByText("Current provider · Nova").waitFor();
  await button("Flags").click();
  const flags = await context.newPage();
  await open("solution/agent-ops/flags", flags);
  await flags.getByLabel("Rollout (%)", { exact: true }).fill("80");
  await page.getByLabel("Rollout (%)", { exact: true }).fill("65");
  await button("Apply").click();
  await flags.getByText(/Changed elsewhere.*65/).waitFor();
  assert.ok(await button("Apply", flags).isDisabled());
  await flags.close();
  await button("Roll back to 10%").click();
  await page.getByText("10 of every 100 accounts").waitFor();
  await page.reload();
  await page.getByText("10 of every 100 accounts").waitFor();
  await page.getByText("rollback · 10").waitFor();
  await button("Memory").click();
  const peer = await context.newPage();
  await open("solution/agent-ops/memory", peer);
  const note = peer.getByLabel("Note", { exact: true });
  await note.fill("Keep this draft");
  await page.getByLabel("Note", { exact: true }).fill("Updated in the first tab");
  await button("Save").click();
  await peer.getByText(/Changed elsewhere.*Updated in the first tab/).waitFor();
  assert.equal(await note.inputValue(), "Keep this draft");
  assert.ok(await button("Save", peer).isDisabled());
  await button("Use latest", peer).click();
  assert.equal(await note.inputValue(), "Updated in the first tab");
  await peer.close();
  await button("Delete").click();
  await button("Restore").click();
  await page.getByLabel("Note", { exact: true }).waitFor();
  await choose("Scope", "Research");
  await page.waitForFunction(() => document.querySelector('input[value="Cite primary sources"]'));
  await choose("Scope", "Finance");
  await page.waitForFunction(() =>
    document.querySelector('input[value="Updated in the first tab"]'),
  );
  await open("solution/billing");
  await page.getByText("Simulate decline").click();
  await button("Switch to Team").click();
  await page.getByText(/Payment declined/).waitFor();
  await page.getByText("Simulate decline").click();
  await button("Switch to Team").click();
  await button("View invoices").click();
  await page.getByText(/#1 · Team/).waitFor();
  await open("solution/data-workspace");
  await page.getByText("Advanced filters").click();
  await button("Add condition").click();
  await page.getByLabel("Value 1", { exact: true }).fill("Mina");
  await button("Save conditions").click();
  await page.reload();
  await page.getByText("Advanced filters").click();
  assert.equal(await page.getByLabel("Value 1", { exact: true }).inputValue(), "Mina");
  await button("Reset").click();
  await open("solution/members");
  await page.getByLabel("Invite by email").fill("test@example.org");
  await button("Invite").click();
  await button("Accept invitation").click();
  await page.getByText("test@example.org · Viewer").waitFor();
  await button("Audit trail").click();
  await page.getByText("test@example.org → Viewer").waitFor();
  await open("solution/auth");
  await page.getByLabel("Email", { exact: true }).fill("traveler@example.org");
  await button("Sign in").click();
  await page.getByLabel(/Demo code/).fill("123123");
  await button("Verify").click();
  await page.getByText(/Invalid code/).waitFor();
  await page.reload();
  await page.getByLabel(/Demo code/).fill("123456");
  await button("Verify").click();
  await page.getByLabel("Workspace name").fill("Test team");
  await button("Create workspace").click();
  await page.getByText("Workspace created").waitFor();
  const filesPeer = await context.newPage();
  await open("solution/files/library", filesPeer);
  await button("Upload your first file", filesPeer).waitFor();
  await open("solution/files/upload");
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: "brief.txt", mimeType: "text/plain", buffer: Buffer.from("Review") });
  await page.locator('progress[value="100"]').first().waitFor();
  await button("brief.txt", filesPeer).waitFor();
  await button("Files").click();
  await button("brief.txt").click();
  await button("Move to archive").click();
  await button("Upload your first file", filesPeer).waitFor();
  await filesPeer.close();
  await button("Archive").click();
  await button("brief.txt").click();
  await button("Move to library").click();
  await button("brief.txt").waitFor();
  await open("solution/projects/task/1");
  await page.getByLabel("Owner", { exact: true }).fill("Mina");
  await button("Assign").click();
  await page.getByLabel("Comment", { exact: true }).fill("Review in the morning");
  await button("Post comment").click();
  await button("Attach file").click();
  await button("brief.txt").click();
  await button("Attach").click();
  await button("Detach").waitFor();
  await page.reload();
  await page.getByText("Review in the morning").waitFor();
  assert.equal(await page.getByLabel("Owner", { exact: true }).inputValue(), "Mina");
  await button("Timeline").click();
  await page.getByLabel("Timeline", { exact: true }).first().waitFor();
  await open("solution/chat");
  const composer = page.locator("textarea").first();
  await composer.fill("Draft 01");
  await button("New conversation").click();
  const chats = page.getByRole("button", { name: /New conversation · Personal/ });
  await chats.nth(1).waitFor();
  await chats.last().click();
  await page.waitForFunction(() => document.querySelector("textarea")?.value === "Draft 01");
  assert.equal(await composer.inputValue(), "Draft 01");
  await page.reload();
  await composer.waitFor();
  assert.equal(await composer.inputValue(), "Draft 01");
  await page.getByLabel("Reminder", { exact: true }).fill("2020-01-02T09:00");
  await button("Dismiss reminder").click();
  await composer.press("Control+Enter");
  await button("Open artifact").click();
  await button("Go to source").click();
  await button("Regenerate").click();
  await button("Open artifact").click();
  await button("Version 1").click();
  await page.getByText("Orbit · Draft 01", { exact: true }).waitFor();
  await button("Go to source").click();
  await button("New conversation").click();
  await chats.nth(2).waitFor();
  await page.waitForFunction(
    () =>
      document
        .querySelector('button[aria-current="page"]')
        ?.innerText.includes("New conversation") &&
      document.querySelector("textarea")?.value === "" &&
      !document.querySelector("[role=log] section"),
  );
  await composer.fill("Offline draft");
  await context.setOffline(true);
  try {
    await page.waitForFunction(() => navigator.onLine === false);
    await composer.press("Control+Enter");
    await page.getByText("Response interrupted").waitFor();
    assert.equal(await composer.inputValue(), "Offline draft");
  } finally {
    await context.setOffline(false);
  }
  await page.waitForFunction(() => navigator.onLine === true);
  await button("Retry").click();
  await button("Open artifact").click();
  await page.getByText("Orbit · Offline draft", { exact: true }).waitFor();
  await open("components/fields");
  await button("Next").click();
  await page.getByText("Enter a project name").waitFor();
  const projectName = page.getByLabel("Project name");
  await projectName.fill("To clear");
  await projectName.press("Escape");
  await button("Clear draft").click();
  assert.equal(await projectName.inputValue(), "");
  await page.getByLabel("Phone", { exact: true }).fill("15501234567");
  await choose("Dial code", "+44");
  assert.equal(await page.getByLabel("Phone", { exact: true }).inputValue(), "15501234567");
  await projectName.fill("Studio");
  await page.keyboard.press("Escape");

  await button("Next").click();
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: "small.txt", mimeType: "text/plain", buffer: Buffer.from("test") });
  await button("Remove").click();
  await open("components/symbols");
  await page.getByLabel("Find an icon").fill("搜索");
  await button("SearchSymbol").click();
  assert.equal(await button("HomeSymbol").count(), 0);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const row of [...solutions, ...rows.filter((r) => r.id.startsWith("components/"))]) {
    await open(row.id);
    await page.locator("section button:visible, section input:visible").first().waitFor();
    if (!(await page.evaluate(() => Boolean(window.axe)))) {
      await page.addScriptTag({ path: resolve("node_modules/axe-core/axe.min.js") });
    }
    const violations = await page.evaluate(async () => {
      const results = await window.axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
      });
      return results.violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)]);
    });
    assert.deepEqual(
      violations,
      [],
      "Accessibility in " + row.id + " " + JSON.stringify(violations),
    );
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
      "Overflow in " + row.id,
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "Passed cross-tab approval, retry, rollback, billing, draft isolation, field, icon and mobile solution tests",
  );
} finally {
  await browser.close();
  await server.close();
}
