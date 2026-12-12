import { testFoundations } from "./foundations.mjs";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { build, preview } from "vite";
import tailwind from "@tailwindcss/vite";
import { chromium, firefox, webkit } from "playwright";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";
const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const engine = process.argv[2] ?? "chromium";
const dist = mkdtempSync(join(tmpdir(), "voidmix-browser-"));
let server, browser;
try {
  const config = {
    root: join(import.meta.dirname, "fixtures"),
    configFile: false,
    logLevel: "error",
    build: { outDir: dist, emptyOutDir: true },
  };
  await build({ ...config, plugins: [tailwind()] });
  server = await preview({ ...config, preview: { host: "127.0.0.1", port: 0 } });
  browser = await { chromium, firefox, webkit }[engine].launch();
  const page = await browser.newPage({
    reducedMotion: "reduce",
    colorScheme: "light",
    viewport: { width: 1100, height: 840 },
  });
  page.setDefaultTimeout(8000);
  page.setDefaultNavigationTimeout(30000);
  const errors = [];
  page.on("pageerror", (error) => {
    console.error(error);
    errors.push(error.message);
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const slot = (name) => page.locator('[data-slot="' + name + '"]');
  const url = server.resolvedUrls.local[0];
  for (const [theme, palette, width] of [
    ["dark", "iris", 390],
    ["light", "default", 1100],
  ]) {
    await page.setViewportSize({ width, height: 840 });
    await page.goto(url + "?sample&theme=" + theme + "&palette=" + palette);

    const sample = page.locator("#sample");
    if (engine === "chromium") {
      await sample.waitFor();
      await page.evaluate(() => document.fonts.ready);
      const actual = await sample.screenshot({ animations: "disabled" });
      const file = join(import.meta.dirname, "snapshots", theme + ".png");
      if (process.argv.includes("--update")) writeFileSync(file, actual);
      const a = PNG.sync.read(actual),
        b = PNG.sync.read(readFileSync(file));
      assert.deepEqual([a.width, a.height], [b.width, b.height]);
      const diff = pixelmatch(a.data, b.data, null, a.width, a.height, { threshold: 0.14 });
      assert(diff / (a.width * a.height) < 0.015, theme + " changed " + diff + " pixels");
    }
    await page.addScriptTag({
      path: axePath,
    });
    const issues = await page.evaluate(async () =>
      (await window.axe.run({ include: ["#sample", "[data-slot=quick-chat]"] })).violations.map(
        (v) => [v.id, v.nodes.map((n) => n.target)],
      ),
    );
    assert.deepEqual(issues, []);
  }
  await testFoundations(page, url, axePath);
  await page.goto(url + "?tanstack");
  const role = page.getByRole("combobox", { name: "Role" });
  const nameInput = page.getByRole("textbox", { name: "Name" });
  const note = page.getByRole("textbox", { name: "Note" });
  const notify = page.getByRole("checkbox", { name: "Notify" });
  const access = page.getByRole("switch", { name: "Access" });
  const owners = page.getByRole("combobox", { name: "Owners" });
  const starts = page.getByRole("button", { name: /Starts/ });
  await starts.click();
  await page.getByRole("grid").waitFor();
  assert.equal(await page.getByText("Choose a day").count(), 0);
  await page.keyboard.press("Escape");
  await page.getByText("Choose a day").waitFor();
  assert.equal(await starts.getAttribute("aria-invalid"), "true");
  await starts.click();
  await page.getByRole("button", { name: /January 12, 2027/ }).click();
  await page.getByText("Choose a day").waitFor({ state: "hidden" });
  await role.click();
  const editor = page.getByRole("option", { name: "Editor" });
  await editor.waitFor();
  assert.equal(await page.getByText("Choose a role").count(), 0);
  await page.keyboard.press("Escape");
  await page.getByText("Choose a role").waitFor();
  await role.click();
  await editor.click();
  await page.getByText("Choose a role").waitFor({ state: "hidden" });
  await button("Save").click();
  await page.getByText("Enter a name").waitFor();
  await page.locator('input[name="name"]:focus').waitFor();
  await page.getByText("Enable access").waitFor();
  await page.getByText("Choose an owner").waitFor();
  for (const control of [access, owners]) {
    assert.equal(await control.getAttribute("aria-invalid"), "true");
    assert.ok(await control.getAttribute("aria-describedby"));
  }
  await access.click();
  await owners.fill("jo");
  await page.getByRole("option", { name: "Jo" }).click();
  await page.getByRole("option", { name: "Kai" }).click();
  await owners.press("Escape");
  assert.deepEqual(await owners.evaluate((input) => new FormData(input.form).getAll("owners")), [
    "jo",
    "kai",
  ]);
  await nameInput.fill("reject");
  await nameInput.press("Enter");
  await page.getByText("Save failed").waitFor();
  await nameInput.fill("Jo");
  await note.fill("Hi");
  await notify.click();
  await nameInput.press("Enter");
  await page.locator('button[type="submit"][aria-busy="true"]').waitFor();
  assert.equal(await page.getByText("Save failed").count(), 0);
  await button("Resolve").click();
  await page.locator("output:not(:empty)").waitFor();
  assert.deepEqual(JSON.parse(await page.locator("output").textContent()), {
    name: "Jo",
    note: "Hi",
    role: "editor",
    notify: false,
    active: true,
    owners: ["jo", "kai"],
    start: [2027, 1, 12],
  });
  await owners.fill("unfinished");
  await owners.press("Escape");
  await button("Reset").click();
  assert.equal(await owners.inputValue(), "");
  assert.equal(await nameInput.inputValue(), "");
  assert.equal(await note.inputValue(), "");
  assert.equal(await notify.isChecked(), true);
  assert.equal(await access.isChecked(), false);
  assert.equal(await page.locator('input[name="owners"]').count(), 0);
  assert.match(await starts.innerText(), /Pick a date/);
  assert.equal(await page.locator('input[name="role"]').inputValue(), "");
  assert.equal(await page.locator('[aria-invalid="true"]').count(), 0);

  await page.goto(url + "?history");
  const history = slot("quick-chat-history");
  await history.waitFor();
  await page.evaluate(() => document.fonts.ready);
  const remaining = () =>
    history.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop);
  assert.ok(await history.evaluate((el) => el.scrollTop > 0 && el.scrollWidth <= el.clientWidth));
  await button("Append").click();
  await history.getByText(/Message 16/).waitFor();
  assert.ok((await remaining()) < 2);
  await history.evaluate(
    (el) =>
      new Promise((resolve) => {
        el.addEventListener("scroll", () => resolve(), { once: true });
        el.scrollTop = 0;
      }),
  );
  await button("Append").click();
  await history.getByText(/Message 17/).waitFor();
  assert.equal(await history.evaluate((el) => el.scrollTop), 0);
  await page.goto(url);
  await page.locator("#chart .recharts-area-curve, #chart .recharts-line-curve").first().waitFor();
  assert.ok((await slot("agent-recap").locator("svg line").count()) <= 27);
  await page.locator("#sample").getByRole("button", { name: /^Deny/ }).click();
  await page.locator("#sample [role=alert]").waitFor();
  const draft = page.getByLabel("快捷对话输入框");
  await draft.fill("keep this");
  await button("发送消息").click();
  await slot("quick-chat").getByRole("alert").waitFor();
  assert.equal(await draft.inputValue(), "keep this");
  const queue = slot("agent-inbox");
  const request = slot("agent-inbox-card-main");
  async function decide(name) {
    if ((await request.getAttribute("aria-expanded")) !== "true") await request.click();
    await queue.getByRole("button", { name, exact: true }).click();
  }
  await decide("Reject");
  await slot("mission-control").getByRole("alert").waitFor();
  await decide("Approve");
  assert(await queue.getByRole("button", { name: "Approve" }).isDisabled());
  await button("Finish").click();
  await request.waitFor({ state: "detached" });
  await button("Resume").click();
  await button("Request").click();
  await decide("Approve");
  await button("Replace").click();
  await button("Finish").click();
  await decide("Approve");
  assert.equal(await page.locator("#count").textContent(), "3");
  await button("Finish").click();
  await request.waitFor({ state: "detached" });
  await button("Create API key").click();
  await page.getByLabel("Key label").fill("Worker");
  await slot("api-key-manager").locator("[type=submit]").click();
  await slot("api-key-manager").getByRole("alert").waitFor();
  assert.equal(await page.getByLabel("Key label").inputValue(), "Worker");
  await page.goto(url + "?timeline");
  await page.locator("[data-slot=tool-calls-network-row]").first().waitFor();
  await slot("tool-call-density").waitFor();
  assert.ok((await slot("tool-calls-network-strip").locator("*").count()) < 100);
  const rows = await slot("tool-calls-network-row").count();
  assert(rows > 0 && rows <= 22, "Virtualized rows: " + rows);
  assert.deepEqual(errors, []);
  console.log(engine, "passed workflow, axe, chart and 10k-row virtualization checks");
} finally {
  await browser?.close();
  await server?.close();
  rmSync(dist, { recursive: true, force: true });
}
