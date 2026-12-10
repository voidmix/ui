import { findPath } from "fumadocs-core/page-tree";
import type { SortedResult } from "fumadocs-core/search";
import {
  normalizeSearchText,
  rankSearchResults,
  searchAliases,
  type SearchPageEntry,
} from "./search-aliases";
import { searchServer, source } from "./source";

const pages: SearchPageEntry[] = source.getPages().map(({ url, data, slugs }) => {
  const slug = slugs.length > 1 ? slugs.at(-1) : undefined;
  return {
    url,
    title: data.title,
    name: normalizeSearchText(data.title),
    aliases: [...(searchAliases[url] ?? []), ...(slug ? [slug] : [])].map(normalizeSearchText),
  };
});

export function getSearchPageBreadcrumbs(url: string): string[] {
  const tree = source.getPageTree();
  const path = findPath(
    tree.children,
    (node) =>
      (node.type === "page" && node.url === url) ||
      (node.type === "folder" && node.index?.url === url),
  );
  return [tree.name, ...(path?.slice(0, -1).map((node) => node.name) ?? [])].filter(
    (name): name is string => typeof name === "string",
  );
}

export function buildSearchPagesMeta(): SearchPageEntry[] {
  return pages.map((page) => ({
    ...page,
    breadcrumbs: getSearchPageBreadcrumbs(page.url),
  }));
}

function pageResult(page: SearchPageEntry): SortedResult {
  return {
    type: "page",
    id: page.url,
    url: page.url,
    content: page.title,
    breadcrumbs: page.breadcrumbs ?? getSearchPageBreadcrumbs(page.url),
  };
}

export async function searchDocs(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = params.get("query")?.trim() ?? "";
  const normalized = normalizeSearchText(query);
  if (!normalized || params.has("tag") || params.get("mode") === "vector") {
    return searchServer.GET(request);
  }

  const requestedLimit = Number(params.get("limit") ?? 60);
  const limit = Number.isInteger(requestedLimit) && requestedLimit >= 0 ? requestedLimit : 60;
  if (limit === 0) return Response.json([]);

  const fullText = await searchServer.search(query, { limit, locale: params.get("locale") });
  return Response.json(rankSearchResults(fullText, pages, normalized, limit, pageResult));
}
