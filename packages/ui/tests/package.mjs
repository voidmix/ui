import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dir, "../../..");
const temp = mkdtempSync(join(tmpdir(), "voidmix-ui-consumer-"));
try {
  execFileSync("node", [join(root, "scripts/pack-ui.mjs"), temp], { stdio: "inherit" });
  const { name, version } = JSON.parse(
    readFileSync(join(root, "packages/ui/package.json"), "utf8"),
  );
  const { devDependencies } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const tarball = `${name.replace(/^@/, "").replace("/", "-")}-${version}.tgz`;
  const voiceCss = execFileSync(
    "tar",
    ["-xOzf", tarball, "package/dist/illustrations/dictation-scene.css"],
    { cwd: temp, encoding: "utf8" },
  );
  assert.match(voiceCss, /@scope/);
  assert.match(voiceCss, /prefers-color-scheme: dark/);
  assert.doesNotMatch(voiceCss, /@(?:variant|reference)\b/);
  const files = execFileSync("tar", ["-tzf", tarball], { cwd: temp, encoding: "utf8" }).split("\n");
  const manifest = JSON.parse(
    execFileSync("tar", ["-xOzf", tarball, "package/package.json"], {
      cwd: temp,
      encoding: "utf8",
    }),
  );
  for (const peer of [
    "@tanstack/react-form",
    "@tanstack/react-table",
    "@tanstack/react-virtual",
    "@tiptap/react",
    "@tiptap/starter-kit",
    "@uiw/react-codemirror",
    "@codemirror/lang-javascript",
    "react-markdown",
  ]) {
    assert.equal(manifest.peerDependenciesMeta[peer].optional, true);
    assert.equal(manifest.dependencies?.[peer], undefined);
  }

  assert.ok(Object.keys(manifest.exports).every((key) => !key.includes("screens")));
  assert.ok(
    files.every((file) => !file.includes("/screens/") && !file.endsWith("/patterns-screens.css")),
  );
  assert.ok(files.every((file) => !file.endsWith(".tsx")));
  for (const file of [
    "LICENSE",
    "dist/index.js",
    "dist/index.d.ts",
    "dist/vite.js",
    "dist/vite.d.ts",
    "dist/styles/source.css",
    "dist/styles/theme.css",
    "dist/styles/palettes.css",
    "dist/icons/index.js",
    "dist/icons/index.d.ts",
    "dist/icons/notification-01.js",
    "dist/icons/notification-01.d.ts",
    "dist/motion/auto-height.js",
    "dist/motion/highlight.js",
    "dist/motion/sliding-number.js",
    "dist/ui/motion-utils.js",
    "dist/ui/motion-utils.d.ts",
  ]) {
    assert.ok(files.includes("package/" + file), file);
  }
  assert.ok(
    files.every(
      (file) =>
        !/(?:^|\/)\.\.(?:\/|$)|\/node_modules\/|^package\/(?:content|src\/(?:docs|examples))\//.test(
          file,
        ),
    ),
  );
  writeFileSync(
    join(temp, "package.json"),
    JSON.stringify({
      private: true,
      type: "module",
      dependencies: {
        [name]: "file:./" + tarball,
        react: devDependencies.react,
        "react-dom": devDependencies["react-dom"],
        tailwindcss: devDependencies.tailwindcss,
      },
    }),
  );
  execFileSync("bun", ["install", "--prefer-offline", "--ignore-scripts"], {
    cwd: temp,
    stdio: "inherit",
  });
  writeFileSync(
    join(temp, "consumer.tsx"),
    `
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { MotionRoot, OnboardingProvider } from "@voidmix/ui";
import { useOnboardingConfig } from "@voidmix/ui/ui/onboarding-provider";
function Product() {
  return <b>{useOnboardingConfig({}).product}</b>;
}
assert.equal(renderToString(<OnboardingProvider product="Shared brand"><Product /></OnboardingProvider>), "<b>Shared brand</b>");
import { Tabs, PasswordInput } from "@voidmix/ui/controls";
import { Calendar } from "@voidmix/ui/calendar";
import { DataView } from "@voidmix/ui/data-view";
import { replay } from "@voidmix/ui/agent/workflow";
assert.equal(typeof Tabs,"function");
assert.equal(typeof DataView,"function");
assert.equal(typeof replay,"function");
assert.match(renderToString(<Calendar today={new Date(2024,1,29)}/>),/2024/);
assert.match(renderToString(<PasswordInput label="Password"/>),/password/);
assert.match(renderToString(<SecretField label="API key" value="sk-test" onChange={() => {}} />), /autoComplete="off"/i);
import { ConnectionMonitor } from "@voidmix/ui/blocks/connection-monitor";
import { IntegrationRecipes } from "@voidmix/ui/blocks/integration-recipes";
import { IntegrationShowcase } from "@voidmix/ui/blocks/integration-showcase";
import { Button } from "@voidmix/ui/components/button";
import { Form, FormField, FormSubmit } from "@voidmix/ui/components/form";
import { RunBranchTimeline } from "@voidmix/ui/components/run-branch-timeline";
import { RunRecap } from "@voidmix/ui/components/run-recap";
import { Checkbox } from "@voidmix/ui/components/checkbox";
import { CommandMenu } from "@voidmix/ui/components/command-menu";
import { SecretField } from "@voidmix/ui/components/secret-field";
import { Select } from "@voidmix/ui/components/select";
import { Switch } from "@voidmix/ui/components/switch";
import { useControllableState } from "@voidmix/ui/hooks";
import { AnimateIcon, Check, FolderOpenIcon, Notification01Icon, Search01, Search01Icon, Search01IconData, StaticIcon, Tick02Icon, Tick02IconData } from "@voidmix/ui/icons";
import { AutoHeight } from "@voidmix/ui/motion/auto-height";
import { Highlight } from "@voidmix/ui/motion/highlight";
import { SlidingNumber } from "@voidmix/ui/motion/sliding-number";
import { spring } from "@voidmix/ui/motion/utils";
assert.ok(useControllableState && spring.pop);
assert.ok(import.meta.resolve("@voidmix/ui/theme.css").endsWith("/theme.css"));
assert.ok(import.meta.resolve("@voidmix/ui/palettes.css").endsWith("/palettes.css"));
assert.equal(typeof RunBranchTimeline, "function");
const profile = renderToString(<Form><FormField name="handle" label="Handle" required><input /></FormField><FormSubmit>Save</FormSubmit></Form>);
assert.match(profile, /name="handle"/);
assert.match(profile, /type="submit"/);
assert.match(renderToString(<RunRecap events={[]} since="2026-01-01" />), /While you were away/);
assert.ok(import.meta.resolve("@voidmix/ui/illustrations/model-ecosystem.css").endsWith("/model-ecosystem.css"));
assert.equal(Search01Icon, Search01);
assert.equal(Tick02Icon, Check);
assert.ok(Array.isArray(Search01IconData) && Array.isArray(Tick02IconData));
const html = renderToString(
  <MotionRoot tempo={0.9} checkAnimation="draw">
    <Button>Accept</Button>
    <Checkbox label="Checks" defaultChecked />
    <Switch label="Alerts" defaultChecked />
    <Select options={[{ value: "prod", label: "Production" }]} defaultValue="prod" />
    <AutoHeight><span>Panel</span></AutoHeight>
    <Highlight defaultValue="a"><button type="button" data-value="a">Tab A</button></Highlight>
    <SlidingNumber number={420} />
    <AnimateIcon animateOnHover><Notification01Icon size={18} /></AnimateIcon>
    <StaticIcon icon={FolderOpenIcon} size={16} data-static-icon="" aria-hidden />
    <CommandMenu />
  </MotionRoot>
);
assert.match(renderToString(<IntegrationShowcase title="Tool coverage" groups={[]} />), /Tool coverage/);
assert.match(renderToString(<IntegrationRecipes title="Sample recipes" recipes={[]} />), /Sample recipes/);
assert.match(renderToString(<ConnectionMonitor connections={[]} />), /No services are connected/);
assert.match(html, /Accept/);
assert.match(html, /cmdk-item/);
assert.match(html, /Production/);
assert.match(html, /Tab A/);
assert.match(html, /<svg[^>]*data-static-icon/);
`,
  );
  execFileSync("bun", ["consumer.tsx"], { cwd: temp, stdio: "inherit" });
  // Also verify compiled ESM works directly in Node.js without any TS transpiler,
  // including the @voidmix/ui/vite plugin.
  execFileSync(
    "node",
    [
      "--input-type=module",
      "-e",
      `import assert from "node:assert/strict";
       import { readFileSync } from "node:fs";
       import { createElement } from "react";
       import { renderToString } from "react-dom/server";
       import { MotionRoot, OverlayContainer } from "@voidmix/ui";
       import { Button } from "@voidmix/ui/components/button";
       import { Dialog } from "@voidmix/ui/components/dialog";
       import { SecretField } from "@voidmix/ui/components/secret-field";
       import { Select } from "@voidmix/ui/components/select";
       import { useControllableState } from "@voidmix/ui/hooks";
       import { voidmix } from "@voidmix/ui/vite";
       for(const peer of ["@tanstack/react-form","@tanstack/react-table","@tanstack/react-virtual"]) assert.throws(() => import.meta.resolve(peer), { code: "ERR_MODULE_NOT_FOUND" });
       assert.ok(OverlayContainer && typeof MotionRoot === "function");
       assert.ok(typeof Dialog === "function" && typeof Select === "function" && typeof SecretField === "function");
       const dialogJs = readFileSync(new URL(import.meta.resolve("@voidmix/ui/components/dialog")), "utf8");
       assert.ok(!dialogJs.includes('"@hugeicons/core-free-icons"') && !dialogJs.includes("'@hugeicons/core-free-icons'"));
       assert.equal(typeof useControllableState, "function");
       assert.match(renderToString(createElement(Button, null, "Ship")), /Ship/);
       const plugin = voidmix();
       const cfg = plugin.config({ root: process.cwd() }, { command: "build", mode: "production" });
       const uiAlias = cfg.resolve.alias.find((entry) => entry.find.test("@voidmix/ui/source.css"));
       const themeAlias = cfg.resolve.alias.find((entry) => entry.find.test("@voidmix/ui/theme.css"));
       assert.ok(uiAlias?.replacement, "voidmix() aliases @voidmix/ui/source.css");
       assert.ok(themeAlias?.replacement, "voidmix() aliases @voidmix/ui/theme.css");
       plugin.configResolved({ root: process.cwd(), cacheDir: "node_modules/.vite" });
       const generated = readFileSync(uiAlias.replacement, "utf8");
       assert.match(generated, /@source "\\.\\/scan\\.js";/, "points @source to isolated scan.js");
       assert.match(generated, /components\\/button\\.js/, "emits source comment for imported Button");
       assert.doesNotMatch(generated, /components\\/petri-net\\.js/, "excludes unimported components");
       const themeGenerated = readFileSync(themeAlias.replacement, "utf8");
       assert.match(themeGenerated, /styles\\/theme\\.css/, "imports real theme.css");
       assert.match(themeGenerated, /@import "\\.\\/index\\.css";/, "auto-attaches generated source scan");`,
    ],
    { cwd: temp, stdio: "inherit" },
  );
  // Keep Vite optional during the runtime checks above.
  const consumer = JSON.parse(readFileSync(join(temp, "package.json"), "utf8"));
  consumer.devDependencies = Object.fromEntries(
    [
      "vite",
      "@tanstack/react-form",
      "@tanstack/react-table",
      "@tanstack/react-virtual",
      "@tiptap/react",
      "@tiptap/starter-kit",
      "@uiw/react-codemirror",
      "@codemirror/lang-javascript",
      "react-markdown",
      "@tailwindcss/vite",
      "@types/node",
      "@types/react",
      "@types/react-dom",
    ].map((key) => [key, devDependencies[key]]),
  );
  writeFileSync(join(temp, "package.json"), JSON.stringify(consumer));
  execFileSync("bun", ["install", "--prefer-offline", "--ignore-scripts"], {
    cwd: temp,
    stdio: "inherit",
  });
  for (const file of ["web-consumer.mjs", "initial-chunks.mjs"]) {
    copyFileSync(join(import.meta.dir, file), join(temp, file));
  }
  execFileSync("node", ["web-consumer.mjs", join(root, "node_modules/.bin/tsc")], {
    cwd: temp,
    stdio: "inherit",
  });
  console.log("Packed @voidmix/ui passed an isolated installation and SSR checks.");
} finally {
  rmSync(temp, { recursive: true, force: true });
}
