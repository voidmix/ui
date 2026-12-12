import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

const [baseUrl, revision] = process.argv.slice(2);
assert.ok(baseUrl, "Pass the deployed site origin");
const origin = new URL(baseUrl).origin;

function get(path) {
  return fetch(new URL(path, origin), {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8_000),
  });
}

async function checkHealth() {
  const deadline = Date.now() + 60_000;
  let lastResult;
  do {
    try {
      const response = await get("/healthz");
      const activeRevision = response.headers.get("X-Voidmix-UI-Revision");
      assert.equal(response.status, 200, "/healthz");
      assert.equal((await response.text()).trim(), "ok", "/healthz");
      if (revision) assert.equal(activeRevision, revision, "Active deployment revision");
      return;
    } catch (error) {
      lastResult = error;
      await delay(2_000);
    }
  } while (Date.now() < deadline);
  throw lastResult;
}

async function checkPage(path, title) {
  const response = await get(path);
  assert.equal(response.status, 200, path);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/, path);
  const html = await response.text();
  assert.ok(html.includes(`<title>${title}</title>`), `${path} returned an unexpected document`);

  const link = html.match(/<link\b[^>]*\brel=["']stylesheet["'][^>]*>/i)?.[0];
  const href = link?.match(/\bhref=["']([^"']+)["']/i)?.[1];
  assert.ok(href, `${path} has no server-rendered stylesheet`);
  const stylesheet = new URL(href, origin);
  assert.equal(stylesheet.origin, origin, `${path} stylesheet origin`);
  return stylesheet.href;
}

await checkHealth();
const stylesheets = await Promise.all([
  checkPage("/", "Voidmix UI · React components for apps and agents"),
  checkPage("/docs", "Overview · Voidmix UI"),
  checkPage("/docs/react", "React UI · Voidmix UI"),
  checkPage("/docs/agent", "Agent UI · Voidmix UI"),
  checkPage("/docs/screens/action-history", "Action History · Voidmix UI"),
  checkPage("/preview/screens/action-history", "Action History Preview · Screens"),
]);
await Promise.all(
  [...new Set(stylesheets)].map(async (url) => {
    const response = await get(url);
    assert.equal(response.status, 200, url);
    assert.match(response.headers.get("content-type") ?? "", /^text\/css\b/, url);
    assert.ok((await response.text()).trim(), `${url} is empty`);
  }),
);
const llms = await get("/llms.txt");
assert.equal(llms.status, 200, "/llms.txt");
assert.match(
  llms.headers.get("content-type") ?? "",
  /^text\/plain;\s*charset=utf-8\b/i,
  "/llms.txt",
);
const llmsText = await llms.text();
assert.ok(llmsText.includes("# Voidmix UI"), "/llms.txt header");
assert.ok(llmsText.includes("/llms/components/button.md"), "/llms.txt component index");

assert.ok(llmsText.includes("apps/docs/src/screens/action-history.tsx"), "/llms.txt screen source");
assert.ok(llmsText.includes("/llms/screens/action-history.md"), "/llms.txt canonical screen link");
assert.ok(!llmsText.includes("@voidmix/ui/screens/"), "/llms.txt lists a removed package path");

for (const id of [
  "react",
  "product-page",
  "agent-workflows",
  "blocks/hero-section",
  "screens/action-history",
]) {
  const url = "/downloads/" + id + ".zip";
  const archive = await get(url);
  assert.equal(archive.status, 200, url);
  assert.deepEqual([...new Uint8Array(await archive.arrayBuffer(), 0, 4)], [80, 75, 3, 4], url);
}
for (const id of ["react", "agent"]) {
  assert.ok(llmsText.includes("/llms/" + id + ".md"));
  const guide = await get("/llms/" + id + ".md");
  assert.match(await guide.text(), /downloads\/.*\.zip/);
}
assert.ok(llmsText.includes("/llms/tanstack-form.md"));
assert.ok(llmsText.includes("/llms/workspace.md"));
const workspaceZip = await get("/downloads/workspace.zip");
assert.equal(workspaceZip.status, 200);
assert.deepEqual([...new Uint8Array(await workspaceZip.arrayBuffer(), 0, 4)], [80, 75, 3, 4]);
const formGuide = await get("/llms/tanstack-form.md");
assert.equal(formGuide.status, 200);
assert.ok((await formGuide.text()).includes("@voidmix/ui/integrations/tanstack-form"));
const screenMd = await get("/llms/screens/action-history.md");
assert.equal(screenMd.status, 200, "/llms/screens/action-history.md");
assert.match(
  screenMd.headers.get("content-type") ?? "",
  /^text\/markdown;\s*charset=utf-8\b/i,
  "/llms/screens/action-history.md",
);
const screenText = await screenMd.text();
assert.ok(screenText.includes("@/screens/action-history"), "Screen example uses the docs alias");
assert.ok(
  !screenText.includes("@voidmix/ui/screens/"),
  "Screen example uses a removed package path",
);

const registryIndex = await get("/r/index.json");
assert.equal(registryIndex.status, 200, "/r/index.json");
assert.match(
  registryIndex.headers.get("content-type") ?? "",
  /^application\/json\b/,
  "/r/index.json",
);
const registryData = await registryIndex.json();
assert.ok(registryData.items.length >= 290, "/r/index.json items");

const registryTheme = await get("/r/theme.json");
assert.equal(registryTheme.status, 200, "/r/theme.json");
const themeItem = await registryTheme.json();
assert.equal(themeItem.type, "registry:style", "/r/theme.json type");
assert.ok(themeItem.cssVars?.light?.info && themeItem.cssVars?.dark?.info, "/r/theme.json cssVars");
assert.ok(themeItem.css?.["@keyframes status-pulse"], "/r/theme.json keyframes");

const [componentBySection, componentBySlug] = await Promise.all([
  get("/r/components/approval-card.json"),
  get("/r/approval-card.json"),
]);
assert.equal(componentBySection.status, 200, "/r/components/approval-card.json");
assert.equal(componentBySlug.status, 200, "/r/approval-card.json");
const [componentSectionText, componentSlugText] = await Promise.all([
  componentBySection.text(),
  componentBySlug.text(),
]);
assert.equal(
  componentSlugText,
  componentSectionText,
  "flat and sectioned component registry match",
);
const componentItem = JSON.parse(componentSlugText);
assert.ok(
  componentItem.files.some(
    (f) =>
      f.path === "voidmix/components/approval-card.tsx" &&
      f.target === "components/voidmix/components/approval-card.tsx",
  ),
  "registry component installs under components/voidmix/",
);

const formRegistry = await get("/r/form.json");
assert.equal(formRegistry.status, 200);
const formFiles = (await formRegistry.json()).files.map((file) => file.path);
for (const path of [
  "components/form.tsx",
  "components/form-field.tsx",
  "components/button.tsx",
  "internal/form-context.ts",
]) {
  assert.ok(formFiles.includes("voidmix/" + path), "form registry includes " + path);
}

const registryIllustration = await get("/r/illustrations/model-ecosystem.json");
assert.equal(registryIllustration.status, 200, "/r/illustrations/model-ecosystem.json");
const illustrationItem = await registryIllustration.json();
const modelEcosystemCss = illustrationItem.files.find(
  (f) => f.path === "voidmix/illustrations/model-ecosystem.css",
);
assert.ok(modelEcosystemCss, "registry illustration includes compiled CSS");
assert.ok(
  !modelEcosystemCss.content.includes("@variant") &&
    !modelEcosystemCss.content.includes("@reference"),
  "registry illustration CSS is standalone without Tailwind directives",
);

const registryScreen = await get("/r/screens/action-history.json");
assert.equal(registryScreen.status, 200, "/r/screens/action-history.json");
assert.match(
  registryScreen.headers.get("content-type") ?? "",
  /^application\/json\b/,
  "/r/screens/action-history.json",
);
const screenItem = await registryScreen.json();
assert.equal(screenItem.name, "action-history");
assert.ok(
  screenItem.dependencies.includes("@voidmix/ui"),
  "registry screen depends on @voidmix/ui",
);
assert.ok(
  screenItem.files.some(
    (f) => f.path === "screens/action-history.tsx" && f.content.includes("ActionHistoryScreen"),
  ),
  "registry screen includes action-history.tsx",
);
assert.ok(
  screenItem.files.every((f) => !f.path.endsWith(".css")),
  "registry screen inlines styles instead of shipping standalone CSS",
);

const buttonMd = await get("/llms/components/button.md");
assert.equal(buttonMd.status, 200, "/llms/components/button.md");
assert.match(
  buttonMd.headers.get("content-type") ?? "",
  /^text\/markdown\b/,
  "/llms/components/button.md",
);
const buttonMdText = await buttonMd.text();
assert.ok(buttonMdText.includes("# Button"), "/llms/components/button.md heading");
assert.ok(
  buttonMdText.includes("@voidmix/ui/components/button"),
  "/llms/components/button.md code",
);

console.log(`Smoke passed for ${origin}${revision ? ` at ${revision}` : ""}`);
