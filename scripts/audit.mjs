import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const walk = (dir, ext, results = []) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, ext, results);
    else if (entry.name.endsWith(ext)) results.push(path.relative(root, full));
  }
  return results.sort();
};

const issues = [];
const kitSrc = path.join(root, "packages/ui/src");

// 1. Zero CSS files in the component, block, and UI primitive directories
for (const dir of ["components", "blocks", "ui"]) {
  for (const cssFile of walk(path.join(kitSrc, dir), ".css")) {
    issues.push(`${cssFile}: unexpected component/block/ui CSS file`);
  }
}

// Guard published examples and document-level DOM access across the whole web library.
const readme = fs.readFileSync(path.join(kitSrc, "../README.md"), "utf8");
for (const section of ["components", "blocks", "illustrations", "motion"]) {
  const entries = fs
    .readdirSync(path.join(kitSrc, section))
    .filter((file) => file.endsWith(".tsx"));
  const row = readme.split("\n").find((line) => line.includes("@voidmix/ui/" + section + "/*"));
  const description = row?.split("|")[2]?.trim() ?? "";
  if (parseInt(description, 10) !== entries.length)
    issues.push("README entry count for " + section + " must be " + entries.length);
  for (const [, slug] of description.matchAll(/`([a-z0-9-]+)`/g)) {
    if (!entries.includes(slug + ".tsx"))
      issues.push("README references missing " + section + "/" + slug);
  }
}
for (const file of [...walk(kitSrc, ".ts"), ...walk(kitSrc, ".tsx")]) {
  if (file.endsWith("lib/dom.ts")) continue;
  const text = fs.readFileSync(file, "utf8");
  if (/["']@hugeicons\/core-free-icons["']/.test(text)) {
    issues.push(
      `${file}: import individual icons from "@hugeicons/core-free-icons/<IconName>" instead of the root barrel`,
    );
  }
  if (/\bdocument\s*\.\s*(?:activeElement|elementFromPoint)\b/.test(text)) {
    issues.push(file + ": use the Shadow DOM helpers in lib/dom.ts");
  }
  for (const [portal] of text.matchAll(/<[\w.]+\.Portal\b[^>]*>/g)) {
    if (!/\bcontainer=/.test(portal)) issues.push(file + ": missing Portal container");
  }
}

// 2. Compiled CSS checks (when the Nitro build exists)
const publicDir = path.join(root, "apps/docs/.output/public");
const assetsDir = path.join(publicDir, "assets");
let compiledCss = "";
const definedKeyframes = new Set();
if (fs.existsSync(publicDir)) {
  const assets = new Set(fs.readdirSync(assetsDir));
  const appStylesheets = [...assets].filter((file) => /^(?:app|index)-.*\.css$/.test(file));
  const previewStylesheets = [...assets].filter((file) =>
    /^(?:demo|preview|screen-commands|screen-preview|shadow)-.*\.css$|^shadow-preview-.*\.js$/.test(
      file,
    ),
  );
  for (const cssFile of [...appStylesheets, ...previewStylesheets]) {
    const chunk = fs.readFileSync(path.join(assetsDir, cssFile), "utf8");
    compiledCss += chunk;
    for (const m of chunk.matchAll(/@keyframes\s+([a-zA-Z0-9_-]+)/g)) {
      definedKeyframes.add(m[1]);
    }
  }

  const htmlFiles = walk(publicDir, ".html");
  if (!fs.existsSync(path.join(publicDir, "index.html"))) {
    issues.push("Nitro output is missing the prerendered / homepage");
  }
  if (!fs.existsSync(path.join(publicDir, "docs", "index.html"))) {
    issues.push("Nitro output is missing the prerendered /docs overview");
  }
  const workspaceEntry = path.join(publicDir, "workspace", "index.html");
  const libraryEntry = path.join(publicDir, "workspace", "library.html");
  if (!fs.existsSync(libraryEntry)) issues.push("Missing the source library preview");
  if (!fs.existsSync(workspaceEntry)) issues.push("Missing the /workspace/ starter preview");
  for (const file of htmlFiles) {
    const html = fs.readFileSync(path.join(root, file), "utf8");
    const head = html.match(/<head>([\s\S]*?)<\/head>/i)?.[1] ?? "";
    const starter = [workspaceEntry, libraryEntry].includes(path.join(root, file));
    const available = starter
      ? new Set(fs.readdirSync(path.join(publicDir, "workspace", "assets")))
      : assets;
    const expected = starter
      ? [...available].filter((name) => /^index-.*\.css$/.test(name))
      : appStylesheets;
    const prefix = starter ? "/workspace/assets/" : "/assets/";
    const stylesheetFiles = [...head.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*>/gi)]
      .map(([link]) => link.match(/\bhref="([^"]+\.css)"/i)?.[1])
      .filter((url) => url?.startsWith(prefix))
      .map((url) => url.slice(prefix.length));
    if (!expected.some((name) => stylesheetFiles.includes(name))) {
      issues.push(`${file}: missing the built application stylesheet in the document head`);
    }
    for (const stylesheet of stylesheetFiles) {
      if (!available.has(stylesheet)) issues.push(`${file}: missing asset ${stylesheet}`);
    }
  }
}

