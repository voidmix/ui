import type { SharedProps } from "@fumadocs/base-ui/contexts/search";
import { lazy, Suspense } from "react";

const DefaultSearchDialog = lazy(
  () => import("@fumadocs/base-ui/components/dialog/search-default"),
);
const StaticSearchDialog = lazy(() => import("./static-search"));

export function DocsSearchDialog(props: SharedProps) {
  return (
    <Suspense fallback={null}>
      {import.meta.env.PROD ? (
        <StaticSearchDialog {...props} />
      ) : (
        <DefaultSearchDialog {...props} api="/api/search" />
      )}
    </Suspense>
  );
}
