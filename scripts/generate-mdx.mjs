import {
  catalogDocPath,
  catalogExportName,
  catalogFolders,
  catalogGroups,
  componentCategoryFolders,
} from "./catalog-identity.ts";
import { catalogMetadata } from "./catalog-metadata.ts";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const docsDir = path.join(root, "apps/docs");
const contentDir = path.join(docsDir, "content");
const onlyMissing = process.argv.includes("--missing");

const SECTIONS = [
  {
    id: "components",
    title: "Components",
    catalogDescription: "Find controls, data displays, and AI product components by what they do.",
    description: "Reusable Clean-style UI component built on Base UI and Tailwind CSS v4.",
  },
  {
    id: "blocks",
    title: "Blocks",
    catalogDescription:
      "Combine ready-to-use sections for dashboards, agent operations, and marketing.",
    description: "Composed multi-component product block built on Base UI and Tailwind CSS v4.",
  },
  {
    id: "screens",
    title: "Screens",
    catalogDescription: "Find a complete example by the work it helps someone do.",
    description: "Full-page workspace layout and interactive application screen.",
  },
  {
    id: "illustrations",
    title: "Illustrations",
    catalogDescription: "Browse animated scenes for agents, integrations, and workspaces.",
    description: "Animated product illustration and visual scene.",
  },
  {
    id: "motion",
    title: "Motion",
    catalogDescription: "Find text effects, transitions, and animated backgrounds.",
    description: "Motion primitive and interactive visual effect.",
  },
];

function extractBalancedBrace(src, openIdx) {
  let depth = 0;
  let inStr = null;
  let inLineComment = false;
  let inBlockComment = false;
  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1];
    if (inLineComment) {
      if (ch === "\n") inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === "*" && next === "/") {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inStr) {
      if (ch === "\\") {
        i++;
        continue;
      }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === "/" && next === "/") {
      inLineComment = true;
      i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      inBlockComment = true;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      inStr = ch;
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return src.slice(openIdx + 1, i);
    }
  }
  return "";
}

function extractPropsBody(src, exportName) {
  const candidates = [
    new RegExp(`export\\s+(?:type|interface)\\s+${exportName}Props\\b`),
    /export\s+(?:type|interface)\s+[A-Z][A-Za-z0-9_]*Props\b/,
  ];
  for (const re of candidates) {
    const m = re.exec(src);
    if (!m) continue;
    // Find the top-level `{` for this props object (skipping generics like Omit<..., "..."> & {)
    const after = src.slice(m.index + m[0].length);
    const semiOrEnd = after.search(/\n\nexport\s|\nexport\s/);
    const windowText = semiOrEnd === -1 ? after.slice(0, 4000) : after.slice(0, semiOrEnd);
    let angle = 0;
    let paren = 0;
    for (let i = 0; i < windowText.length; i++) {
      const ch = windowText[i];
      if (ch === "<") angle++;
      else if (ch === ">" && angle > 0) angle--;
      else if (ch === "(") paren++;
      else if (ch === ")" && paren > 0) paren--;
      else if (ch === "{" && angle === 0 && paren === 0) {
        return extractBalancedBrace(src, m.index + m[0].length + i);
      }
    }
  }
  return "";
}

function parseProps(body) {
  if (!body.trim()) return [];
  const props = [];
  let i = 0;
  let pendingDoc = "";

  const skipSpaces = () => {
    while (i < body.length && /\s/.test(body[i])) i++;
  };

  while (i < body.length) {
    skipSpaces();
    if (i >= body.length) break;

    if (body[i] === "/" && body[i + 1] === "*") {
      const end = body.indexOf("*/", i + 2);
      if (end === -1) break;
      const raw = body.slice(i + 2, end);
      if (raw.startsWith("*")) {
        pendingDoc = raw
          .slice(1)
          .split("\n")
          .map((l) => l.replace(/^\s*\*\s?/, "").trim())
          .filter(Boolean)
          .join(" ");
      }
      i = end + 2;
      continue;
    }
    if (body[i] === "/" && body[i + 1] === "/") {
      const end = body.indexOf("\n", i + 2);
      i = end === -1 ? body.length : end + 1;
      continue;
    }

    // Match prop name (identifier or quoted string like "aria-label")
    const slice = body.slice(i);
    const keyMatch =
      /^(?:readonly\s+)?("(?:[^"]+)"|'(?:[^']+)'|[A-Za-z_$][A-Za-z0-9_$]*)\s*(\??)\s*:/.exec(slice);
    if (!keyMatch) {
      // Skip until next semicolon or newline
      const nl = body.indexOf("\n", i);
      i = nl === -1 ? body.length : nl + 1;
      pendingDoc = "";
      continue;
    }

    const rawName = keyMatch[1].replace(/^["']|["']$/g, "");
    const optional = keyMatch[2] === "?";
    i += keyMatch[0].length;

    // Collect type expression until top-level `;` or newline-after-balanced-type
    let depthCurly = 0;
    let depthParen = 0;
    let depthBracket = 0;
    let depthAngle = 0;
    let inStr = null;
    const typeStart = i;
    while (i < body.length) {
      const ch = body[i];
      const next = body[i + 1];
      if (inStr) {
        if (ch === "\\") {
          i += 2;
          continue;
        }
        if (ch === inStr) inStr = null;
        i++;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === "`") {
        inStr = ch;
        i++;
        continue;
      }
      if (ch === "/" && next === "/") {
        const nl = body.indexOf("\n", i);
        i = nl === -1 ? body.length : nl;
        continue;
      }
      if (ch === "{") depthCurly++;
      else if (ch === "}" && depthCurly > 0) depthCurly--;
      else if (ch === "(") depthParen++;
      else if (ch === ")" && depthParen > 0) depthParen--;
      else if (ch === "[") depthBracket++;
      else if (ch === "]" && depthBracket > 0) depthBracket--;
      else if (ch === "<") depthAngle++;
      else if (ch === ">" && body[i - 1] !== "=" && depthAngle > 0) depthAngle--;
      else if (
        (ch === ";" || ch === ",") &&
        depthCurly === 0 &&
        depthParen === 0 &&
        depthBracket === 0 &&
        depthAngle === 0
      ) {
        break;
      }
      i++;
    }

    const typeText = body
      .slice(typeStart, i)
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/[^\n]*/g, "")
      .replace(/\s+/g, " ")
      .trim();

    if (i < body.length && (body[i] === ";" || body[i] === ",")) i++;

    if (rawName && typeText) {
      props.push({
        name: rawName,
        optional,
        type: typeText,
        description: pendingDoc,
      });
    }
    pendingDoc = "";
  }

  return props;
}

