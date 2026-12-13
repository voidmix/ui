import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createServer } from "vite";

const origin = process.argv[2];
// Resolve workspace imports and MDX includes from the same directory as bun run dev.
if (!origin) process.chdir(fileURLToPath(new URL("../../apps/docs/", import.meta.url)));
const server = origin
  ? undefined
  : await createServer({
      configFile: "vite.config.ts",
      server: { host: "127.0.0.1", port: 0, strictPort: true, hmr: false },
    });
let browser;
try {
  await server?.listen();
  const base = origin ?? server.resolvedUrls.local[0];
  if (server) await fetch(base);
  browser = await chromium.launch();
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  const invalidCoordinates = [];
  page.on("console", (message) => {
    if (message.type() === "error" && /NaN.*attribute|attribute .*NaN/i.test(message.text())) {
      invalidCoordinates.push(message.text());
    }
  });
  page.setDefaultTimeout(15_000);
  const go = (path) => page.goto(new URL(path, base).href);

  await go("/");
  await page.getByRole("heading", { name: "React components for apps and agents." }).waitFor();
  await page.waitForLoadState("networkidle");
  const approve = page.getByRole("button", { name: "Approve", exact: true });
  const resetDemo = page.getByRole("button", { name: "Reset demo" });
  await page.getByRole("button", { name: "Lagoon" }).click();
  await page.getByRole("button", { name: "Inspect validation evidence" }).click();
  await page.getByText("47 / 47 tokens matched").waitFor();
  await approve.click();
  await page.getByText("Decision logged.", { exact: false }).waitFor();
  await resetDemo.click();
  await approve.waitFor();
  for (const [id, name, zip] of [
    ["react", "React UI", "react"],
    ["agent", "Agent UI", "agent-workflows"],
  ]) {
    await page.getByRole("main").getByRole("link", { name, exact: true }).first().click();
    await page.getByRole("heading", { name, level: 1 }).waitFor();
    assert.equal(new URL(page.url()).pathname, "/docs/" + id);
    await page.locator('main a[href="/downloads/' + zip + '.zip"]').waitFor();
    if (id === "react") {
      await page.locator('main a[href="/downloads/product-page.zip"]').waitFor();
      await page.locator('main a[href="/preview/blocks/hero-section"]').first().waitFor();
    }
    await page.goBack();
    await page.getByRole("heading", { name: "React components for apps and agents." }).waitFor();
  }
  await page.getByRole("link", { name: "Browse docs" }).click();
  await page.getByRole("heading", { name: "Overview", level: 1 }).waitFor();
  assert.equal(new URL(page.url()).pathname, "/docs");
  const catalog = [
    ["Components", "/docs/components", "Forms and input", "/docs/components/dropzone"],
    ["Blocks", "/docs/blocks", "Agent operations", "/docs/blocks/task-board-block"],
    [
      "Screens",
      "/docs/screens",
      "Conversations and Reviews",
      "/docs/screens/campaign-brief-review",
    ],
    [
      "Illustrations",
      "/docs/illustrations",
      "Models and integrations",
      "/docs/illustrations/model-ecosystem",
    ],
    ["Motion", "/docs/motion", "Text and numbers", "/docs/motion/count-up"],
  ];
  for (const [name, path, group, entry] of catalog) {
    const link = page.getByRole("main").locator(`a[href="${path}"]`);
    assert.equal(await link.textContent(), name);
    await link.click();
    await page.getByRole("heading", { name: group, level: 2 }).waitFor();
    await page.locator(`article ul a[href="${entry}"]`).waitFor();
    await go("/docs");
  }

  await go("/docs/blocks/integration-showcase");
  await page.locator('a[download][href="/downloads/blocks/integration-showcase.zip"]').waitFor();
  const showcase = page.locator('[data-slot="integration-showcase"]');
  await showcase.getByRole("heading", { name: "Knowledge" }).waitFor();
  await showcase.getByRole("link", { name: "Browse integrations" }).click();
  await page.getByRole("heading", { name: "Integration Directory", level: 1 }).waitFor();

  await go("/docs/blocks/integration-recipes");
  const recipes = page.locator('[data-slot="integration-recipes"]');
  await recipes.getByRole("heading", { name: "Send a refund draft to Finance" }).waitFor();
  const release = recipes.getByRole("tab", { name: "Release readiness" });
  await release.click();
  assert.equal(await release.getAttribute("aria-selected"), "true");
  await recipes
    .getByRole("heading", { name: "Collect the evidence for a release decision" })
    .waitFor();
  const releaseSteps = recipes
    .getByRole("tabpanel", { name: "Release readiness", exact: true })
    .locator("ol[aria-label='Workflow steps']");
  assert.equal(await releaseSteps.locator("li").count(), 4);
  assert.equal(
    await releaseSteps.evaluate((element) => getComputedStyle(element).gridAutoFlow),
    "row",
  );

  await go("/docs/blocks/connection-monitor");
  const monitor = page.locator('[data-slot="connection-monitor"]');
  await monitor.getByText("1 connection needs attention").waitFor();
  const retry = monitor.getByRole("button", { name: "Retry Google Drive" });
  await retry.click();
  await monitor.getByRole("button", { name: "Sync now Google Drive" }).waitFor();
  await monitor.getByText("Synced just now.", { exact: true }).waitFor();
  assert.equal(await monitor.getByText("Sync failed", { exact: true }).count(), 0);

  await go("/docs");
  const search = page.getByRole("button", { name: /^Search/ }).first();
  await page.waitForLoadState("networkidle");
  await search.click();
  const query = page.getByRole("combobox", { name: "Search" });
  for (const [searchTerm, expected] of [
    ["command palette", "Command Menu"],
    ["file upload", "Dropzone"],
    ["confirm delete", "Dialog"],
    ["closeOnBackdrop", "Dialog"],
    ["run-replay", "Run Replay"],
  ]) {
    await query.fill(searchTerm);
    const selected = page.locator('[role="option"][aria-selected="true"]');
    await selected.filter({ hasText: expected }).waitFor();
    assert.match(await selected.textContent(), new RegExp(`${expected}$`));
  }
  await query.press("Escape");

  const tab = (name) => page.getByRole("tab", { name, exact: true });
  const reset = page.getByRole("button", { name: "Reset preview", exact: true });
  await go("/docs/components/button");
  const breadcrumb = page.getByRole("navigation", { name: "Breadcrumb" });
  assert.equal(
    await breadcrumb
      .getByRole("link", { name: "Actions and navigation", exact: true })
      .getAttribute("href"),
    "/docs/components/actions",
  );
  assert.equal(
    await breadcrumb.getByRole("link", { name: "Components", exact: true }).getAttribute("href"),
    "/docs/components",
  );
  await breadcrumb.getByRole("link", { name: "Button", exact: true }).waitFor();
  const componentSidebar = page.locator("#nd-sidebar");
  await componentSidebar.getByRole("link", { name: "Button", exact: true }).waitFor();
  const formsCategory = componentSidebar.getByRole("link", {
    name: "Forms and input",
    exact: true,
  });
  assert.equal(await formsCategory.getAttribute("href"), "/docs/components/forms");
  await formsCategory.locator("[data-icon]").click();
  const selectDocs = componentSidebar.getByRole("link", { name: "Select", exact: true });
  await selectDocs.waitFor();
  assert.equal(await selectDocs.getAttribute("href"), "/docs/components/select");
  await formsCategory.locator("[data-icon]").click();
  const upload = page.getByRole("button", { name: "Upload file", exact: true });
  const height = (button) => button.evaluate((element) => element.getBoundingClientRect().height);
  await upload.waitFor();
  assert.ok(await upload.evaluate((element) => element.getRootNode() instanceof ShadowRoot));
  assert.equal(await height(upload), 28);

  const hostStyles = await page.addStyleTag({
    content: 'button[data-slot="button"] { min-height: 96px !important; }',
  });
  assert.equal(await height(reset), 96);
  assert.equal(await height(upload), 28);
  await hostStyles.evaluate((style) => style.remove());

  await context.grantPermissions(["clipboard-read", "clipboard-write"], {
    origin: new URL(base).origin,
  });
  const install = page.getByRole("region", { name: "Install Button" });
  const installMethod = install.getByRole("group", { name: "Install method" });
  await install.getByText(/shadcn@latest add .*\/r\/button\.json/).waitFor();
  await installMethod.getByRole("button", { name: "npm", exact: true }).click();
  await install.getByText("bun add @voidmix/ui", { exact: true }).waitFor();
  await install.getByRole("button", { name: "Copy install command" }).click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "bun add @voidmix/ui");
  await installMethod.getByRole("button", { name: "shadcn", exact: true }).click();
  await install.getByRole("button", { name: "Copy AI install prompt" }).click();
  assert.ok(
    (await page.evaluate(() => navigator.clipboard.readText())).includes(
      "/llms/components/button.md",
    ),
  );
  assert.equal(
    await install.getByRole("link", { name: "MCP guide" }).getAttribute("href"),
    "/docs/mcp",
  );

  await tab("Code").click();
  await upload.waitFor({ state: "hidden" });
  await install.waitFor();
  const codeOptions = page.getByRole("group", { name: "Code display options" });
  assert.equal(await page.getByRole("tablist", { name: "Source files" }).count(), 0);
  await codeOptions.getByRole("button", { name: "Source", exact: true }).click();
  const buttonFileTabs = page.getByRole("tablist", { name: "Source files" });
  await buttonFileTabs.getByRole("tab", { name: "button.tsx", exact: true }).click();
  await page
    .locator('[data-slot="code-block"]')
    .getByText("components/button.tsx", { exact: true })
    .waitFor();
  assert.match(
    await page.locator('[data-slot="code-block"] pre').textContent(),
    /export function Button/,
  );
  const wrapBtn = codeOptions.getByRole("button", { name: "Wrap", exact: true });
  await wrapBtn.click();
  assert.equal(await wrapBtn.getAttribute("aria-pressed"), "true");
  assert.equal(await page.locator('[data-slot="code-block"]').getAttribute("data-wrap"), "true");
  const linesBtn = codeOptions.getByRole("button", { name: "Lines", exact: true });
  await linesBtn.click();
  assert.equal(await linesBtn.getAttribute("aria-pressed"), "false");
  assert.equal(await page.locator('[data-slot="code-block"]').getAttribute("data-numbers"), null);
  await linesBtn.click();
  await wrapBtn.click();
  await codeOptions.getByRole("button", { name: "Source", exact: true }).click();
  assert.equal(await page.getByRole("tablist", { name: "Source files" }).count(), 0);
  const [buttonRegistryRes, themeRegistryRes] = await Promise.all([
    fetch(new URL("/r/button.json", base)),
    fetch(new URL("/r/theme.json", base)),
  ]);
  assert.equal(buttonRegistryRes.status, 200, "/r/button.json");
  assert.equal(themeRegistryRes.status, 200, "/r/theme.json");
  const buttonRegistry = await buttonRegistryRes.json();
  assert.ok(
    buttonRegistry.files.some(
      (f) =>
        f.path === "voidmix/components/button.tsx" &&
        f.target === "components/voidmix/components/button.tsx",
    ),
  );
  await tab("Preview").click();
  const viewportGroup = page.getByRole("group", { name: "Preview viewport" });
  const mobileBtn = viewportGroup.getByRole("button", { name: "Mobile width (390px)" });
  await mobileBtn.click();
  assert.equal(await mobileBtn.getAttribute("aria-pressed"), "true");
  await viewportGroup.getByRole("button", { name: "Desktop width" }).click();
  await upload.click();
  await page.getByRole("button", { name: "Uploading…", exact: true }).waitFor();
  await upload.waitFor();
  const shadowHost = await page.locator("[data-shadow-preview]").elementHandle();
  await reset.click();
  await upload.waitFor();
  assert.equal(await shadowHost.evaluate((host) => host.isConnected), false);

  const formViewport = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 800 });
  await go("/docs/tanstack-form");
  await page.waitForLoadState("networkidle");
  const contact = page.getByRole("textbox", { name: "Contact email" });
  const confirmEmail = page.getByRole("textbox", { name: "Confirm email" });
  await contact.fill("jo@example.org");
  await confirmEmail.fill("jo@example.org");
  await contact.fill("ana@example.org");
  await page.getByText("The addresses must match.", { exact: true }).waitFor();
  assert.ok(
    await contact.evaluate(
      ({ form }) =>
        form.scrollWidth <= form.clientWidth + 1 &&
        form.getBoundingClientRect().right <= innerWidth,
    ),
  );
  await confirmEmail.fill("ana@example.org");
  await confirmEmail.press("Enter");
  await page.getByText("Saved ana@example.org.", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  assert.equal(await contact.inputValue(), "");
  assert.equal(await confirmEmail.inputValue(), "");
  const settingsForm = page.getByRole("form", { name: "Workspace settings" });
  const digest = settingsForm.getByRole("switch", { name: "Weekly digest" });
  const teamsInput = settingsForm.getByRole("combobox", { name: "Recipient teams" });
  const firstDelivery = settingsForm.getByRole("button", { name: /First delivery/ });
  const saveSettings = settingsForm.getByRole("button", { name: "Save settings" });
  await saveSettings.click();
  await settingsForm.getByText("Choose a first delivery date.").waitFor();
  await digest.click();
  await saveSettings.click();
  await settingsForm.getByText("Saved for Studio. Weekly digest is off.").waitFor();
  await digest.click();
  await teamsInput.fill("eng");
  await page.getByRole("option", { name: "Engineering" }).click();
  await teamsInput.press("Escape");
  await firstDelivery.click();
  const calendar = page.getByRole("grid");
  await calendar.waitFor();
  assert.ok(
    await calendar.evaluate((grid) => {
      const { left, right } = grid.getBoundingClientRect();
      return left >= 0 && right <= innerWidth;
    }),
  );
  await calendar.locator('button[data-day]:not([aria-disabled="true"])').first().click();
  await saveSettings.click();
  await settingsForm.getByText(/Saved for Studio. First delivery on/).waitFor();
  await settingsForm.getByRole("button", { name: "Remove Engineering" }).click();
  await settingsForm.getByRole("button", { name: "Discard changes" }).click();
  await settingsForm.getByRole("button", { name: "Remove Engineering" }).waitFor();
  assert.doesNotMatch(await firstDelivery.innerText(), /Pick a date/);
  assert.ok(await settingsForm.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  await page.setViewportSize(formViewport);

  await go("/docs/components/form");
  const address = page.getByRole("textbox", { name: "Workspace address", exact: true });
  const saveDraft = page.getByRole("button", { name: "Save draft", exact: true });
  await saveDraft.click();
  await page.getByText("That address is taken. Try studio-team.", { exact: true }).waitFor();
  assert.ok(await address.evaluate((el) => el.getRootNode().activeElement === el));
  await address.fill("My Studio");
  await page
    .getByText("Use lowercase letters, digits and single hyphens.", { exact: true })
    .waitFor();
  await address.fill("studio-team");
  await saveDraft.click();
  await page.getByText("Draft saved for /studio-team.", { exact: true }).waitFor();
  await address.evaluate((el) => el.form.reset());
  assert.equal(await address.inputValue(), "studio");

  await go("/docs/components/form-field");
  const prepare = page.getByRole("button", { name: "Prepare invite" });
  const workspaceRole = page.getByRole("combobox", { name: "Workspace role" });
  await prepare.click();
  await page.getByText("Choose a workspace role.", { exact: true }).waitFor();
  assert.ok(await workspaceRole.evaluate((el) => el.getRootNode().activeElement === el));
  assert.equal(await workspaceRole.getAttribute("aria-invalid"), "true");
  await workspaceRole.press("ArrowDown");
  await page.getByRole("option", { name: /Editor/ }).click();
  await page.getByText("You can change this later.", { exact: true }).waitFor();
  await prepare.click();
  await page.getByText("Draft ready for Alex Morgan as editor.", { exact: true }).waitFor();
  const fullName = page.getByRole("textbox", { name: "Full name" });
  await fullName.press("Escape");
  await prepare.click();
  await page.getByText("Enter a full name.", { exact: true }).waitFor();
  assert.ok(await fullName.evaluate((el) => el.getRootNode().activeElement === el));

  await go("/docs/components/dialog");
  const edit = page.getByRole("button", { name: "Edit", exact: true }).first();
  await edit.click();
  const dialog = page.getByRole("dialog", { name: "Edit agent" });
  const nameField = dialog.getByRole("textbox", { name: "Agent name" });
  await nameField.waitFor();
  assert.ok(await dialog.evaluate((element) => element.getRootNode() instanceof ShadowRoot));
  await nameField.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await page.waitForFunction(() => {
    const host = document.querySelector("[data-shadow-preview]");
    return host?.shadowRoot?.activeElement?.textContent?.trim() === "Edit";
  });

  await go("/docs/components/select");
  const role = page.getByRole("combobox", { name: "Role", exact: true });
  await role.press("ArrowDown");
  const option = page.getByRole("option", { name: "Engineering", exact: true });
  await option.waitFor();
  assert.ok(await option.evaluate((element) => element.getRootNode() instanceof ShadowRoot));
  await option.click();
  await page
    .getByRole("combobox", { name: "Role", exact: true })
    .filter({ hasText: "Engineering" })
    .waitFor();

  await go("/docs/components/otp-input");
  const otp = page.getByRole("textbox", { name: "Verification code, 6 digits" });
  const otpSlots = page.locator('[data-slot="otp-input-slot"]');
  const otpCaret = page.locator('[data-slot="otp-input-caret"][data-show]');
  await otp.focus();
  await otpCaret.waitFor();
  assert.equal(await otp.evaluate((el) => getComputedStyle(el).caretColor), "rgba(0, 0, 0, 0)");
  const centerX = (locator) =>
    locator.evaluate((el) => {
      const bounds = el.getBoundingClientRect();
      return bounds.left + bounds.width / 2;
    });
  assert.ok(Math.abs((await centerX(otpCaret)) - (await centerX(otpSlots.nth(0)))) <= 1);
  await otp.press("4");
  assert.equal(await otp.inputValue(), "4");
  assert.ok(Math.abs((await centerX(otpCaret)) - (await centerX(otpSlots.nth(1)))) <= 1);

  await go("/docs/components/model-usage");
  const usage = page.locator('[data-slot="model-usage"]');
  await usage.waitFor();
  assert.equal(await usage.locator('[data-slot="model-usage-title"]').count(), 0);
  assert.equal(await usage.getAttribute("aria-label"), "Model usage");
  await page.evaluate(() => document.fonts.ready);
  const usagePositions = () =>
    usage.evaluate((card) => {
      const bounds = card.getBoundingClientRect();
      return ["total", "change", "tabs", "chart"].map((part) => {
        const box = card.querySelector(`[data-slot="model-usage-${part}"]`).getBoundingClientRect();
        return [box.x - bounds.x, box.y - bounds.y];
      });
    });
  for (const width of ["540px", "350px"]) {
    await usage.evaluate((card, value) => (card.style.maxWidth = value), width);
    await usage.getByRole("button", { name: "Tokens", exact: true }).click();
    const positions = await usagePositions();
    for (const name of ["Cost", "Requests"]) {
      await usage.getByRole("button", { name, exact: true }).click();
      assert.deepEqual(await usagePositions(), positions, `${name} moved the ${width} layout`);
    }
  }

  await go("/docs/components/agent");
  const agentGallery = page.getByRole("list", { name: "Agents components" });
  const agentBoardCard = agentGallery.getByRole("listitem").filter({
    has: page.getByRole("link", { name: "Agent Board", exact: true }),
  });
  await agentBoardCard.locator('[data-shadow-preview] [data-slot="agent-board"]').waitFor();
  const categoryFilter = page.getByRole("textbox", { name: "Filter components" });
  await categoryFilter.fill("no such component");
  await page.getByText("No components match your filter.").waitFor();
  await categoryFilter.fill("agent board");
  assert.equal(await agentGallery.getByRole("listitem").count(), 1);
  await agentGallery.getByRole("link", { name: "Agent Board", exact: true }).click();
  await page.waitForURL(new URL("/docs/components/agent/agent-board", base).href);
  const agentBoard = page.getByRole("region", { name: "Agent Board", exact: true });
  const agentBoardConnections = agentBoard.locator('[data-slot="agent-board-connection"]');
  await agentBoardConnections.nth(8).waitFor({ state: "attached" });
  assert.equal(await agentBoardConnections.count(), 9);
  const atlasFilter = agentBoard.getByRole("button", { name: "Atlas Working" });
  const [agent, project, output] = await Promise.all(
    [
      atlasFilter,
      agentBoard.locator('[data-slot="agent-board-project"]').first(),
      agentBoard.locator('[data-slot="agent-board-output"]').first(),
    ].map((node) => node.boundingBox()),
  );
  assert.ok(agent && project && output);
  assert.ok(agent.y + agent.height < project.y && project.y + project.height < output.y);
  await atlasFilter.press("Enter");
  await agentBoardConnections.nth(2).waitFor({ state: "detached" });
  assert.equal(await agentBoardConnections.count(), 2);

  await go("/docs/components/usage-meter");
  const meter = page.locator('[data-slot="usage-meter"]');
  const usagePeriod = meter.getByRole("radio", { name: "This month", exact: true });
  await usagePeriod.waitFor();
  for (const width of ["440px", "280px"]) {
    await meter.evaluate((card, value) => (card.style.maxWidth = value), width);
    const croppedLabels = await meter
      .locator('[data-slot="usage-meter-sub"], [data-slot="usage-meter-option"]')
      .evaluateAll((labels) =>
        labels
          .filter(
            (label) =>
              label.scrollWidth > label.clientWidth + 1 ||
              label.scrollHeight > label.clientHeight + 1,
          )
          .map((label) => label.textContent),
      );
    assert.deepEqual(croppedLabels, [], `Usage Meter text is clipped at ${width}`);
  }
  await usagePeriod.press("ArrowRight");
  assert.equal(
    await meter.getByRole("radio", { name: "Last month" }).getAttribute("aria-checked"),
    "true",
  );

  const mobilePreview = page.getByRole("button", { name: "Mobile width (390px)" });
  const assertUnclipped = async (locator) => {
    await locator.first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    const clipped = await locator.evaluateAll((elements) =>
      elements.flatMap((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const bounds = element.getBoundingClientRect();
        const overflows = [...range.getClientRects()].some(
          (line) =>
            line.left < bounds.left - 1 ||
            line.right > bounds.right + 1 ||
            line.bottom > bounds.bottom + 1,
        );
        return overflows ? [element.textContent.trim()] : [];
      }),
    );
    assert.deepEqual(clipped, []);
  };

  await go("/docs/components/compact-breakdown");
  await mobilePreview.click();
  const breakdown = page.locator('[data-slot="compact-breakdown"]');
  await assertUnclipped(
    breakdown.locator(
      '[data-slot="compact-breakdown-title"], [data-slot="compact-breakdown-option"]',
    ),
  );
  const firstPeriod = breakdown.getByRole("radio", { name: "Last 7 days" });
  await firstPeriod.press("ArrowRight");
  const secondPeriod = breakdown.getByRole("radio", { name: "Last 30 days" });
  assert.equal(await secondPeriod.getAttribute("aria-checked"), "true");

  await go("/docs/components/approval-card");
  await mobilePreview.click();
  await assertUnclipped(
    page.locator('[data-slot="approval-card-title"], [data-slot="approval-card-description"]'),
  );
  const componentViewport = page.viewportSize();
  await page.setViewportSize({ width: 390, height: 844 });
  await assertUnclipped(breadcrumb.locator(":scope > *"));
  await page.setViewportSize(componentViewport);

  await go("/docs/components/tree-view");
  await page.getByRole("treeitem", { name: /system\.md/ }).press("ArrowDown");
  await page.waitForFunction(() => {
    const host = document.querySelector("[data-shadow-preview]");
    return host?.shadowRoot?.activeElement?.getAttribute("data-id") === "prompts/citations.md";
  });

  await go("/docs/illustrations/composer-agent-mode");
  await page.waitForFunction(() => {
    const host = document.querySelector("[data-shadow-preview]");
    const root = host?.shadowRoot;
    if (!root || root.adoptedStyleSheets.length < 2) return false;
    const node = root.querySelector(".ui-agmd");
    return Boolean(node && getComputedStyle(node).getPropertyValue("--ui-agmd-base").trim());
  });

  await go("/docs/components/tag-input");
  const input = page.getByRole("textbox", { name: "Invite reviewers" });
  const addedTag = page.getByText("reviewer@example.com", { exact: true });
  await input.fill("reviewer@example.com");
  await input.press("Enter");
  await addedTag.waitFor();
  await tab("Code").click();
  await addedTag.waitFor({ state: "hidden" });
  await tab("Preview").click();
  await addedTag.waitFor();
  await reset.click();
  await addedTag.waitFor({ state: "detached" });
  await input.waitFor();

  await go("/docs/screens/action-history");
  await page.waitForLoadState("networkidle");
  assert.equal(
    await page.locator('link[rel="canonical"]').getAttribute("href"),
    "/docs/screens/action-history",
  );
  assert.equal(
    await page.getByRole("link", { name: "Open preview" }).getAttribute("href"),
    "/preview/screens/action-history?shell=inset",
  );
  const frame = page.frameLocator("iframe[data-screen-preview]");
  const filtered = frame.getByRole("tab", { name: /On its own/ });
  await filtered.click();
  assert.equal(await filtered.getAttribute("aria-selected"), "true");
  await tab("Code").click();
  await page.locator("iframe[data-screen-preview]").waitFor({ state: "hidden" });
  assert.equal(await page.locator("iframe[data-screen-preview]").count(), 1);
  await tab("Preview").click();
  assert.equal(await filtered.getAttribute("aria-selected"), "true");

  const fileTabs = page.getByRole("tablist", { name: "Source files" });
  const fileTab = (name) => fileTabs.getByRole("tab", { name, exact: true });
  const source = page.locator('[data-slot="code-block"]');
  const copySource = source.getByRole("button", { name: "Copy code" });
  async function copyCurrentSource() {
    await copySource.click();
    await source.getByRole("button", { name: "Copied", exact: true }).waitFor();
    return page.evaluate(() => navigator.clipboard.readText());
  }

  let appShellSource;
  for (const [slug, component] of [
    ["workspace-shell", "WorkspaceShellScreen"],
    ["workspace-shell-flat", "WorkspaceShellFlatScreen"],
  ]) {
    const filename = `${slug}.tsx`;
    const exportName = new RegExp(`export function ${component}\\(`);
    await go(`/docs/screens/${slug}`);
    await tab("Code").click();
    await fileTabs.waitFor();
    assert.deepEqual(await fileTabs.getByRole("tab").allTextContents(), ["Example", filename]);
    assert.equal(await fileTab("Example").getAttribute("aria-selected"), "true");
    await page.getByText(`examples/${filename}`, { exact: true }).waitFor();
    await fileTab("Example").press("ArrowRight");
    await fileTab(filename).press("Enter");
    await source.getByText(filename, { exact: true }).waitFor();
    assert.match(await source.locator("pre").textContent(), exportName);

    const shellSource = await copyCurrentSource();
    if (slug === "workspace-shell") appShellSource = shellSource;
    assert.match(shellSource, exportName);
    assert.match(shellSource, /export default function Example/);
    assert.match(shellSource, /function WorkspaceSearch/);
    assert.match(shellSource, /function WorkAreaPanel/);
    assert.match(shellSource, /const appShellStyles =/);
    assert.equal(shellSource.match(/from "@voidmix\/ui\/icons"/g)?.length, 1);
    assert.doesNotMatch(shellSource, /from "@voidmix\/ui\/icons\//);
    assert.doesNotMatch(shellSource, /from "@(?:hugeicons|animate-ui)\//);
    assert.doesNotMatch(shellSource, /(?:from|import)\s+["']\./);
    await tab("Preview").click();
    await fileTabs.waitFor({ state: "hidden" });
    await tab("Code").click();
    assert.equal(await fileTab(filename).getAttribute("aria-selected"), "true");
  }

  for (const [slug, component] of [
    ["file-library", "FileLibraryScreen"],
    ["folder-contents", "FolderContentsScreen"],
  ]) {
    const filename = `${slug}.tsx`;
    await go(`/docs/screens/${slug}`);
    await tab("Code").click();
    await fileTabs.waitFor();
    assert.deepEqual(await fileTabs.getByRole("tab").allTextContents(), [
      "Example",
      filename,
      "workspace-shell.tsx",
    ]);
    const example = page.getByRole("tabpanel", { name: "Example", exact: true });
    await example.getByText(`examples/${slug}-workspace.tsx`, { exact: true }).waitFor();
    const exampleCode = await example.locator("pre").textContent();
    assert.match(exampleCode, /import \{ FileLibraryScreen.*from "\.\/file-library"/);
    assert.match(exampleCode, /import \{ FolderContentsScreen \} from "\.\/folder-contents"/);
    assert.match(exampleCode, /onNavigate=/);

    await fileTab(filename).click();
    await source.getByText(filename, { exact: true }).waitFor();
    const pageSource = await copyCurrentSource();
    assert.match(pageSource, new RegExp(`export function ${component}\\(`));
    assert.match(pageSource, new RegExp(`<style href="voidmix-${slug}"`));
    assert.deepEqual(
      Array.from(pageSource.matchAll(/(?:from|import)\s+["'](\.[^"']+)["']/g), ([, path]) => path),
      ["./workspace-shell"],
    );
    assert.equal(pageSource.match(/from "@voidmix\/ui\/icons"/g)?.length, 1);
    assert.doesNotMatch(
      pageSource,
      /from "@(?:hugeicons|animate-ui)\/|from "@voidmix\/ui\/icons\//,
    );

    await fileTab("workspace-shell.tsx").click();
    await source.getByText("workspace-shell.tsx", { exact: true }).waitFor();
    assert.equal(await copyCurrentSource(), appShellSource);
  }

  await go("/docs/screens/action-history");
  await tab("Code").click();
  const activityFiles = [
    "Example",
    "action-history.tsx",
    "workspace-shell.tsx",
    "integration-logos.tsx",
    "refund-review.ts",
    "screen-utils.ts",
  ];
  await fileTab("workspace-shell.tsx").click();
  assert.deepEqual(
    await fileTabs
      .getByRole("tab")
      .allTextContents()
      .then((names) => names.sort()),
    activityFiles.sort(),
  );
  await source.getByText("workspace-shell.tsx", { exact: true }).waitFor();
  assert.equal(await copyCurrentSource(), appShellSource);

  await page.locator('a[download][href="/downloads/screens/action-history.zip"]').waitFor();
  const registryResponse = await fetch(new URL("/r/screens/action-history.json", base));
  assert.equal(registryResponse.status, 200);
  const registryItem = await registryResponse.json();
  assert.equal(registryItem.name, "action-history");
  assert.ok(registryItem.dependencies.includes("@voidmix/ui"));
  assert.equal(registryItem.files.length, 5);
  assert.ok(registryItem.files.every((f) => !f.path.endsWith(".css")));

  await page.getByRole("button", { name: "Copy all (5)" }).click();
  await page.getByRole("button", { name: "Copied all" }).waitFor();
  const copiedBundle = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(copiedBundle.includes("## screens/action-history.tsx"));
  assert.ok(copiedBundle.includes("## screens/workspace-shell.tsx"));
  assert.ok(copiedBundle.includes("## screens/internal/screen-utils.ts"));

  await go("/docs/screens/search-prompt-research");
  await tab("Code").click();
  await fileTab("search-prompt-research.tsx").click();
  assert.deepEqual(await fileTabs.getByRole("tab").allTextContents(), [
    "Example",
    "search-prompt-research.tsx",
    "workspace-shell.tsx",
  ]);
  await source.getByText("search-prompt-research.tsx", { exact: true }).waitFor();
  const promptSource = await copyCurrentSource();
  assert.match(promptSource, /function AnalysisResults/);
  assert.match(promptSource, /const samplePrompts/);
  assert.match(promptSource, /<style href="voidmix-search-prompt-research"/);

  await go("/docs/screens/assistant-setup-domains");
  await tab("Code").click();
  await fileTab("onboarding.tsx").click();
  assert.deepEqual(await fileTabs.getByRole("tab").allTextContents(), [
    "Example",
    "assistant-setup-domains.tsx",
    "onboarding.tsx",
    "screen-utils.ts",
  ]);
  await source.getByText("internal/onboarding.tsx", { exact: true }).waitFor();
  const onboardingSource = await copyCurrentSource();
  assert.match(onboardingSource, /export function Preview/);
  assert.match(onboardingSource, /<style href="voidmix-onboarding-frame"/);

  await go("/docs/theming");
  const builder = page.getByRole("region", { name: "Custom theme builder" });
  const swatches = builder.getByRole("group", { name: "Inspect theme color" });
  const selectedColor = builder.getByRole("textbox", { name: "Selected color" });
  const copyColor = builder.getByRole("button", { name: "Copy HEX" });
  await builder.getByRole("button", { name: "Cobalt", exact: true }).click();
  await builder.getByText("Cobalt Console", { exact: true }).waitFor();
  assert.equal(await selectedColor.inputValue(), "#1d4ed8");
  const measure = (control) =>
    control.evaluate((el) => [
      el.getBoundingClientRect().height,
      getComputedStyle(el).borderRadius,
    ]);
  const previewField = builder.locator('[data-slot="text-field-box"]');
  assert.deepEqual(await measure(copyColor), [36, "5px"]);
  assert.deepEqual(await measure(previewField), [36, "5px"]);
  await builder.getByRole("button", { name: "Comfortable", exact: true }).click();
  await builder.getByRole("button", { name: "None", exact: true }).click();
  assert.deepEqual(await measure(copyColor), [44, "0px"]);
  assert.deepEqual(await measure(previewField), [44, "0px"]);
  await builder
    .getByRole("group", { name: "Preview color mode" })
    .getByRole("button", { name: /dark/i })
    .click();
  assert.equal(await selectedColor.inputValue(), "#60a5fa");
  const secondary = swatches.getByRole("button", { name: "Secondary" });
  assert.equal(await secondary.getAttribute("data-variant"), "outline");
  await secondary.click();
  assert.equal(await secondary.getAttribute("aria-pressed"), "true");
  assert.equal(await secondary.getAttribute("data-variant"), "secondary");
  assert.equal(
    await secondary.evaluate((el) => getComputedStyle(el).getPropertyValue("--secondary").trim()),
    await selectedColor.inputValue(),
  );
  await copyColor.click();
  await builder.getByRole("button", { name: "Copied", exact: true }).waitFor();
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    await selectedColor.inputValue(),
  );
  await builder.getByRole("button", { name: "Copy CSS", exact: true }).click();
  await builder.getByRole("button", { name: "Copied CSS" }).waitFor();
  const themeCss = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(themeCss, /--spacing-control-md: 2.75rem;/);
  assert.ok(themeCss.includes("--secondary: " + (await selectedColor.inputValue()) + ";"));

  const originalViewport = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 820 });
  await page.waitForFunction(() => {
    const names = document.querySelectorAll(
      '[aria-label="Inspect theme color"] [data-slot="button-label"]',
    );
    return (
      names.length === 4 && Array.from(names).every((el) => el.scrollWidth <= el.clientWidth + 1)
    );
  });
  assert.ok(await builder.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  await page.setViewportSize(originalViewport);

  const html = page.locator("html");
  const palette = (doc) => doc.locator("html").getAttribute("data-palette");

  await go("/docs");
  const docsSidebar = page.locator("#nd-sidebar");
  await docsSidebar.getByRole("link", { name: "Design System", exact: true }).click();
  await page.getByRole("heading", { name: "Design System", level: 1 }).waitFor();
  const workflow = page.getByRole("region", { name: "Live workflow" });
  const sitePalette = await palette(page);
  await page.getByRole("radio", { name: "Lagoon", exact: true }).click();
  await page.getByRole("radio", { name: "Dark", exact: true }).click();
  assert.equal(await palette(page), sitePalette);
  assert.equal(
    await workflow
      .locator("[data-workflow-preview]")
      .evaluate((el) => getComputedStyle(el).backgroundColor),
    "rgb(16, 31, 33)",
  );
  await workflow.getByRole("button", { name: "View evidence" }).click();
  const evidence = workflow.getByRole("dialog", { name: "Timetable validation" });
  await evidence.waitFor();
  assert.equal(
    await evidence.evaluate((el) => getComputedStyle(el).backgroundColor),
    "rgb(24, 42, 44)",
  );
  await page.keyboard.press("Escape");
  await evidence.waitFor({ state: "hidden" });
  await workflow.getByRole("button", { name: "Approve publication" }).click();
  await workflow.getByText("Approval recorded.", { exact: false }).waitFor();
  await workflow.getByRole("button", { name: "Reset review" }).click();
  await workflow.getByRole("button", { name: "Request changes" }).click();
  await workflow.getByText("Returned to the agent.", { exact: false }).waitFor();

  await docsSidebar.getByRole("link", { name: "Token reference", exact: true }).click();
  await page.getByRole("heading", { name: "Token reference", level: 1 }).waitFor();
  const tokens = page.getByRole("region", { name: "Token reference" });
  await tokens.locator('ul[data-palette="lagoon"][data-theme="dark"]').waitFor();
  await tokens.getByRole("radio", { name: "Type & size" }).click();
  await tokens.getByRole("button", { name: "Copy --spacing-control-sm", exact: true }).click();
  await tokens.getByRole("status").filter({ hasText: "Copied --spacing-control-sm" }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "--spacing-control-sm");

  await page.getByRole("radio", { name: "Iris", exact: true }).click();
  await docsSidebar.getByRole("link", { name: "Narrow layouts", exact: true }).click();
  await page.getByRole("heading", { name: "Narrow layouts", level: 1 }).waitFor();
  const layouts = page.getByRole("region", { name: "Narrow layouts" });
  await layouts.locator('[data-shadow-preview] [data-palette="iris"][data-theme="dark"]').waitFor();
  assert.equal(await palette(page), sitePalette);
  await layouts.getByRole("radio", { name: "Periods", exact: true }).click();
  const periods = layouts.getByRole("radiogroup", { name: "Period", exact: true });
  await periods.getByRole("radio", { name: "Last 7 days" }).press("ArrowRight");
  assert.equal(
    await periods.getByRole("radio", { name: "Last 30 days" }).getAttribute("aria-checked"),
    "true",
  );
  await layouts.getByRole("radio", { name: "Tables", exact: true }).click();
  const schedule = layouts.getByRole("grid", { name: "Weekend departure checks" });
  await schedule.waitFor();
  assert.ok(await schedule.evaluate((el) => el.scrollWidth > el.clientWidth));
  assert.equal(
    await layouts.locator("[data-layout-example]").evaluate((el) => el.clientWidth),
    320,
  );
  await layouts.getByRole("radio", { name: "390 px" }).click();
  assert.equal(
    await layouts.locator("[data-layout-example]").evaluate((el) => el.clientWidth),
    390,
  );

  const desktopViewport = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 800 });
  const clippedGroups = await page
    .locator('[data-slot="segmented-control"]')
    .evaluateAll((groups) =>
      groups
        .filter((group) => group.scrollWidth > group.clientWidth + 1)
        .map((group) => group.querySelector('[role="radiogroup"]')?.getAttribute("aria-label")),
    );
  assert.deepEqual(clippedGroups, []);
  await page.setViewportSize(desktopViewport);

  await go("/docs/theming");
  const preview = page.getByRole("region", { name: "Theme preview" });
  const choice = (name) => preview.getByRole("button", { name, exact: true });
  const actualBackground = () =>
    preview.locator("[data-theme-sample]").evaluate((el) => getComputedStyle(el).backgroundColor);
  await choice("Lagoon").click();
  await page.waitForFunction(() => document.documentElement.dataset.palette === "lagoon");
  await preview.getByRole("button", { name: "Light", exact: true }).click();
  await page.waitForFunction(() => document.documentElement.classList.contains("light"));
  assert.equal(await actualBackground(), "rgb(237, 247, 245)");
  assert.equal(await choice("Lagoon").getAttribute("aria-pressed"), "true");

  await preview.getByRole("button", { name: "Dark", exact: true }).click();
  await page.waitForFunction(() => document.documentElement.classList.contains("dark"));
  assert.equal(await actualBackground(), "rgb(16, 31, 33)");
  assert.equal(await palette(page), "lagoon");

  const siblingTab = await context.newPage();
  await siblingTab.goto(new URL("/docs/components/button", base).href);
  const shadowScope = siblingTab.locator("[data-shadow-preview] [data-theme]");
  await shadowScope.waitFor();
  await choice("Iris").click();
  await siblingTab.locator('html[data-palette="iris"]').waitFor();
  await siblingTab.locator('[data-shadow-preview] [data-palette="iris"]').waitFor();
  assert.equal(
    await shadowScope.evaluate((el) => {
      const sample = document.createElement("div");
      sample.style.backgroundColor = "var(--background)";
      el.append(sample);
      const color = getComputedStyle(sample).backgroundColor;
      sample.remove();
      return color;
    }),
    "rgb(32, 24, 40)",
  );
  await siblingTab.close();

  await page.reload();
  assert.equal(await palette(page), "iris");
  assert.ok((await html.getAttribute("class")).split(" ").includes("dark"));
  await preview.getByRole("button", { name: "Iris", pressed: true }).waitFor();
  assert.equal(await actualBackground(), "rgb(32, 24, 40)");
  await preview.getByRole("button", { name: "View checks" }).click();
  const checks = page.getByRole("dialog", { name: "Release checks" });
  await checks.waitFor();
  assert.equal(
    await checks.evaluate((el) => getComputedStyle(el).backgroundColor),
    "rgb(42, 33, 53)",
  );
  await page.keyboard.press("Escape");
  await checks.waitFor({ state: "hidden" });

  await page.emulateMedia({ colorScheme: "light" });
  await preview.getByRole("button", { name: "System", exact: true }).click();
  await page.waitForFunction(() => document.documentElement.classList.contains("light"));
  assert.equal(await actualBackground(), "rgb(244, 240, 250)");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForFunction(() => document.documentElement.classList.contains("dark"));
  assert.equal(await actualBackground(), "rgb(32, 24, 40)");

  const beforeHydration = await context.newPage();
  await beforeHydration.route("**/*", (route) =>
    route.request().resourceType() === "script" ? route.abort() : route.continue(),
  );
  await beforeHydration.goto(new URL("/docs/theming", base).href);
  assert.equal(await palette(beforeHydration), "iris");
  await beforeHydration.close();

  await go("/docs/screens/action-history");
  await frame.locator('html[data-palette="iris"]').waitFor();

  await go("/preview/blocks/hero-section");
  await page.getByRole("button", { name: "Next palette" }).click();
  await page.getByText("Harbor · Light").waitFor();
  await page.getByRole("button", { name: "Switch to dark" }).click();
  await page.getByText("Harbor · Dark").waitFor();
  await page.getByRole("heading", { name: "CSS variables" }).waitFor();
  await go("/docs/workspace");
  await page.getByRole("heading", { name: "Workspace starter", exact: true }).first().waitFor();
  await page.waitForLoadState("networkidle");
  const [starter] = await Promise.all([
    page.waitForEvent("download", { timeout: 60000 }),
    page
      .getByRole("link", { name: "download the source ZIP", exact: true })
      .click({ timeout: 60000 }),
  ]);
  assert.equal(starter.suggestedFilename(), "workspace.zip");
  assert.equal(await starter.failure(), null);
  await page.getByRole("link", { name: "Open the workspace", exact: true }).click();
  await page
    .getByRole("heading", { name: "Workspace settings", exact: true })
    .waitFor({ timeout: 30000 });
  await go("/create");
  await page.waitForLoadState("networkidle");
  await page
    .getByRole("group", { name: "Canvas view" })
    .getByRole("button", { name: "Workspace", exact: true })
    .click();
  const app = page.frameLocator('iframe[title="Workspace preview"]');
  await app
    .getByRole("heading", { name: "Workspace settings", exact: true })
    .waitFor({ timeout: 30000 });
  await app.locator("html[data-theme=light]").waitFor();
  const light = await app.locator("html").evaluate((e) => e.style.getPropertyValue("--background"));
  assert.ok(light);
  await page.getByRole("button", { name: "Switch preview to dark mode" }).click();
  await app.locator("html[data-theme=dark]").waitFor();
  assert.notEqual(
    await app.locator("html").evaluate((e) => e.style.getPropertyValue("--background")),
    light,
  );
  await page.getByRole("tab", { name: "Other", exact: true }).click();
  await page.getByText("Component corners", { exact: true }).click();
  await page.locator("#studio-buttonRadius").press("End");
  await app.locator('html[style*="--radius-button: 2rem"]').waitFor();
  await page.getByRole("tab", { name: "Figma tokens" }).click();
  const href = await page.getByRole("link", { name: "Download dark JSON" }).getAttribute("href");
  const exported = JSON.parse(decodeURIComponent(href.split(",")[1]));
  assert.deepEqual(exported["radius-button"].$value, { value: 32, unit: "px" });
  await page.getByRole("button", { name: "Use theme defaults" }).click();
  await app.locator('html:not([style*="--radius-button:"])').waitFor();
  assert.deepEqual(invalidCoordinates, []);
  console.log(
    "Checked catalog navigation, search, previews, screen source files, and palette persistence.",
  );
} finally {
  await browser?.close();
  await server?.close();
}
