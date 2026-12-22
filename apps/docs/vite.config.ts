import { workspacePreview, writeWorkspace } from "./workspace-preview.ts";
import { downloadsPlugin } from "./source-bundles.ts";
import { writeContracts } from "../../scripts/component-contracts.ts";
import { isCatalogFolder } from "../../scripts/catalog-identity.ts";
import { readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import tailwind from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import mdx from "fumadocs-mdx/vite";
import { nitro } from "nitro/vite";
import { defaultClientConditions, defaultServerConditions, defineConfig } from "vite";
import { writeCloudflareWorkerOutput } from "./cloudflare-worker.ts";
import { previewStylesPlugin } from "./preview-styles.ts";
import { screenSourcesPlugin } from "./screen-sources.ts";
import { writeShadcnRegistryFiles } from "./shadcn-registry.ts";
import { shadowStylesPlugin } from "./shadow-styles.ts";
import * as sourceConfig from "./source.config.ts";

const appDir = dirname(fileURLToPath(import.meta.url));
const contentDir = join(appDir, "content");

function collectDocPaths(dir: string, root = dir): string[] {
  const paths: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      paths.push(...collectDocPaths(full, root));
      continue;
    }
    if (!/\.(?:mdx|md)$/.test(entry.name)) continue;
    const rel = relative(root, full)
      .replaceAll("\\", "/")
      .replace(/\.(?:mdx|md)$/, "");
    const routePath =
      rel === "index"
        ? "/"
        : rel.endsWith("/index")
          ? `/${rel.slice(0, -"/index".length)}`
          : `/${rel}`;
    paths.push(routePath);
  }
  return paths.sort();
}

const docPaths = collectDocPaths(contentDir);

type CatalogSection = "components" | "blocks" | "screens" | "illustrations" | "motion";

const catalogCounts: Record<CatalogSection, number> = {
  components: 0,
  blocks: 0,
  screens: 0,
  illustrations: 0,
  motion: 0,
};
const allCatalogPreviewPaths: string[] = [];
for (const routePath of docPaths) {
  const [, section, slug, member] = routePath.split("/");
  if (slug && section in catalogCounts && (member || !isCatalogFolder(section, slug))) {
    catalogCounts[section as CatalogSection] += 1;
    allCatalogPreviewPaths.push(`/preview/${section}/${member ?? slug}`);
  }
}

const llmsMarkdownPaths = [
  "/llms/index.md",
  ...docPaths.filter((path) => path !== "/").map((path) => `/llms${path}.md`),
];

const buildRevision = process.env.VOIDMIX_GIT_COMMIT_SHA || process.env.GITHUB_SHA || "";

const prerenderPaths = [
  "/",
  "/create",
  ...docPaths.map((path) => (path === "/" ? "/docs" : `/docs${path}`)),
  ...[...new Set(allCatalogPreviewPaths)].sort(),
  "/search.json",
  "/docs-manifest.json",
  "/llms.txt",
  ...llmsMarkdownPaths,
];

export default defineConfig(({ command }) => ({
  define: {
    __CATALOG_COUNTS__: JSON.stringify(catalogCounts),
    __NATIVE_COUNT__: JSON.stringify(
      docPaths.filter((p) => p.startsWith("/native/components/")).length,
    ),
    __VOIDMIX_REVISION__: JSON.stringify(buildRevision),
    global: "globalThis",
  },
  resolve: {
    conditions: ["source", ...defaultClientConditions],
    alias: [
      { find: "@", replacement: resolve(appDir, "src") },
      { find: "collections", replacement: resolve(appDir, ".source") },
      // Keep icons from lazy previews out of the initial page bundle.
      {
        find: /^@hugeicons\/core-free-icons$/,
        replacement: "@hugeicons/core-free-icons/index.barrel",
      },
      { find: /^react-native$/, replacement: resolve(appDir, "src/docs/rnw-bridge.tsx") },
      { find: /^uniwind$/, replacement: resolve(appDir, "src/docs/uniwind-shim.ts") },
    ],
  },
  ssr: {
    resolve: {
      conditions: ["source", ...defaultServerConditions],
      externalConditions: ["source", "node"],
    },
  },
  plugins: [
    {
      name: "voidmix-rnw-cascade-layer",
      enforce: "pre",
      resolveId(source, importer) {
        if (
          source === "./createOrderedCSSStyleSheet" &&
          importer
            ?.replaceAll("\\", "/")
            .endsWith("react-native-web/dist/exports/StyleSheet/dom/index.js")
        ) {
          return resolve(appDir, "src/docs/rnw-ordered-sheet.ts");
        }
        return null;
      },
    },
    workspacePreview(appDir),
    downloadsPlugin(appDir),
    mdx(sourceConfig),
    tailwind(),
    previewStylesPlugin(appDir),
    screenSourcesPlugin(appDir),
    shadowStylesPlugin(appDir),
    tanstackStart(),
    command === "build" &&
      nitro({
        preset: "cloudflare-module",
        static: true,
        compressPublicAssets: false,
        prerender: {
          routes: prerenderPaths,
          crawlLinks: false,
          concurrency: 15,
          failOnError: true,
        },
        hooks: {
          async compiled(nitroInstance) {
            await writeShadcnRegistryFiles(
              appDir,
              join(nitroInstance.options.output.publicDir, "r"),
            );
            writeContracts(
              resolve(appDir, "../.."),
              join(nitroInstance.options.output.publicDir, "r", "contracts"),
            );
            await writeWorkspace(appDir, nitroInstance.options.output.publicDir);
            await writeCloudflareWorkerOutput(
              appDir,
              nitroInstance.options.output.dir,
              nitroInstance.options.output.publicDir,
              buildRevision,
            );
          },
        },
        routeRules: {
          "/**": {
            headers: {
              "referrer-policy": "same-origin",
              "x-content-type-options": "nosniff",
              "x-frame-options": "SAMEORIGIN",
            },
          },
          "/assets/**": { headers: { "cache-control": "public, max-age=31536000, immutable" } },
          "/r/**": {
            headers: {
              "access-control-allow-origin": "*",
              "cache-control": "public, max-age=300, stale-while-revalidate=86400",
            },
          },
          "/llms/**": {
            headers: {
              "content-type": "text/markdown; charset=utf-8",
              "cache-control": "public, max-age=300, stale-while-revalidate=86400",
            },
          },
          "/llms.txt": {
            headers: {
              "content-type": "text/plain; charset=utf-8",
              "cache-control": "public, max-age=300, stale-while-revalidate=86400",
            },
          },
          "/search.json": {
            headers: { "cache-control": "public, max-age=300, stale-while-revalidate=86400" },
          },
          "/docs-manifest.json": {
            headers: { "cache-control": "public, max-age=300, stale-while-revalidate=86400" },
          },
          "/favicon.svg": { headers: { "cache-control": "public, max-age=86400" } },
          "/logo.svg": { headers: { "cache-control": "public, max-age=86400" } },
          "/logo-mark.svg": { headers: { "cache-control": "public, max-age=86400" } },
          "/healthz": { headers: { "cache-control": "no-store" } },
        },
      }),
    react(),
  ],
  optimizeDeps: {
    include: ["@fumadocs/base-ui > lucide-react", "@tanstack/react-form"],
  },
  server: {
    host: "127.0.0.1",
    port: 3000,
  },
}));
