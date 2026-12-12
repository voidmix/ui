import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export async function testAgentApi(browser, root) {
  const { startDemo } = await import(pathToFileURL(join(root, "demo-api.mjs")).href);
  const server = await startDemo(0);
  const url = server.resolvedUrls.local[0];
  const api = new URL("/api/tasks", url).href;
  const context = await browser.newContext({ reducedMotion: "reduce" });
  context.setDefaultTimeout(15000);
  const errors = [];
  context.on("page", (page) => page.on("pageerror", (error) => errors.push(error.message)));
  try {
    const page = await context.newPage();
    await page.goto(url);
    const input = page.getByPlaceholder("Request a task");
    const send = page.getByRole("button", { name: "Send message" });
    const refresh = page.getByRole("button", { name: "Refresh tasks", exact: true });
    const card = (p) => p.locator('[data-slot="approval-card"]');
    const read = async () => (await context.request.get(api)).json();

    // Commit the POST, then drop only its response. A retry must reuse the task ID.
    await input.fill("Check invoices");
    await page.route(
      api,
      async (route) => {
        await route.fetch();
        await route.abort();
      },
      { times: 1 },
    );
    await send.click();
    await page.locator('[data-slot="quick-chat"]').getByRole("alert").waitFor();
    assert.equal(await input.inputValue(), "Check invoices");
    const original = await read();
    assert.equal(original.revision, 1);
    await send.click();
    await card(page).waitFor();
    const needs = page.locator('[data-slot="agent-recap-counts"] [data-kind="needs"] b');
    assert.equal(await needs.textContent(), "1");
    assert.deepEqual(await read(), original);
    assert.equal(await input.inputValue(), "");

    // A failed read after success stays independent of the send and the current draft.
    await input.fill("Next task");
    await page.route(api, (route) => route.fulfill({ status: 503 }), { times: 1 });
    await refresh.click();
    await page.getByText(/Could not refresh tasks/).waitFor();
    assert.equal(await input.inputValue(), "Next task");
    await card(page).waitFor();

    const other = await context.newPage();
    await other.goto(url);
    await card(other).waitFor();
    // Hold an older GET while a newer decision commits.
    const held = Promise.withResolvers();
    const release = Promise.withResolvers();
    await page.route(
      api,
      async (route) => {
        const response = await route.fetch();
        held.resolve();
        await release.promise;
        await route.fulfill({ response });
      },
      { times: 1 },
    );
    await refresh.click();
    await Promise.race([
      held.promise,
      page.waitForTimeout(10000).then(() => {
        throw Error("Refresh not requested");
      }),
    ]);
    try {
      await card(page)
        .getByRole("button", { name: /^Approve/ })
        .click();
      await page.getByText("No pending approvals").waitFor();
    } finally {
      release.resolve();
    }
    await refresh.waitFor();
    assert.equal(await card(page).count(), 0);
    assert.equal(await needs.textContent(), "0");
    assert.equal(await input.inputValue(), "Next task");

    const conflict = other.waitForResponse((r) => r.url() === api && r.status() === 409);
    await card(other).getByRole("button", { name: /^Deny/ }).click();
    await conflict;
    await other.getByText(/This request changed/).waitFor();
    await other.getByText("No pending approvals").waitFor();
    const accepted = await read();
    assert.equal(accepted.revision, 2);
    assert.equal(accepted.requests[0].status, "running");
    assert.notEqual(accepted.requests[0].requestId, original.requests[0].requestId);
    const task = accepted.requests[0];
    for (const [action, code] of [
      ["approve", 409],
      ["retry", 409],
      ["unknown", 400],
    ]) {
      const response = await context.request.post(api, {
        data: { id: task.id, requestId: task.requestId, action },
      });
      assert.equal(response.status(), code);
    }
    await other.reload();
    await other.getByText("No pending approvals").waitFor();
    assert.deepEqual(await read(), accepted);
    assert.deepEqual(errors, []);
    console.log("Verified HTTP retry, stale refresh and conflicting decisions in two tabs.");
  } finally {
    await context.close();
    await server.close();
  }
}
