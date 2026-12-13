import assert from "node:assert/strict";
import { chromium } from "playwright";

// Bundle the public components into a real browser without exposing test routes in the docs site.
const build = await Bun.build({
  entrypoints: [import.meta.dir + "/fixtures.tsx"],
  target: "browser",
  conditions: ["source"],
  loader: { ".css": "text" },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
});
if (!build.success) throw new AggregateError(build.logs, "Browser fixture build failed");
const script = await build.outputs[0].text();
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch(request) {
    return new URL(request.url).pathname === "/fixture.js"
      ? new Response(script, { headers: { "content-type": "text/javascript" } })
      : new Response(
          '<!doctype html><title>UI regression</title><div id="root"></div><script type="module" src="/fixture.js"></script>',
          { headers: { "content-type": "text/html" } },
        );
  },
});

try {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (error) => {
      console.error(error);
      errors.push(error.message);
    });
    const go = (name) => page.goto(new URL(name, server.url).href);
    const button = (name) => page.getByRole("button", { name, exact: true });
    const slot = (name) => page.locator('[data-slot="' + name + '"]');

    await go("groups");
    const studio = page.getByRole("button", { name: /Studio.*2/ });
    await page.getByText("Total 7", { exact: true }).waitFor();
    await studio.click();
    await page.getByRole("cell", { name: "4", exact: true }).waitFor();
    await studio.click();
    await page.getByRole("cell", { name: "4", exact: true }).waitFor({ state: "hidden" });
    for (const scenario of ["editor", "shadowEditor"]) {
      await go(scenario);
      const trigger = button("Edit report");
      await trigger.click();
      const select = page.getByRole("combobox", { name: "Publish to" });
      await select.click();
      const option = page.getByRole("option", { name: "Live" });
      await option.waitFor();
      assert.equal(
        await option.evaluate((el) => el.getRootNode() instanceof ShadowRoot),
        scenario === "shadowEditor",
      );
      await page.keyboard.press("Escape");
      await page.locator('[role="combobox"]:focus').waitFor();
      await page.keyboard.press("Escape");
      await page.getByRole("dialog").waitFor({ state: "hidden" });
      await page.locator("button:focus").waitFor();
      assert.ok(await trigger.evaluate((el) => el.matches(":focus")));
    }
    await go("boundaries");
    await page.locator("#host").evaluate((host) => {
      const root = host.attachShadow({ mode: "open" });
      const inner = root.appendChild(document.createElement("div")).attachShadow({ mode: "open" });
      inner.appendChild(document.createElement("button")).textContent = "Inside";
    });
    await button("Inside").click();
    assert.equal(await page.locator("#outside").textContent(), "0");
    const comment = page.getByLabel("Comment");
    await comment.click();
    assert.equal(await page.locator("#outside").textContent(), "1");
    for (const key of ["Control+Enter", "Meta+Enter", "Escape"]) await comment.press(key);
    assert.equal(await page.locator("#log").textContent(), "");
    assert.equal(await page.locator("[aria-keyshortcuts]").count(), 0);
    await button("Enable shortcuts").click();
    await slot("approval-card-approve").press("Control+Enter");
    await slot("approval-card-deny").press("Escape");
    assert.equal(await page.locator("#log").textContent(), "approvedeny");
    await button("Create API key").click();
    await page.getByLabel("Key label").fill("Reports");
    await button("Limit scopes").click();
    assert.ok(await button("Generate token").isDisabled());
    await button("reports:read").click();
    await button("Generate token").click();
    assert.equal(await page.locator("#log").textContent(), "reports:read");
    await page
      .locator("input[type=file]")
      .setInputFiles({ name: "test.txt", mimeType: "text/plain", buffer: Buffer.from("test") });
    await page.locator("#log").getByText("error").waitFor();
    await page.getByRole("button", { name: /retry/i }).click();
    await page.locator("#log").getByText("done").waitFor();

    await go("requests");
    await slot("approval-card-approve").click();
    await page.getByText("Approval failed. Try again.").waitFor();
    await slot("approval-card-approve").click();
    await page.locator('[data-slot="approval-card"][data-status="approved"]').waitFor();
    const ask = async (text) => {
      const field = slot("chat-composer-input");
      await field.fill(text);
      await field.press("Enter");
    };
    await ask("Fail");
    await page
      .getByRole("alert")
      .getByText(/Could not load/)
      .waitFor();
    await ask("Wait");
    await slot("revenue-chat-thinking").waitFor();
    await button("Switch thread").click();
    await page.getByText("New thread").waitFor();
    await button("Finish old request").click();
    await ask("Retry");
    await page.getByText("Answer for Retry").waitFor();
    assert.equal(await page.getByText("Answer for Wait").count(), 0);

    await go("onboarding");
    for (const path of [
      "packages/ui/src/styles/theme.css",
      "apps/docs/src/screens/internal/onboarding-frame.css",
      "apps/docs/src/screens/assistant-setup-review.css",
    ]) {
      await page.addStyleTag({ path: import.meta.dir + "/../../" + path });
    }
    await page.emulateMedia({ colorScheme: "dark" });
    const frame = page.locator(".ui-obw");
    const background = () => frame.evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.equal(await background(), "rgb(20, 20, 22)");
    await page.evaluate(() => {
      document.documentElement.dataset.theme = "dark";
      document.querySelector("#root").dataset.theme = "light";
    });
    assert.equal(await background(), "rgb(255, 255, 255)");
    for (const [theme, color] of [
      ["dark", "rgb(20, 20, 22)"],
      ["light", "rgb(255, 255, 255)"],
    ]) {
      await page.locator("#root").evaluate((el, theme) => {
        delete el.dataset.theme;
        el.className = theme;
      }, theme);
      assert.equal(await background(), color);
      assert.equal(await frame.evaluate((el) => getComputedStyle(el).colorScheme), theme);
    }
    await frame.evaluate((el) => el.style.setProperty("--background", "rgb(1, 2, 3)"));
    assert.equal(await background(), "rgb(1, 2, 3)");
    await button("Log out").click();
    assert.equal(await page.locator("output").textContent(), "signed out");
    await page.emulateMedia({ colorScheme: "light" });

    await go("preferences");
    const appearance = page.getByRole("radiogroup", { name: "Appearance" });
    const preference = (name) => appearance.getByRole("radio", { name, exact: true });
    await preference("Dark").click();
    await page.waitForFunction(() => document.documentElement.classList.contains("dark"));
    await page.reload();
    await page.waitForFunction(
      () =>
        document
          .querySelector('[aria-label="Appearance"] [data-value="dark"]')
          ?.getAttribute("aria-checked") === "true",
    );
    await page.locator("body").press("d");
    await page.waitForFunction(() => document.documentElement.classList.contains("light"));
    assert.equal(await preference("Light").getAttribute("aria-checked"), "true");
    await preference("System").click();
    await page.emulateMedia({ colorScheme: "dark" });
    await page.waitForFunction(() => document.documentElement.classList.contains("dark"));
    assert.equal(await preference("System").getAttribute("aria-checked"), "true");
    await page.emulateMedia({ colorScheme: "light" });

    async function switchByCommand(root, mode) {
      const label = `Switch to ${mode} mode`;
      const search = root.getByRole("combobox");
      await search.fill(label);
      const option = root.getByTitle(label, { exact: true });
      await option.waitFor();
      await page.waitForFunction(
        ({ input, active }) =>
          document.getElementById(input)?.getAttribute("aria-activedescendant") === active,
        {
          input: await search.getAttribute("id"),
          active: await option.evaluate((node) => node.closest("[cmdk-item]").id),
        },
      );
      await search.press("Enter");
      await page.waitForFunction((mode) => document.documentElement.classList.contains(mode), mode);
    }
    await switchByCommand(slot("command-menu-card"), "dark");
    assert.equal(await preference("Dark").isChecked(), true);
    await button("Open command dialog").click();
    await switchByCommand(page.getByRole("dialog"), "light");
    assert.equal(await preference("Light").isChecked(), true);
    assert.equal(
      await page.getByRole("link", { name: "Try it" }).getAttribute("href"),
      "/docs/screens/personal-preferences",
    );

    await page.addStyleTag({
      path: import.meta.dir + "/../../apps/docs/src/screens/workspace-shell.css",
    });
    // The docs preview inherits a taller line box than the embedded sidebar tiles.
    await page.addStyleTag({ content: ".ui-as { line-height: 28px; }" });
    const workspaceInitial = button("Acme").locator(".ui-as-side__logo");
    assert.equal(await workspaceInitial.textContent(), "A");
    const offset = await workspaceInitial.evaluate((tile) => {
      const range = document.createRange();
      range.selectNodeContents(tile);
      const text = range.getBoundingClientRect();
      const box = tile.getBoundingClientRect();
      return Math.abs((text.top + text.bottom - box.top - box.bottom) / 2);
    });
    assert.ok(offset <= 1.5, `Workspace initial is off-center by ${offset}px`);
    assert.equal(await button("Alex Morgan").locator(".ui-as-user__initials").textContent(), "AM");

    await go("heroes");
    await page.getByText("Custom preview").waitFor();
    assert.equal(await page.getByRole("tablist").count(), 1);
    assert.equal(await slot("hero-section").nth(1).getByRole("button").count(), 2);
    const selected = page.getByRole("tab", { selected: true });
    await selected.focus();
    for (const [key, label] of [
      ["ArrowLeft", "sandbox"],
      ["Home", "approvals"],
      ["ArrowRight", "traces"],
      ["End", "sandbox"],
    ]) {
      await page.keyboard.press(key);
      await page.getByRole("tabpanel", { name: label, exact: true }).waitFor();
      assert.equal(await selected.textContent(), label);
      assert.ok(await selected.evaluate((tab) => tab.matches(":focus")));
    }

    await go("localizedHero");
    await page.getByRole("heading", { name: "Studio" }).waitFor();
    await button("加入").waitFor();
    await button("浏览组件").waitFor();
    await page.getByRole("tablist", { name: "功能预览" }).waitFor();
    await page.getByText("待审批", { exact: true }).waitFor();
    await page.getByRole("tab", { name: "调用链" }).click();
    await page.getByText("工具调用准确率").waitFor();
    await page.keyboard.press("ArrowRight");
    await page.getByRole("tabpanel", { name: "沙箱" }).getByText("出站策略").waitFor();
    const copyCommand = page.getByTitle("复制安装命令");
    await copyCommand.click();
    await copyCommand.getByText("已复制").waitFor();
    assert.ok((await copyCommand.textContent()).includes("npm install demo"));

    await go("deliveries");
    const quick = page.getByLabel("Quick chat prompt");
    await quick.fill("decline");
    await quick.press("Enter");
    assert.equal(await quick.inputValue(), "decline");
    for (const editor of [quick, slot("chat-composer-input")]) {
      await editor.fill("original");
      await editor.press("Enter");
      await editor.fill("new draft");
      await editor.press("Enter");
      await button("Complete delivery").click();
      assert.equal(await editor.inputValue(), "new draft");
    }
    assert.equal(await page.locator("#deliveries").textContent(), "2");
    await button("Confirm task").click();
    assert.equal(await button("Reject task").isDisabled(), true);
    await button("Replace request").click();
    await button("Complete delivery").click();
    assert.equal(await button("Confirm task").isEnabled(), true);
    assert.equal(await page.locator("#deliveries").textContent(), "3");
    await button("Confirm task").click();
    await button("Complete delivery").click();
    await button("Confirm task").waitFor({ state: "detached" });
    assert.equal(await page.locator("#deliveries").textContent(), "4");

    const clocks = await browser.newPage();
    await clocks.addInitScript(() => {
      const live = new Set();
      const start = window.setInterval.bind(window);
      const stop = window.clearInterval.bind(window);
      window.setInterval = (fn, ms, ...args) => {
        const id = start(fn, ms, ...args);
        if (ms === 1000) live.add(id);
        return id;
      };
      window.clearInterval = (id) => {
        live.delete(id);
        stop(id);
      };
      window.activeClocks = () => live.size;
    });
    await clocks.goto(new URL("sharedClocks", server.url).href);
    await clocks.waitForFunction(() => window.activeClocks() === 1);
    assert.equal(await clocks.getByRole("status").count(), 2);
    await clocks.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    assert.equal(await clocks.evaluate(() => window.activeClocks()), 0);
    await clocks.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    assert.equal(await clocks.evaluate(() => window.activeClocks()), 1);
    await clocks.getByText("Unmount clocks").click();
    await clocks.waitForFunction(() => window.activeClocks() === 0);
    await clocks.close();

    await go("agentViews");
    for (const name of ["First run", "Second run"]) {
      if (name === "Second run") await button("Update run").click();
      for (const view of [
        "agent-queue-job",
        "tool-calls-network-panel",
        "token-flow",
        "review-center-detail",
        "memory-graph-mem",
      ]) {
        await slot(view).filter({ hasText: name }).first().waitFor({ state: "attached" });
      }
    }

    await go("deliveryEdges");
    const conversation = page.locator("#conversation");
    const prompt = page.getByLabel("Quick chat prompt");
    for (const field of [conversation.locator("textarea"), prompt]) {
      await field.fill("same draft");
      if (field === prompt) await field.press("Enter");
      else await conversation.getByRole("button", { name: "Send" }).click();
      await field.fill("");
      await field.fill("same draft");
      await button("Finish").click();
      assert.equal(await field.inputValue(), "same draft");
    }
    await button("Suggestion").click();
    await button("Finish").click();
    assert.equal(await prompt.inputValue(), "same draft");
    const retry = page.locator("#agent textarea");
    for (const failure of ["false", "throw"]) {
      await retry.fill(failure);
      await retry.press("Enter");
      await button("Try once more").waitFor();
      assert.equal(await page.locator("#agent [role=alert]").innerText(), "Custom failure");
      await retry.fill("another draft");
      assert.equal(await page.locator("#agent [role=alert]").count(), 0);
      await page.locator("#agent").getByRole("button", { name: "Send" }).waitFor();
    }
    await retry.fill("reject later");
    await retry.press("Enter");
    await retry.fill("keep after stale failure");
    await button("Finish").click();
    await page.locator("#agent button:enabled").first().waitFor();
    assert.equal(await retry.inputValue(), "keep after stale failure");
    assert.equal(await page.locator("#agent [role=alert]").count(), 0);
    const folder = page.locator('[data-item="team/b"]');
    await folder.dblclick();
    await button("Back").click();
    await page.locator('[data-item="team/b"][aria-selected=true]').waitFor();
    await page.locator('[data-item="team/b"]:focus').waitFor();

    await go("chatRetries");
    const agent = page.locator("#agent textarea");
    const agentError = page.locator("#agent [role=alert]");
    await agent.fill("排队");
    await agent.press("Enter");
    await agentError.waitFor();
    assert.equal(await agent.inputValue(), "排队");
    await button("停止").click();
    await agent.press("Enter");
    await agentError.waitFor({ state: "detached" });
    assert.equal(await agent.inputValue(), "");

    for (const editor of [agent, slot("chat-composer-input")]) {
      await editor.fill("失败");
      await editor.press("Enter");
      const alert = page.getByRole("alert");
      await alert.waitFor();
      assert.match(await alert.innerText(), /重试/);
      assert.equal(await editor.inputValue(), "失败");
      await editor.fill("保留");
      await editor.press("Enter");
      await editor.fill("");
      await editor.fill("保留");
      await button("Complete delivery").click();
      await alert.waitFor({ state: "detached" });
      assert.equal(await editor.inputValue(), "保留");
      await editor.fill("成功");
      await editor.press("Enter");
      assert.equal(await editor.inputValue(), "");
    }

    await go("chat");
    const input = slot("chat-composer-input");
    await input.fill("Keep this draft");
    await input.press("Enter");
    assert.equal(await input.inputValue(), "Keep this draft");
    await button("Accept").click();
    await input.press("Enter");
    assert.equal(await input.inputValue(), "");
    await button("Voice input").click();
    await button("Discard recording").click();
    assert.equal(await input.inputValue(), "");
    await button("Load models").click();
    await slot("chat-composer-model").click();
    await slot("chat-composer-menu-panel").press("End");
    await button("Replace models").evaluate((el) => el.click());
    await slot("chat-composer-menu-panel").press("Enter");
    assert.match(await slot("chat-composer-model").innerText(), /Claude/);
    const ime = page.getByRole("textbox", { name: "Message", exact: true }).last();
    await ime.fill("输入中文");
    await ime.dispatchEvent("keydown", { key: "Enter", isComposing: true });
    assert.equal(await ime.inputValue(), "输入中文");
    await ime.press("Enter");
    assert.equal(await page.title(), "IME submitted");
    assert.match(await slot("response-stream-body").textContent(), /正在检查用户输入/);

    await go("table");
    const amount = page.locator('[data-cell="0-1"]');
    const output = page.locator("output");
    for (const [draft, expected] of [
      ["N/A", "N/A"],
      ["1e3", 1000],
      ["−1,200.50", -1200.5],
    ]) {
      await amount.dblclick();
      const editor = amount.getByRole("textbox");
      await editor.fill(draft);
      await editor.press("Enter");
      assert.equal(JSON.parse(await output.textContent())[0].amount, expected);
    }
    await amount.click();
    await page.keyboard.press("Tab");
    assert.equal(
      await slot("data-table-scroll").evaluate((e) => e === document.activeElement),
      false,
    );
    await button("Replace rows").click();
    assert.match(await slot("data-table").textContent(), /Replacement/);
    await page.locator('[data-cell="0-0"]').click();
    await page.keyboard.press("Shift+ArrowRight");
    const pasteRange = () =>
      slot("data-table-scroll").evaluate((el) => {
        const data = new DataTransfer();
        data.setData("text/plain", "42");
        el.dispatchEvent(
          new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: data }),
        );
      });
    await pasteRange();
    assert.deepEqual(JSON.parse(await output.textContent()), [{ id: "s", name: "42", amount: 42 }]);
    await page.keyboard.press("Delete");
    assert.deepEqual(JSON.parse(await output.textContent()), [{ id: "s", name: "", amount: "" }]);
    await page.keyboard.press("ControlOrMeta+z");
    assert.deepEqual(JSON.parse(await output.textContent()), [{ id: "s", name: "42", amount: 42 }]);
    await button("Remove columns").click();
    assert.deepEqual(errors, []);
    assert.equal(await button("Add row").isDisabled(), true);

    await go("controls");
    for (const [name, draft, value] of [
      ["Arabic", "١٢٣٫٥", "123.5"],
      ["Accounting", "($1,234.50)", "-1234.5"],
    ]) {
      const spin = page.getByRole("spinbutton", { name });
      await spin.fill(draft);
      await spin.press("Tab");
      assert.equal(await spin.getAttribute("aria-valuenow"), value);
    }
    const handle = page.getByRole("separator");
    assert.equal(await handle.getAttribute("aria-valuenow"), "25");
    await handle.press("ArrowRight");
    assert.equal(await handle.getAttribute("aria-valuenow"), "30");
    assert.equal(await page.title(), "Host handler");
    await button("Add panel").click();
    assert.ok(
      await slot("resizable-panel")
        .last()
        .evaluate((el) => el.getBoundingClientRect().width > 0),
    );

    await go("batch");
    await button("Increment twice").click();
    assert.equal(await output.textContent(), "2,2");

    await go("calendar");
    const previous = button("Previous month");
    await previous.click();
    await previous.click();
    assert.equal(await page.locator('button[data-day][tabindex="0"]:enabled').count(), 1);
    await go("commands");
    const command = page.getByRole("combobox", { name: "Command", exact: true });
    const activeCommand = (input) =>
      input.evaluate(
        (el) => document.getElementById(el.getAttribute("aria-activedescendant"))?.textContent,
      );
    await page.getByRole("option", { selected: true }).waitFor({ state: "attached" });
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    assert.equal(await page.evaluate(() => window.scrollY), 0);
    await command.focus();
    await command.press("ArrowDown");
    assert.match(await activeCommand(command), /Compose/);
    await command.press("Alt+ArrowDown");
    assert.match(await activeCommand(command), /Save/);
    await command.press("Enter");
    assert.equal(await output.textContent(), '["save",null]');
    await command.fill("cafe");
    await page.getByRole("option", { name: /Café inbox/ }).waitFor();
    assert.equal(await page.getByRole("option").count(), 2);
    await command.press("Control+1");
    assert.equal(await output.textContent(), '["mail",null]');
    await command.fill("中文");
    await command.dispatchEvent("keydown", { key: "Enter", isComposing: true });
    assert.equal(await output.textContent(), '["mail",null]');
    await command.press("Enter");
    assert.equal(await output.textContent(), '["ask","中文"]');
    await command.press("Escape");
    assert.equal(await command.inputValue(), "");
    await command.press("Escape");
    assert.equal(await output.textContent(), "closed");
    await command.press("Tab");
    assert.equal(
      await button("Open palette").evaluate((el) => el === document.activeElement),
      true,
    );
    await page.keyboard.press("Control+k");
    const palette = page.getByRole("dialog", { name: "Command menu" });
    const paletteInput = palette.getByRole("combobox");
    await paletteInput.press("Tab");
    assert.equal(await activeCommand(paletteInput), "Save");
    await paletteInput.press("Tab");
    assert.match(await activeCommand(paletteInput), /Café inbox/);
    await paletteInput.press("Shift+Tab");
    assert.equal(await activeCommand(paletteInput), "Save");
    assert.equal(await paletteInput.evaluate((el) => document.activeElement === el), true);
    await paletteInput.fill("letters");
    await paletteInput.press("Escape");
    assert.equal(await paletteInput.inputValue(), "");
    await paletteInput.press("Escape");
    await palette.waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.activeElement?.textContent === "Open palette");
    await button("Open palette").click();
    await paletteInput.press("ArrowDown");
    await paletteInput.press("Enter");
    await palette.waitFor({ state: "hidden" });
    assert.equal(await output.textContent(), '["write",null]');
    await page.getByRole("option", { name: /Café inbox/ }).click();
    assert.equal(await output.textContent(), '["mail",null]');
    await button("Change groups").click();
    assert.equal(await page.getByRole("option").count(), 0);
    assert.equal(await command.getAttribute("aria-activedescendant"), null);
    await command.fill("search anyway");
    await command.press("Enter");
    assert.equal(await output.textContent(), '["ask","search anyway"]');

    await button("Mount second palette").evaluate((el) => el.click());
    await page.locator("[cmdk-root]").nth(1).getByRole("option", { selected: true }).waitFor();
    assert.equal(await command.first().evaluate((el) => el === document.activeElement), true);

    await go("primitives");
    const rawInput = page.getByRole("combobox", { name: "Project commands" });
    const chosen = page.getByLabel("Chosen command");
    await rawInput.press("Home");
    await rawInput.press("Enter");
    assert.equal(await chosen.textContent(), "Archive");
    await rawInput.fill("set");
    await page.waitForFunction(
      () => document.querySelector('[role="option"]')?.textContent === "Settings",
    );
    assert.deepEqual(await page.getByRole("option").allTextContents(), ["Settings", "Archive"]);
    await rawInput.fill("pref");
    await page.getByRole("option", { name: "Settings" }).waitFor();
    assert.equal(await page.getByRole("option").count(), 1);
    assert.equal(await page.getByLabel("Matching commands").textContent(), "1");
    await rawInput.press("Enter");
    assert.equal(await chosen.textContent(), "Settings");
    await rawInput.fill("no-such-command");
    await page.getByText("No matching commands.").waitFor();
    assert.equal(await rawInput.getAttribute("aria-activedescendant"), null);
    await rawInput.fill("");
    await page.getByRole("separator").waitFor({ state: "attached" });
    assert.equal(await page.getByRole("option").count(), 3);

    await go("controlledCommands");
    const fixed = page.getByRole("combobox", { name: "Fixed selection" });
    await fixed.press("ArrowDown");
    assert.equal(await output.textContent(), "Settings");
    assert.equal(await activeCommand(fixed), "Archive");
    await button("Accept selection").click();
    assert.equal(await activeCommand(fixed), "Settings");

    await go("animated");
    await page.getByRole("checkbox", { name: "Accept checks" }).click();
    assert.equal(await page.getByRole("checkbox", { name: "Accept checks" }).isChecked(), true);
    assert.equal(
      await page.getByRole("checkbox", { name: "Partial checks" }).getAttribute("aria-checked"),
      "mixed",
    );
    await page.getByRole("switch", { name: "Live updates" }).click();
    assert.equal(await page.getByRole("switch", { name: "Live updates" }).isChecked(), true);
    await button("Open menu").click();
    await page.getByRole("menuitem", { name: "Run check" }).click();
    await button("Toggle popover").click();
    await page.getByText("Popover body").waitFor();
    await page.keyboard.press("Escape");
    await page.getByText("Popover body").waitFor({ state: "hidden" });
    await button("Open modal").click();
    await page.getByText("Modal body").waitFor();
    await page.keyboard.press("Escape");
    await page.getByText("Modal body").waitFor({ state: "hidden" });
    await page.getByRole("combobox", { name: "Target environment" }).click();
    await page.getByRole("option", { name: "Production" }).click();
    await button("Toggle height").click();
    await page.getByText("Expanded details line one and two").waitFor();
    await page.getByRole("button", { name: "Copy code" }).click();
    await page.getByRole("button", { name: "Copied" }).waitFor();
    await page.getByTestId("ctx-target").focus();
    await page.keyboard.press("Shift+F10");
    const ctxItem = page.getByRole("menuitemcheckbox", { name: "Pin item" });
    await ctxItem.click();
    assert.equal(await ctxItem.getAttribute("aria-checked"), "true");
    assert.equal(await ctxItem.locator("[data-checked] svg path").count(), 1);
    await page.keyboard.press("Escape");
    assert.equal(await output.textContent(), "true|true|production|run|true");

    await go("dialog");
    await button("Confirm").click();
    await page.getByRole("alert").waitFor();
    await button("Confirm").click();
    await page.getByRole("alertdialog").waitFor({ state: "hidden" });
    await go("combobox");
    const combo = page.getByRole("combobox");
    await combo.fill("staging");
    assert.equal(await page.getByRole("option", { name: /create/i }).count(), 0);

    await go("toast");
    await button("Start both").click();
    await button("Finish latest").click();
    await button("Finish old").click();
    assert.equal(await slot("toast-title").textContent(), "Latest done");

    await go("thread");
    const toggle = button("Toggle connection");
    await input.fill("queued");
    await input.press("Enter");
    await toggle.click();
    await toggle.click();
    await page.waitForTimeout(700);
    assert.deepEqual(JSON.parse(await output.textContent()), []);
    await toggle.click();
    await page.waitForFunction(() =>
      document.querySelector("output").textContent.includes("queued"),
    );
    assert.deepEqual(JSON.parse(await output.textContent()), ["queued"]);
    await page
      .locator('input[type="file"]')
      .last()
      .setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("notes") });
    await input.fill("Keep after failed upload");
    await input.press("Enter");
    assert.equal(await input.inputValue(), "Keep after failed upload");
    await go("thread");
    await input.fill("unmounted");
    await input.press("Enter");
    await toggle.click();
    await button("Unmount thread").click();
    await page.waitForTimeout(700);
    assert.deepEqual(JSON.parse(await output.textContent()), []);
    assert.deepEqual(errors, []);
    console.log(
      "Browser regressions passed for command menus, chat, IME, streaming, tables, localized numbers, resizable panels, notifications, uploads, and reconnects.",
    );
  } finally {
    await browser.close();
  }
} finally {
  server.stop(true);
}
