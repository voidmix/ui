import { isCatalogFolder } from "../../../../scripts/catalog-identity";
import { catalogSectionDescriptions } from "../../../../scripts/catalog-metadata";
import { screenSearch } from "../docs/screen-preview";
import { DocsLayout } from "@fumadocs/base-ui/layouts/spacious";
import { DocsBody, DocsPage } from "@fumadocs/base-ui/layouts/spacious/page";
import defaultMdxComponents from "@fumadocs/base-ui/mdx";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import browserCollections from "collections/browser";
import { useFumadocsLoader } from "fumadocs-core/source/client";
import { lazy, Suspense, type ComponentProps } from "react";
import {
  CatalogList,
  RelatedWorkflowComponents,
  ScreenVariants,
  ScreenWorkflows,
} from "../docs/catalog";
import { ComponentPreview } from "../docs/component-preview";
import { baseOptions, DocsHeading } from "../docs/layout.shared";
import { ChartPreview } from "../docs/chart-preview";
import { NativePreview } from "../docs/native-preview";
import { getSidebarPageTree, source } from "../docs/source";
import { loadStaticDocPage } from "../docs/static-docs";
import * as Twoslash from "fumadocs-twoslash/ui";

// These files are served outside the TanStack route tree.
function GuideLink(props: ComponentProps<typeof defaultMdxComponents.a>) {
  const { href, children } = props;
  if (href === "/workspace/" || href === "/workspace") return <a href="/workspace/">{children}</a>;
  if (href?.startsWith("/downloads/") && href.endsWith(".zip"))
    return (
      <a href={href} download>
        {children}
      </a>
    );
  return <defaultMdxComponents.a {...props} />;
}

const IconsGallery = lazy(() =>
  import("../docs/icons-gallery").then((m) => ({ default: m.IconsGallery })),
);
const ComponentCategory = lazy(() =>
  import("../docs/component-category").then(({ ComponentCategory }) => ({
    default: ComponentCategory,
  })),
);

const loadDocPage = createServerFn({ method: "GET" })
  .validator((slugs: string[]) => slugs)
  .handler(async ({ data: slugs }) => {
    const page = source.getPage(slugs);
    if (!page) throw notFound();
    const [section, folder] = page.slugs;
    const isCatalogIndex =
      page.slugs.length === 1 || (page.slugs.length === 2 && isCatalogFolder(section, folder));
    return {
      path: page.path,
      slugs: page.slugs,
      url: page.url,
      title: page.data.title,
      description: page.data.description,
      descriptions: isCatalogIndex ? catalogSectionDescriptions(section) : undefined,
      pageTree: await source.serializePageTree(getSidebarPageTree()),
    };
  });

const proseGuideSlugs = new Set([
  "react",
  "agent",
  "workspace",
  "installation",
  "theming",
  "tanstack-form",
  "mcp",
]);

const clientLoader = browserCollections.docs.createClientLoader<{
  markdownUrl: string;
  isProseGuide: boolean;
  showComponentBreadcrumb: boolean;
  screenSlug?: string;
  descriptions?: Record<string, string>;
}>({
  id: "voidmix-ui-mdx",
  component(
    { toc, frontmatter, default: MDX },
    { markdownUrl, isProseGuide, showComponentBreadcrumb, screenSlug, descriptions },
  ) {
    const widthClass = frontmatter.full
      ? undefined
      : isProseGuide
        ? "layout:[--fd-page-width:780px]"
        : "layout:[--fd-page-width:960px]";

    return (
      <DocsPage
        toc={toc}
        full={frontmatter.full}
        tableOfContent={{ enabled: false }}
        breadcrumb={
          showComponentBreadcrumb
            ? {
                includePage: true,
                "aria-label": "Breadcrumb",
                className:
                  "max-md:flex-wrap max-md:gap-y-1 max-md:[&>*]:wrap-anywhere max-md:[&>*]:whitespace-normal",
              }
            : undefined
        }
        className={widthClass}
      >
        <DocsHeading
          title={frontmatter.title}
          description={frontmatter.description}
          markdownUrl={markdownUrl}
        />
        {screenSlug && <ScreenVariants slug={screenSlug} />}
        <DocsBody>
          <MDX
            components={{
              ...defaultMdxComponents,
              a: GuideLink,
              CatalogList: (props: ComponentProps<typeof CatalogList>) => (
                <CatalogList {...props} descriptions={descriptions} />
              ),
              ComponentCategory: (props: ComponentProps<typeof ComponentCategory>) => (
                <Suspense fallback={null}>
                  <ComponentCategory key={props.group} {...props} descriptions={descriptions} />
                </Suspense>
              ),
              ComponentPreview,
              ChartPreview,
              NativePreview,
              IconsGallery: () => (
                <Suspense fallback={null}>
                  <IconsGallery />
                </Suspense>
              ),
              ScreenWorkflows,
              ...Twoslash,
            }}
          />
          {screenSlug && <RelatedWorkflowComponents slug={screenSlug} />}
        </DocsBody>
      </DocsPage>
    );
  },
});

export const Route = createFileRoute("/docs/$")({
  validateSearch: screenSearch,
  loader: async ({ params }) => {
    const slugs = params._splat?.split("/").filter(Boolean) ?? [];
    const data =
      import.meta.env.PROD && typeof window !== "undefined"
        ? await loadStaticDocPage(slugs)
        : await loadDocPage({ data: slugs });
    await clientLoader.preload(data.path);
    return data;
  },
  head: ({ loaderData }) => ({
    links: loaderData ? [{ rel: "canonical", href: loaderData.url }] : [],
    meta: [
      { title: loaderData ? `${loaderData.title} · Voidmix UI` : "Voidmix UI" },
      ...(loaderData?.description
        ? [{ name: "description", content: loaderData.description }]
        : []),
    ],
  }),
  component: DocPageView,
});

function DocPageView() {
  const data = useFumadocsLoader(Route.useLoaderData());
  const markdownUrl = data.slugs.length
    ? `/llms/${data.url.slice("/docs/".length)}.md`
    : "/llms/index.md";
  const isProseGuide =
    (data.slugs.length === 1 &&
      (proseGuideSlugs.has(data.slugs[0]) || data.slugs[0] === "native")) ||
    (data.slugs[0] === "native" && data.slugs[1] !== "components");

  const [section, slug] = data.slugs;
  const screenSlug = section === "screens" ? slug : undefined;
  const showComponentBreadcrumb =
    (section === "components" &&
      data.slugs.length > 1 &&
      !(data.slugs.length === 2 && isCatalogFolder(section, slug))) ||
    (section === "native" && slug === "components" && data.slugs.length > 2);

  return (
    <DocsLayout {...baseOptions()} tree={data.pageTree}>
      {clientLoader.useContent(data.path, {
        markdownUrl,
        isProseGuide,
        showComponentBreadcrumb,
        screenSlug,
        descriptions: data.descriptions,
      })}
    </DocsLayout>
  );
}
