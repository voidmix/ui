import { isCatalogFolder } from "../../../../scripts/catalog-identity";
import type * as PageTree from "fumadocs-core/page-tree";
import { docs } from "collections/server";
import { createFromSource } from "fumadocs-core/search/server";
import { loader } from "fumadocs-core/source";

function groupComponentPages(folder: PageTree.Folder): PageTree.Folder {
  const children: PageTree.Node[] = [];
  let group: PageTree.Folder | undefined;

  for (const child of folder.children) {
    if (
      child.type === "folder" &&
      child.index?.url.startsWith("/docs/components/") &&
      isCatalogFolder("components", child.index.url.slice("/docs/components/".length))
    ) {
      group = { ...child, children: [...child.children] };
      children.push(group);
    } else if (child.type === "separator" && child.name) {
      group = { ...child, type: "folder", name: child.name, defaultOpen: false, children: [] };
      children.push(group);
    } else {
      (group?.children ?? children).push(child);
    }
  }

  return { ...folder, children };
}

export const source = loader({
  baseUrl: "/docs",
  source: docs.toFumadocsSource(),
  pageTree: {
    transformers: [
      {
        folder: (node) =>
          node.index?.url === "/docs/components" ? groupComponentPages(node) : node,
      },
    ],
  },
});

export const searchServer = createFromSource(source);

export function getSidebarPageTree(): PageTree.Root {
  const tree = source.getPageTree();
  const uiChildren: PageTree.Node[] = [];
  let screensFolder: PageTree.Folder | undefined;
  let illustrationsFolder: PageTree.Folder | undefined;
  let chartsFolder: PageTree.Folder | undefined;
  let nativeFolder: PageTree.Folder | undefined;

  for (const node of tree.children) {
    if (node.type === "folder" && node.index?.url === "/docs/screens") {
      screensFolder = node;
      continue;
    }
    if (node.type === "folder" && node.index?.url === "/docs/illustrations") {
      illustrationsFolder = node;
      continue;
    }
    if (node.type === "folder" && node.index?.url === "/docs/charts") {
      chartsFolder = node;
      continue;
    }
    if (node.type === "folder" && node.index?.url === "/docs/native") {
      nativeFolder = node;
      continue;
    }
    uiChildren.push(node);
  }

  const roots: PageTree.Node[] = [
    {
      $id: "root:ui",
      type: "folder",
      name: "UI Kit",
      description: "Components, blocks & motion",
      root: true,
      children: uiChildren,
    },
  ];

  if (screensFolder) {
    const overview: PageTree.Item = {
      type: "page",
      name: "Overview",
      url: "/docs/screens",
    };
    roots.push({
      ...screensFolder,
      $id: "root:screens",
      name: "Screens",
      description: `${__CATALOG_COUNTS__.screens} examples, organized by workflow`,
      root: true,
      index: undefined,
      children: [overview, ...screensFolder.children],
    });
  }

  if (illustrationsFolder) {
    const overview: PageTree.Item = {
      type: "page",
      name: "Overview",
      url: "/docs/illustrations",
    };
    roots.push({
      ...illustrationsFolder,
      $id: "root:illustrations",
      name: "Illustrations",
      description: `${__CATALOG_COUNTS__.illustrations} animated product scenes`,
      root: true,
      index: undefined,
      children: [overview, ...illustrationsFolder.children],
    });
  }

  if (chartsFolder) {
    const overview: PageTree.Item = {
      type: "page",
      name: "Overview",
      url: "/docs/charts",
    };
    roots.push({
      ...chartsFolder,
      $id: "root:charts",
      name: "Charts",
      description: "@voidmix/charts · Recharts v3",
      root: true,
      index: undefined,
      children: [overview, ...chartsFolder.children],
    });
  }

  if (nativeFolder) {
    const overview: PageTree.Item = {
      type: "page",
      name: "Overview",
      url: "/docs/native",
    };
    roots.push({
      ...nativeFolder,
      $id: "root:native",
      name: "React Native",
      description: "@voidmix/ui-native · Uniwind + Tailwind v4",
      root: true,
      index: undefined,
      children: [overview, ...nativeFolder.children],
    });
  }

  return { ...tree, children: roots };
}