function extractDefaults(src, exportName) {
  const re = new RegExp(`export\\s+function\\s+${exportName}\\s*(?:<[^>]*>)?\\s*\\(\\s*\\{`);
  const m = re.exec(src);
  if (!m) return {};
  const openIdx = m.index + m[0].length - 1;
  const paramsBody = extractBalancedBrace(src, openIdx);
  const defaults = {};
  for (const line of paramsBody.split("\n")) {
    const clean = line.replace(/\/\/.*$/, "").trim();
    const dm =
      /^([A-Za-z_$][A-Za-z0-9_$]*)(?:\s*:\s*[A-Za-z_$][A-Za-z0-9_$]*)?\s*=\s*([^,{(\n]+),?$/.exec(
        clean,
      );
    if (dm) {
      const val = dm[2].trim();
      if (val.length <= 32) defaults[dm[1]] = val;
    }
  }
  return defaults;
}

function extractFileDescription(src, fallback) {
  // Check top JSDoc or block comment summarizing the component
  const block = src.slice(0, 1200).match(/\/\*[\s\S]*?\*\//);
  if (block) {
    const firstLine = block[0]
      .replace(/^\/\*+|\*+\/$/g, "")
      .split("\n")
      .map((l) => l.replace(/^\s*\*\s?/, "").trim())
      .find(
        (l) => l && !l.startsWith("Adapted from") && !l.startsWith("·") && !l.startsWith("eslint"),
      );
    if (firstLine && firstLine.length >= 16 && firstLine.length <= 180) {
      return firstLine.replace(/\s+–\s+/, " — ");
    }
  }
  return fallback;
}

function escapeYaml(str) {
  return JSON.stringify(str.replace(/\s+/g, " ").trim());
}

function escapeTableCode(str) {
  const shortened = str.length > 90 ? `${str.slice(0, 87)}...` : str;
  return shortened.replaceAll("|", "\\|").replaceAll("`", "'");
}

function escapeMdxText(str) {
  return str
    .replaceAll("|", "\\|")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("{", "\\{")
    .replaceAll("}", "\\}");
}

function groupSlugs(section, slugs) {
  const available = new Set(slugs);
  const groups = Object.entries(catalogGroups[section.id]).map(([name, members]) => {
    for (const slug of members) {
      if (!available.delete(slug)) {
        throw new Error(`Unknown or repeated catalog entry: ${section.id}/${slug}`);
      }
    }
    return [name, members];
  });
  if (available.size) groups.push([`More ${section.title.toLowerCase()}`, [...available]]);
  return groups;
}

function writeCatalogIndex(section, outDir, groups) {
  const lines = [
    "---",
    `title: ${escapeYaml(section.title)}`,
    `description: ${escapeYaml(section.catalogDescription)}`,
    "---",
    "",
    "{/* Generated by scripts/generate-mdx.mjs. */}",
    "",
  ];
  if (section.id === "screens") {
    lines.push("<ScreenWorkflows />", "");
  }
  for (const [name] of groups) {
    lines.push(
      `## ${name}`,
      "",
      `<CatalogList section="${section.id}" group=${JSON.stringify(name)} />`,
      "",
    );
  }
  fs.writeFileSync(path.join(outDir, "index.mdx"), lines.join("\n"));
}

// Write top-level content/meta.json
fs.mkdirSync(contentDir, { recursive: true });
fs.writeFileSync(
  path.join(contentDir, "meta.json"),
  JSON.stringify(
    {
      title: "Voidmix UI",
      pages: [
        "index",
        "installation",
        "design-system",
        "theming",
        "icons",
        "mcp",
        "---Library---",
        "components",
        "blocks",
        "screens",
        "illustrations",
        "motion",
        "charts",
        "native",
      ],
    },
    null,
    2,
  ) + "\n",
);

let created = 0;
let skipped = 0;

for (const section of SECTIONS) {
  const srcDir =
    section.id === "screens"
      ? path.join(docsDir, "src/screens")
      : path.join(root, "packages/ui/src", section.id);
  const outDir = path.join(contentDir, section.id);
  fs.mkdirSync(outDir, { recursive: true });

  const slugs = fs
    .readdirSync(srcDir)
    .filter((f) => f.endsWith(".tsx"))
    .map((f) => f.slice(0, -4))
    .sort((a, b) =>
      catalogMetadata(section.id, a).title.localeCompare(catalogMetadata(section.id, b).title),
    );
  const groups = groupSlugs(section, slugs);
  writeCatalogIndex(section, outDir, groups);

  fs.writeFileSync(
    path.join(outDir, "meta.json"),
    JSON.stringify(
      {
        title: section.title,
        defaultOpen: false,
        pages: groups.flatMap(([name, members]) => {
          const nested = catalogFolders[section.id]?.[name];
          const folder = section.id === "components" ? componentCategoryFolders[name] : nested;
          if (!folder) return [`---${name}---`, ...members];

          const folderDir = path.join(outDir, folder);
          fs.mkdirSync(folderDir, { recursive: true });
          const pages = nested ? members : [];
          fs.writeFileSync(
            path.join(folderDir, "meta.json"),
            JSON.stringify({ title: name, pages }, null, 2) + "\n",
          );
          const index = path.join(folderDir, "index.mdx");
          if (!fs.existsSync(index)) {
            fs.writeFileSync(
              index,
              [
                "---",
                `title: ${escapeYaml(name)}`,
                "---",
                "",
                section.id === "components"
                  ? `<ComponentCategory group=${JSON.stringify(name)} />`
                  : `<CatalogList section="${section.id}" group=${JSON.stringify(name)} />`,
                "",
              ].join("\n"),
            );
          }
          return nested ? [folder] : [folder, ...members];
        }),
      },
      null,
      2,
    ) + "\n",
  );

  for (const slug of slugs) {
    const outPath = path.join(contentDir, catalogDocPath(section.id, slug) + ".mdx");
    if (onlyMissing && fs.existsSync(outPath)) {
      skipped++;
      continue;
    }

    const src = fs.readFileSync(path.join(srcDir, `${slug}.tsx`), "utf8");
    const metadata = catalogMetadata(section.id, slug);
    const { title } = metadata;
    const exportName = catalogExportName(section.id, slug);
    const description = metadata.description ?? extractFileDescription(src, section.description);
    const props = parseProps(extractPropsBody(src, exportName));
    const defaults = extractDefaults(src, exportName);

    const importPath =
      section.id === "screens" ? `@/screens/${slug}` : `@voidmix/ui/${section.id}/${slug}`;
    const exampleRel = `src/examples/${slug}.tsx`;
    let previewBlock;
    if (fs.existsSync(path.join(docsDir, exampleRel))) {
      previewBlock = [
        `<ComponentPreview id="${section.id}/${slug}">`,
        `<include cwd lang="tsx" meta='title="examples/${slug}.tsx"'>${exampleRel}</include>`,
        `</ComponentPreview>`,
      ];
    } else {
      previewBlock = [
        `<ComponentPreview id="${section.id}/${slug}">`,
        "",
        `\`\`\`tsx title="examples/${slug}.tsx"`,
        `import { ${exportName} } from "${importPath}";`,
        "",
        `export default function Example() {`,
        `  return <${exportName} />;`,
        `}`,
        "```",
        "",
        `</ComponentPreview>`,
      ];
    }

    const lines = [
      "---",
      `title: ${escapeYaml(title)}`,
      `description: ${escapeYaml(description)}`,
      ...(section.id === "screens" ? ["full: true"] : []),
      "---",
      "",
      ...previewBlock,
      "",
      "## Usage",
      "",
      "```tsx",
      `import { ${exportName} } from "${importPath}";`,
      "```",
    ];

    if (props.length > 0) {
      lines.push(
        "",
        "## Props",
        "",
        "| Prop | Type | Default | Description |",
        "| --- | --- | --- | --- |",
      );
      for (const p of props) {
        const nameCell = p.optional ? `\`${p.name}\`` : `\`${p.name}\`*`;
        const typeCell = `\`${escapeTableCode(p.type)}\``;
        const defVal = defaults[p.name];
        const defCell = defVal ? `\`${escapeTableCode(defVal)}\`` : "—";
        const descCell = p.description ? escapeMdxText(p.description) : "—";
        lines.push(`| ${nameCell} | ${typeCell} | ${defCell} | ${descCell} |`);
      }
    }

    lines.push("");
    fs.writeFileSync(outPath, lines.join("\n"));
    created++;
  }
}

console.log(`Generated ${created} MDX files (${skipped} skipped).`);
