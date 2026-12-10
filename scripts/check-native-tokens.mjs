import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const webThemePath = path.join(root, "packages/ui/src/styles/theme.css");
const nativeThemePath = path.join(root, "packages/ui-native/src/styles/theme.css");
const nativePalettesPath = path.join(root, "packages/ui-native/src/styles/palettes.css");
const nativeColorsPath = path.join(root, "packages/ui-native/src/tokens/colors.ts");
const nativeSrcDir = path.join(root, "packages/ui-native/src");

const issues = [];

function parseHexVars(block) {
  const vars = new Map();
  for (const match of block.matchAll(/--([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\s*;/g)) {
    vars.set(match[1], match[2].toLowerCase());
  }
  return vars;
}

function extractBlock(css, markerRegex) {
  const match = markerRegex.exec(css);
  if (!match) return "";
  let depth = 0;
  let start = -1;
  for (let i = match.index; i < css.length; i++) {
    const ch = css[i];
    if (ch === "{") {
      if (depth === 0) start = i + 1;
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0 && start !== -1) {
        return css.slice(start, i);
      }
    }
  }
  return "";
}

function kebabToCamel(key) {
  return key.replace(/-([a-z0-9])/g, (_, ch) => ch.toUpperCase());
}

function parseTsColorObject(source, exportName) {
  const marker = new RegExp(`export const ${exportName}\\s*:\\s*VoidmixColors\\s*=\\s*\\{`);
  const body = extractBlock(source, marker);
  const vars = new Map();
  for (const match of body.matchAll(/([a-zA-Z0-9_]+)\s*:\s*"(#[0-9a-fA-F]{3,8})"/g)) {
    vars.set(match[1], match[2].toLowerCase());
  }
  return vars;
}

// 1. Parse Web light & dark hex tokens from packages/ui/src/styles/theme.css
const webCss = fs.readFileSync(webThemePath, "utf8");
const webLight = parseHexVars(
  extractBlock(webCss, /:root,\s*\n\.light:not\(\[data-theme="dark"\]\)/),
);
const webDark = parseHexVars(extractBlock(webCss, /\.dark:not\(\[data-theme="light"\]\)/));

if (webLight.size === 0 || webDark.size === 0) {
  issues.push("Failed to parse light/dark hex variables from packages/ui/src/styles/theme.css");
}

// 2. Parse Native Uniwind theme.css light & dark blocks
const nativeCss = fs.readFileSync(nativeThemePath, "utf8");
const nativeLightCss = parseHexVars(extractBlock(nativeCss, /@variant\s+light\s*\{/));
const nativeDarkCss = parseHexVars(extractBlock(nativeCss, /@variant\s+dark\s*\{/));

// 3. Parse Native TS colors.ts objects
const nativeColorsTs = fs.readFileSync(nativeColorsPath, "utf8");
const nativeLightTs = parseTsColorObject(nativeColorsTs, "VOIDMIX_LIGHT_COLORS");
const nativeDarkTs = parseTsColorObject(nativeColorsTs, "VOIDMIX_DARK_COLORS");

// 4. Verify 100% hex parity between Web theme.css, Native theme.css, and Native colors.ts
for (const [mode, webVars, nativeCssVars, nativeTsVars] of [
  ["light", webLight, nativeLightCss, nativeLightTs],
  ["dark", webDark, nativeDarkCss, nativeDarkTs],
]) {
  for (const [webKey, expectedHex] of webVars) {
    const cssKey = `color-${webKey}`;
    const tsKey = kebabToCamel(webKey);

    const actualCssHex = nativeCssVars.get(cssKey);
    if (actualCssHex !== expectedHex) {
      issues.push(
        `packages/ui-native/src/styles/theme.css (${mode}): --${cssKey} is "${actualCssHex ?? "missing"}", expected "${expectedHex}" from packages/ui/src/styles/theme.css (--${webKey})`,
      );
    }

    const actualTsHex = nativeTsVars.get(tsKey);
    if (actualTsHex !== expectedHex) {
      issues.push(
        `packages/ui-native/src/tokens/colors.ts (${mode}): ${tsKey} is "${actualTsHex ?? "missing"}", expected "${expectedHex}" from packages/ui/src/styles/theme.css (--${webKey})`,
      );
    }
  }
}

// 5. Verify Uniwind CSS safety (no Web-only CSS functions or selectors)
const forbiddenCssPatterns = [
  { regex: /\blight-dark\(/, label: "light-dark() is not supported in Uniwind native CSS" },
  { regex: /\bcolor-mix\(/, label: "color-mix() should be statically resolved in ui-native CSS" },
  { regex: /::selection\b/, label: "::selection is Web-only" },
  { regex: /\bmask-image\s*:/, label: "mask-image is Web-only" },
  {
    regex: /@media\s*\(\s*prefers-color-scheme/,
    label: "use Uniwind @variant dark/light instead of @media (prefers-color-scheme)",
  },
];

for (const cssPath of [nativeThemePath, nativePalettesPath]) {
  const rel = path.relative(root, cssPath);
  const text = fs.readFileSync(cssPath, "utf8");
  for (const { regex, label } of forbiddenCssPatterns) {
    if (regex.test(text)) {
      issues.push(`${rel}: ${label}`);
    }
  }
}

// 6. Verify zero DOM / Web-only imports or APIs inside packages/ui-native/src
const walk = (dir, results = []) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, results);
    else if (/\.(?:ts|tsx)$/.test(entry.name)) results.push(full);
  }
  return results;
};

const forbiddenNativeSourcePatterns = [
  {
    regex:
      /from\s+["'](?:react-dom|@base-ui\/react|@voidmix\/ui|@voidmix\/themes|@hugeicons\/react)["']/,
    label: "Web-only dependency imported in ui-native",
  },
  {
    regex:
      /\b(?:document\.(?:querySelector|getElementById|activeElement|createElement)|window\.(?:addEventListener|matchMedia))\b/,
    label: "DOM API referenced in ui-native",
  },
];

for (const file of walk(nativeSrcDir)) {
  const rel = path.relative(root, file);
  const text = fs.readFileSync(file, "utf8");
  for (const { regex, label } of forbiddenNativeSourcePatterns) {
    if (regex.test(text)) {
      issues.push(`${rel}: ${label}`);
    }
  }
}

if (issues.length > 0) {
  console.error(`Native audit failed with ${issues.length} issue(s):`);
  for (const issue of issues) console.error(`  - ${issue}`);
  process.exit(1);
}

console.log(
  `Native audit passed: verified ${webLight.size} light + ${webDark.size} dark tokens in parity with @voidmix/ui, Uniwind CSS safety, and zero DOM leakage.`,
);
