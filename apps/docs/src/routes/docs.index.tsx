import { DocsLayout } from "@fumadocs/base-ui/layouts/spacious";
import { DocsBody, DocsPage } from "@fumadocs/base-ui/layouts/spacious/page";
import defaultMdxComponents from "@fumadocs/base-ui/mdx";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import browserCollections from "collections/browser";
import { useFumadocsLoader } from "fumadocs-core/source/client";
import { CatalogOverview, ScreenWorkflows } from "../docs/catalog";
import { ComponentPreview } from "../docs/component-preview";
import { baseOptions, DocsHeading } from "../docs/layout.shared";
import { getSidebarPageTree, source } from "../docs/source";
import { loadStaticDocsOverview } from "../docs/static-docs";

const loadDocsOverview = createServerFn({ method: "GET" }).handler(async () => {
  const page = source.getPage([]);
  if (!page) throw notFound();
  return {
    path: page.path,
    title: page.data.title,
    description: page.data.description,
    pageTree: await source.serializePageTree(getSidebarPageTree()),
  };
});

const clientLoader = browserCollections.docs.createClientLoader<undefined>({
  id: "voidmix-ui-overview-mdx",
  component({ toc, frontmatter, default: MDX }) {
    return (
      <DocsPage
        toc={toc}
        tableOfContent={{ enabled: false }}
        className="layout:[--fd-page-width:780px]"
      >
        <DocsHeading
          title={frontmatter.title}
          description={frontmatter.description}
          markdownUrl="/llms/index.md"
        />
        <DocsBody>
          <MDX
            components={{
              ...defaultMdxComponents,
              CatalogOverview,
              ComponentPreview,
              ScreenWorkflows,
            }}
          />
        </DocsBody>
      </DocsPage>
    );
  },
});

export const Route = createFileRoute("/docs/")({
  loader: async () => {
    const data =
      import.meta.env.PROD && typeof window !== "undefined"
        ? await loadStaticDocsOverview()
        : await loadDocsOverview();
    await clientLoader.preload(data.path);
    return data;
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData ? `${loaderData.title} · Voidmix UI` : "Voidmix UI" },
      ...(loaderData?.description
        ? [{ name: "description", content: loaderData.description }]
        : []),
    ],
  }),
  component: DocsOverview,
});

function DocsOverview() {
  const data = useFumadocsLoader(Route.useLoaderData());

  return (
    <DocsLayout {...baseOptions()} tree={data.pageTree}>
      {clientLoader.useContent(data.path)}
    </DocsLayout>
  );
}
