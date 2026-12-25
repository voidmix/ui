import { catalogGroups } from "../../../../scripts/catalog-identity";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { TextField } from "@voidmix/ui/components/text-field";
import { useElementSize } from "@voidmix/ui/hooks/use-element-size";
import { cn } from "@voidmix/ui/lib/utils";
import { focus } from "@voidmix/ui/ui/control-styles";
import { MotionRoot } from "@voidmix/ui/ui/motion-root";
import { Suspense, useEffect, useRef, useState, type RefObject } from "react";
import { ClientShadowPreview } from "./client-shadow-preview";
import { PreviewErrorBoundary } from "./component-preview";
import { isCompactDemo } from "./demo";
import { entryById, type Entry } from "./entries";
import { StandaloneDemo } from "./standalone-demo";

function PreviewMessage({ children }: { children: string }) {
  return (
    <span className="absolute inset-0 grid place-items-center text-xs text-muted-foreground">
      {children}
    </span>
  );
}

const loadingPreview = <PreviewMessage>Loading preview…</PreviewMessage>;

function FittedPreview({
  entry,
  viewport,
}: {
  entry: Entry;
  viewport: RefObject<HTMLDivElement | null>;
}) {
  const sample = useRef<HTMLDivElement>(null);
  const frameSize = useElementSize(viewport);
  const sampleSize = useElementSize(sample);
  const width = isCompactDemo(entry.slug) ? 416 : 720;
  const scale = sampleSize.height
    ? Math.max(
        0,
        Math.min(1, (frameSize.width - 24) / width, (frameSize.height - 24) / sampleSize.height),
      )
    : 0;

  return (
    <>
      {scale === 0 && loadingPreview}
      <div
        ref={sample}
        className="absolute top-1/2 left-1/2"
        style={{
          width,
          // Let diagrams measure their bounds before the thumbnail scale is known.
          visibility: scale ? undefined : "hidden",
          transform: `translate(-50%, -50%) scale(${scale || 1})`,
        }}
      >
        <MotionRoot>
          <Suspense fallback={null}>
            <ClientShadowPreview entry={entry} fallback={null}>
              <StandaloneDemo entry={entry} />
            </ClientShadowPreview>
          </Suspense>
        </MotionRoot>
      </div>
    </>
  );
}

function CategoryThumbnail({ entry }: { entry: Entry }) {
  const viewport = useRef<HTMLDivElement>(null);
  const [nearViewport, setNearViewport] = useState(false);

  useEffect(() => {
    const frame = viewport.current;
    if (!frame) return;
    if (typeof IntersectionObserver === "undefined") {
      const fallback = window.requestAnimationFrame(() => setNearViewport(true));
      return () => window.cancelAnimationFrame(fallback);
    }
    const observer = new IntersectionObserver(
      ([record]) => setNearViewport(record.isIntersecting),
      { rootMargin: "120px" },
    );
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={viewport}
      aria-hidden="true"
      inert
      data-slot="category-thumbnail"
      className="pointer-events-none relative aspect-[4/3] overflow-hidden rounded-t-[calc(var(--radius-panel)-1px)] border-b border-border bg-muted/35"
    >
      {nearViewport && (
        <PreviewErrorBoundary fallback={<PreviewMessage>Preview unavailable</PreviewMessage>}>
          <FittedPreview entry={entry} viewport={viewport} />
        </PreviewErrorBoundary>
      )}
    </div>
  );
}

export function ComponentCategory({
  group,
  descriptions,
}: {
  group: string;
  descriptions?: Record<string, string>;
}) {
  const [query, setQuery] = useState("");
  const members = (catalogGroups.components[group] ?? []).flatMap((slug) => {
    const entry = entryById.get(`components/${slug}`);
    return entry ? [{ entry, description: descriptions?.[slug] }] : [];
  });
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const results = members.filter(({ entry, description }) => {
    const text = `${entry.title} ${description ?? ""}`.toLowerCase();
    return terms.every((term) => text.includes(term));
  });

  return (
    <div className="not-prose @container mt-3">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p role="status" className="m-0 text-sm text-muted-foreground tabular-nums">
          {results.length === members.length
            ? results.length
            : `${results.length} of ${members.length}`}{" "}
          {members.length === 1 ? "component" : "components"}
        </p>
        <TextField
          aria-label="Filter components"
          className="w-full sm:w-60"
          placeholder="Filter components"
          prefix={<HugeiconsIcon icon={Search01Icon} size={15} aria-hidden />}
          clearable
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          onClear={() => setQuery("")}
        />
      </div>

      {results.length ? (
        <ul
          aria-label={`${group} components`}
          className="m-0 grid list-none gap-3.5 p-0 @min-[510px]:grid-cols-2 @min-[820px]:grid-cols-3"
        >
          {results.map(({ entry, description }) => (
            <li
              key={entry.id}
              data-slot="category-card"
              className="group relative min-w-0 rounded-panel border border-border bg-card transition-colors hover:border-ring/45"
            >
              <CategoryThumbnail entry={entry} />
              <div className="p-3">
                <h2 className="m-0 text-sm font-semibold wrap-anywhere text-foreground">
                  <Link
                    to="/docs/$"
                    params={{ _splat: entry.docsPath }}
                    className={cn(
                      "flex items-start justify-between gap-2 rounded-xs no-underline after:absolute after:inset-0 after:rounded-panel",
                      focus,
                    )}
                  >
                    {entry.title}
                    <HugeiconsIcon
                      icon={ArrowRight01Icon}
                      size={14}
                      aria-hidden
                      className="mt-0.5 shrink-0 text-muted-foreground group-hover:text-foreground"
                    />
                  </Link>
                </h2>
                {description && (
                  <p className="mt-1 mb-0 text-xs leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 rounded-panel border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          No components match your filter.
        </p>
      )}
    </div>
  );
}
