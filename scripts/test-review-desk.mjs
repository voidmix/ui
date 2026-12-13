import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { promisify } from "node:util";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { chromium, webkit } from "playwright";
const cwd = mkdtempSync(join(tmpdir(), "travel-desk-"));
const source = resolve(process.argv[2] ?? "apps/docs/.output/public/downloads");
const registry = JSON.parse(readFileSync(join(source, "registry.json")));
const server = createServer((_, res) => res.end(JSON.stringify(registry)));
let app, browser, mobileBrowser;
try {
  cpSync("examples/review-desk", cwd, {
    recursive: true,
    filter: (p) => !p.includes("node_modules"),
  });
  cpSync(join(source, "voidmix.ts"), join(cwd, "voidmix.ts"));
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = "http://127.0.0.1:" + server.address().port + "/registry.json";
  const run = (...args) => promisify(execFile)("bun", args, { cwd });
  const cli = (...args) => run("voidmix.ts", ...args, "--registry", url);
  await cli("init", "--write");
  await cli("add", "solution/approvals", "--write");
  const file = join(cwd, "src/features/approvals.tsx");
  const old = readFileSync(file, "utf8");
  const custom = old.replace("Decision reason", "Travel justification");
  assert.notEqual(old, custom);
  writeFileSync(file, custom);
  const entry = registry.solutions["solution/approvals"];
  function replace(path, content) {
    const digest = createHash("sha256").update(content).digest("hex");
    entry[path] = digest;
    registry.blobs[digest] = content;
  }
  replace("features/approvals.tsx", "// Example upstream revision\n" + old);
  const meta = JSON.parse(registry.blobs[entry["source.json"]]);
  meta.digests["features/approvals.tsx"] = entry["features/approvals.tsx"];
  replace("source.json", JSON.stringify(meta));
  await cli("update", "--merge", "--write");
  assert.equal(readFileSync(file, "utf8"), "// Example upstream revision\n" + custom);
  const pkg = JSON.parse(readFileSync(join(cwd, "package.json")));
  await promisify(execFile)("unzip", ["-q", join(source, "workspace.zip"), "voidmix-ui.tgz"], {
    cwd,
  });
  pkg.dependencies["@voidmix/ui"] = "file:./voidmix-ui.tgz";
  writeFileSync(join(cwd, "package.json"), JSON.stringify(pkg));
  await run("install", "--prefer-offline", "--ignore-scripts");
  await cli("doctor");
  await run("run", "build");
  const vite = await import(
    pathToFileURL(createRequire(join(cwd, "package.json")).resolve("vite")).href
  );
  app = await vite.preview({ root: cwd, preview: { host: "127.0.0.1", port: 0 } });
  browser = await chromium.launch();
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(app.resolvedUrls.local[0]);
  await page.getByText("Lyon hotel reimbursement").click();
  const reason = page.getByLabel("Travel justification");
  await reason.fill("deny-access");
  await page.getByText("Approve", { exact: true }).click();
  await page.getByRole("alert").filter({ hasText: /403/ }).waitFor();
  assert.equal(await reason.inputValue(), "deny-access");
  await reason.fill("lost-response");
  await page.getByText("Approve", { exact: true }).click();
  await page.getByText("Decision history").waitFor();
  await page.reload();
  await page.getByText("Lyon hotel reimbursement").click();
  await page.getByText(/approve · lost-response/).waitFor();
  // Hold an actual mobile POST in flight until a separate desktop client has committed.
  // This keeps the conflict deterministic even with background polling enabled.
  mobileBrowser = await webkit.launch();
  const mobile = await mobileBrowser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  mobile.setDefaultTimeout(10000);
  const home = app.resolvedUrls.local[0];
  await mobile.goto(home);
  const ticket = { name: /Paris rail ticket/ };
  await mobile.getByRole("button", ticket).tap();
  const field = mobile.getByRole("textbox", { name: "Travel justification" });
  const reject = mobile.getByRole("button", { name: "Reject", exact: true });
  await field.waitFor();
  assert.ok(await reject.isDisabled());
  await field.tap();
  await field.fill("Check itinerary");
  await page.goto(home);
  await page.getByRole("button", ticket).click();
  await reason.fill("Flight cancelled");
  const release = Promise.withResolvers();
  const isVote = (request) =>
    request.method() === "POST" && new URL(request.url()).pathname === "/api/travel";
  await mobile.route("**/api/travel", async (route) => {
    if (isVote(route.request())) await release.promise;
    await route.continue();
  });
  const response = mobile.waitForResponse((r) => isVote(r.request()));
  try {
    await Promise.all([mobile.waitForRequest(isVote), reject.tap()]);
    await mobile.getByRole("status").filter({ hasText: "Saving" }).waitFor();
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await page.getByRole("heading", { name: "Decision history" }).waitFor();
  } finally {
    release.resolve();
  }
  assert.equal((await response).status(), 409);
  await mobile.getByRole("alert").filter({ hasText: "Conflict" }).waitFor();
  const decision = mobile.getByRole("status").filter({ hasText: "approve · Flight cancelled" });
  await decision.waitFor();
  assert.equal(await reject.count(), 0);
  await mobile.reload();
  await decision.waitFor();
  const state = await (await page.request.get(new URL("/api/travel", home).href)).json();
  assert.equal(state.revision, 2);
  assert.equal(new Set(state.receipts).size, 2);
  assert.equal(state.value.find((item) => item.id === "rail").decision, "approve");
  console.log(
    "Travel desk passed install, upgrade, denial, lost response and cross-browser approval conflict checks",
  );
} finally {
  await mobileBrowser?.close();
  await browser?.close();
  await app?.close();
  server.close();
  rmSync(cwd, { recursive: true, force: true });
}
