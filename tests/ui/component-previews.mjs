import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";

// Exercise the example wiring on the real docs routes, including lazy imports and portals.
const origin = process.argv[2] ?? "http://localhost:3000";
const touch = process.argv[3] === "webkit-touch";
const browser = await (touch ? webkit : chromium).launch();
const activate = (locator) => (touch ? locator.tap() : locator.click());
const slot = (name) => `[data-slot="${name}"]`;
const errors = [];
async function check(slug, verify, motion = false, viewport = { width: 1536, height: 1000 }) {
  const page = await browser.newPage({
    viewport,
    hasTouch: touch,
    reducedMotion: motion ? "no-preference" : "reduce",
  });
  page.on("pageerror", (e) => errors.push(slug + ": " + e.message));
  try {
    await page.goto(new URL("/docs/components/" + slug, origin).href, {
      waitUntil: "domcontentloaded",
    });
    const panel = page.locator('main [role="tabpanel"].not-prose').first();
    await panel.waitFor();
    await panel.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
    await verify(panel, page);
    assert.doesNotMatch(await panel.innerText(), /Preview unavailable|Reload page/);
    console.log("Passed", slug);
  } catch (error) {
    errors.push(slug + ": " + error.message.slice(0, 500));
  } finally {
    await page.close();
  }
}

