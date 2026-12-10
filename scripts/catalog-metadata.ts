import { catalogTitle } from "./catalog-identity.ts";
import rawDescriptions from "./preview-descriptions.json" with { type: "json" };

const descriptions: Record<string, Record<string, string>> = rawDescriptions;

export function catalogSectionDescriptions(section: string) {
  return descriptions[section] ?? {};
}

export function catalogMetadata(section: string, slug: string) {
  return {
    title: catalogTitle(section, slug),
    description: catalogSectionDescriptions(section)[slug],
  };
}
