import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { createServer, defaultClientConditions } from "vite";
import tailwind from "@tailwindcss/vite";

const fixture = "tests/ui/theme.html";
const server = await createServer({
  configFile: false,
  resolve: { conditions: ["source", ...defaultClientConditions] },
  cacheDir: "node_modules/.vite-theme-test",
  plugins: [tailwind()],
  optimizeDeps: { entries: [fixture] },
  server: { host: "127.0.0.1", port: 0, hmr: false, watch: null },
});
let browser;
try {
  await server.listen();
  browser = await (process.argv[2] === "webkit" ? webkit : chromium).launch();
  const page = await browser.newPage({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto(new URL(fixture, server.resolvedUrls.local[0]).href);
  await page.locator("#utility").waitFor({ state: "attached" });
  const pane = page.locator("#pane-header");
  const headerLayout = () =>
    pane.evaluate((node) => {
      const title = node.querySelector('[data-slot="card-title"]').getBoundingClientRect();
      const action = node.querySelector("button").getBoundingClientRect();
      return {
        singleLine: title.height <= 21,
        stacked: action.top >= title.bottom,
        fits:
          node.scrollWidth <= node.clientWidth &&
          action.bottom <= node.getBoundingClientRect().bottom + 1,
      };
    });
  assert.deepEqual(await headerLayout(), { singleLine: true, stacked: true, fits: true });
  await pane.evaluate((node) => (node.style.width = "520px"));
  assert.deepEqual(await headerLayout(), { singleLine: true, stacked: false, fits: true });
  async function check(mode) {
    await page.waitForFunction(
      (mode) => {
        const scene = document.querySelector(".ui-pf:not(.pinned)");
        const canvas = document.querySelector(".ui-vcp canvas");
        if (scene?.dataset.scene !== mode || !canvas?.width || !canvas.height) return false;
        const ctx = canvas.getContext("2d");
        const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        for (let i = 0; i < rgba.length; i += 4) {
          if (rgba[i + 3] > 100) return mode === "dark" ? rgba[i] > 200 : rgba[i] < 50;
        }
        return false;
      },
      mode,
      { timeout: 5000 },
    );
    const snapshot = await page.evaluate(() => ({
      scene: document.querySelector(".pinned").dataset.scene,
      panel: getComputedStyle(document.querySelector(".ui-vcp__panel")).backgroundColor,
      tile: getComputedStyle(document.querySelector(".ui-aga-mark")).boxShadow,
      gradient: getComputedStyle(document.querySelector("[data-gradient]"))
        .getPropertyValue("--gradient-paper")
        .trim(),
      utility: getComputedStyle(document.querySelector("#utility")).display,
      contained: document.querySelector("#inner").contains(document.querySelector("#utility")),
    }));
    const dark = mode === "dark";
    assert.equal(snapshot.scene, "light");
    assert.equal(snapshot.contained, true);
    assert.equal(snapshot.panel, dark ? "rgb(22, 22, 24)" : "rgb(255, 255, 255)");
    assert.equal(snapshot.tile !== "none", dark);
    assert.equal(snapshot.gradient, dark ? "#111113" : "#f8f7ff");
    assert.equal(snapshot.utility, dark ? "block" : "none");
  }
  await check("dark");
  await page.locator("#outer").evaluate((el) => (el.dataset.theme = "light"));
  await check("light");
  await page.locator("#outer").evaluate((el) => delete el.dataset.theme);
  await page.emulateMedia({ colorScheme: "light" });
  await check("light");
  // Portals can carry the theme and the utility on the very same element.
  const utility = page.locator("#utility");
  await utility.evaluate((el) => (el.dataset.theme = "dark"));
  assert.equal(await utility.evaluate((el) => getComputedStyle(el).display), "block");
  await utility.evaluate((el) => delete el.dataset.theme);
  await page.locator("html").evaluate((el) => (el.className = "dark"));
  await check("dark");
  await page.locator("#outer").evaluate((el) => (el.className = "light"));
  await check("light");
  await page.locator("#inner").evaluate((el) => (el.dataset.theme = "dark"));
  await check("dark");
  await page.locator("#inner").evaluate((el) => {
    el.className = "dark";
    el.dataset.theme = "light";
  });
  await check("light");
  await page.goto(new URL(fixture + "?deferred", server.resolvedUrls.local[0]).href);
  const trigger = page.getByRole("button", { name: "Mount host" });
  await trigger.waitFor();
  assert.equal(await page.getByRole("dialog").count(), 0);
  await trigger.press("Enter");
  await page.locator("#host").getByRole("dialog", { name: "Deferred portal" }).waitFor();
  await page.goto(new URL(fixture + "?workflow", server.resolvedUrls.local[0]).href);
  const publish = page.getByRole("button", { name: "Publish", exact: true });
  await publish.waitFor();
  const initialOffset = (tile) => {
    const range = document.createRange();
    range.selectNodeContents(tile);
    const text = range.getBoundingClientRect();
    const box = tile.getBoundingClientRect();
    return Math.abs((text.top + text.bottom - box.top - box.bottom) / 2);
  };
  const logoOffset = await page.locator(".ui-wf-path .ui-wf-logo").evaluate(initialOffset);
  assert.ok(logoOffset <= 1.5, `Workflow initial is off-center by ${logoOffset}px`);
  const addNode = page.locator(".ui-wf-add").first();
  assert.equal(await addNode.evaluate((el) => el.offsetWidth), 28);
  await page.locator(".ui-wf-path__org button").press("Enter");
  const menuLogo = page.getByRole("menu").locator(".ui-wf-logo");
  const palette = (el) => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor];
  assert.deepEqual(
    await menuLogo.evaluate(palette),
    await page.locator(".ui-wf-path .ui-wf-logo").evaluate(palette),
  );
  await page.keyboard.press("Escape");
  const firstGap = await page.locator(".ui-as-app").evaluate((shell) => {
    shell.style.width = "420px";
    const toggle = shell.querySelector(".ui-as-side-open").getBoundingClientRect();
    const path = shell.querySelector(".ui-wf-path").getBoundingClientRect();
    shell.style.removeProperty("width");
    return path.left - toggle.right;
  });
  assert.ok(firstGap >= 0, "The first narrow frame must leave room for the sidebar toggle");
  for (const width of [1280, 420]) {
    await page.setViewportSize({ width, height: 800 });
    const toolbar = await page.locator(".ui-wf-top").boundingBox();
    const action = await publish.boundingBox();
    assert.ok(Math.abs(toolbar.x + toolbar.width - action.x - action.width) <= 1);
    assert.equal(action.height, 36);
  }
  const toggle = page.getByRole("button", { name: "Open sidebar" });
  await toggle.waitFor();
  const frame = await page.locator(".ui-as-app").boundingBox();
  const opener = await toggle.boundingBox();
  const path = await page.locator(".ui-wf-path").boundingBox();
  assert.ok(opener.y >= frame.y && opener.x >= frame.x && opener.x + opener.width <= path.x);
  await publish.press("Enter");
  await page.getByText("Published to Production", { exact: true }).waitFor();
  async function showScreen(name, width) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(new URL(fixture + "?" + name, server.resolvedUrls.local[0]).href);
    await page.locator(".ui-as-app").waitFor();
    await page.evaluate(() => document.fonts.ready);
  }
  await showScreen("agents", 1280);
  const avatarOffset = await page.locator(".ui-agn-avatar").first().evaluate(initialOffset);
  assert.ok(avatarOffset <= 1.5, `Agent initials are off-center by ${avatarOffset}px`);

  await showScreen("activity", 1440);
  const side = page.locator(".ui-as-side");
  const collapse = side.getByRole("button", { name: "Collapse sidebar" });
  await collapse.click();
  assert.equal((await side.boundingBox()).width, 48);
  const activity = side.getByRole("button", { name: "Activity", exact: true });
  await activity.waitFor();
  assert.equal(await activity.getAttribute("aria-current"), "page");
  assert.ok(
    (await side.boundingBox()).x + 48 <= (await page.locator(".ui-aga-title").boundingBox()).x,
  );
  const closeStep = page.getByRole("button", { name: "Close step", exact: true });
  const openStep = page.getByRole("button", { name: "Open step", exact: true });
  const stepTab = page.locator(".ui-as-panel").getByRole("tab", { selected: true });
  const stepTitle = await stepTab.getAttribute("aria-label");
  const stepBox = await stepTab.boundingBox();
  const closeBox = await closeStep.boundingBox();
  assert.ok(Math.abs(stepBox.y + stepBox.height / 2 - closeBox.y - closeBox.height / 2) <= 1);
  assert.ok(stepBox.x + stepBox.width < closeBox.x);
  const list = page.locator(".ui-as-main");
  const beforeClose = await list.boundingBox();
  await closeStep.press("Enter");
  await openStep.waitFor();
  assert.equal(await openStep.evaluate((el) => el === document.activeElement), true);
  assert.equal((await list.boundingBox()).width - beforeClose.width, 392);
  assert.equal((await side.boundingBox()).width, 48);
  const searchBox = await page.locator(".ui-aga-search").boundingBox();
  assert.ok(searchBox.x + searchBox.width <= (await openStep.boundingBox()).x);
  await openStep.press("Enter");
  await closeStep.waitFor();
  assert.equal(await stepTab.getAttribute("aria-label"), stepTitle);
  await stepTab.press("Delete");
  await openStep.click();
  await stepTab.waitFor();
  assert.equal(await stepTab.getAttribute("aria-label"), stepTitle);
  await page
    .locator(".ui-as-panel__body")
    .getByRole("heading", { name: stepTitle, exact: true })
    .waitFor();
  const search = side.getByRole("button", { name: "Search workspace" });
  const workspaceMenu = page.getByRole("dialog", { name: "Search workspace" });
  await search.click();
  await workspaceMenu.waitFor();
  assert.equal(await workspaceMenu.getByText("Write an email").count(), 0);
  await page.keyboard.press("Escape");
  await workspaceMenu.waitFor({ state: "hidden" });
  await search.press("Control+k");
  const query = workspaceMenu.getByRole("combobox");
  await query.fill("Permissions");
  assert.equal(await workspaceMenu.getByRole("option").count(), 1);
  await query.press("Enter");
  await workspaceMenu.waitFor({ state: "hidden" });
  assert.equal(await page.title(), "Permissions");
  await side.getByRole("button", { name: "Expand sidebar" }).click();
  await collapse.waitFor();
  assert.equal((await side.boundingBox()).width, 272);

  await showScreen("inspector", 1280);
  const sidebar = await page.getByRole("button", { name: "Expand sidebar" }).boundingBox();
  const title = await page.locator(".ui-asi-head h1").boundingBox();
  assert.ok(sidebar.x + sidebar.width <= title.x, "Open sidebar overlaps the workflow title");

  for (const [name, selector] of [
    ["activity", ".ui-aga-row__end button"],
    ["releases", ".ui-arl-pause"],
    ["privacy", ".ui-spv-copy"],
  ]) {
    await showScreen(name, 420);
    const button = page.locator(selector).first();
    await button.waitFor();
    const box = await button.boundingBox();
    const icon = await button.locator("svg").boundingBox();
    assert.ok(await button.getAttribute("aria-label"), `${name} icon needs an accessible name`);
    assert.equal(await button.innerText(), "", `${name} compact label should be hidden`);
    for (const [axis, size] of [
      ["x", "width"],
      ["y", "height"],
    ]) {
      const offset = icon[axis] + icon[size] / 2 - box[axis] - box[size] / 2;
      assert.ok(Math.abs(offset) <= 1, `${name} icon is off-center by ${offset}px on ${axis}`);
    }
  }
  for (const mode of ["light", "dark"]) {
    await page.goto(new URL(fixture + "?focus", server.resolvedUrls.local[0]).href);
    await page.getByRole("button", { name: "Save" }).waitFor();
    await page.locator("html").evaluate((el, mode) => (el.dataset.theme = mode), mode);
    const controls = page.locator("button");
    assert.equal(await controls.count(), 3);
    for (const control of await controls.all()) {
      await page.keyboard.press(browser.browserType() === webkit ? "Alt+Tab" : "Tab");
      const outline = await control.evaluate((el) => {
        const style = getComputedStyle(el);
        return [el.matches(":focus-visible"), style.outlineColor, style.outlineWidth];
      });
      assert.deepEqual(outline, [
        true,
        mode === "light" ? "rgb(128, 128, 135)" : "rgb(146, 146, 155)",
        "2px",
      ]);
    }
    await page.getByRole("button", { name: "Save" }).click();
    assert.equal(
      await controls.first().evaluate((el) => getComputedStyle(el).outlineStyle),
      "none",
    );
  }
  await page.goto(new URL(fixture + "?composer", server.resolvedUrls.local[0]).href);
  const composer = page.getByRole("region").filter({ has: page.getByRole("textbox") });
  const editor = composer.getByRole("textbox");
  const standalone = page.getByPlaceholder("Standalone");
  for (const mode of ["light", "dark"]) {
    await page.locator("html").evaluate((el, mode) => (el.dataset.theme = mode), mode);
    await standalone.focus();
    assert.notEqual(await standalone.evaluate((el) => getComputedStyle(el).boxShadow), "none");
    const idleBorder = await composer.evaluate((el) => getComputedStyle(el).borderColor);
    await editor.focus();
    const focused = await composer.evaluate((el) => ({
      border: getComputedStyle(el).borderColor,
      halo: getComputedStyle(el).boxShadow,
      inner: getComputedStyle(el.querySelector("textarea")).boxShadow,
    }));
    assert.notEqual(focused.border, idleBorder);
    assert.notEqual(focused.halo, "none");
    assert.doesNotMatch(focused.inner, /0px 0px 0px [1-9]\d*px/);
  }
  if (browser.browserType() === chromium) {
    await page.emulateMedia({ forcedColors: "active" });
    assert.notEqual(await editor.evaluate((el) => getComputedStyle(el).outlineStyle), "none");
    await page.emulateMedia({ forcedColors: "none" });
  }
  await showScreen("kanban", 390);
  const actions = page.locator(".ui-kbn__tools button, .ui-kbn__scopes button, .ui-kbn__new");
  await actions.first().waitFor();
  for (const action of await actions.all()) {
    if (!(await action.isVisible())) continue;
    const fits = await action.evaluate((el) => el.scrollHeight <= el.clientHeight + 1);
    assert.ok(fits, `Kanban button overflows: ${await action.innerText()}`);
  }
  console.log(
    "Theme scopes, popovers, canvas, scene overrides, workflow toolbar and screen alignment passed.",
  );
} finally {
  await browser?.close();
  await server.close();
}
