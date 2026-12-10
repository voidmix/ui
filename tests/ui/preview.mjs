import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";

// Run against the production build to cover prerendered routes, URL state and iframe navigation.
const origin = process.argv[2] ?? "http://localhost:3000";
const browser = await (process.argv[3] === "webkit" ? webkit : chromium).launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 900 },
    reducedMotion: "reduce",
    colorScheme: "light",
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const go = (path) => page.goto(new URL(path, origin).href, { waitUntil: "domcontentloaded" });
  const demo = page.frameLocator("iframe[data-screen-preview]");
  const button = (scope, name) => scope.getByRole("button", { name, exact: true });
  // Loading an inline demo used to override Fumadocs breakpoints even after navigation.
  const subnav = page.locator("#nd-subnav");
  const titleTop = () =>
    page.locator("#nd-page h1").evaluate((title) => title.getBoundingClientRect().top);
  await go("/docs/screens/action-history");
  await demo.locator(".ui-as-app").waitFor();
  const initialTop = await titleTop();
  assert.equal(await subnav.isVisible(), false);
  await go("/docs/components/button");
  await button(page, "Save changes").waitFor();
  assert.equal(await subnav.isVisible(), false, "Inline demo exposed the mobile header on desktop");
  await page
    .locator("#nd-sidebar")
    .getByRole("button", { name: /UI Kit/ })
    .click();
  await page.locator('a[href="/docs/screens"]').first().click();
  await page.locator('article ul a[href="/docs/screens/action-history"]').click();
  await demo.locator(".ui-as-app").waitFor();
  await page.getByRole("tab", { name: "Code", exact: true }).click();
  assert.equal(await subnav.isVisible(), false);
  assert.equal(await titleTop(), initialTop);
  await page.setViewportSize({ width: 390, height: 800 });
  await subnav.waitFor();
  const mobileHeader = await subnav.boundingBox();
  const brand = await subnav.getByRole("link", { name: "Voidmix UI" }).boundingBox();
  assert.ok(
    brand.y >= mobileHeader.y && brand.y + brand.height <= mobileHeader.y + mobileHeader.height,
  );
  await page.setViewportSize({ width: 1200, height: 900 });
  await go("/docs/screens/workflow-editor?shell=inset");
  await demo.locator('[data-shell="inset"] .ui-wf-path').waitFor();
  assert.deepEqual(
    await demo.locator("body").evaluate(() => [innerWidth, innerHeight]),
    [1440, 900],
  );
  const palette = (scope) => scope.getByRole("dialog", { name: "Search workspace" });
  await button(demo, "Search workspace").click();
  const menu = palette(demo);
  const query = menu.getByRole("combobox");
  await menu.getByRole("option", { name: /Write an email/, selected: true }).waitFor();
  assert.equal(await menu.locator("[data-shortcut]").count(), 5);
  assert.equal(await page.getByRole("dialog").count(), 0);
  await query.press("Tab");
  await menu.getByRole("option", { name: /Post an update/, selected: true }).waitFor();
  await query.press("Control+1");
  await menu.waitFor({ state: "hidden" });
  await demo.getByText("Preview only", { exact: true }).first().waitFor();
  await button(demo, "Collapse sidebar").click();
  await page.getByRole("link", { name: "Flat", exact: true }).click();
  await demo.locator('[data-shell="flat"] .ui-as-app[data-collapsed]').waitFor();
  assert.equal(new URL(page.url()).searchParams.get("shell"), "flat");
  await button(demo, "Expand sidebar").click();
  const gap = await demo
    .locator(".ui-wf-top")
    .evaluate(
      (bar) =>
        bar.querySelector(".ui-wf-publish").getBoundingClientRect().left -
        bar.querySelector(".ui-wf-path").getBoundingClientRect().right,
    );
  assert.ok(Math.abs(gap - 8) <= 1);
  await button(demo, "Publish").click();
  await demo.getByText("Published to Production", { exact: true }).waitFor();
  await page.setViewportSize({ width: 680, height: 800 });
  await button(demo, "Collapse sidebar").waitFor();
  await button(page, "Responsive").click();
  await button(demo, "Open sidebar").click();
  await button(demo, "Close sidebar").click();
  await button(page, "Desktop").click();
  await button(demo, "Collapse sidebar").waitFor();
  await page.emulateMedia({ colorScheme: "dark" });
  await demo.locator("html.dark").waitFor({ state: "attached" });

  await page.setViewportSize({ width: 1440, height: 900 });
  await go("/preview/screens/action-history");
  await page.waitForLoadState("networkidle");
  await button(page, "Collapse sidebar").waitFor();
  await page.keyboard.press("Control+k");
  const shortcutInput = palette(page).getByRole("combobox");
  await shortcutInput.fill("Gmail");
  await shortcutInput.press("Meta+k");
  assert.equal(await page.getByRole("dialog").count(), 1);
  assert.equal(await shortcutInput.evaluate((el) => el.selectionEnd - el.selectionStart), 5);
  await shortcutInput.press("Escape");
  await shortcutInput.press("Escape");
  await palette(page).waitFor({ state: "hidden" });
  await button(page, "Collapse sidebar").click();
  await button(page, "Expand sidebar").waitFor();
  const rail = await page.locator(".ui-as-side").boundingBox();
  assert.equal(rail.width, 48);
  assert.ok(rail.x + rail.width <= (await page.locator(".ui-aga-title").boundingBox()).x);
  await button(page, "Search workspace").click();
  const search = palette(page).getByRole("combobox");
  await search.fill("Permissions");
  await palette(page).getByRole("option", { name: "Permissions", selected: true }).waitFor();
  await search.fill("switch to light mode");
  await search.press("Enter");
  await page.locator("html.light").waitFor({ state: "attached" });
  await button(page, "Close step").click();
  await button(page, "Open step").waitFor();
  assert.equal((await page.locator(".ui-as-side").boundingBox()).width, 48);
  await button(page, "Open step").click();
  await page.locator(".ui-as-panel__head").getByRole("tab", { selected: true }).waitFor();
  await button(page, "Expand sidebar").click();
  await button(page, "Collapse sidebar").waitFor();
  await go("/docs/components/root-cause-tree");
  const tree = page.locator('[data-slot="root-cause-tree"]');
  const evidence = tree.getByRole("region", { name: "Evidence" });
  const code = evidence.locator("pre");
  const item = (name) => tree.getByRole("treeitem", { name });
  await code.waitFor();
  const count = tree.getByText("4 of 12", { exact: true });
  assert.ok(
    await count.evaluate((el) => el.scrollWidth <= el.clientWidth),
    "Truncated failure count",
  );
  assert.equal(await code.getAttribute("aria-label"), "Diff");
  assert.match(await code.innerText(), /^- .*amount_off: value.*\n\+ .*percent_off: value/);
  assert.equal(await evidence.getByText("app/checkout/coupon.ts", { exact: true }).count(), 2);
  await item(/^Cart drops it/).click();
  assert.equal(await code.getAttribute("aria-label"), "Log");
  assert.match(await code.innerText(), /159\.20 → 199\.00/);
  await item(/^Stripe errors/).click();
  assert.equal(await code.getAttribute("aria-label"), "Tool call");
  assert.equal(await button(evidence, "Fix it").count(), 0);
  await item(/^Stale fixtures/).click();
  assert.equal(await code.getAttribute("aria-label"), "Query");
  await page.setViewportSize({ width: 390, height: 840 });
  await item(/^Sent as amount/).click();
  await button(evidence, "Fix it").waitFor();
  assert.equal(await code.getAttribute("aria-label"), "Diff");
  assert.ok(await code.evaluate((el) => el.scrollWidth <= el.clientWidth), "Mobile diff overflows");
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await go("/preview/components/root-cause-tree");
  await tree.locator('[data-id="stripe-errors"][data-status="checking"]').waitFor();
  assert.equal(await code.count(), 0);
  const sent = item(/^Sent as amount/);
  // Starting a scroll over a node must not reveal the result.
  await sent.dispatchEvent("pointerdown", { pointerType: "touch" });
  await sent.dispatchEvent("pointercancel", { pointerType: "touch" });
  assert.equal(await sent.getAttribute("data-status"), "open");
  await item(/^Checkout tests failing/).focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  assert.equal(await item(/^Coupon ignored/).getAttribute("aria-selected"), "true");
  assert.equal(await sent.getAttribute("data-status"), "open");
  await item(/^Sent as amount/).click();
  assert.equal(await sent.getAttribute("aria-selected"), "true");
  assert.equal(await code.count(), 0, "Selecting an unchecked cause revealed its evidence");
  await tree.locator('[data-id="sent-amount"][data-status="checking"]').waitFor();
  assert.equal(await code.count(), 0);
  await code.waitFor();
  assert.equal(await code.getAttribute("aria-label"), "Diff");
  await button(evidence, "Retry from here").click();
  await tree.locator('[data-id="sent-amount"][data-status="checking"]').waitFor();
  await code.waitFor();
  assert.equal(await code.getAttribute("aria-label"), "Diff");
  await go("/preview/components/button");
  await page.waitForLoadState("networkidle");
  const upload = button(page, "Upload file");
  await upload.waitFor();
  assert.ok(await upload.evaluate((element) => element.getRootNode() instanceof ShadowRoot));
  await upload.click();
  await button(page, "Uploading…").waitFor();
  await upload.waitFor();
  assert.deepEqual(errors, []);
  console.log("Screen layout, scaling, sidebar, theme, and hydrated preview checks passed.");
} finally {
  await browser.close();
}
