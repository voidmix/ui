import { screenSearch } from "../../../docs/screen-preview";
import { createFileRoute, notFound } from "@tanstack/react-router";
import previewStyles from "virtual:voidmix-preview-styles";
import { StandaloneEntryView } from "../../../docs/component-preview";
import { entryById, hasExample, sections } from "../../../docs/entries";
import { preloadStandaloneDemo, StandaloneDemo } from "../../../docs/standalone-demo";

export const Route = createFileRoute("/preview/$section/$slug")({
  validateSearch: screenSearch,
  loader: async ({ params }) => {
    if (!(params.section in sections)) throw notFound();
    const entry = entryById.get(`${params.section}/${params.slug}`);
    if (!entry) throw notFound();
    if (entry.section === "screens") {
      await preloadStandaloneDemo(entry);
    }
    const styles =
      entry.section === "screens"
        ? [
            ...new Set([
              ...(previewStyles["screen-commands"] ?? []),
              ...(previewStyles[hasExample(entry.slug) ? `examples/${entry.slug}` : entry.id] ??
                []),
            ]),
          ]
        : [];
    return {
      id: entry.id,
      section: entry.section,
      title: entry.title,
      styles,
    };
  },
  head: ({ loaderData }) => ({
    links: loaderData?.styles.map((href) => ({ rel: "stylesheet", href, precedence: "default" })),
    meta: [
      {
        title: loaderData
          ? `${loaderData.title} Preview · ${sections[loaderData.section]}`
          : "Preview · Voidmix UI",
      },
    ],
  }),
  component: StandalonePreviewRoute,
});

function StandalonePreviewRoute() {
  const { id } = Route.useLoaderData();
  const entry = entryById.get(id);
  if (!entry) return null;
  return (
    <StandaloneEntryView entry={entry}>
      <StandaloneDemo entry={entry} />
    </StandaloneEntryView>
  );
}
