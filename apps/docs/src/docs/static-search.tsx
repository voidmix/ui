"use client";

import {
  SearchDialog,
  SearchDialogClose,
  SearchDialogContent,
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
  SearchDialogList,
  SearchDialogOverlay,
} from "@fumadocs/base-ui/components/dialog/search";
import type { SharedProps } from "@fumadocs/base-ui/contexts/search";
import { useDocsSearch } from "fumadocs-core/search/client";
import { staticClient } from "fumadocs-core/search/client/orama-static";
import { useMemo } from "react";
import { normalizeSearchText, rankSearchResults } from "./search-aliases";
import { loadStaticDocsManifest } from "./static-docs";

export default function StaticSearchDialog(props: SharedProps) {
  const client = useMemo(() => {
    const base = staticClient({ from: "/search.json" });
    return {
      deps: base.deps,
      async search(query: string) {
        const trimmed = query.trim();
        const normalized = normalizeSearchText(trimmed);
        if (!normalized) return base.search(query);
        const [fullText, manifest] = await Promise.all([
          base.search(trimmed),
          loadStaticDocsManifest(),
        ]);
        return rankSearchResults(fullText, manifest.searchPages, normalized, 60, (page) => ({
          type: "page",
          id: page.url,
          url: page.url,
          content: page.title,
          breadcrumbs: page.breadcrumbs,
        }));
      },
    };
  }, []);

  const search = useDocsSearch({ client });

  return (
    <SearchDialog {...search} {...props}>
      <SearchDialogOverlay />
      <SearchDialogContent>
        <SearchDialogHeader>
          <SearchDialogIcon />
          <SearchDialogInput />
          <SearchDialogClose />
        </SearchDialogHeader>
        <SearchDialogList />
      </SearchDialogContent>
    </SearchDialog>
  );
}
