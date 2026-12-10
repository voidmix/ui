import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";

const origin = process.argv[2] ?? "http://localhost:3000";
const touch = process.argv[3] === "webkit-touch";
const browser = await (touch ? webkit : chromium).launch();
const activate = (locator) => (touch ? locator.tap() : locator.click());
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const errors = [];

async function check(path, test, motion = false) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: motion ? "no-preference" : "reduce",
  });
  page.setDefaultTimeout(16000);
  page.on("pageerror", (error) => errors.push(path + " " + error.message));
  try {
    await page.goto(new URL(path, origin).href, { waitUntil: "domcontentloaded" });
    const panel = page.locator("main [role=tabpanel].not-prose").first();
    await panel.waitFor();
    await test(page, panel);
    console.log("Passed", path);
  } catch (error) {
    errors.push(path + " " + error.message.slice(0, 650));
  } finally {
    await page.close();
  }
}
async function canvas(page) {
  const frame = page.frameLocator("iframe[data-screen-preview]");
  const fit = async (mobile) => {
    await frame.locator(".ui-wf-node[data-node]").first().waitFor({ state: "attached" });
    await frame.locator("body").evaluate(async (body, small) => {
      const win = body.ownerDocument.defaultView;
      function ready() {
        if (small ? win.innerWidth >= 640 : win.innerWidth !== 1440) return false;
        const nodes = [...body.querySelectorAll(".ui-wf-node[data-node]")];
        return (
          nodes.length === 7 &&
          nodes.every((node) => {
            const r = node.getBoundingClientRect();
            return (
              r.left >= 0 &&
              r.right <= win.innerWidth + 1 &&
              r.top >= 0 &&
              r.bottom <= win.innerHeight + 1
            );
          })
        );
      }
      for (let i = 0; i < 120; i++) {
        if (ready()) return;
        await new Promise((resolve) => win.requestAnimationFrame(resolve));
      }
      throw Error("Workflow not framed after resize");
    }, mobile);
    const selected = button(page, mobile ? "Responsive" : "Desktop");
    assert.equal(await selected.getAttribute("aria-pressed"), "true");
  };
  await fit(true);
  await activate(button(page, "Desktop"));
  await fit(false);
  await page.reload({ waitUntil: "domcontentloaded" });
  await fit(false);
  await activate(button(page, "Responsive"));
  await fit(true);
  await page.setViewportSize({ width: 1440, height: 900 });
  await fit(false);
}
async function checkpoints(page, panel) {
  const rows = panel.locator("[data-slot=agent-checkpoints-row]");
  await rows.nth(3).waitFor();
  await rows.nth(3).focus();
  const focusedCount = await rows.count();
  // Wait across a full playback tick while moving focus inside the list.
  await page.waitForTimeout(800);
  await rows.nth(2).focus();
  await page.waitForTimeout(800);
  assert.equal(await rows.count(), focusedCount);
  assert.ok(await rows.nth(2).evaluate((el) => el === document.activeElement));
  await activate(button(panel, "Pause"));
  await button(panel, "Resume").waitFor();
  await page.waitForTimeout(1500);
  assert.equal(await rows.count(), focusedCount);
  await activate(button(panel, "Resume"));
  await rows.nth(focusedCount).waitFor();
  await activate(button(panel, "Replay"));
  await rows.nth(1).waitFor({ state: "detached" });
  assert.equal(await rows.count(), 1);
}
async function toolbar(page, panel) {
  // Verify both clipboard paths without touching the user's clipboard.
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text) => {
          document.body.dataset.copied = text;
        },
      },
    }),
  );
  const hit = (name) => activate(button(panel, name));
  await hit("Search");
  const input = panel.getByRole("textbox", { name: "Search runs" });
  await input.fill("Release");
  await button(panel, "Release notes").waitFor();
  assert.equal(await button(panel, "Weekly support summary").count(), 0);
  await hit("Copy");
  await panel.getByText("Summary copied.").waitFor();
  assert.match(await page.locator("body").getAttribute("data-copied"), /checkout update/);
  await hit("Archive");
  await panel.getByText("No matching runs.").waitFor();
  await hit("Undo archive");
  await button(panel, "Release notes").waitFor();
  await hit("Settings");
  await activate(panel.getByText("Show summary", { exact: true }));
  assert.equal(await panel.getByText(/Drafted notes/).count(), 0);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await hit("Copy");
  await panel.getByText(/Copy unavailable/).waitFor();
  await panel.getByText(/Drafted notes/).waitFor();
}
async function segments(page, panel) {
  const strip = panel.locator("[data-slot=segmented-control]").first();
  await strip.waitFor();
  assert.ok(await strip.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  await page.setViewportSize({ width: 320, height: 800 });
  const first = strip.locator("button").first();
  await first.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await page.waitForFunction(() => {
    const list = document.querySelector("[data-slot=segmented-control]");
    const end = list.querySelectorAll("button")[3];
    return (
      end.getBoundingClientRect().right <= list.getBoundingClientRect().right + 1 &&
      (list.scrollWidth <= list.clientWidth + 1 || list.hasAttribute("data-more-left"))
    );
  });
}
async function checkLoadingSpace(page, panel) {
  const slug = new URL(page.url()).pathname.split("/").filter(Boolean).at(-1);
  const ssr = await browser.newPage({
    viewport: page.viewportSize(),
    isMobile: touch,
    javaScriptEnabled: false,
    reducedMotion: "reduce",
  });
  try {
    // With scripting disabled, DOMContentLoaded can precede the blocking stylesheets.
    await ssr.goto(page.url(), { waitUntil: "load" });
    const placeholder = ssr.locator("main [role=tabpanel].not-prose").first();
    assert.match(await placeholder.innerText(), /Loading /);
    await panel.locator(`[data-slot="${slug}"]`).first().waitFor();
    for (const width of [390, 1440]) {
      const size = { width, height: 844 };
      await Promise.all([ssr.setViewportSize(size), page.setViewportSize(size)]);
      const before = (await placeholder.boundingBox()).height;
      // The wrapped mobile evidence panel differs by 8px across Chromium and WebKit.
      const tolerance = slug === "root-cause-tree" && width === 390 ? 4 : 2;
      const offset = await panel.evaluate(async (element, height) => {
        await document.fonts.ready;
        for (let i = 0; i < 3; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
        return element.getBoundingClientRect().height - height;
      }, before);
      assert.ok(Math.abs(offset) <= tolerance, `${slug} moved by ${offset}px at ${width}px`);
    }
  } finally {
    await ssr.close();
  }
}
async function sequence(page, panel) {
  await checkLoadingSpace(page, panel);
  await page.setViewportSize({ width: 390, height: 844 });
  await activate(button(panel, "Reset"));
  const empty = panel.getByText("No messages yet");
  await empty.waitFor();
  // ResizeObserver may still be updating the scroll viewport after switching back to mobile.
  await empty.evaluate(async (label) => {
    const frame = label.closest('[role="tabpanel"]');
    for (let i = 0; i < 60; i++) {
      const a = label.getBoundingClientRect();
      const b = frame.getBoundingClientRect();
      if (a.width && Math.abs(a.x + a.width / 2 - b.x - b.width / 2) < 2) return;
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    throw Error("Empty sequence is not centered in the mobile preview");
  });
}
try {
  await Promise.all([
    check("/docs/screens/workflow-editor", canvas),
    check("/docs/components/run-checkpoints", checkpoints, true),
    check("/docs/components/icon-button", toolbar),
    check("/docs/components/segmented-control", segments),
    check("/docs/components/root-cause-tree", checkLoadingSpace),
    check("/docs/components/decision-table", checkLoadingSpace),
    check("/docs/components/execution-sequence", sequence),
  ]);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
