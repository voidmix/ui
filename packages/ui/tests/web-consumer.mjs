// Copied into the isolated installation so Vite and Node resolve the packed library.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { voidmix } from "@voidmix/ui/vite";
import { initialChunks } from "./initial-chunks.mjs";

const pkg = "node_modules/@voidmix/ui";
const manifest = JSON.parse(readFileSync(pkg + "/package.json", "utf8"));
const files = readdirSync(pkg + "/dist", { recursive: true }).map(
  (name) => "./dist/" + name.replaceAll("\\", "/"),
);
const entries = new Set();
for (const [subpath, target] of Object.entries(manifest.exports)) {
  const pattern = target.default ?? target;
  const [prefix, suffix] = pattern.split("*");
  const matches =
    suffix === undefined
      ? [pattern]
      : files.filter((file) => file.startsWith(prefix) && file.endsWith(suffix));
  assert.ok(matches.length, "Empty export " + subpath);
  for (const file of matches) {
    const star = suffix === undefined ? "" : file.slice(prefix.length, -suffix.length);
    const spec = "@voidmix/ui" + subpath.slice(1).replace("*", star);
    assert.ok(existsSync(new URL(import.meta.resolve(spec))), spec);
    if (!file.endsWith(".js")) continue;
    assert.ok(
      existsSync(resolve(pkg, target.types.replace("*", star))),
      "Missing types for " + spec,
    );
    entries.add(spec);
  }
}
for (const spec of entries) await import(spec);
console.log("Node ESM resolved", entries.size, "public JS entries.");

writeFileSync(
  "types.tsx",
  [...entries].map((spec) => 'import "' + spec + '";').join("\n") +
    `
      import { AppForm, useAppForm } from "@voidmix/ui/integrations/tanstack-form";
      import { AppForm as SettingsForm, useAppForm as useSettingsForm } from "@voidmix/ui/integrations/tanstack-form/extended";
      function Settings() {
        const form = useSettingsForm({
          defaultValues: { active: false, owners: [] as string[], date: null as Date | null },
          onSubmit: ({value}) => { value.date?.getFullYear(); value.owners.map(id => id.trim()); },
        });
        return <SettingsForm form={form}>
          <form.AppField name="active">{field => <field.Switch label="Active" />}</form.AppField>
          <form.AppField name="owners">{field => <field.Combobox options={[]} onChange={ids => ids.join(",")} />}</form.AppField>
          <form.AppField name="date">{field => <field.DatePicker onChange={day => day.getDate()} />}</form.AppField>
          <form.SubmitButton>Save</form.SubmitButton>
        </SettingsForm>;
      }
      function Profile() {
        const form = useAppForm({
          defaultValues: { email: "" },
          onSubmit: ({value}) => { value.email.toUpperCase(); },
        });
        // @ts-expect-error only declared field paths are valid
        <form.AppField name="missing">{() => null}</form.AppField>;
        return <AppForm form={form}>
          <form.AppField name="email">{field => <field.TextField label="Email" />}</form.AppField>
          <form.SubmitButton>Save</form.SubmitButton>
        </AppForm>;
      }
      import { defineConfig } from "vite";
      import { voidmix } from "@voidmix/ui/vite";
      import { AnimateIcon, Check } from "@voidmix/ui/icons";
      import { Search01 } from "@voidmix/ui/icons/search-01";
      import { AutoHeight } from "@voidmix/ui/motion/auto-height";
      import { Highlight } from "@voidmix/ui/motion/highlight";
      import { SlidingNumber } from "@voidmix/ui/motion/sliding-number";
      import { motionTokens } from "@voidmix/ui/motion/utils";

      defineConfig({ plugins: [voidmix()] });
      <AnimateIcon animateOnHover><Check style={{ pathLength: 0.5 }} /></AnimateIcon>;
      <Search01 style={{ pathLength: 1, opacity: 0.8 }} />;
      <AutoHeight transition={motionTokens.spring.press}>Content</AutoHeight>;
      <Highlight defaultValue="a"><span data-value="a">A</span></Highlight>;
      <SlidingNumber number={5} transition={{ damping: 15 }} />;
      const cssPath: import("react").CSSProperties = { pathLength: "none" };
      <Check style={cssPath} />;
      // @ts-expect-error Neither SVG nor CSS path lengths accept booleans.
      <Check style={{ pathLength: true }} />;
    `,
);
writeFileSync(
  "tsconfig.json",
  JSON.stringify({
    compilerOptions: {
      strict: true,
      skipLibCheck: false,
      noUncheckedSideEffectImports: true,
      moduleResolution: "bundler",
      module: "ESNext",
      target: "ES2022",
      jsx: "react-jsx",
      types: ["vite/client", "node"],
      noEmit: true,
    },
    files: ["types.tsx"],
  }),
);
execFileSync(process.argv[2], ["--pretty", "false"], { stdio: "inherit" });
console.log("Strict TypeScript checked", entries.size, "public entries.");

