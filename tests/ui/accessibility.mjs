import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";

const origin = process.argv[2] ?? "http://localhost:3000";
const touch = process.argv[3] === "webkit-touch";
const browser = await (touch ? webkit : chromium).launch();
const cases = {
  "conflict-radar": async (panel) => {
    const buttons = panel.getByRole("button", { name: /^Inspect conflict in / });
    const first = buttons.first();
    const last = buttons.last();
    await last.press("Enter");
    assert.equal(await last.getAttribute("aria-pressed"), "true");
    assert.equal(await first.getAttribute("aria-pressed"), "false");
    await first.press("Space");
    assert.equal(await first.getAttribute("aria-pressed"), "true");
  },
  "collaboration-stream": async (panel, page) => {
    const field = panel.getByRole("textbox", { name: "Message the agents" });
    await field.fill("@");
    const list = panel.getByRole("listbox", { name: "Agents" });
    await list.waitFor();
    const selected = list.getByRole("option", { selected: true });
    const before = await selected.getAttribute("id");
    await field.press("ArrowDown");
    await list.locator(`[id="${before}"][aria-selected="true"]`).waitFor({ state: "detached" });
    const next = await selected.innerText();
    assert.equal(
      await field.getAttribute("aria-activedescendant"),
      await selected.getAttribute("id"),
    );
    await page.keyboard.press("Enter");
    await list.waitFor({ state: "hidden" });
    assert.match(await field.inputValue(), new RegExp("^@" + next.trim().split("\n")[0]));
  },
  "agent/active-agent-overview": async (panel) => {
    const button = panel.locator('[data-slot="agent-fleet-sub"][role="button"]').first();
    await button.press("Enter");
    const panelDialog = panel.getByRole("dialog");
    await panelDialog.waitFor();
    assert.equal(await button.getAttribute("aria-expanded"), "true");
    assert.equal(
      await panelDialog.evaluate((element) => !!element.closest('[role="button"]')),
      false,
    );
  },
  "scheduled-runs": async (panel) => {
    const tile = panel.locator('[data-chip][role="button"]').first();
    await tile.waitFor();
    assert.equal(await tile.evaluate((element) => element.parentElement.tagName), "LI");
    await tile.press("Enter");
    assert.equal(await tile.getAttribute("aria-expanded"), "true");
  },
  "tree-view": async (panel) => {
    const folder = panel.getByRole("treeitem", { name: /^prompts(?: \d+)?$/i });
    await folder.waitFor();
    assert.equal(await folder.getAttribute("aria-expanded"), "true");
    await folder.getByRole("treeitem", { name: /system.md/ }).waitFor();
  },
  "case-plan": async (panel) => {
    const button = panel.getByRole("button", { name: "Restart", exact: true });
    await button.waitFor();
    await button.evaluate(async (element) => {
      for (let frame = 0; frame < 60; frame++) {
        const size = element.getBoundingClientRect();
        if (size.width >= 24 && size.height >= 24) return;
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      throw new Error("Restart is smaller than 24 CSS pixels");
    });
  },
  "model-picker": async (panel) => {
    const option = panel.getByRole("option", { name: /Opus 5\.5.*Hardest problems/ }).first();
    await option.waitFor();
    assert.match(await option.getAttribute("aria-description"), /Speed 2, quality 5, cost 5/);
  },
};
try {
  await Promise.all(
    Object.entries(cases).map(async ([slug, verify]) => {
      const page = await browser.newPage({
        viewport: touch ? { width: 390, height: 844 } : { width: 1440, height: 900 },
        isMobile: touch,
        hasTouch: touch,
        reducedMotion: "reduce",
      });
      page.setDefaultTimeout(12_000);
      try {
        await page.goto(new URL("/docs/components/" + slug, origin).href, { waitUntil: "load" });
        const panel = page.locator("main [role=tabpanel].not-prose").first();
        // Hydration can replace the server panel. Scroll only once the live preview is mounted.
        await panel.locator("[data-shadow-preview] [data-theme]").first().waitFor();
        await panel.scrollIntoViewIfNeeded();
        await verify(panel, page);
        console.log("Passed", slug);
      } finally {
        await page.close();
      }
    }),
  );
} finally {
  await browser.close();
}
