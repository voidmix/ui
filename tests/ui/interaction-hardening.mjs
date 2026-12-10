import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";

const base = process.argv[2] ?? "http://localhost:3000";
const touch = process.argv[3] === "webkit-touch";
const browser = await (touch ? webkit : chromium).launch();
const errors = [];
const slot = (name) => `[data-slot="${name}"]`;
const press = (element, key) => element.press(key);
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const activate = (element) => (touch ? element.tap() : element.click());
const assertFocused = async (element) => {
  await element.evaluate(async (node) => {
    for (let count = 0; count < 60; count++) {
      if (document.activeElement === node) return;
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    throw new Error(
      "Expected control to have focus. Active: " + document.activeElement?.outerHTML.slice(0, 180),
    );
  });
};
const composingKey = (node, options) =>
  node.dispatchEvent("keydown", { bubbles: true, cancelable: true, keyCode: 229, ...options });

async function tags(page, panel) {
  const input = panel.locator(slot("tag-input-input"));
  await input.fill("bad-email");
  await page.keyboard.press("Tab");
  assert.equal(await input.evaluate((node) => document.activeElement === node), false);
  assert.equal(await input.getAttribute("aria-invalid"), "true");
  await input.focus();
  await page.keyboard.press("Shift+Tab");
  assert.equal(await input.evaluate((node) => document.activeElement === node), false);
  await input.fill("a@x.co,b@x.co,c@x.co,d@x.co");
  await press(input, "Enter");
  const chips = panel.locator(slot("tag-input-chip"));
  assert.equal(await chips.count(), 6);
  await assertFocused(input);
  await page.keyboard.press("ArrowLeft");
  await assertFocused(chips.last());
  await page.keyboard.press("Delete");
  await assertFocused(input);
  assert.equal(await chips.count(), 5);
  assert.equal(await input.evaluate((node) => node.readOnly), false);
  await input.fill("new@x.co");
  await press(input, "Enter");
  assert.equal(await chips.count(), 6);
}
async function stepper(_page, panel) {
  await activate(button(panel, "Continue"));
  const field = panel.locator(slot("stepper-tags"));
  const input = field.locator("input");
  const chips = field.locator("[data-entry]");
  await input.focus();
  await composingKey(input, { key: "Backspace", isComposing: true });
  assert.equal(await chips.count(), 1);
  await input.fill("someone@example.com");
  await composingKey(input, { key: "Enter", isComposing: false });
  assert.equal(await input.inputValue(), "someone@example.com");
  assert.equal(await chips.count(), 1);
  await press(input, "Enter");
  assert.equal(await chips.count(), 2);
}
async function otp(page, panel) {
  const input = panel.locator(slot("otp-input-control"));
  await input.fill("999999");
  await panel.locator(slot("otp-input-message") + "[data-show]").waitFor();
  assert.equal(await input.evaluate((node) => node.readOnly), false);
  assert.equal(await input.inputValue(), "");
  await input.focus();
  for (const digit of "482913") await page.keyboard.press(digit);
  await panel.locator(slot("otp-input") + '[data-status="success"]').waitFor();
  assert.equal(await input.inputValue(), "482913");
}
async function dropzone(page, panel) {
  // Let the example wait on its autoplay timer, then take over the upload queue.
  const input = panel.locator('input[type="file"]');
  await input.setInputFiles({
    name: "review.md",
    mimeType: "text/markdown",
    buffer: Buffer.from("demo"),
  });
  await panel.getByText("review.md", { exact: true }).waitFor();
  await page.waitForTimeout(2700);
  assert.equal(await panel.getByRole("list", { name: "Uploads" }).getByRole("listitem").count(), 1);
  assert.equal(await panel.getByText("Product-Demo.mp4").count(), 0);
}
async function crew(page, panel) {
  const node = panel.locator(slot("agent-crew-node")).first();
  await press(node, "Enter");
  const details = page.getByRole("dialog").last();
  await assertFocused(button(details, "Close"));
  await page.keyboard.press("Escape");
  await details.waitFor({ state: "hidden" });
  await assertFocused(node);
  await press(node, "Enter");
  await assertFocused(button(details, "Close"));
  await page.getByRole("tab", { name: "Preview" }).focus();
  await details.waitFor({ state: "hidden" });
}
async function dialog(page, panel) {
  const edit = button(panel, "Edit").first();
  await press(edit, "Enter");
  await page.keyboard.press("Escape");
  await assertFocused(edit);
  await press(button(panel, "Delete Release notes writer"), "Enter");
  const confirmation = button(page.getByRole("alertdialog"), "Delete agent");
  await press(confirmation, "Enter");
  await assertFocused(edit);
  await press(button(panel, "Delete Inbox triage"), "Enter");
  await press(confirmation, "Enter");
  await assertFocused(button(panel, "Reset"));
}
async function targets(_page, panel, slug) {
  const selector = {
    "project-card": [slot("project-card-member"), slot("project-card-status")].join(", "),
    "scheduled-runs": slot("scheduled-runs-agent"),
    "run-window": '[role="slider"][aria-label="Start"], [role="slider"][aria-label="End"]',
  }[slug];
  const controls = panel.locator(selector);
  await controls.first().waitFor();
  const sizes = await controls.evaluateAll(async (elements) => {
    // A tall preview can scroll its toolbar under the sticky docs navigation.
    elements[0].scrollIntoView({ block: "center", behavior: "instant" });
    await new Promise((resolve) => requestAnimationFrame(resolve));
    return elements.map((element) => {
      const { left, top, width, height } = element.getBoundingClientRect();
      const hit = (x) => element.contains(document.elementFromPoint(x, top + height / 2));
      return { width, height, left: hit(left + 2), right: hit(left + width - 2) };
    });
  });
  for (const size of sizes)
    assert.ok(
      size.width >= 24 && size.height >= 24 && size.left && size.right,
      JSON.stringify(size),
    );
}
async function commands(_page, panel) {
  const input = panel.locator("[cmdk-input]").first();
  await input.fill("Inbo");
  await input.press("x");
  await input.evaluate(async (node) => {
    for (let i = 0; i < 60; i++) {
      const active = document.getElementById(node.getAttribute("aria-activedescendant"));
      if (active?.textContent.startsWith("Inbox")) return;
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    throw new Error("The exact command did not become the active option");
  });
  await press(input, "Enter");
  await panel.getByText("Executed command: inbox").waitFor();
  await input.fill("新建项目");
  await press(input, "Enter");
  await panel.getByText("Asked about “新建项目”").waitFor();
}

const tests = Object.entries({
  "tag-input": tags,
  "stepper-form": stepper,
  "otp-input": otp,
  dropzone,
  "agent-crew": crew,
  dialog,
  "project-card": targets,
  "run-window": targets,
  "scheduled-runs": targets,
  "command-menu": commands,
});

async function run() {
  while (tests.length) {
    const [slug, check] = tests.shift();
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1360, height: 900 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(10500);
    page.on("pageerror", (error) => errors.push(slug + ": " + error.message));
    try {
      await page.goto(new URL("/docs/components/" + slug, base).href, { waitUntil: "load" });
      const panel = page.locator("main [role=tabpanel].not-prose").first();
      await panel.waitFor();
      await page.waitForFunction(() => {
        const active = document.querySelector("main [role=tabpanel].not-prose");
        return (
          active?.querySelectorAll("*").length > 2 &&
          !active.innerText.trim().startsWith("Loading ")
        );
      });
      await panel.scrollIntoViewIfNeeded();
      await check(page, panel, slug);
      console.log("Passed", slug);
    } catch (error) {
      errors.push(slug + ": " + error.message);
    } finally {
      await page.close();
    }
  }
}

try {
  await Promise.all([run(), run(), run()]);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
