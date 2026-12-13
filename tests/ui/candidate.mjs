import { strict as assert } from "node:assert";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { preview } from "vite";
const root = resolve(process.argv[2] ?? "apps/docs/.output/public");
const server = await preview({
  root: resolve(root, ".."),
  configFile: false,
  build: { outDir: root },
  preview: { host: "127.0.0.1", port: 0 },
});
const base = server.resolvedUrls.local[0] + "workspace/library.html#";
const b = await chromium.launch();
const failures = [];
async function exercise(name, run, timezoneId = "Asia/Shanghai") {
  const c = await b.newContext({ timezoneId, permissions: ["clipboard-read", "clipboard-write"] });
  try {
    const p = await c.newPage();
    p.setDefaultTimeout(6000);
    p.on("pageerror", (error) => failures.push([name, error.message]));
    const btn = (text, scope = p) => scope.getByRole("button", { name: text, exact: true }).first();
    const select = async (label, choice) => {
      await p.getByRole("combobox", { name: label, exact: true }).click();
      await p.getByRole("option", { name: choice, exact: true }).click();
      await p.getByRole("listbox").waitFor({ state: "hidden" });
    };
    const open = (path, tab = p) => tab.goto(base + path);
    await run(p, btn, open, select);
    console.log("Pass", name);
  } catch (err) {
    failures.push([name, err.message.slice(0, 220)]);
    console.log(name, err.stack.slice(0, 420));
  } finally {
    await c.close();
  }
}
try {
  await exercise("Lookup, composition, focus and nested menu", async (p, btn, open) => {
    await open("components/fields");
    const edit = p.getByLabel("Project name");
    await edit.fill("R");
    await edit.fill("Stu");
    await p.getByRole("option", { name: "Studio" }).waitFor();
    await p.waitForTimeout(230);
    assert.equal(await p.getByRole("option", { name: "Research" }).count(), 0);
    await edit.dispatchEvent("compositionstart", { data: "中" });
    await p.getByRole("option", { name: "Studio" }).waitFor({ state: "hidden" });
    await edit.dispatchEvent("compositionend", { data: "中" });
    await edit.press("Escape");
    await btn("wave").press("Enter");
    assert.ok((await edit.inputValue()).endsWith("👋"));
    assert.equal(await edit.evaluate((e) => e.matches(":focus")), true);
    await edit.press("Escape");
    const menu = p.getByRole("menubar").getByText("File", { exact: true });
    await menu.press("Enter");
    await p.getByRole("menuitem", { name: /Edit/ }).press("ArrowRight");
    await p.getByRole("menuitem", { name: "Clear" }).waitFor();
    await p.keyboard.press("Escape");
    await p.getByRole("menuitem", { name: "Clear" }).waitFor({ state: "hidden" });
    await p.keyboard.press("Escape");
    await p.getByRole("menuitem", { name: /Edit/ }).waitFor({ state: "hidden" });
  });
  await exercise("OTP and color correction", async (p, btn, open) => {
    await open("components/fields");
    await p.getByText("Verification and color").click();
    const otp = p.getByLabel(/Verification code/);
    await otp.focus();
    await p.evaluate(() => navigator.clipboard.writeText("１２３ 456"));
    await otp.press("ControlOrMeta+v");
    assert.equal(await otp.inputValue(), "123456");
    await otp.fill("123457");
    assert.equal(await otp.inputValue(), "123457");
    await p.getByRole("button", { name: /Project color/ }).click();
    const hex = p.getByLabel("Hex color");
    const prior = await hex.inputValue();
    await hex.fill("invalid");
    await hex.press("Enter");
    assert.equal(await hex.getAttribute("aria-invalid"), "true");
    await hex.press("Tab");
    assert.equal(await hex.inputValue(), prior);
  });
  for (const tz of ["America/Los_Angeles", "Pacific/Auckland"])
    await exercise(
      "Calendar " + tz,
      async (p, btn, open) => {
        await open("components/fields");
        await p.getByText("Schedule and pages").click();
        const start = p.locator('input[type="date"]').first();
        await start.fill("2026-03-08");
        await p.getByText("2026-03-08 – 2026-03-10").waitFor();
        await p.getByLabel("Simulate save failure").check();
        await start.fill("2026-04-02");
        await p.getByText(/Schedule restored/).waitFor();
        assert.equal(await start.inputValue(), "2026-03-08");
        await btn("Reduce to two pages").click();
        await p
          .getByRole("navigation", { name: "Pagination" })
          .getByText(/Page 2 of 2/)
          .waitFor();
      },
      tz,
    );
  await exercise("Cascader, replacement, cancel and retry", async (p, btn, open, select) => {
    await open("components/fields");
    const name = p.getByLabel("Project name");
    await name.fill("Studio");
    await name.press("Escape");
    await btn("Next").click();
    await select("Team 1", "Design");
    await select("Team 2", "Research");
    await select("Team 1", "Engineering");
    await p.getByRole("combobox", { name: "Team 2" }).waitFor({ state: "hidden" });
    const add = (name, locator = p.locator("input[type=file]").first()) =>
      locator.setInputFiles({ name, mimeType: "text/plain", buffer: Buffer.from("notes") });
    await add("bad.csv");
    await p.getByText(/Unsupported type/).waitFor();
    await add("retry.txt");
    await btn("Finish").click();
    await p.getByText(/Finish uploads/).waitFor();
    await btn("Retry").click();
    await p.locator('progress[value="100"]').waitFor();
    await add("new.txt", p.getByLabel("Replace retry.txt"));
    await btn("Remove").click();
    await p.waitForTimeout(430);
    assert.equal(await p.locator("progress").count(), 0);
    await btn("Finish").dblclick();
    await p.getByText("Created Studio").waitFor();
  });
  await exercise("Source discovery and clipboard", async (p, btn, open, select) => {
    await open("solution/agent-ops");
    await p.getByText(/^Files \(/).click();
    await btn("features/approvals.tsx").click();
    await btn("Copy file").click();
    await p.getByText("Copied file").waitFor();
    assert.match(
      await p.evaluate(() => navigator.clipboard.readText()),
      /export function Approvals/,
    );
    await p.getByLabel("Search library").fill("团队");
    await p.locator('a[href="#screens/team-directory"]').waitFor();
    await open("components/symbols");
    await select("Category", "Workspace");
    await p.getByLabel("Find an icon").fill("搜索");
    await btn("No matches · Clear search").click();
    await btn("SearchSymbol").click();
    await btn("Copy JSX").click();
    await btn("Copied").waitFor();
    const jsx = await p.evaluate(() => navigator.clipboard.readText());
    assert.match(jsx, /import \{ SearchSymbol \}/);
    const { transformWithOxc } = await import("vite");
    await transformWithOxc(jsx, "example.tsx", { lang: "tsx" });
  });
  await exercise("Live revocation across modules", async (p, btn, open) => {
    await open("solution/members");
    await p.getByLabel("Invite by email").fill("demo@example.org");
    await btn("Invite").click();
    await btn("Accept invitation").click();
    await btn("Editor").click();
    const q = await p.context().newPage();
    q.setDefaultTimeout(6500);
    await open("solution/members", q);
    await btn("Preview as demo@example.org", q).click();
    await open("solution/billing", q);
    await btn("Switch to Team", q).waitFor();
    await p.getByRole("button", { name: "Revoked" }).last().click();
    await p.getByText("demo@example.org · Revoked").waitFor();
    await btn("Switch to Team", q).click();
    await q.getByText(/Your access changed/).waitFor();
    assert.equal(
      await p.evaluate(() => localStorage.getItem("voidmix.demo.library.billing")),
      null,
    );
  });
  await exercise("Provider recovery, routing and scoped memory", async (p, btn, open, select) => {
    await open("solution/agent-ops/providers");
    await p.getByText(/Orbit · Credential •••• · Routes Default/).waitFor();
    const simulation = p.getByLabel("Simulate connection failure");
    await simulation.check();
    await btn("Test").click();
    await p.getByText("Orbit failed. Retry the connection.").waitFor();
    await simulation.uncheck();
    await btn("Test").click();
    await p.getByText("Orbit connected").waitFor();
    await btn("Routing").click();
    await select("Route condition", "Finance");
    await p.getByLabel("Priority, separated by commas").fill("Nova,Orbit");
    await btn("Save route").click();
    await p.getByText("Matched rule · Finance").waitFor();
    await p.getByText("Current provider · Nova").waitFor();
    await p.getByLabel("Simulate primary outage").check();
    await p.getByText("Current provider · Orbit").waitFor();
    await btn("Memory").click();
    await p.getByLabel("Search notes").fill("cents");
    const note = p.getByLabel("Note", { exact: true });
    await note.waitFor();
    await select("Scope", "Research");
    await note.waitFor({ state: "hidden" });
    await p.getByLabel("Search notes").fill("sources");
    assert.equal(await note.inputValue(), "Cite primary sources");
  });
  await exercise("Expired recovery code and keyboard focus", async (p, btn, open) => {
    await open("solution/auth");
    await btn("Forgot password").click();
    await p.getByLabel("Email", { exact: true }).fill("alex@example.org");
    await btn("Send recovery code").click();
    const code = p.getByLabel(/Demo code/);
    await code.waitFor();
    await p.evaluate(() => sessionStorage.setItem("library.demo-auth.until", "1"));
    await p.reload();
    await code.fill("123456");
    await btn("Verify").click();
    await p.getByText(/Code expired/).waitFor();
    assert.ok(await code.evaluate((el) => el.matches(":focus")));
    await btn("Resend code").click();
    await code.fill("123456");
    await btn("Verify").click();
    await p.getByLabel("Workspace name").waitFor();
    await btn("Sign in").click();
    await p.getByLabel("Email", { exact: true }).waitFor();
  });
  await exercise("Bulk conflict retains only failed rows", async (p, btn, open) => {
    await open("solution/data-workspace");
    await btn("Mina Chen").waitFor();
    const boxes = p.getByRole("checkbox", { name: /Select/ });
    await boxes.nth(1).click();
    await boxes.nth(2).click();
    const q = await p.context().newPage();
    q.setDefaultTimeout(6500);
    await open("solution/data-workspace", q);
    await btn("Mina Chen", q).click();
    const name = q.getByLabel("Mina Chen", { exact: true });
    await name.fill("Renamed member");
    await name.press("Enter");
    await btn("Renamed member", q).waitFor();
    await btn("Make editor").click();
    await p.getByText(/Changed or deleted.*M1000/).waitFor();
    await p.getByText(/^1 selected/).waitFor();
    const read = () => p.evaluate(() => JSON.parse(localStorage.getItem("orbit.library.members")));
    const members = await read();
    assert.equal(members[1].role, "Editor");
    await btn("Refresh").click();
    await btn("Renamed member").waitFor();
    await btn("Make viewer").click();
    await p.getByText(/Members updated/).waitFor();
    const retry = await read();
    assert.equal(retry[0].role, "Viewer");
    assert.equal(retry[1].role, "Editor");
    await btn("Renamed member", q).click();
    const edit = q.getByLabel("Renamed member", { exact: true });
    await edit.fill("Draft");
    await p.evaluate(() => {
      const key = "orbit.library.members";
      localStorage.setItem(key, JSON.stringify(JSON.parse(localStorage.getItem(key)).slice(1)));
    });
    await edit.press("Enter");
    await q.getByText(/Changed or deleted.*M1000/).waitFor();
    assert.equal(await edit.inputValue(), "Draft");
    await btn("Refresh", q).click();
    await edit.waitFor({ state: "hidden" });
  });
  await exercise("Conversation management and artifact recovery", async (p, btn, open) => {
    await open("solution/chat");
    await btn("Rename conversation New conversation").click();
    const edit = p.getByRole("textbox", { name: "Rename conversation", exact: true });
    await edit.fill("Research note");
    await edit.press("Enter");
    await btn("Pin").click();
    await btn("★ Research note · Personal").waitFor();
    await btn("Archive").click();
    await p.getByLabel("Archived").check();
    await p.getByLabel("Search conversations").fill("note");
    await btn("★ Research note · Personal").click();
    await btn("Restore").click();
    await p.getByLabel("Archived").uncheck();
    const composer = p.locator("textarea").first();
    await composer.fill("```ts\nconst answer = 42;\n```");
    await composer.press("Control+Enter");
    await btn("Open artifact").click();
    await btn("Code").click();
    await btn("Copy").click();
    await p.getByText("Copied", { exact: true }).waitFor();
    assert.equal(
      (await p.evaluate(() => navigator.clipboard.readText())).trim(),
      "const answer = 42;",
    );
    const download = p.waitForEvent("download");
    await p.getByRole("link", { name: "Download", exact: true }).click();
    assert.equal((await download).suggestedFilename(), "source.txt");
    await p.goto(p.url().replace(/artifact\/[^/]+$/, "artifact/gone"));
    await btn("Back to conversation").click();
    await btn("Open artifact").waitFor();
    p.once("dialog", (d) => d.accept());
    await btn("Delete").click();
    await btn("Rename conversation New conversation").waitFor();
  });
  await exercise("Evaluation sample and version filters", async (p, btn, open, select) => {
    await open("solution/agent-ops/evals");
    await select("Sample", "run-40");
    await p.getByText("Average · Missing → 89.0").waitFor();
    await select("Sample", "run-42");
    await select("Candidate", "v3");
    await p.getByText("Average · 93.0 → 96.0").waitFor();
    await select("Baseline", "v2");
    await p.getByText("Average · 0.0 → 96.0").waitFor();
  });
  await exercise("Directory cross-page selection and superseded search", async (p, btn, open) => {
    await open("solution/data-workspace");
    const check = (id) => p.getByRole("checkbox", { name: "Select " + id, exact: true });
    await check("M1000").check();
    await btn("Next").click();
    await check("M1012").check();
    await p.getByText(/^2 selected/).waitFor();
    await btn("Make viewer").click();
    await p.getByText("Members updated").waitFor();
    const search = p.getByRole("searchbox", { name: "Search", exact: true });
    await search.fill("Mina");
    await search.fill("James");
    await btn("James Chen").waitFor();
    await p.waitForTimeout(260);
    assert.equal(await btn("Mina Chen").count(), 0);
    const roles = await p.evaluate(() =>
      JSON.parse(localStorage.getItem("orbit.library.members")).map((m) => m.role),
    );
    assert.equal(roles[0], "Viewer");
    assert.equal(roles[12], "Viewer");
  });
  await exercise("File link and deletion across tabs", async (p, btn, open) => {
    await open("solution/files/upload");
    await p
      .locator("input[type=file]")
      .first()
      .setInputFiles({ name: "note.txt", mimeType: "text/plain", buffer: Buffer.from("note") });
    await p.locator('progress[value="100"]').waitFor();
    await btn("Files").click();
    await btn("note.txt").click();
    await btn("Copy local link").click();
    const link = await p.evaluate(() => navigator.clipboard.readText());
    assert.equal(link, p.url());
    const q = await p.context().newPage();
    q.setDefaultTimeout(6500);
    await q.goto(link);
    await btn("Delete", q).waitFor();
    await btn("Delete").click();
    await q.getByText("File unavailable").waitFor();
    await btn("Files", q).click();
    await btn("Upload your first file", q).waitFor();
  });
  await exercise("Rejected task drag restores order", async (p, btn, open) => {
    await open("solution/projects");
    await p.getByRole("tab", { name: "List", exact: true }).click();
    const first = btn("Reorder 1"),
      second = btn("Reorder 2");
    await first.waitFor();
    await p.evaluate(() => localStorage.setItem("library.tasks", "[]"));
    await first.dragTo(second);
    await p.getByText(/Changes were not saved/).waitFor();
    await first.waitFor();
    assert.equal(
      await p.locator('li[data-sort="0"] button').first().getAttribute("aria-label"),
      "Reorder 1",
    );
    await p.evaluate(() => localStorage.removeItem("library.tasks"));
    await first.press("ArrowDown");
    await p.waitForFunction(
      () => JSON.parse(localStorage.getItem("library.tasks") ?? "[]")[0]?.id === "2",
    );
  });
  await exercise("Source filter switches foreground with the theme", async (p, btn, open) => {
    await open("solution/auth");
    await p.getByText("Sample sign-in", { exact: true }).waitFor();
    const type = p.getByRole("combobox", { name: "Type", exact: true });
    for (const mode of ["Dark", "Light"]) {
      await btn(mode).click();
      const snapshot = await type.evaluate((el) => {
        const main = el.closest("main");
        const text = el.querySelector("[title]");
        return {
          foreground: getComputedStyle(text).color,
          expected: getComputedStyle(main).color,
          transitions: el.getAnimations().map((a) => a.transitionProperty),
        };
      });
      assert.equal(snapshot.foreground, snapshot.expected);
      assert.ok(!snapshot.transitions.includes("color"));
    }
  });
  assert.deepEqual(failures, []);
} finally {
  await b.close();
  await server.close();
}
