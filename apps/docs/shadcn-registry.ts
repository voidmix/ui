import { writeSourceBundles } from "./source-bundles.ts";
import { catalogMetadata } from "../../scripts/catalog-metadata.ts";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, posix, relative, resolve } from "node:path";
import { normalizePath } from "vite";
import { createScreenSourceCatalog } from "./screen-source-catalog.ts";
import { readImportSpecifiers, resolveLocalFile } from "./source-imports.ts";

const require = createRequire(import.meta.url);
const tailwindRequire = createRequire(require.resolve("@tailwindcss/vite"));
const { compile } = tailwindRequire("@tailwindcss/node") as {
  compile: (
    css: string,
    options: { base: string; onDependency: (file: string) => void },
  ) => Promise<{ build: (candidates: string[]) => string }>;
};

export const librarySections = ["components", "blocks", "illustrations", "motion"] as const;
export type RegistrySection = (typeof librarySections)[number] | "screens";

export interface RegistryIndexEntry {
  name: string;
  section: RegistrySection | "theme";
  categories: string[];
  type: string;
  title: string;
  description: string;
  dependencies: string[];
  files: Array<{ path: string; type: string }>;
}

function packageFromSpecifier(specifier: string): string | undefined {
  if (specifier.startsWith(".") || specifier.startsWith("@/") || specifier.startsWith("node:")) {
    return undefined;
  }
  const pkg = specifier.startsWith("@")
    ? specifier.split("/").slice(0, 2).join("/")
    : specifier.split("/")[0];
  if (pkg === "react" || pkg === "react-dom") return undefined;
  return pkg;
}

function buildThemeRegistryItem(): { json: string; index: RegistryIndexEntry } {
  const item = {
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    name: "theme",
    type: "registry:style",
    title: "Voidmix UI Theme Extensions",
    description:
      "Adds Voidmix UI semantic status tokens, control sizing, elevation shadows, and shared keyframes without overriding your base shadcn palette.",
    dependencies: ["tw-animate-css"],
    cssVars: {
      theme: {
        "color-destructive-soft": "var(--destructive-soft)",
        "color-info": "var(--info)",
        "color-info-foreground": "var(--info-foreground)",
        "color-info-soft": "var(--info-soft)",
        "color-success": "var(--success)",
        "color-success-foreground": "var(--success-foreground)",
        "color-success-soft": "var(--success-soft)",
        "color-warning": "var(--warning)",
        "color-warning-foreground": "var(--warning-foreground)",
        "color-warning-soft": "var(--warning-soft)",
        "spacing-control-sm": "2rem",
        "spacing-control-md": "2.5rem",
        "spacing-control-lg": "3rem",
        "radius-control": "0.5rem",
        "radius-panel": "0.875rem",
        "shadow-xs": "0 1px 2px rgb(20 19 18 / 0.05), 0 0 0 1px rgb(20 19 18 / 0.03)",
        "shadow-card": "0 1px 2px rgb(0 0 0 / 0.05), 0 6px 20px -10px rgb(0 0 0 / 0.14)",
        "shadow-float": "0 3px 9px rgb(0 0 0 / 0.08), 0 20px 60px -20px rgb(0 0 0 / 0.28)",
        "animate-accordion-down": "accordion-down 0.2s ease-out",
        "animate-accordion-up": "accordion-up 0.2s ease-out",
        "animate-status-pulse": "status-pulse 1.8s ease-in-out infinite",
        "animate-spinner-ray": "spinner-ray 0.9s linear infinite",
        "animate-thinking-dot": "thinking-dot 1.2s ease-in-out infinite",
        "animate-skeleton-sweep": "skeleton-sweep 1.6s cubic-bezier(0.22, 1, 0.36, 1) infinite",
      },
      light: {
        "destructive-soft": "#fee2e2",
        info: "#1d4ed8",
        "info-foreground": "#ffffff",
        "info-soft": "#eff6ff",
        success: "#15803d",
        "success-foreground": "#ffffff",
        "success-soft": "#ecfdf5",
        warning: "#b45309",
        "warning-foreground": "#ffffff",
        "warning-soft": "#fffbeb",
        "ui-teal": "#0f766e",
        "ui-cyan": "#0e7490",
        "ui-pink": "#be185d",
        "ui-indigo": "#4338ca",
        "ui-violet": "#6d28d9",
        "ui-tilt-glare": "color-mix(in srgb, white 32%, transparent)",
      },
      dark: {
        "destructive-soft": "#36191c",
        info: "#60a5fa",
        "info-foreground": "#0c1f3a",
        "info-soft": "#172844",
        success: "#4ade80",
        "success-foreground": "#092616",
        "success-soft": "#143322",
        warning: "#fbbf24",
        "warning-foreground": "#2b1d06",
        "warning-soft": "#382810",
        "ui-teal": "#2dd4bf",
        "ui-cyan": "#38bdf8",
        "ui-pink": "#f472b6",
        "ui-indigo": "#818cf8",
        "ui-violet": "#a78bfa",
        "ui-tilt-glare": "color-mix(in srgb, white 14%, transparent)",
      },
    },
    css: {
      "@keyframes accordion-down": {
        from: { height: "0" },
        to: { height: "var(--accordion-panel-height)" },
      },
      "@keyframes accordion-up": {
        from: { height: "var(--accordion-panel-height)" },
        to: { height: "0" },
      },
      "@keyframes status-pulse": { "50%": { opacity: "0.48" } },
      "@keyframes spinner-ray": { "0%": { opacity: "1" }, "100%": { opacity: "0.18" } },
      "@keyframes thinking-dot": {
        "0%, 100%": { opacity: "0.22" },
        "50%": { opacity: "1" },
      },
      "@keyframes skeleton-sweep": {
        "0%": { translate: "-100% 0" },
        "60%, 100%": { translate: "100% 0" },
      },
      "@keyframes fade-in": { from: { opacity: "0" } },
      "@keyframes fade-half": { from: { opacity: "0.45" }, to: { opacity: "1" } },
      "@keyframes blink": { "0%, 100%": { opacity: "1" }, "50%": { opacity: "0.2" } },
      "@keyframes pulse-soft": { "50%": { opacity: "0.35" } },
      "@keyframes shimmer": {
        from: { "background-position": "100% 0" },
        to: { "background-position": "0 0" },
      },
      "@keyframes shimmer-sweep": {
        from: { "background-position": "-100% 0" },
        to: { "background-position": "200% 0" },
      },
      "@keyframes shimmer-glint": {
        to: { "background-position": "calc(100% + 60px) 0" },
      },
      "@keyframes stroke-draw": {
        from: { "stroke-dashoffset": "1" },
        to: { "stroke-dashoffset": "0" },
      },
      "@keyframes stroke-to-zero": { to: { "stroke-dashoffset": "0" } },
      "@keyframes stroke-from-one": { from: { "stroke-dashoffset": "1" } },
      "@keyframes clip-reveal": {
        from: { "clip-path": "inset(0 100% 0 0 round 4px)" },
        to: { "clip-path": "inset(0 0 0 0 round 4px)" },
      },
      "@keyframes scale-y": { from: { transform: "scaleY(0)" } },
    },
  };

  return {
    json: JSON.stringify(item, null, 2) + "\n",
    index: {
      name: item.name,
      section: "theme",
      categories: ["theme"],
      type: item.type,
      title: item.title,
      description: item.description,
      dependencies: item.dependencies,
      files: [],
    },
  };
}

