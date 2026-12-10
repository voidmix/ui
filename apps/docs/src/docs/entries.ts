import type { ComponentType, ExoticComponent } from "react";
import {
  catalogDocPath,
  catalogExportName,
  catalogTitle,
} from "../../../../scripts/catalog-identity";

export const sections = {
  components: "Components",
  blocks: "Blocks",
  screens: "Screens",
  illustrations: "Illustrations",
  motion: "Motion",
} as const;

export type Section = keyof typeof sections;
type PreviewProps = Record<string, unknown>;
export type PreviewComponent = ComponentType<PreviewProps> | ExoticComponent<PreviewProps>;
type PreviewModule = Record<string, unknown>;

export interface Entry {
  id: string;
  docsPath: string;
  slug: string;
  section: Section;
  title: string;
  load: () => Promise<PreviewModule>;
}

const modules = import.meta.glob<PreviewModule>([
  "../../../../packages/ui/src/{components,blocks,illustrations,motion}/*.tsx",
  "../screens/*.tsx",
]);

export const exampleModules = import.meta.glob<{ default: ComponentType }>([
  "../examples/*.tsx",
  "!../examples/demo-glyph.tsx",
]);

const exampleSlugs = new Set(
  Object.keys(exampleModules).map((filename) => filename.slice("../examples/".length, -4)),
);

export function hasExample(slug: string) {
  return exampleSlugs.has(slug);
}

export const entries = Object.entries(modules)
  .map(([filename, load]): Entry => {
    const id = filename.slice(0, -4).split("/").slice(-2).join("/");
    const [section, slug] = id.split("/") as [Section, string];

    return {
      id,
      docsPath: catalogDocPath(section, slug),
      slug,
      section,
      title: catalogTitle(section, slug),
      load,
    };
  })
  .sort((a, b) => a.title.localeCompare(b.title));

export const entryById = new Map(entries.map((entry) => [entry.id, entry]));

export function resolveExport(entry: Entry, module: PreviewModule) {
  const name = catalogExportName(entry.section, entry.slug);
  const component = module[name];
  if (!component || (typeof component !== "function" && typeof component !== "object")) {
    throw new Error(`Cannot render export ${name} from ${entry.id}.`);
  }

  return component as PreviewComponent;
}
