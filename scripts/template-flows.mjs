import assert from "node:assert/strict";

export async function verifyTemplate(id, p) {
  p.setDefaultTimeout(10000);
  const origin = new URL(p.url()).origin;
  await p.setViewportSize({ width: 1280, height: 920 });
  const open = (path) => p.goto(origin + "/#" + path);
  const field = (label) => p.getByLabel(label, { exact: true }).first();
  const button = (name) => p.getByRole("button", { name, exact: true }).first();
  const click = (name) => button(name).click();
  const see = (text) =>
    p
      .getByText(text, { exact: typeof text === "string" })
      .first()
      .waitFor();
  const upload = async () =>
    p
      .locator("input[type=file]")
      .first()
      .setInputFiles({ name: "sample.txt", mimeType: "text/plain", buffer: Buffer.from("Test") });
  if (id === "agent") return;
  if (id === "marketing") {
    await click("Chinese");
    await see("为你的应用挑选一组配色");
    await p.getByText("如何使用下载的文件？").click();
    await see(/导入 CSS 文件/);
    await click("下一组配色");
    await see(/Harbor · 浅色/);
    await click("团队版 · $12");
    await field("联系邮箱").fill("dev@fail.test");
    await click("申请试用");
    await see(/提交失败/);
    await field("联系邮箱").fill("dev@example.org");
    await click("申请试用");
    await see(/已记录试用申请/);
    await click("English");
    await see(/Demo request complete/);
  }
  if (id === "developer") {
    await click("API keys");
    await field("Key name").fill("Integration");
    await click("Create key");
    await click("Hide");
    await click("Revoke");
    await p.getByRole("alertdialog").getByRole("button", { name: "Revoke", exact: true }).click();
    await see("No active keys");
    await click("Webhooks");
    await field("Webhook URL").fill("https://example.org/events");
    await click("Simulate failure");
    await click("Replay");
    await see(/200 · https/);
    await see("2 delivery attempts");
  }
  if (id === "projects") {
    await click("New task");
    await field("Task name").fill("Ship updates");
    await click("Next");
    await click("Save");
    await see("Ship updates");
    for (const name of ["List", "Table", "Calendar", "Board"]) {
      const tab = p.getByRole("tab", { name, exact: true });
      if (!(await tab.count())) continue;
      await tab.click();
      await see("Ship updates");
    }
    await open("projects/task/1");
    const other = await p.context().newPage();
    try {
      await other.goto(p.url());
      const draft = other.locator("textarea");
      await draft.fill("Local reply");
      await field("Owner").fill("Ari");
      await click("Assign");
      await p.waitForFunction(() =>
        localStorage.getItem("orbit.projects.Studio.tasks")?.includes("Ari"),
      );
      await other.getByRole("button", { name: "Post comment" }).click();
      await other.getByText(/Your draft is still here/).waitFor({ timeout: 8000 });
      assert.equal(await draft.inputValue(), "Local reply");
    } finally {
      await other.close();
    }
    await click("Attach file");
    await click("Upload your first file");
    await upload();
    await p.locator('progress[value="100"]').waitFor();
    await p.getByRole("main").getByRole("button", { name: "Files", exact: true }).click();
    await click("sample.txt");
    await click("Attach");
    await button("Detach").waitFor();
    await click("Timeline");
    await p.locator('input[type="date"]').first().fill("2027-04-07");
    await p.waitForFunction(() =>
      localStorage.getItem("orbit.projects.Studio.tasks")?.includes("2027-04-07"),
    );
    await p.reload();
    assert.equal(await p.locator('input[type="date"]').first().inputValue(), "2027-04-07");
  }
  if (id === "chat") {
    await click("Project tasks");
    await field("Task").fill("Check invoice");
    await click("Conversation settings");
    await click("Project name Personal");
    const project = p.getByRole("textbox", { name: "Project name", exact: true });
    await project.fill("Accounts");
    await project.press("Enter");
    await button("Project name Accounts").waitFor();
    await click("Back to conversation");
    await click("File library");
    await click("Upload your first file");
    await upload();
    await p.locator('progress[value="100"]').waitFor();
    await p.getByRole("main").getByRole("button", { name: "Files", exact: true }).click();
    await click("sample.txt");
    await click("Attach");
    const composer = p.locator("textarea").first();
    await composer.fill("Review");
    await composer.press("Control+Enter");
    await click("Stop");
    await click("Retry");
    await button("Open artifact").waitFor();
    await click("Open artifact");
    await see("Orbit · Review · sample.txt");
    const download = p.waitForEvent("download");
    await click("Download source file");
    assert.equal((await download).suggestedFilename(), "sample.txt");
    await click("Code");
    await see("No code block found. Showing plain text.");
    await click("Plain text");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.reload();
    await see(/Original file unavailable/);
    await click("Go to source");
    await see(/Project context loaded/);
    assert.equal(await p.getByText(/Project context loaded/).count(), 1);
    await click("Project tasks");
    assert.equal(await field("Task").inputValue(), "Check invoice");
  }
  if (id === "agent-console") {
    await click("Failures");
    await click("Mark for review");
    await field("Owner").fill("Ana");
    await click("Assign");
    await see(/assign · run-42/);
    await click("run-42");
    await click("Review approval");
    await field("Decision reason").fill("Inspected failure");
    await click("Approve");
    await see("Decision history");
    await open("agent-ops/runs/run-42");
    await click("Retry run");
    await see("Trace · run-42-retry");
    await click("Evals");
    await see(/run-42 · 93 → 0 Regression/);
    await click("Costs");
    await see("Usage · $2.92");
    await field("Project").click();
    await p.getByRole("option", { name: "Finance", exact: true }).click();
    await click("View billing usage");
    await see("Cost snapshot · Finance / All · 30 days · 3 runs · $1.74");
    await click("View invoices");
    await see("No invoices");
    await p.reload();
    await see("Cost snapshot · Finance / All · 30 days · 3 runs · $1.74");
    await open("agent-ops/overview");
    await click("Flags");
    await field("Rollout (%)").fill("45");
    await click("Apply");
    await see("45 of every 100 accounts");
    await click("Roll back to 10%");
    await see("10 of every 100 accounts");
  }
  if (id === "admin" || id === "saas") {
    if (id === "admin") {
      await open("data-workspace");
      await click("Hide navigation");
      await p.reload();
      await button("Show navigation").waitFor();
      assert.equal(await button("Sign in").isVisible(), false);
      await click("Show navigation");
      await click("Notifications");
      await see(/Owner access/);
      await p.getByRole("button", { name: /Find a page/ }).click();
      const search = p.getByRole("dialog").getByRole("combobox");
      await search.fill("Sign in");
      await search.press("Enter");
    }
    await click("Register");
    await field("Email").fill("alex@example.org");
    await click("Register");
    await p.getByLabel(/Demo code/).waitFor();
    await p.reload();
    await p.getByLabel(/Demo code/).fill("123456");
    await click("Verify");
    await field("Workspace name").fill("QA Studio");
    await click("Create workspace");
    if (id === "admin") {
      await button("Save view").waitFor();
      await open("members");
    }
    await button("Invite").waitFor();
    await see(/QA Studio/);
    await field("Invite by email").fill("mina@example.org");
    await click("Invite");
    await click("Accept invitation");
    await see("mina@example.org · Viewer");
    await click("Editor");
    await see("mina@example.org · Editor");
    await click("Audit trail");
    await see("mina@example.org → Editor");
    if (id === "admin") {
      await open("data-workspace");
      await click("Save view");
      await see("View saved");
      await p
        .getByRole("checkbox", { name: /Select/ })
        .nth(1)
        .click();
      await click("Make viewer");
      await see("Members updated");
    } else {
      await open("settings/workspace");
      const workspace = p.locator("#workspace-name");
      await workspace.fill("Orbit Labs");
      p.once("dialog", (d) => d.dismiss());
      await click("Billing");
      assert.equal(await workspace.inputValue(), "Orbit Labs");
      await click("Save changes");
      await see(/Orbit Labs/);
      await click("Notifications");
      await open("billing");
      await p.getByLabel("Simulate decline").check();
      await click("Switch to Team");
      await see(/Payment declined/);
      await p.getByLabel("Simulate decline").uncheck();
      await click("Switch to Team");
      await click("View invoices");
      await see(/#1 · Team/);
    }
    await click("Switch workspace");
    await button("Invite").waitFor();
    await see(/Research/);
    assert.equal(await p.getByText("mina@example.org · Editor").count(), 0);
  }
}
