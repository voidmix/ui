import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  existsSync,
  rmSync,
  symlinkSync,
  mkdirSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const scratch = mkdtempSync(join(tmpdir(), "voidmix-workspace-"));
const app = join(scratch, "app");
const cli = (cwd, ...args) =>
  execFileSync("bun", ["scripts/voidmix.ts", ...args, "--cwd", cwd], {
    encoding: "utf8",
    stdio: "pipe",
  });
let browser, server;
try {
  const target = join(scratch, "existing");
  mkdirSync(target);
  cli(target, "init");
  assert.ok(!existsSync(join(target, "voidmix.json")));
  cli(target, "init", "--write");
  cli(target, "add", "settings-account");
  assert.ok(!existsSync(join(target, "src")));
  cli(target, "add", "settings-account", "--write");
  const profile = join(target, "src/blocks/settings-account.tsx");
  assert.match(cli(target, "add", "team-directory"), /@tanstack\/react-virtual/);
  const pristine = readFileSync(profile, "utf8");
  const older = pristine + "\n// Previous upstream version\n";
  const lock = join(target, "voidmix.lock.json");
  const state = JSON.parse(readFileSync(lock, "utf8"));
  state.items["blocks/settings-account"].files["blocks/settings-account.tsx"] = createHash("sha256")
    .update(older)
    .digest("hex");
  writeFileSync(lock, JSON.stringify(state));
  writeFileSync(profile, older);
  assert.throws(() => cli(target, "add", "settings-account", "--write"), /Protected file/);
  cli(target, "add", "settings-account", "--update", "--write");
  assert.equal(readFileSync(profile, "utf8"), pristine);
  const local = pristine + "\n// Local customization\n";
  writeFileSync(profile, local);
  assert.match(cli(target, "diff"), /-\/\/ Local customization/);
  assert.throws(
    () => cli(target, "add", "team-directory", "settings-account", "--write", "--update"),
    /Protected file/,
  );
  assert.ok(!existsSync(join(target, "src/screens/team-directory.tsx")));
  assert.equal(readFileSync(profile, "utf8"), local);
  assert.throws(() => cli(target, "doctor"), /Missing package.json/);
  symlinkSync(scratch, join(target, "src/screens"), "dir");
  assert.throws(() => cli(target, "add", "team-directory", "--write"), /Expected a directory/);
  writeFileSync(join(target, "voidmix.json"), '{"version":1,"source":"../escape"}');
  assert.throws(() => cli(target, "add", "settings-account", "--write"), /Unsafe path/);
  cli(scratch, "create", "app");
  assert.ok(!existsSync(app));
  if (process.argv[2]) {
    mkdirSync(app);
    execFileSync("unzip", ["-q", resolve(process.argv[2]), "-d", app]);
  } else cli(scratch, "create", "app", "--write");
  assert.throws(() => cli(scratch, "create", "app", "--write"), /already exists/);
  assert.equal(
    Object.keys(JSON.parse(readFileSync(join(app, "voidmix.lock.json"), "utf8")).items).length,
    10,
  );
  execFileSync("bun", ["install", "--ignore-scripts", "--prefer-offline"], {
    cwd: app,
    stdio: "inherit",
  });
  assert.doesNotMatch(cli(app, "doctor"), /local edits|upstream update|conflict/);
  execFileSync("bun", ["run", "build"], { cwd: app, stdio: "inherit" });
  const { preview } = await import(
    pathToFileURL(createRequire(join(app, "package.json")).resolve("vite")).href
  );
  server = await preview({ configFile: false, root: app, preview: { host: "127.0.0.1", port: 0 } });
  browser = await chromium.launch();
  const p = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 1240, height: 820 },
  });
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  p.setDefaultTimeout(6000);
  const role = (r, name) => p.getByRole(r, { name, exact: true });
  const click = (name) => role("button", name).click();
  const field = (name) => role("textbox", name);
  const visible = (text) => p.getByText(text, { exact: true }).first().waitFor();
  const save = async () => {
    await click("Save changes");
    await visible("Changes saved");
  };
  await p.goto(server.resolvedUrls.local[0]);
  await click("Conversations");
  await field("Message").fill("Draft the plan");
  await click("Send");
  await click("Regenerate");
  await role("combobox", "Branch").waitFor();
  await click("Developer tools");
  await click("Validate JSON");
  await visible("Valid JSON");
  await role("tab", "Notes").click();
  await field("Notes").fill("Test notes");
  await role("tab", "Markdown").click();
  await visible("Orbit");
  await click("Workflows");
  await visible("New request");
  await click("Run test");
  await p.getByRole("slider", { name: /Replay/ }).waitFor();
  await click("Projects");
  await click("New task");
  await click("Next");
  await visible("Enter a task name");
  await field("Task name").fill("Review sprint");
  await click("Cancel");
  await click("New task");
  await p.getByRole("status").filter({ hasText: "Draft restored" }).waitFor();
  assert.equal(await field("Task name").inputValue(), "Review sprint");
  await click("Next");
  await click("Save");
  await visible("Review sprint");
  await role("button", "New task").waitFor();
  assert.equal(await p.evaluate(() => localStorage.getItem("task.draft")), null);
  await role("tab", "List").click();
  await p
    .getByRole("button", { name: /^Reorder / })
    .first()
    .waitFor();
  await p.keyboard.press("ArrowRight");
  await role("tab", "Board").waitFor();
  await role("tab", "Calendar").click();
  await visible("Review sprint");
  await click("Bulk edit");
  const cell = p.getByRole("gridcell", { name: "Review sprint" });
  await cell.click();
  await p.keyboard.press("Enter");
  const editing = p.getByRole("grid").getByRole("textbox");
  await editing.fill("Review quarter");
  await editing.press("Enter");
  await visible("Review quarter");
  await click("Exit bulk edit");
  await visible("Review quarter");
  await click("General");
  await field("Workspace address").fill("admin");
  await click("Save changes");
  await visible("This address is taken. Choose another.");
  await field("Workspace address").fill("new-studio");
  await save();
  await p.reload();
  await field("Workspace address").waitFor();
  assert.equal(await field("Workspace address").inputValue(), "new-studio");
  await field("Workspace name").fill("New");
  await click("Members");
  await click("Keep editing");
  assert.equal(await field("Workspace name").inputValue(), "New");
  await click("Discard");
  await p.keyboard.press("Control+k");
  await p.getByRole("dialog").getByRole("combobox").fill("MCP");
  await p.keyboard.press("Enter");
  await click("Add server");
  await click("Save changes");
  await visible("Enter an HTTPS URL.");
  await field("Name 1").fill("Docs");
  await field("Endpoint 1").fill("https://example.org/docs");
  await click("Add server");
  await field("Name 2").fill("Files");
  await field("Endpoint 2").fill("https://example.org/files");
  await field("Endpoint 1").fill("https://example.org/files");
  await visible("Duplicate endpoint.");
  await field("Endpoint 1").fill("https://example.org/docs");
  await field("Endpoint 1").fill("https://example.org/files");
  await click("Remove 1");
  await p.waitForTimeout(250);
  assert.equal(await p.getByText("Duplicate endpoint.").count(), 0);
  assert.equal(await field("Name 1").inputValue(), "Files");
  await save();
  await click("Members");
  await click("Mina Chen");
  await field("Mina Chen").fill("Ada Doe");
  await field("Mina Chen").press("Enter");
  await visible("Ada Doe");
  await role("checkbox", "Select M1000").click();
  await click("Make viewer");
  await p.getByRole("row").filter({ hasText: "Ada Doe" }).getByText("Viewer").waitFor();
  await click("Next");
  await visible("Mina Lee");
  await click("Name");
  await p.waitForURL(/members.sort=name/);
  const resize = role("separator", "name");
  const width = Number(await resize.getAttribute("aria-valuenow"));
  await resize.press("ArrowRight");
  assert.equal(Number(await resize.getAttribute("aria-valuenow")), width + 10);
  await click("Columns");
  await role("checkbox", "Email").click();
  await role("button", "Pin").first().click();
  await p.keyboard.press("Escape");
  assert.equal(await p.locator("th").count(), 4);
  await role("searchbox", "Search").fill("Ada");
  await visible("Ada Doe");
  await click("Save view");
  await role("searchbox", "Search").fill("missing name");
  await visible("No results");
  await click("Restore view");
  await visible("Ada Doe");
  await p.reload();
  await visible("Ada Doe");
  assert.equal(await role("searchbox", "Search").inputValue(), "Ada");
  await role("searchbox", "Search").fill("");
  await click("Virtual scroll");
  await visible("144 rows · 1 / 1");
  const grid = p.locator('[data-slot="data-grid"]');
  assert.ok((await grid.locator("tbody tr").count()) < 50);
  await grid.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await p.locator('tr[data-index="143"]').waitFor();
  await click("API keys");
  await field("Key name").fill("Testing");
  await click("Create key");
  await click("Hide");
  await click("Revoke");
  await p.getByRole("alertdialog").getByRole("button", { name: "Revoke" }).click();
  await visible("No active keys");
  await click("Approval inbox");
  await field("Task").fill("/retry weekly report");
  await click("Run task");
  await click("Retry");
  await visible("Waiting for approval");
  await p.getByRole("button", { name: /Approve/ }).click();
  await p.getByText(/Summary saved/).waitFor();
  await field("Task").fill("Cancel this one");
  await click("Run task");
  await click("Stop");
  await visible("Stopped");
  await field("Task").fill("Another report");
  await click("Run task");
  await p.getByRole("button", { name: /Deny/ }).click();
  await p.getByText(/Denied. No action/).waitFor();
  await click("Appearance");
  await role("switch", "Compact controls").click();
  await role("switch", "Right-to-left layout").click();
  await click("Dark mode");
  await click("Chinese · Change language");
  await p.locator('html[dir="rtl"][data-theme="dark"][lang="zh-CN"]').waitFor();
  await p.setViewportSize({ width: 320, height: 740 });
  await click("导航");
  await click("成员");
  await click("列设置");
  const popup = await p.locator('[data-slot="popover"]').boundingBox();
  assert.ok(popup && popup.x >= 0 && popup.x + popup.width <= 320);
  await p.keyboard.press("Escape");
  await click("导航");
  await click("常规");
  await visible("工作区设置");
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log("Workspace CLI, forms, grid, agent, theme and mobile tests passed.");
} finally {
  await browser?.close();
  await server?.close();
  rmSync(scratch, { force: true, recursive: true });
}
