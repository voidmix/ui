"use client";

import { useMemo, useState } from "react";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";

export type ChangelogCategory = "new" | "improved" | "fixed";

export type ChangelogEntry = {
  version: string;
  date: string;
  title: string;
  summary: string;
  changes: Array<{ category: ChangelogCategory; text: string }>;
};

export type ChangelogFeedProps = {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  entries?: ChangelogEntry[];
  className?: string;
};

const defaultEntries: ChangelogEntry[] = [
  {
    version: "v2.4.0",
    date: "Dec 8, 2026",
    title: "Full shadcn registry & IDE code explorer",
    summary:
      "Every component, block, illustration, motion primitive, and screen is now installable individually through the shadcn CLI.",
    changes: [
      {
        category: "new",
        text: "Published 295+ registry items at /r/<slug>.json with /r/theme.json style extensions.",
      },
      {
        category: "new",
        text: "Added collapsible IDE file tree with language icons, hover copy, and Word Wrap toggle.",
      },
      {
        category: "improved",
        text: "Moved install command bar outside the preview frame with one-click AI Prompt copy.",
      },
    ],
  },
  {
    version: "v2.3.0",
    date: "Nov 26, 2026",
    title: "Scoped theming & Shadow DOM previews",
    summary:
      "Isolate component previews from host stylesheets while preserving live light/dark and palette switching.",
    changes: [
      {
        category: "new",
        text: "Added ThemeScope and OverlayContainer primitives for portaled dialogs and popovers.",
      },
      {
        category: "improved",
        text: "Reduced docs server bundle size by serving registry payloads on demand.",
      },
      {
        category: "fixed",
        text: "Resolved focus restoration when closing nested dialogs inside shadow roots.",
      },
    ],
  },
  {
    version: "v2.2.0",
    date: "Nov 11, 2026",
    title: "Agent observability & approval gates",
    summary:
      "Ship human-in-the-loop approval flows, trace waterfalls, and deterministic run replay consoles.",
    changes: [
      {
        category: "new",
        text: "Introduced ApprovalCard, TraceWaterfall, and ExecutionFlameGraph components.",
      },
      {
        category: "fixed",
        text: "Fixed IME composition handling inside ChatComposer and CommandMenu inputs.",
      },
    ],
  },
];

const categoryBadge: Record<ChangelogCategory, { label: string; style: string }> = {
  new: { label: "New", style: "bg-info-soft text-info" },
  improved: { label: "Improved", style: "bg-success-soft text-success" },
  fixed: { label: "Fixed", style: "bg-warning-soft text-warning" },
};

export function ChangelogFeed({
  eyebrow = "Changelog",
  title = "Latest releases",
  subtitle = "Product updates, new primitives, and reliability improvements shipped weekly.",
  entries = defaultEntries,
  className,
}: ChangelogFeedProps) {
  const [filter, setFilter] = useState<"all" | ChangelogCategory>("all");

  const visibleEntries = useMemo(() => {
    if (filter === "all") return entries;
    return entries
      .map((entry) => ({
        ...entry,
        changes: entry.changes.filter((change) => change.category === filter),
      }))
      .filter((entry) => entry.changes.length > 0);
  }, [entries, filter]);

  return (
    <section
      data-slot="changelog-feed"
      className={cn("@container/log mx-auto w-full max-w-[840px] text-foreground", className)}
    >
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1.5">
          {eyebrow && (
            <p className="font-mono text-[11px] font-medium tracking-wider uppercase text-muted-foreground">
              {eyebrow}
            </p>
          )}
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h2>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>

        <div
          role="group"
          aria-label="Filter changelog category"
          className="inline-flex items-center gap-0.5 rounded-panel bg-muted p-0.5"
        >
          {(["all", "new", "improved", "fixed"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setFilter(option)}
              aria-pressed={filter === option}
              data-active={filter === option || undefined}
              className={cn(
                "h-7 cursor-pointer rounded-control px-2.5 text-xs font-medium capitalize text-muted-foreground transition-colors hover:text-foreground data-[active]:bg-card data-[active]:text-foreground data-[active]:shadow-xs",
                focus,
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-border">
        {visibleEntries.map((entry) => (
          <article
            key={entry.version}
            data-slot="changelog-entry"
            className="grid grid-cols-1 gap-4 py-6 @min-[620px]/log:grid-cols-[150px_minmax(0,1fr)]"
          >
            <div className="space-y-1">
              <span className="inline-flex rounded-full border border-border bg-muted/50 px-2.5 py-0.5 font-mono text-xs font-semibold text-foreground">
                {entry.version}
              </span>
              <div className="text-xs text-muted-foreground">{entry.date}</div>
            </div>

            <div className="space-y-3">
              <div>
                <h3 className="text-base font-semibold tracking-tight text-foreground">
                  {entry.title}
                </h3>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{entry.summary}</p>
              </div>

              <ul className="space-y-2">
                {entry.changes.map((change, index) => {
                  const badge = categoryBadge[change.category];
                  return (
                    <li key={index} className="flex items-baseline gap-2.5 text-xs leading-5">
                      <span
                        className={cn(
                          "w-16 shrink-0 rounded-full px-2 py-0.5 text-center text-[10px] font-medium",
                          badge.style,
                        )}
                      >
                        {badge.label}
                      </span>
                      <span className="text-foreground/90">{change.text}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