try {
  await Promise.all([
    check(
      "run-checkpoints",
      async (panel) => {
        const rows = panel.locator(slot("agent-checkpoints-row"));
        await rows.first().waitFor();
        assert.equal(await rows.first().getAttribute("data-status"), "running");
        await rows.nth(1).waitFor();
        await rows.first().focus();
        await rows.first().press("Enter");
        await panel.getByText("Forked at the source scan").waitFor();
        await panel
          .locator(slot("agent-checkpoints-row") + "[data-head][data-status=done]")
          .waitFor();
        assert.equal(
          await panel.locator(slot("agent-checkpoints-row") + "[data-status=stopped]").count(),
          1,
        );
      },
      true,
    ),
    check(
      "execution-sequence",
      async (panel) => {
        await panel.getByText("No messages yet").waitFor();
        await panel
          .getByText(/Plan the patch and preview/)
          .first()
          .waitFor();
        await activate(panel.getByRole("button", { name: "Reset" }));
        await panel.getByText("No messages yet").waitFor();
        await activate(panel.getByRole("button", { name: "Next step" }));
        await panel.getByText("1 message", { exact: true }).waitFor();
      },
      true,
    ),
    check(
      "diff-timeline",
      async (panel) => {
        await panel.getByText(/Waiting for the first edit/).waitFor();
        await panel.getByText(/Done · 15 edits/).waitFor();
        assert.match(await panel.innerText(), /\+318/);
        assert.match(await panel.innerText(), /−94/);
      },
      true,
    ),
    check(
      "parallel-attempts",
      async (panel) => {
        const rows = panel.locator(slot("parallel-attempts-row"));
        await panel
          .locator(slot("parallel-attempts-row") + "[data-status=running]")
          .first()
          .waitFor();
        await panel.locator(slot("parallel-attempts-best")).waitFor();
        assert.equal(await rows.count(), 3);
        assert.equal(
          await panel.locator(slot("parallel-attempts-row") + "[data-status=done]").count(),
          3,
        );
      },
      true,
    ),
  ]);
  await Promise.all([
    check("action-audit-log", async (panel) => {
      const undo = panel.getByRole("button", { name: /^Undo: Aligned The Night Tram/ });
      const redo = panel.getByRole("button", { name: /^Redo: Aligned The Night Tram/ });
      await activate(undo);
      assert.equal(await panel.locator(slot("agent-ledger-row") + "[data-undone]").count(), 2);
      assert.equal(
        await panel.getByRole("button", { name: /^Undo: Recorded the rehearsal decision/ }).count(),
        0,
      );
      await activate(redo);
      assert.equal(await panel.locator("[data-undone]").count(), 0);
    }),
    check("run-step-trail", async (panel) => {
      await activate(panel.getByRole("button", { name: /Needs you/ }));
      await activate(panel.getByRole("button", { name: "Approve", exact: true }));
      await panel.getByText("5/5", { exact: true }).waitFor();
    }),
    check("decision-tree", async (panel, page) => {
      const graph = panel.locator(slot("decision-tree-graph"));
      const links = panel.locator(slot("decision-tree-links"));
      await graph.waitFor();
      for (const width of [1536, 390, 320, 1024, 1536]) {
        await page.setViewportSize({ width, height: 950 });
        await page.waitForFunction(() => {
          const el = document.querySelector("[data-slot=decision-tree-body]");
          const panel = el.closest('[role="tabpanel"]');
          return (
            el.clientWidth > 240 &&
            el.hasAttribute("data-narrow") === el.clientWidth < 640 &&
            panel.scrollWidth <= panel.clientWidth + 1
          );
        });
        assert.ok(
          await graph.evaluate(
            (el) =>
              Math.abs(
                el.getBoundingClientRect().width -
                  el.querySelector("svg[data-slot=decision-tree-links]").getBoundingClientRect()
                    .width,
              ) < 1,
          ),
        );
        assert.ok(
          await panel.evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
          "Tree wider than the preview",
        );
        assert.ok((await links.locator("path").count()) > 0);
      }
    }),
    check(
      "decision-table",
      async (panel) => {
        const card = panel.locator(slot("decision-table"));
        const request = card.locator(slot("decision-table-req"));
        const recent = card.getByRole("button", { name: "Check Station Voices again" });
        await activate(recent);
        await request.getByText("Station Voices", { exact: true }).waitFor();
        assert.ok(await request.evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
        const footer = card.locator(slot("decision-table-foot"));
        assert.ok(
          await footer.evaluate((e) => {
            const [result, history] = e.children;
            return result.getBoundingClientRect().bottom <= history.getBoundingClientRect().top + 1;
          }),
        );
        const frame = card.locator(slot("decision-table-frame"));
        assert.ok(await frame.evaluate((e) => e.scrollWidth > e.clientWidth));
        assert.ok(await card.evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
      },
      false,
      { width: 320, height: 820 },
    ),
    check(
      "reasoning-summary",
      async (panel) => {
        const card = panel.locator(slot("reasoning-summary"));
        const sources = card.locator(slot("reasoning-summary-sources-btn"));
        const steps = card.locator(slot("reasoning-summary-toggle"));
        for (const button of [sources, steps]) {
          await activate(button);
          assert.equal(await button.getAttribute("aria-expanded"), "true");
          assert.ok(await card.evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
        }
      },
      false,
      { width: 320, height: 820 },
    ),
    check("combobox", async (panel, page) => {
      const input = panel.getByRole("combobox");
      await page
        .getByRole("option", { name: /Maya Chen/ })
        .first()
        .waitFor();
      await input.fill("Nina");
      await activate(page.getByRole("option", { name: /Nina Petrova/ }));
      await panel.getByText("Nina Petrova", { exact: true }).first().waitFor();
    }),
  ]);
  await Promise.all([
    check("dialog", async (panel, page) => {
      const edit = panel.getByRole("button", { name: "Edit", exact: true }).first();
      await activate(edit);
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("textbox").fill("Daily summary");
      await activate(dialog.getByRole("button", { name: "Save changes" }));
      await panel.getByText("Daily summary", { exact: true }).waitFor();
      await activate(edit);
      await dialog.getByRole("textbox").fill("Unsaved");
      await activate(dialog.getByRole("button", { name: "Cancel" }));
      await activate(edit);
      assert.equal(await dialog.getByRole("textbox").inputValue(), "Daily summary");
    }),
    check("pagination", async (panel, page) => {
      await panel.getByText("#4821", { exact: true }).waitFor();
      await activate(panel.getByRole("button", { name: "Next page" }));
      await panel.getByText("#4796", { exact: true }).waitFor();
      await page.setViewportSize({ width: 320, height: 800 });
      await page.waitForFunction(() => {
        const nav = document.querySelector("[data-slot=pagination]");
        return (
          nav.clientWidth >= 250 && nav.clientWidth < 300 && nav.scrollWidth <= nav.clientWidth + 1
        );
      });
      await activate(panel.getByRole("button", { name: "Previous page" }));
      await panel.getByText("#4821", { exact: true }).waitFor();
      await page.setViewportSize({ width: 1536, height: 950 });
      await panel.getByRole("button", { name: "Page 2", exact: true }).waitFor();
    }),
    check(
      "date-range-picker",
      async (panel, page) => {
        const trigger = panel.locator(slot("date-range-picker-trigger"));
        await trigger.waitFor();
        assert.equal(await trigger.getAttribute("aria-expanded"), "false");
        assert.ok(await trigger.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
        await activate(trigger);
        const calendar = page.getByRole("dialog", { name: "Choose a date range" });
        await calendar.waitFor();
        await page.waitForFunction(() => {
          const b = document
            .querySelector("[data-slot=date-range-picker-panel]")
            ?.getBoundingClientRect();
          return b && b.height > 100 && b.top >= 0 && b.bottom <= innerHeight + 1;
        });
        await activate(calendar.getByRole("button", { name: "Apply", exact: true }));
        await calendar.waitFor({ state: "hidden" });
      },
      false,
      { width: 375, height: 812 },
    ),
    check("popover", async (panel, page) => {
      await activate(page.getByRole("radio", { name: "Weekdays" }));
      await activate(page.getByRole("button", { name: "Save", exact: true }));
      await panel.getByRole("button", { name: "Weekdays", exact: true }).waitFor();
    }),
    check(
      "trace-waterfall",
      async (panel) => {
        await panel.locator(slot("trace-waterfall")).waitFor();
        await panel.getByText("Live", { exact: true }).first().waitFor();
        await panel.getByText("Done", { exact: true }).first().waitFor();
        assert.ok((await panel.getByRole("treeitem").count()) > 2);
      },
      true,
    ),
  ]);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
