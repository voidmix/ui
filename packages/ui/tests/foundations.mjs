import assert from "node:assert/strict";

export async function testFoundations(page, url, axePath) {
  await page.goto(url + "?foundations");
  const button = (name) => page.getByRole("button", { name, exact: true });
  const frames = () =>
    page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  const focused = (locator) => locator.evaluate((el) => el.matches(":focus"));
  const dialog = page.getByRole("dialog");
  await button("Edit member").click();
  await dialog.waitFor();
  const field = dialog.getByRole("textbox");
  const role = dialog.getByRole("combobox");
  const descriptions = (control) =>
    control.evaluate((el) =>
      el
        .getAttribute("aria-describedby")
        ?.split(" ")
        .map((id) => document.getElementById(id)?.textContent),
    );
  assert.ok(await field.evaluate((el) => el.required));
  assert.equal(await dialog.getByRole("textbox", { name: "Full name" }).count(), 1);
  assert.equal(await dialog.getByRole("combobox", { name: "Team role" }).count(), 1);
  assert.equal(await role.getAttribute("aria-required"), "true");
  assert.notEqual(await role.getAttribute("aria-invalid"), "true");
  await button("Apply").click();
  assert.ok(await focused(field));
  assert.equal(await field.getAttribute("aria-invalid"), "true");
  assert.equal(await role.getAttribute("aria-invalid"), "true");
  assert.deepEqual(await descriptions(role), [
    "Members only",
    "Choose a role",
    "Visible to members",
  ]);
  assert.equal(
    (await dialog.locator('[data-slot="text-field-box"]').boundingBox()).height,
    (await role.boundingBox()).height,
  );
  await field.fill("Li");
  await field.dispatchEvent("keydown", { key: "Escape", isComposing: true });
  assert.equal(await field.inputValue(), "Li");
  await field.press("Escape");
  assert.equal(await field.inputValue(), "");
  assert.ok(await dialog.isVisible());
  await field.fill("Li");
  assert.equal(await dialog.locator("form").evaluate((form) => form.checkValidity()), false);
  await button("Apply").click();
  assert.ok(await focused(role));
  await role.click();
  await page.getByTestId("workspace").getByRole("option", { name: "Editor" }).click();
  await page.getByRole("listbox").waitFor({ state: "hidden" });
  assert.notEqual(await role.getAttribute("aria-invalid"), "true");
  assert.deepEqual(await descriptions(role), ["Members only", "Visible to members"]);
  assert.equal(await dialog.locator("form").evaluate((form) => form.checkValidity()), true);
  await button("Apply").click();
  await dialog
    .locator("output")
    .getByText('{"name":"Li","role":"editor","intent":"apply"}', { exact: true })
    .waitFor();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.ok(await focused(button("Edit member")));

  await button("Review").click();
  await button("Confirm").click();
  await button("Close externally").click();
  await page.getByRole("alertdialog").waitFor({ state: "hidden" });
  await button("Review").click();
  await button("Finish old save").click();
  await frames();
  assert.ok(await page.getByRole("alertdialog").isVisible());
  await button("Cancel").click();
  await page.getByRole("alertdialog").waitFor({ state: "hidden" });

  const profile = page.getByRole("form", { name: "Profile" });
  const handle = profile.getByRole("textbox", { name: "Handle", exact: true });
  const confirm = profile.getByRole("textbox", { name: "Repeat handle" });
  const save = button("Save profile");
  await handle.fill("test");
  await save.click();
  await profile.getByText("Must match").waitFor();
  assert.ok(await focused(confirm));
  await confirm.fill("test");
  await save.click();
  await profile.evaluate((form) => form.requestSubmit());
  assert.equal(await save.getAttribute("aria-busy"), "true");
  await profile.getByText("1 attempts, 0 aborted").waitFor();
  await button("Complete request").click();
  await profile.getByText("Handle already used").waitFor();
  assert.ok(await focused(handle));
  await confirm.fill("other");
  assert.equal(await handle.getAttribute("aria-invalid"), "true");
  await handle.fill("other");
  await save.click();
  await handle.fill("updated");
  await button("Complete request").click();
  await frames();
  assert.notEqual(await handle.getAttribute("aria-invalid"), "true");
  await profile.getByText("2 attempts, 1 aborted").waitFor();
  await confirm.fill("updated");
  await save.click();
  await button("Reset profile").click();
  await button("Complete request").click();
  await frames();
  assert.equal(await handle.inputValue(), "");
  assert.equal(await profile.locator('[aria-invalid="true"]').count(), 0);
  await profile.getByText("3 attempts, 2 aborted").waitFor();
  await handle.fill("fail");
  await confirm.fill("fail");
  await save.click();
  await profile.getByRole("alert").getByText("Save failed").waitFor();
  await button("Reset profile").click();
  assert.equal(await profile.getByRole("alert").count(), 0);

  const grid = page.getByRole("grid");
  await grid.focus();
  await grid.press("ArrowDown");
  await grid.press("ArrowRight");
  const active = grid.locator("[data-active][role=gridcell]");
  assert.equal(await active.textContent(), "Paris");
  assert.ok(
    await active.evaluate(
      (el) => el.id && el.closest("[role=grid]").getAttribute("aria-activedescendant") === el.id,
    ),
  );
  await grid.press("Enter");
  const editor = grid.getByRole("textbox");
  await editor.fill("上海");
  await editor.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  assert.ok(await editor.isVisible());
  await button("After table").focus();
  await frames();
  assert.ok(await focused(button("After table")));
  assert.equal(await active.textContent(), "上海");
  await grid.press("Enter");
  await editor.fill("Discard");
  await editor.press("Escape");
  assert.ok(await focused(grid));
  assert.equal(await active.textContent(), "上海");
  await grid.press("Enter");
  await editor.fill("Madrid");
  await editor.press("Shift+Tab");
  assert.ok(await focused(grid));
  assert.equal(await active.textContent(), "Jo");
  await grid.press("ArrowRight");
  assert.equal(await active.textContent(), "Madrid");
  await grid.press("Escape");
  assert.equal(await grid.getAttribute("aria-activedescendant"), null);
  await page.setViewportSize({ width: 320, height: 720 });
  await frames();
  const crumb = page.locator("[aria-current=page]").filter({ hasText: "Teammates" });
  assert.ok(
    await crumb.evaluate(
      (el) =>
        el.getBoundingClientRect().width > 40 && el.getBoundingClientRect().right <= innerWidth,
    ),
  );
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const nav = page.getByRole("navigation", { name: "Pagination" });
  await nav.getByRole("combobox").click();
  await page.getByRole("option", { name: "25", exact: true }).click();
  await nav.getByText(/1–25/).waitFor();
  await button("Next page").click();
  await nav.getByText(/26–50/).waitFor();
  await page.setViewportSize({ width: 1100, height: 840 });

  // Start with a fresh form, after all previous overlays have unmounted.
  await page.reload();
  await button("Edit member").waitFor();
  await page.addScriptTag({ path: axePath });
  async function audit(scope) {
    const violations = await scope.evaluate(async (node) =>
      (await window.axe.run(node)).violations.map((issue) => [
        issue.id,
        issue.nodes.map((node) => node.target),
      ]),
    );
    assert.deepEqual(violations, []);
  }
  await audit(page.locator("html"));
  await button("Edit member").click();
  await dialog.waitFor();
  await page.waitForFunction(
    () => getComputedStyle(document.querySelector("dialog")).opacity === "1",
  );
  await audit(dialog);
  await frames();
}
