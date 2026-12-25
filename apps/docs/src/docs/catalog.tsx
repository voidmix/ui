import { catalogGroups, componentCategoryFolders } from "../../../../scripts/catalog-identity";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { cn } from "@voidmix/ui/lib/utils";
import { focus } from "@voidmix/ui/ui/control-styles";
import blocks from "../../content/blocks/meta.json";
import components from "../../content/components/meta.json";
import illustrations from "../../content/illustrations/meta.json";
import motion from "../../content/motion/meta.json";
import screens from "../../content/screens/meta.json";
import { entries, entryById, type Entry, type Section } from "./entries";
import { screenFamilies, screenWorkflows } from "./workflows";

const catalog = { components, blocks, screens, illustrations, motion };

const sectionDescriptions: Record<Section, string> = {
  components: "Controls, data displays, and AI product components",
  blocks: "Composed sections for dashboards, chat, and marketing",
  screens: "Complete workspaces, agent consoles, and setup flows",
  illustrations: "Animated scenes for products, teams, and integrations",
  motion: "Text effects, transitions, and animated backgrounds",
};

export function CatalogOverview() {
  return (
    <>
      <p>Browse {entries.length} entries built with Base UI, Tailwind CSS v4, and Motion.</p>
      <ul className="not-prose my-4 list-none divide-y divide-border border-y border-border p-0">
        {(Object.keys(catalog) as Section[]).map((section) => {
          return (
            <li
              key={section}
              className="group relative -mx-3 grid grid-cols-[minmax(6.5rem,9rem)_minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1 rounded-control px-3 py-3 text-sm transition-colors hover:bg-muted/60 max-sm:grid-cols-[minmax(0,1fr)_auto_auto]"
            >
              <Link
                to="/docs/$"
                params={{ _splat: section }}
                className={cn(
                  "w-fit rounded-control font-semibold text-foreground no-underline after:absolute after:inset-0",
                  focus,
                )}
              >
                {catalog[section].title}
              </Link>
              <span className="text-muted-foreground max-sm:row-start-2">
                {sectionDescriptions[section]}.
              </span>
              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                {__CATALOG_COUNTS__[section]}
              </span>
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={15}
                aria-hidden="true"
                className="text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-foreground motion-reduce:transition-none max-sm:col-start-3 max-sm:row-[1/3]"
              />
            </li>
          );
        })}
      </ul>
    </>
  );
}

function CatalogRow({ entry, description }: { entry: Entry; description?: string }) {
  return (
    <li>
      <Link
        to="/docs/$"
        params={{ _splat: entry.docsPath }}
        className={cn(
          "group -mx-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-control px-2 py-3 text-sm text-foreground no-underline sm:grid-cols-[minmax(10rem,1fr)_minmax(0,2fr)_auto] hover:bg-muted/65",
          focus,
        )}
      >
        <span className="font-medium">{entry.title}</span>
        {description && (
          <span className="col-start-1 row-start-2 text-sm leading-relaxed text-muted-foreground sm:col-start-2 sm:row-start-1">
            {description}
          </span>
        )}
        <HugeiconsIcon
          icon={ArrowRight01Icon}
          size={15}
          aria-hidden="true"
          className="col-start-2 row-start-1 text-muted-foreground sm:col-start-3"
        />
      </Link>
    </li>
  );
}

