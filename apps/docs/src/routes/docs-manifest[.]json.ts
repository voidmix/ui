import { isCatalogFolder } from "../../../../scripts/catalog-identity";
import { catalogSectionDescriptions } from "../../../../scripts/catalog-metadata";
import { createFileRoute } from "@tanstack/react-router";
import { buildSearchPagesMeta } from "../docs/search-ranking";
import { getSidebarPageTree, source } from "../docs/source";
import type { StaticDocPageEntry } from "../docs/static-docs";

export const Route = createFileRoute("/docs-manifest.json")({
  server: {
    handlers: {
      GET: async () => {
        const pageTree = await source.serializePageTree(getSidebarPageTree());
        const pages: Record<string, StaticDocPageEntry> = {};

        for (const page of source.getPages()) {
          const [section, folder] = page.slugs;
          const isCatalogIndex =
            page.slugs.length === 1 ||
            (page.slugs.length === 2 && isCatalogFolder(section, folder));
          pages[page.slugs.join("/")] = {
            path: page.path,
            slugs: page.slugs,
            url: page.url,
            title: page.data.title,
            description: page.data.description,
            ...(isCatalogIndex ? { descriptions: catalogSectionDescriptions(section) } : {}),
          };
        }

        return Response.json(
          {
            pageTree,
            pages,
            searchPages: buildSearchPagesMeta(),
          },
          {
            headers: {
              "cache-control": "public, max-age=300",
            },
          },
        );
      },
    },
  },
});
