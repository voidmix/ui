import type { SortedResult } from "fumadocs-core/search";

export const searchAliases: Record<string, string[]> = {
  "/docs/components/approval-card": ["approval request", "approve action"],
  "/docs/components/checkbox": ["check box"],
  "/docs/components/command-menu": ["command palette", "cmdk", "quick actions"],
  "/docs/components/data-table": ["data grid", "editable table"],
  "/docs/components/date-picker": ["calendar input"],
  "/docs/components/date-range-picker": ["date range", "date interval"],
  "/docs/components/dialog": ["alert dialog", "confirmation dialog", "confirm delete"],
  "/docs/components/drawer": ["bottom sheet", "side panel", "slide over"],
  "/docs/components/dropzone": ["file upload", "upload files", "drag and drop upload"],
  "/docs/components/select": ["select input", "dropdown select"],
  "/docs/components/switch": ["toggle switch"],
  "/docs/components/tag-input": ["chip input", "multiple emails"],
  "/docs/components/text-area": ["textarea", "multiline input"],
  "/docs/components/toaster": ["toast", "snackbar"],
  "/docs/components/tree-view": ["file tree", "tree navigation", "folder tree"],
};

export interface SearchPageEntry {
  url: string;
  title: string;
  name: string;
  aliases: string[];
  breadcrumbs?: string[];
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function matchSearchPageScore(page: SearchPageEntry, query: string): number {
  if (page.name === query) return 4;
  if (page.aliases.includes(query)) return 3;
  if (query.length < 2) return 0;
  if (page.name.startsWith(query)) return 2;
  if (page.aliases.some((alias) => alias.startsWith(query))) return 1;
  return 0;
}

export function rankSearchResults(
  fullText: SortedResult[],
  pages: SearchPageEntry[],
  normalizedQuery: string,
  limit: number,
  buildPageResult: (page: SearchPageEntry) => SortedResult,
): SortedResult[] {
  const groups = new Map<string, SortedResult[]>();
  let group: SortedResult[] | undefined;
  for (const result of fullText) {
    if (result.type === "page") {
      group = [result];
      groups.set(result.url, group);
    } else if (group && group.length < 3) {
      group.push(result);
    }
  }

  // Exact names and aliases can be missing from the text results entirely.
  const nameMatches = pages
    .map((page) => ({ page, score: matchSearchPageScore(page, normalizedQuery) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.page.title.localeCompare(b.page.title))
    .slice(0, 8);

  const results = nameMatches.map(({ page }) => {
    const existing = groups.get(page.url);
    groups.delete(page.url);
    return existing ?? [buildPageResult(page)];
  });
  return [...results, ...groups.values()].flat().slice(0, limit);
}