export function ScreenWorkflows() {
  return (
    <nav aria-label="Explore by workflow" className="not-prose mt-6">
      <ul className="m-0 list-none divide-y divide-border border-y border-border p-0">
        {screenWorkflows.map(({ title, question, screen }) => {
          const entry = entryById.get(`screens/${screen}`);
          if (!entry) return null;

          return (
            <li
              key={screen}
              className="grid items-center gap-x-6 gap-y-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto]"
            >
              <div>
                <p className="m-0 text-sm font-semibold text-foreground">{title}</p>
                <p className="mt-1 mb-0 text-sm leading-relaxed text-muted-foreground">
                  {question}
                </p>
              </div>
              <Link
                to="/docs/$"
                params={{ _splat: entry.docsPath }}
                className={cn(
                  "inline-flex w-fit items-center gap-2 rounded-control border border-border bg-card px-3 py-2 text-sm font-medium text-foreground no-underline hover:bg-muted",
                  focus,
                )}
              >
                {entry.title}
                <HugeiconsIcon icon={ArrowRight01Icon} size={14} aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function ScreenVariants({ slug }: { slug: string }) {
  const family = screenFamilies.find(({ screens }) =>
    screens.some((screen) => screen.slug === slug),
  );
  if (!family) return null;
  return (
    <nav
      aria-label={family.title + " views"}
      className="not-prose my-4 flex flex-wrap gap-1.5 border-b border-border pb-3"
    >
      {family.screens.map(({ slug: member, label }) => {
        const entry = entryById.get(`screens/${member}`);
        if (!entry) return null;
        const active = slug === member;
        return (
          <Link
            key={member}
            to="/docs/$"
            params={{ _splat: entry.docsPath }}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-control px-3 py-2 text-sm font-medium text-muted-foreground no-underline hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:text-foreground",
              focus,
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function RelatedWorkflowComponents({ slug }: { slug: string }) {
  const workflow = screenWorkflows.find((item) => item.screen === slug);
  if (!workflow) return null;
  return (
    <section aria-label="Components to build this workflow" className="not-prose mt-7">
      <h2 className="mb-3 text-base font-semibold">Components to build this workflow</h2>
      <ul className="m-0 list-none divide-y divide-border border-y border-border p-0">
        {workflow.components.map((member) => {
          const entry = entryById.get(`components/${member}`);
          return entry && <CatalogRow key={entry.id} entry={entry} />;
        })}
      </ul>
    </section>
  );
}

export function CatalogList({
  section,
  group,
  descriptions,
}: {
  section: Section;
  group: string;
  descriptions?: Record<string, string>;
}) {
  const slugs = catalogGroups[section]?.[group] ?? [];
  const categoryFolder = section === "components" ? componentCategoryFolders[group] : undefined;
  return (
    <>
      {categoryFolder && (
        <Link
          to="/docs/$"
          params={{ _splat: `components/${categoryFolder}` }}
          aria-label={`Browse ${group} previews`}
          className={cn(
            "not-prose mb-2 inline-flex items-center gap-1.5 rounded-xs text-xs font-medium text-muted-foreground no-underline hover:text-foreground",
            focus,
          )}
        >
          Preview gallery
          <HugeiconsIcon icon={ArrowRight01Icon} size={13} aria-hidden />
        </Link>
      )}
      <ul className="not-prose m-0 list-none divide-y divide-border border-y border-border p-0">
        {slugs.map((slug) => {
          const entry = entryById.get(`${section}/${slug}`);
          if (!entry) return null;

          const family =
            section === "screens" &&
            screenFamilies.find(({ screens }) => screens.some((screen) => screen.slug === slug));
          if (!family)
            return <CatalogRow key={slug} entry={entry} description={descriptions?.[slug]} />;
          if (family.screens[0].slug !== slug) return null;

          return (
            <li key={slug} className="py-1">
              <details className="group rounded-control">
                <summary
                  className={cn(
                    "cursor-pointer rounded-control px-2 py-3 text-sm font-medium marker:text-muted-foreground hover:bg-muted/65",
                    focus,
                  )}
                >
                  {family.title}
                  <span className="ms-2 font-normal text-muted-foreground">
                    {family.screens.length} views
                  </span>
                </summary>
                <ul className="ms-4 list-none divide-y divide-border border-t border-border p-0">
                  {family.screens.map(({ slug: member }) => {
                    const variant = entryById.get(`screens/${member}`);
                    return (
                      variant && (
                        <CatalogRow
                          key={member}
                          entry={variant}
                          description={descriptions?.[member]}
                        />
                      )
                    );
                  })}
                </ul>
              </details>
            </li>
          );
        })}
      </ul>
    </>
  );
}
