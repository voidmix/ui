import assert from "node:assert/strict";
import { chromium, devices } from "playwright";
import { createServer, defaultClientConditions } from "vite";
import tailwind from "@tailwindcss/vite";

const fixture = "tests/ui/drawer.html";
// Accept a built site's origin to repeat the same gestures against a deployment.
const origin = process.argv[2];
const server = origin
  ? undefined
  : await createServer({
      configFile: false,
      resolve: { conditions: ["source", ...defaultClientConditions] },
      cacheDir: "node_modules/.vite-drawer-test",
      plugins: [tailwind()],
      optimizeDeps: { entries: [fixture] },
      server: { host: "127.0.0.1", port: 0, hmr: false, watch: null },
    });
let browser;
try {
  await server?.listen();
  const url = (
    origin
      ? new URL("/preview/components/drawer", origin)
      : new URL(fixture, server.resolvedUrls.local[0])
  ).href;
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 760 } });
  const errors = [];
  function trackErrors(page) {
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
  }
  trackErrors(page);
  await page.goto(url);
  const trigger = page.getByRole("button", { name: "View run activity" });
  const panel = page.getByRole("dialog", { name: "Run activity" });
  const grip = page.locator('[data-slot="drawer-handle"]');

  await trigger.press("Enter");
  await panel.waitFor();
  const description = await panel.getAttribute("aria-describedby");
  assert.equal(
    await page.evaluate((id) => document.getElementById(id)?.textContent, description),
    "Production release · canary",
  );
  await page.getByRole("button", { name: "Expand sheet" }).press("Space");
  await page.getByRole("button", { name: "Collapse sheet" }).waitFor();
  await page.waitForFunction(
    () => document.querySelector('[role="dialog"]').getBoundingClientRect().top < innerHeight * 0.2,
  );
  await page.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.activeElement?.textContent === "View run activity");

  for (const side of ["Top", "Left", "Right"]) {
    await page.getByRole("radio", { name: side, exact: true }).click();
    await trigger.click();
    await grip.hover();
    const rect = await grip.boundingBox();
    const x = rect.x + rect.width / 2;
    const y = rect.y + rect.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(
      side === "Left" ? 2 : side === "Right" ? page.viewportSize().width - 2 : x,
      side === "Top" ? 2 : y,
      { steps: 12 },
    );
    await page.mouse.up();
    await panel.waitFor({ state: "hidden" });
  }
  await trigger.click();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await panel.waitFor({ state: "hidden" });
  await trigger.click();
  await panel.waitFor();
  await page.mouse.click(5, 5);
  await panel.waitFor({ state: "hidden" });

  const phone = await browser.newPage({
    ...devices["Pixel 7"],
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  trackErrors(phone);
  await phone.goto(url);
  await phone.getByRole("button", { name: "View run activity" }).tap();
  const sheet = phone.getByRole("dialog", { name: "Run activity" });
  await sheet.waitFor();
  const body = sheet.getByRole("list", { name: "Release events" }).locator("..");
  const handle = phone.locator('[data-slot="drawer-handle"]');
  const client = await phone.context().newCDPSession(phone);
  async function swipeFrom(element, delta) {
    const rect = await element.boundingBox();
    const x = Math.round(rect.x + rect.width / 2);
    const y = Math.round(rect.y + rect.height / 2);
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let step = 1; step <= 12; step++) {
      await client.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: Math.round(y + (delta * step) / 12) }],
      });
    }
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }

  await phone.waitForFunction(
    () =>
      Math.abs(
        document.querySelector('[role="dialog"]').getBoundingClientRect().top - (innerHeight - 256),
      ) < 2,
  );
  const footer = await phone.getByRole("button", { name: "Expand sheet" }).boundingBox();
  assert.ok(footer.y + footer.height <= phone.viewportSize().height);
  await swipeFrom(body, -70);
  await phone.waitForFunction(
    () => document.querySelector('[aria-label="Release events"]').parentElement.scrollTop > 0,
  );
  await phone.getByRole("button", { name: "Expand sheet" }).waitFor();
  await swipeFrom(handle, -430);
  await phone.getByRole("button", { name: "Collapse sheet" }).waitFor();
  await phone.getByRole("button", { name: "Collapse sheet" }).tap();
  await swipeFrom(handle, 225);
  await sheet.waitFor({ state: "hidden" });
  assert.deepEqual(errors, []);
  console.log(
    "Drawer checks passed for four swipe directions, mobile scrolling and snap points, keyboard focus, and dismissal.",
  );
} finally {
  await browser?.close();
  await server?.close();
}
