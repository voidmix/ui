import {
  catalogGroups,
  componentCategoryFolders,
  componentCategoryName,
} from "../../../../scripts/catalog-identity";
import { catalogMetadata } from "../../../../scripts/catalog-metadata";
import { entries, entryById, sections, type Section } from "./entries";
import { source } from "./source";

const sectionOrder: Section[] = ["components", "blocks", "screens", "illustrations", "motion"];

const guides = [
  {
    slug: "index",
    title: "Overview",
    description: "Catalog structure and interactive preview guide.",
  },
  {
    slug: "react",
    title: "React UI",
    description: "Build a workspace settings form or an editable product homepage.",
  },
  {
    slug: "agent",
    title: "Agent UI",
    description: "Connect chat, approvals and a dashboard.",
  },
  {
    slug: "workspace",
    title: "Workspace starter",
    description:
      "Editable app templates, task views, schema forms, agent streams, editors and the source registry.",
  },
  {
    slug: "installation",
    title: "Installation",
    description: "Add @voidmix/ui to a React 19 and Tailwind CSS v4 project.",
  },
  {
    slug: "design-system",
    title: "Design System",
    description: "Active theme tokens, an interactive approval flow, and narrow layout examples.",
  },
  {
    slug: "design-system/tokens",
    title: "Token reference",
    description: "Live color, typography, sizing, elevation, and focus tokens.",
  },
  {
    slug: "design-system/narrow-layouts",
    title: "Narrow layouts",
    description: "Responsive patterns for long titles, period controls, and wide tables.",
  },
  {
    slug: "theming",
    title: "Theming",
    description: "Light/dark tokens, scoped theme overrides, and OverlayContainer.",
  },
  {
    slug: "tanstack-form",
    title: "TanStack Form",
    description: "Bind Voidmix controls to typed fields and validate related values.",
  },
  {
    slug: "icons",
    title: "Animated Icons",
    description: "Motion-powered icon components and MotionRoot tempo control.",
  },
  {
    slug: "mcp",
    title: "MCP",
    description:
      "Set up your coding agent to find, inspect, and install Voidmix UI from the shadcn registry.",
  },
] as const;

export function buildLlmsTxt(): string {
  const descriptions = new Map<string, string>();
  for (const page of source.getPages()) {
    const key = page.slugs.length ? page.slugs.join("/") : "index";
    if (page.data.description) descriptions.set(key, page.data.description);
  }

  const lines: string[] = [
    "# Voidmix UI",
    "",
    "> React 19 UI components, blocks, full screens, illustrations, and motion primitives built on Base UI, Tailwind CSS v4, and Motion.",
    "",
    "## Quick Start",
    "",
    "- Package: `@voidmix/ui` (peer deps: `react@^19`, `react-dom@^19`, `tailwindcss@^4`)",
    "- Vite apps should register `voidmix()` from `@voidmix/ui/vite` and import `@voidmix/ui/theme.css` after Tailwind.",
    '- Without the plugin, also add `@import "@voidmix/ui/source.css";` or use `@voidmix/ui/styles.css` alone.',
    "- Subpath imports: `@voidmix/ui/components/<slug>`, `@voidmix/ui/blocks/<slug>`, `@voidmix/ui/illustrations/<slug>`, `@voidmix/ui/motion/<slug>`, `@voidmix/ui/icons`",
    "- [Workspace settings](/downloads/react.zip), [product homepage](/downloads/product-page.zip) and [Agent workspace](/downloads/agent-workflows.zip) use the same @voidmix/ui package.",
    "- [Workflow source library](/workspace/library.html) lists installable solutions. Inspect files and dependencies with plan_install before writing. Read an individual file with bun voidmix.ts inspect solution/approvals --file features/decisions.ts --registry https://ui.voidmix.com/downloads/registry.json. See [installation and upgrades](/llms/workspace.md).",
    "- Editable source: /downloads/blocks/<slug>.zip and /downloads/screens/<slug>.zip. Preview with node add-source.mjs <src-directory> before using --write.",
    "- Scoped / Shadow DOM overlays: wrap subtree with `<OverlayContainer value={containerRef}>` from `@voidmix/ui`.",
    "- Per-page Markdown: fetch `/llms/<path>.md` (for example `/llms/components/button.md`).",
    "",
    "## Guides",
    "",
  ];

  for (const guide of guides) {
    const desc = descriptions.get(guide.slug) ?? guide.description;
    lines.push(`- [${guide.title}](/llms/${guide.slug}.md): ${desc}`);
  }

  lines.push("", "## Component categories", "");
  for (const [category, folder] of Object.entries(componentCategoryFolders)) {
    const path = `components/${folder}`;
    const description = descriptions.get(path);
    lines.push(`- [${category}](/llms/${path}.md)${description ? ` — ${description}` : ""}`);
  }

  for (const section of sectionOrder) {
    const sectionEntries = entries.filter((entry) => entry.section === section);
    lines.push("", `## ${sections[section]} (${sectionEntries.length})`, "");
    for (const entry of sectionEntries) {
      const desc = descriptions.get(entry.docsPath);
      const suffix = desc ? ` — ${desc}` : "";
      const location =
        section === "screens" ? `apps/docs/src/${entry.id}.tsx` : `@voidmix/ui/${entry.id}`;
      lines.push(`- [${entry.title}](/llms/${entry.docsPath}.md) (\`${location}\`)${suffix}`);
    }
  }

  const nativePages = source
    .getPages()
    .filter((page) => page.slugs[0] === "native")
    .sort((a, b) => a.slugs.join("/").localeCompare(b.slugs.join("/")));
  if (nativePages.length > 0) {
    lines.push("", `## React Native (@voidmix/ui-native) (${nativePages.length})`, "");
    for (const page of nativePages) {
      const docPath = page.slugs.join("/");
      const desc = page.data.description ? ` — ${page.data.description}` : "";
      lines.push(`- [${page.data.title}](/llms/${docPath}.md)${desc}`);
    }
  }

  lines.push("");
  return lines.join("\n");
}

export async function buildPageMarkdown(rawPath: string): Promise<string | null> {
  const normalized = rawPath.replace(/^\/+|\/+$/g, "").replace(/\.md$/i, "");
  const slugs = !normalized || normalized === "index" ? [] : normalized.split("/").filter(Boolean);
  const page = source.getPage(slugs);
  if (!page) return null;

  const [section, folder] = page.slugs;
  const group =
    section === "components" && page.slugs.length === 2 ? componentCategoryName(folder) : undefined;
  const body = group
    ? catalogGroups.components[group]
        .flatMap((slug) => {
          const entry = entryById.get(`components/${slug}`);
          if (!entry) return [];
          return [
            `- [${entry.title}](/llms/${entry.docsPath}.md) — ${catalogMetadata("components", slug).description}`,
          ];
        })
        .join("\n")
    : await page.data.getText("processed");
  const header = [
    `# ${page.data.title}`,
    "",
    ...(page.data.description ? [`> ${page.data.description}`, ""] : []),
    `URL: ${page.url}`,
    "",
    ...((section === "blocks" || section === "screens") && folder
      ? [`[Download editable source](/downloads/${section}/${folder}.zip)`, ""]
      : []),
    body.trim(),
    "",
  ];
  return header.join("\n");
}