mkdirSync("app");
writeFileSync(
  "app/index.html",
  '<div id="root"></div><script type="module" src="/main.jsx"></script>',
);
writeFileSync("app/main.css", '@import "tailwindcss";\n@import "@voidmix/ui/theme.css";');
const cases = [
  ["tanstack-table", ["integrations/tanstack-table"], 9600],
  ["tanstack-form", ["integrations/tanstack-form"], 8300],
  ["extended-form", ["integrations/tanstack-form/extended"], 10000],
  ["button", ["components/button"], 6144],
  ["overlays", ["components/dialog", "components/select", "components/tooltip"], 7500],
  ["commands", ["components/command-menu", "icons"], 8000],
  [
    "agent",
    ["components/approval-card", "components/tool-call-card", "components/chat-composer"],
    13500,
  ],
  ["styles", ["illustrations/dictation-scene", "motion/iris-surface"], 6500],
];
for (const [name, imports, limit] of cases) {
  const entry = imports
    .map((path, i) => "import * as item" + i + ' from "@voidmix/ui/' + path + '";')
    .join("\n");
  writeFileSync(
    "app/main.jsx",
    entry +
      '\nimport "./main.css";\nwindow.components=[' +
      imports.map((_, i) => "item" + i).join(",") +
      "];",
  );
  const { output } = await build({
    configFile: false,
    root: "app",
    logLevel: "error",
    plugins: [voidmix(), tailwindcss()],
    build: { write: false },
  });
  const css = output
    .filter((f) => f.fileName.endsWith(".css"))
    .map((f) => f.source)
    .join("");
  const scan = readFileSync("app/node_modules/.vite/voidmix-sources/voidmix-ui/index.css", "utf8");
  for (const path of imports)
    assert.ok(scan.includes("dist/" + path + (path === "icons" ? "/index" : "") + ".js"), path);
  assert.ok(!scan.includes("components/petri-net.js"));
  if (name === "button") {
    assert.match(css, /--button-height:1.75rem/);
    assert.match(css, /\.focus-visible/);
    assert.match(scan, /ui\/control-styles\.js/);
  }
  if (name === "tanstack-form" || name === "extended-form") {
    for (const control of ["combobox", "date-picker", "switch"]) {
      assert.equal(
        scan.includes("components/" + control + ".js"),
        name === "extended-form",
        control,
      );
    }
    for (const control of ["button", "select", "checkbox", "text-field", "text-area"]) {
      assert.ok(scan.includes("components/" + control + ".js"), control);
    }
  }
  if (name === "styles") {
    assert.match(css, /\.ui-warped-gradient-canvas/);
    assert.match(css, /\.ui-vcp/);
  }
  const bytes = gzipSync(css, { level: 9 }).byteLength;
  console.log(name, "CSS gzip", bytes, "B");
  assert.ok(bytes > 0 && bytes <= limit, name + " CSS over budget: " + bytes + " B");
}

// A linked workspace can add and remove static imports while the dev server runs.
mkdirSync("shared");
const linked = resolve("shared/entry.ts");
writeFileSync(linked, 'import { type DialogProps } from "@voidmix/ui/components/dialog";');
writeFileSync("app/main.jsx", 'import("@voidmix/ui/components/button");');
const plugin = voidmix({ include: ["../shared"] });
const aliases = plugin.config({ root: resolve("app") }).resolve.alias;
plugin.configResolved({ root: resolve("app") });
const readSources = () =>
  readFileSync(aliases.find((a) => a.find.test("@voidmix/ui/source.css")).replacement, "utf8");
assert.match(readSources(), /components\/button\.js/);
assert.doesNotMatch(readSources(), /components\/dialog\.js/);
writeFileSync(linked, 'export { Dialog } from "@voidmix/ui/components/dialog";');
plugin.watchChange(linked, { event: "update" });
assert.match(readSources(), /components\/dialog\.js/);
plugin.watchChange(linked, { event: "delete" });
assert.doesNotMatch(readSources(), /components\/dialog\.js/);

// Consumer bundles include transitive JS and tree-shake named imports. Only the host React runtime is external.
for (const [entry, names, limit, initialLimit] of [
  ["components/button", "Button", 14000],
  ["components/approval-card", "ApprovalCard", 16000],
  ["components/chat-composer", "ChatComposer", 23500],
  ["blocks/run-operations-panel", "RunOperationsPanel", 30500],
  ["components/command-menu", "CommandMenu", 43000],
  ["icons", "StaticIcon, Tick02IconData", 700],
  ["icons/check", "Check", 60000, 42000],
  ["symbols", "SearchSymbol", 900],
]) {
  writeFileSync(
    "probe.js",
    `import {${names}} from "@voidmix/ui/${entry}";globalThis.probe=[${names}];`,
  );
  const { output } = await build({
    configFile: false,
    logLevel: "error",
    build: {
      write: false,
      rolldownOptions: { input: "probe.js", external: [/^react(?:-dom)?(?:$|\/)/] },
    },
  });
  function checkBudget(label, chunks, budget) {
    const bytes = chunks.reduce(
      (sum, chunk) => sum + gzipSync(chunk.code, { level: 9 }).byteLength,
      0,
    );
    console.log(entry, names, label, "JS gzip", bytes, "B");
    assert.ok(
      bytes > 0 && bytes <= budget,
      `${entry} ${label} JS gzip budget ${budget} B, got ${bytes} B`,
    );
  }
  checkBudget(
    "total",
    output.filter((f) => f.type === "chunk"),
    limit,
  );
  if (initialLimit) checkBudget("initial", initialChunks(output), initialLimit);
}