function registryTypeForLibraryFile(relPath: string): string {
  if (relPath.startsWith("hooks/")) return "registry:hook";
  if (relPath.startsWith("lib/") || relPath.startsWith("internal/")) return "registry:lib";
  if (relPath.startsWith("ui/")) return "registry:ui";
  return "registry:component";
}

function registryItemTypeForSection(section: RegistrySection): string {
  if (section === "blocks" || section === "screens") return "registry:block";
  if (section === "components") return "registry:ui";
  return "registry:component";
}

export async function buildFullShadcnRegistry(
  appDir: string,
  screenFilesBySlug: Record<string, string[]>,
  screenSources: Map<string, string>,
) {
  const uiSrcDir = resolve(appDir, "../../packages/ui/src");
  const compiledCssCache = new Map<string, Promise<string>>();

  async function readLibraryFile(absPath: string): Promise<string> {
    if (!absPath.endsWith(".css")) return readFileSync(absPath, "utf8");
    let pending = compiledCssCache.get(absPath);
    if (!pending) {
      pending = (async () => {
        const raw = readFileSync(absPath, "utf8");
        if (!raw.includes("@variant") && !raw.includes("@reference")) return raw;
        const compiled = await compile(raw, {
          base: dirname(absPath),
          onDependency() {},
        });
        return compiled.build([]);
      })();
      compiledCssCache.set(absPath, pending);
    }
    return pending;
  }

  // Canonical files (<section>/<slug>.json) plus flat /r/<slug>.json aliases and registry.json
  const files = new Map<string, string>();
  const slugMap: Record<string, string> = {};
  const indexItems: RegistryIndexEntry[] = [];

  // 1. Theme extension item
  const theme = buildThemeRegistryItem();
  files.set("theme.json", theme.json);
  indexItems.push(theme.index);

  // 2. Library entries (components, blocks, illustrations, motion)
  for (const section of librarySections) {
    const dir = join(uiSrcDir, section);
    if (!existsSync(dir)) continue;
    const entryFiles = readdirSync(dir)
      .filter((name) => name.endsWith(".tsx"))
      .sort();

    for (const fileName of entryFiles) {
      const slug = fileName.slice(0, -4);
      const entryFile = join(dir, fileName);
      const visited = new Set<string>();
      const queue = [entryFile];
      const deps = new Set<string>();
      const itemFiles: Array<{ path: string; type: string; target: string; content: string }> = [];

      while (queue.length > 0) {
        const current = queue.shift()!;
        if (visited.has(current)) continue;
        visited.add(current);

        const rel = normalizePath(relative(uiSrcDir, current));
        if (rel.startsWith("../")) continue;

        const content = await readLibraryFile(current);
        itemFiles.push({
          path: posix.join("voidmix", rel),
          type: registryTypeForLibraryFile(rel),
          target: posix.join("components/voidmix", rel),
          content,
        });

        if (current.endsWith(".css")) continue;
        for (const specifier of readImportSpecifiers(content)) {
          if (specifier.startsWith(".")) {
            const target = resolveLocalFile(resolve(dirname(current), specifier));
            if (target && !visited.has(target)) queue.push(target);
            continue;
          }
          const pkg = packageFromSpecifier(specifier);
          if (pkg) deps.add(pkg);
        }
      }

      const { title, description } = catalogMetadata(section, slug);
      const dependencies = [...deps].sort();
      const type = registryItemTypeForSection(section);

      const json =
        JSON.stringify(
          {
            $schema: "https://ui.shadcn.com/schema/registry-item.json",
            name: slug,
            type,
            title,
            description: description ?? title,
            categories: [section],
            dependencies,
            files: itemFiles,
          },
          null,
          2,
        ) + "\n";

      const canonicalPath = `${section}/${slug}.json`;
      files.set(canonicalPath, json);
      slugMap[slug] = canonicalPath;
      indexItems.push({
        name: slug,
        section,
        categories: [section],
        type,
        title,
        description: description ?? title,
        dependencies,
        files: itemFiles.map(({ path, type: fileType }) => ({ path, type: fileType })),
      });
    }
  }

  // 3. Screen entries
  for (const [slug, filePaths] of Object.entries(screenFilesBySlug).sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const deps = new Set<string>();
    const itemFiles: Array<{ path: string; type: string; target: string; content: string }> = [];

    for (const relPath of filePaths) {
      const content = screenSources.get(relPath);
      if (content === undefined) continue;
      for (const spec of readImportSpecifiers(content)) {
        const pkg = packageFromSpecifier(spec);
        if (pkg) deps.add(pkg);
      }
      itemFiles.push({
        path: `screens/${relPath}`,
        type: relPath.startsWith("internal/") ? "registry:lib" : "registry:component",
        target: `components/screens/${relPath}`,
        content,
      });
    }

    const { title, description } = catalogMetadata("screens", slug);
    const dependencies = [...deps].sort();

    const json =
      JSON.stringify(
        {
          $schema: "https://ui.shadcn.com/schema/registry-item.json",
          name: slug,
          type: "registry:block",
          title,
          description: description ?? title,
          categories: ["screens"],
          dependencies,
          files: itemFiles,
        },
        null,
        2,
      ) + "\n";

    const canonicalPath = `screens/${slug}.json`;
    files.set(canonicalPath, json);
    slugMap[slug] = canonicalPath;
    indexItems.push({
      name: slug,
      section: "screens",
      categories: ["screens"],
      type: "registry:block",
      title,
      description: description ?? title,
      dependencies,
      files: itemFiles.map(({ path, type }) => ({ path, type })),
    });
  }

  const indexJson =
    JSON.stringify(
      {
        $schema: "https://ui.shadcn.com/schema/registry.json",
        name: "voidmix-ui",
        homepage: "https://ui.voidmix.com",
        items: indexItems,
      },
      null,
      2,
    ) + "\n";

  for (const [slug, canonicalPath] of Object.entries(slugMap)) {
    const flatPath = `${slug}.json`;
    const content = files.get(canonicalPath);
    if (content && !files.has(flatPath)) {
      files.set(flatPath, content);
    }
  }

  files.set("index.json", indexJson);
  files.set("registry.json", indexJson);
  return { files, indexItems };
}

export async function writeShadcnRegistryFiles(appDir: string, outputDir: string) {
  const { filesByScreen, sources } = await createScreenSourceCatalog(appDir);
  await writeSourceBundles(appDir, join(outputDir, "../downloads"), { filesByScreen, sources });
  const { files } = await buildFullShadcnRegistry(appDir, filesByScreen, sources);
  for (const [relPath, content] of files) {
    const dest = join(outputDir, relPath);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, content);
  }
}
