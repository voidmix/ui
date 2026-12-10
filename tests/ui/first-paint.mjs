import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

const origin = process.argv[2];
assert.ok(origin, "Pass the Nitro server origin");
const routes = [
  ["/", "main", "block"],
  ["/docs/screens/action-history", "#fd-spacious-layout", "grid"],
  ["/preview/components/button", "[data-standalone-preview] > header", "flex"],
  ["/preview/screens/action-history", "[data-standalone-preview] > header", "flex"],
];

async function waitForFirstPaint(page, path) {
  const deadline = Date.now() + 10_000;
  // Chromium still records paint timing, but in-page polling needs scripting.
  while (Date.now() < deadline) {
    const timing = await page.evaluate(() => {
      const entry = performance.getEntriesByName("first-contentful-paint")[0];
      return entry ? (entry.paintTime ?? entry.startTime) : null;
    });
    if (timing !== null) return timing;
    await delay(50);
  }
  throw new Error(`${path} did not record a first contentful paint`);
}

const browser = await chromium.launch();
try {
  for (const [path, selector, display] of routes) {
    // A fresh context starts with a cold cache. With scripts disabled, hydration
    // cannot add styles or make the server-rendered layout pass on its behalf.
    const context = await browser.newContext({
      javaScriptEnabled: false,
      colorScheme: "light",
      viewport: { width: 1280, height: 900 },
    });
    try {
      const page = await context.newPage();
      const response = await page.goto(new URL(path, origin).href, { waitUntil: "load" });
      assert.equal(response?.status(), 200, path);
      if (path === "/preview/screens/action-history") {
        const sample = page.locator(".ui-aga-head");
        assert.ok(await sample.isVisible());
        assert.notEqual(await sample.evaluate((head) => getComputedStyle(head).boxShadow), "none");
      }
      const firstPaint = await waitForFirstPaint(page, path);
      const paint = await page.locator(selector).evaluate((layout, firstPaint) => {
        return {
          display: getComputedStyle(layout).display,
          background: getComputedStyle(document.body).backgroundColor,
          theme: getComputedStyle(document.body).getPropertyValue("--background").trim(),
          styles: [...document.querySelectorAll('head link[rel~="stylesheet"]')]
            .filter((link) => !link.disabled && matchMedia(link.media || "all").matches)
            .map((link) => ({
              href: link.href,
              loaded: Boolean(link.sheet),
              beforePaint: performance
                .getEntriesByName(link.href, "resource")
                .some((entry) => entry.responseEnd <= firstPaint),
            })),
        };
      }, firstPaint);

      assert.equal(paint.display, display, `${path} server-rendered layout`);
      assert.ok(paint.theme, `${path} has no theme tokens before hydration`);
      assert.notEqual(paint.background, "rgba(0, 0, 0, 0)", `${path} has no background styling`);
      assert.ok(paint.styles.length, `${path} has no server-rendered stylesheet`);
      for (const style of paint.styles) {
        assert.ok(style.loaded && style.beforePaint, `${path} painted before ${style.href} loaded`);
      }
      console.log(`Cold first paint passed for ${path}`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