// 3. Audit all components, blocks, ui TSX files
const tsxFiles = [
  ...walk(path.join(kitSrc, "components"), ".tsx"),
  ...walk(path.join(kitSrc, "blocks"), ".tsx"),
  ...walk(path.join(kitSrc, "ui"), ".tsx"),
];

const allDeclaredSlots = new Set();
for (const file of tsxFiles) {
  const text = fs.readFileSync(path.join(root, file), "utf8");
  for (const m of text.matchAll(/data-slot=["']([a-zA-Z0-9_-]+)["']/g)) allDeclaredSlots.add(m[1]);
  for (const m of text.matchAll(/data-slot=\{["']([a-zA-Z0-9_-]+)["']\}/g))
    allDeclaredSlots.add(m[1]);
}

for (const file of tsxFiles) {
  const text = fs.readFileSync(path.join(root, file), "utf8");

  if (/\bblur-(?:in|out)-\[/.test(text)) {
    issues.push(`${file}: invalid tw-animate-css blur-in/out-[...] arbitrary value`);
  }
  if (/\bslide-(?:in-from|out-to)-(?:top|bottom|left|right|start|end)-0\.5\b/.test(text)) {
    issues.push(`${file}: invalid fractional slide-*-0.5 value`);
  }
  if (/\[:dir\(/.test(text)) {
    issues.push(`${file}: invalid Tailwind v4 [:dir(...)] syntax (use [&:dir(...)])`);
  }
  if (/group-[a-z-]+(?:\/[a-z0-9-]+)?:group-[a-z-]+(?:\/[a-z0-9-]+)?:/i.test(text)) {
    issues.push(`${file}: chained group-*:group-*: variant`);
  }
  if (/ui-kf-/.test(text)) {
    issues.push(`${file}: legacy ui-kf-* keyframe reference`);
  }
  if (/<select[\s>]/.test(text)) {
    issues.push(`${file}: raw HTML <select> is prohibited`);
  }
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (
      /\[background:/.test(line) &&
      /(?:bg-clip-text|background-clip:text|bg-\[length:|bg-size-|bg-\[position:|bg-no-repeat)/.test(
        line,
      )
    ) {
      issues.push(
        `${file}:${i + 1}: [background:...] shorthand resets bg-clip-text/bg-size/bg-position/bg-no-repeat in Tailwind v4 (use bg-[linear-gradient(...)] instead)`,
      );
    }
  }

  // Named @container match check
  const declaredContainers = new Set(
    [...text.matchAll(/@container\/([a-zA-Z0-9_-]+)/g)].map((m) => m[1]),
  );
  for (const m of text.matchAll(/@(?:min|max)-\[[^\]]+\]\/([a-zA-Z0-9_-]+)/g)) {
    if (!declaredContainers.has(m[1])) {
      issues.push(`${file}: @min/max-[...]/${m[1]} missing @container/${m[1]}`);
    }
  }

  // data-slot selector existence check
  for (const m of text.matchAll(/data-slot=["']?([a-zA-Z0-9_-]+)["']?/g)) {
    const before = text.slice(Math.max(0, m.index - 3), m.index);
    if (before.includes("[") && !allDeclaredSlots.has(m[1])) {
      issues.push(`${file}: selector references non-existent data-slot="${m[1]}"`);
    }
  }

  if (compiledCss) {
    for (const m of text.matchAll(/animate-\[([a-zA-Z][a-zA-Z0-9-]*)(?:_|\])/g)) {
      if (!definedKeyframes.has(m[1])) {
        issues.push(`${file}: animate-[${m[1]}...] references undefined @keyframes "${m[1]}"`);
      }
    }
    for (const m of text.matchAll(
      /(?:[\s"'`:])((?:blur|zoom|fade)-(?:in|out)(?:-[0-9.]+)?|slide-(?:in-from|out-to)-(?:top|bottom|left|right|start|end)(?:-[0-9.]+)?)(?=[\s"'`,}])/g,
    )) {
      const tok = m[1];
      const escaped = tok.replace(/\./g, "\\.");
      if (!compiledCss.includes(tok) && !compiledCss.includes(escaped)) {
        issues.push(`${file}: animation utility "${tok}" missing from compiled CSS`);
      }
    }
  }
}

// 4. Audit screen TSX & CSS guardrails
const screenTsxFiles = walk(path.join(root, "apps/docs/src/screens"), ".tsx");
for (const file of screenTsxFiles) {
  const text = fs.readFileSync(path.join(root, file), "utf8");
  if (/\bblur-(?:in|out)-\[/.test(text)) {
    issues.push(`${file}: invalid tw-animate-css blur-in/out-[...] arbitrary value`);
  }
  if (/\bslide-(?:in-from|out-to)-(?:top|bottom|left|right|start|end)-0\.5\b/.test(text)) {
    issues.push(`${file}: invalid fractional slide-*-0.5 value`);
  }
  if (/\[:dir\(/.test(text)) {
    issues.push(`${file}: invalid Tailwind v4 [:dir(...)] syntax (use [&:dir(...)])`);
  }
  if (/group-[a-z-]+(?:\/[a-z0-9-]+)?:group-[a-z-]+(?:\/[a-z0-9-]+)?:/i.test(text)) {
    issues.push(`${file}: chained group-*:group-*: variant`);
  }
  if (/ui-kf-/.test(text)) {
    issues.push(`${file}: legacy ui-kf-* keyframe reference`);
  }
  if (/<select[\s>]/.test(text)) {
    issues.push(`${file}: raw HTML <select> is prohibited`);
  }
}

const screenCssFiles = walk(path.join(root, "apps/docs/src/screens"), ".css");
for (const file of screenCssFiles) {
  const text = fs.readFileSync(path.join(root, file), "utf8");
  if (/prefers-color-scheme:\s*dark/.test(text) && !/@variant\s+dark/.test(text)) {
    issues.push(
      `${file}: bare prefers-color-scheme: dark breaks scoped theme overrides (use @variant dark)`,
    );
  }
}

// 5. Verify screen-preview.css lists every component transitively imported by screens/
const screenPreviewCssPath = path.join(root, "apps/docs/src/docs/screen-preview.css");
if (fs.existsSync(screenPreviewCssPath)) {
  const screenPreviewCss = fs.readFileSync(screenPreviewCssPath, "utf8");
  const screenRoots = [
    ...screenTsxFiles.map((file) => path.join(root, file)),
    path.join(root, "apps/docs/src/docs/screen-commands.tsx"),
  ];
  const visited = new Set();
  const queue = [...screenRoots];
  const importRegexes = [/\bfrom\s+["']([^"']+)["']/g, /\bimport\(\s*["']([^"']+)["']\s*\)/g];
  const resolveTs = (base) => {
    for (const candidate of path.extname(base)
      ? [base]
      : [`${base}.tsx`, `${base}.ts`, path.join(base, "index.tsx"), path.join(base, "index.ts")]) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
    }
    return null;
  };
  while (queue.length > 0) {
    const file = queue.pop();
    if (visited.has(file)) continue;
    visited.add(file);
    if (file.endsWith(".css")) continue;
    const text = fs.readFileSync(file, "utf8");
    for (const regex of importRegexes) {
      for (const m of text.matchAll(regex)) {
        const spec = m[1];
        let target = null;
        if (spec.startsWith(".")) target = resolveTs(path.resolve(path.dirname(file), spec));
        else if (spec.startsWith("@voidmix/ui/"))
          target = resolveTs(path.join(kitSrc, spec.slice("@voidmix/ui/".length)));
        if (target && !visited.has(target)) queue.push(target);
      }
    }
  }
  const componentsPrefix = path.join(kitSrc, "components") + path.sep;
  for (const file of visited) {
    if (!file.startsWith(componentsPrefix)) continue;
    const name = path.basename(file);
    if (!screenPreviewCss.includes(`components/${name}`)) {
      issues.push(
        `apps/docs/src/docs/screen-preview.css: missing @source for screen-imported component components/${name}`,
      );
    }
  }
}

if (issues.length > 0) {
  console.error(`Audit failed with ${issues.length} issue(s):`);
  for (const issue of issues) console.error(`  - ${issue}`);
  process.exit(1);
}

console.log(
  `Audit passed (${tsxFiles.length} component/block/ui TSX + ${screenTsxFiles.length} screen TSX + ${screenCssFiles.length} screen CSS, ${allDeclaredSlots.size} data-slot targets, 0 component/block/ui CSS files).`,
);
