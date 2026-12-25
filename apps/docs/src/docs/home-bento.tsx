import { useTheme } from "@fumadocs/base-ui/provider/base";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Moon02Icon from "@hugeicons/core-free-icons/Moon02Icon";
import Sun01Icon from "@hugeicons/core-free-icons/Sun01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

const MINI_BARS = [34, 58, 44, 72, 62, 86, 68] as const;

const SWATCH_GRID = [
  "#f4f4f5",
  "#d4d4d8",
  "#71717a",
  "#18181b",
  "#ea580c",
  "#fee2e2",
  "#fca5a5",
  "#ef4444",
  "#dc2626",
  "#b91c1c",
  "#d1fae5",
  "#6ee7b7",
  "#10b981",
  "#059669",
  "#047857",
  "#dbeafe",
  "#93c5fd",
  "#3b82f6",
  "#6366f1",
  "#6d28d9",
] as const;

interface CategoryCardSpec {
  slug: string;
  title: string;
  count: string;
  wireframe: () => React.ReactNode;
}

const CATEGORY_CARDS: readonly CategoryCardSpec[] = [
  {
    slug: "components",
    title: "Components",
    count: `${__CATALOG_COUNTS__.components} items`,
    wireframe: () => (
      <div className="space-y-2 rounded-control border border-border bg-background p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="h-2 rounded-full bg-muted" style={{ width: "48%" }} />
          <span className="h-4 rounded-full bg-primary" style={{ width: 28 }} />
        </div>
        <div className="h-6 rounded-control border border-border bg-card" />
        <div className="flex items-center gap-1.5">
          <span className="h-5 flex-1 rounded-control bg-primary" />
          <span className="h-5 flex-1 rounded-control border border-border bg-muted" />
        </div>
      </div>
    ),
  },
  {
    slug: "blocks",
    title: "Blocks",
    count: `${__CATALOG_COUNTS__.blocks} blocks`,
    wireframe: () => (
      <div className="grid grid-cols-3 gap-1.5 rounded-control border border-border bg-background p-2.5">
        <div className="col-span-2 space-y-1.5 rounded border border-border bg-card p-2">
          <div className="h-2 rounded-full bg-muted" style={{ width: "60%" }} />
          <div className="h-8 rounded bg-muted/60" />
        </div>
        <div className="space-y-1.5 rounded border border-border bg-card p-2">
          <div className="h-3 rounded bg-accent" />
          <div className="h-2 rounded-full bg-muted" />
          <div className="h-2 rounded-full bg-muted" style={{ width: "70%" }} />
        </div>
      </div>
    ),
  },
  {
    slug: "screens",
    title: "Screens",
    count: `${__CATALOG_COUNTS__.screens} screens`,
    wireframe: () => (
      <div className="flex gap-1.5 rounded-control border border-border bg-background p-2">
        <div
          className="space-y-1.5 rounded border border-border bg-card p-1.5"
          style={{ width: 34 }}
        >
          <div className="h-1.5 rounded-full bg-primary" />
          <div className="h-1.5 rounded-full bg-muted" />
          <div className="h-1.5 rounded-full bg-muted" />
          <div className="h-1.5 rounded-full bg-muted" />
        </div>
        <div className="flex-1 space-y-1.5 rounded border border-border bg-card p-2">
          <div className="flex items-center justify-between">
            <span className="h-2 rounded-full bg-muted" style={{ width: "45%" }} />
            <span className="h-2 rounded-full bg-accent" style={{ width: 20 }} />
          </div>
          <div className="h-4 rounded bg-muted/60" />
          <div className="h-4 rounded bg-muted/40" />
        </div>
      </div>
    ),
  },
  {
    slug: "charts",
    title: "Charts",
    count: "Recharts v3 · 8 charts",
    wireframe: () => (
      <div
        className="flex items-end justify-between gap-1 rounded-control border border-border bg-background px-3 pt-3 pb-2"
        style={{ height: 76 }}
      >
        {MINI_BARS.map((h, i) => (
          <span
            key={i}
            className="flex-1 rounded-sm"
            style={{
              height: `${h}%`,
              backgroundColor: i % 2 === 0 ? "var(--chart-1)" : "var(--chart-2)",
              opacity: i % 2 === 0 ? 0.9 : 0.65,
            }}
          />
        ))}
      </div>
    ),
  },
  {
    slug: "native",
    title: "React Native",
    count: `Uniwind · ${__NATIVE_COUNT__} items`,
    wireframe: () => (
      <div className="flex items-center justify-center rounded-control border border-border bg-background p-2">
        <div
          className="space-y-1.5 rounded-lg border border-border bg-card p-2"
          style={{ width: 72 }}
        >
          <div className="mx-auto h-1 w-6 rounded-full bg-muted" />
          <div className="h-5 rounded bg-muted/60" />
          <div className="grid grid-cols-2 gap-1">
            <span className="h-3 rounded bg-muted" />
            <span className="h-3 rounded bg-primary" />
          </div>
        </div>
      </div>
    ),
  },
  {
    slug: "illustrations",
    title: "Illustrations",
    count: `${__CATALOG_COUNTS__.illustrations} scenes`,
    wireframe: () => (
      <div
        className="flex items-center justify-center gap-3 rounded-control border border-border bg-background p-2.5"
        style={{ height: 76 }}
      >
        <span className="size-6 rounded-full border border-border bg-card" />
        <span className="h-px flex-1 bg-border" />
        <span className="size-8 rounded-lg border border-border bg-accent" />
        <span className="h-px flex-1 bg-border" />
        <span className="size-6 rounded-full border border-border bg-card" />
      </div>
    ),
  },
  {
    slug: "motion",
    title: "Motion",
    count: `${__CATALOG_COUNTS__.motion} primitives`,
    wireframe: () => (
      <div
        className="flex items-center justify-center rounded-control border border-border bg-background px-3"
        style={{ height: 76 }}
      >
        <svg viewBox="0 0 140 44" className="w-full" style={{ height: 44 }} aria-hidden="true">
          <path
            d="M 6 36 C 34 36, 42 8, 70 22 C 96 35, 108 10, 134 10"
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="6" cy="36" r="3" fill="var(--muted-foreground)" />
          <circle cx="70" cy="22" r="3" fill="var(--chart-2)" />
          <circle cx="134" cy="10" r="3.5" fill="var(--primary)" />
        </svg>
      </div>
    ),
  },
  {
    slug: "mcp",
    title: "Remote MCP",
    count: "6 tools · /mcp",
    wireframe: () => (
      <div
        className="flex flex-col justify-center gap-1.5 rounded-control border border-border bg-background p-2.5 font-mono text-[10px] text-muted-foreground"
        style={{ height: 76 }}
      >
        <div className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-success" />
          <span className="text-foreground">ui.voidmix.com/mcp</span>
        </div>
        <div className="truncate opacity-75">search_components · get_component</div>
        <div className="truncate opacity-75">create_custom_theme</div>
      </div>
    ),
  },
];

export function CategoryBentoGrid() {
  return (
    <section aria-labelledby="catalog-bento-title" className="border-b border-border">
      <h2 id="catalog-bento-title" className="sr-only">
        Explore component categories
      </h2>
      <div className="grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-4">
        {CATEGORY_CARDS.map((item) => (
          <Link
            key={item.slug}
            to="/docs/$"
            params={{ _splat: item.slug }}
            className="group flex flex-col justify-between gap-4 bg-background p-5 transition-colors hover:bg-muted/40"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-semibold text-foreground">{item.title}</span>
              <span className="font-mono text-[11px] text-muted-foreground">{item.count}</span>
            </div>
            <div className="transition-transform duration-150 group-hover:-translate-y-0.5 motion-reduce:transition-none">
              {item.wireframe()}
            </div>
          </Link>
        ))}
      </div>
      <div className="flex items-center justify-center border-t border-border bg-card/50 py-3.5">
        <Link
          to="/docs"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground transition-colors hover:text-muted-foreground"
        >
          <span>
            View all{" "}
            {__CATALOG_COUNTS__.components +
              __CATALOG_COUNTS__.blocks +
              __CATALOG_COUNTS__.screens +
              __CATALOG_COUNTS__.illustrations +
              __CATALOG_COUNTS__.motion}{" "}
            catalog entries
          </span>
          <HugeiconsIcon icon={ArrowRight01Icon} size={14} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

export function FeatureBentoGrid() {
  const { resolvedTheme, setTheme } = useTheme();
  const [selectedSwatch, setSelectedSwatch] = useState<string>(SWATCH_GRID[13]);
  const isDark = resolvedTheme === "dark";

  return (
    <section aria-labelledby="capabilities-title" className="border-b border-border">
      <h2 id="capabilities-title" className="sr-only">
        Platform capabilities
      </h2>

      {/* Top row: 3 architectural pillars */}
      <div className="grid gap-px border-b border-border bg-border md:grid-cols-3">
        <div className="flex flex-col justify-between gap-5 bg-background p-6">
          <div className="space-y-1">
            <h3 className="m-0 text-sm font-semibold text-foreground">One Token Contract</h3>
            <p className="m-0 text-xs leading-relaxed text-muted-foreground">
              Shared semantic light &amp; dark tokens across Web, React Native, and Recharts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="rounded-control border border-border bg-card px-2.5 py-1 text-foreground shadow-xs">
              @voidmix/ui
            </span>
            <span className="rounded-control border border-border bg-card px-2.5 py-1 text-foreground shadow-xs">
              @voidmix/ui-native
            </span>
            <span className="rounded-control border border-border bg-card px-2.5 py-1 text-foreground shadow-xs">
              @voidmix/charts
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-5 bg-background p-6">
          <div className="space-y-1">
            <h3 className="m-0 text-sm font-semibold text-foreground">Powered by Base UI</h3>
            <p className="m-0 text-xs leading-relaxed text-muted-foreground">
              Accessible headless primitives, Tailwind CSS v4 themes, and Recharts v3 data viz.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span className="rounded-control border border-border bg-card px-2.5 py-1.5 text-foreground shadow-xs">
              Base UI
            </span>
            <span className="rounded-control border border-border bg-card px-2.5 py-1.5 text-foreground shadow-xs">
              Tailwind v4
            </span>
            <span className="rounded-control border border-border bg-card px-2.5 py-1.5 text-foreground shadow-xs">
              Motion
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-5 bg-background p-6">
          <div className="space-y-1">
            <h3 className="m-0 text-sm font-semibold text-foreground">Built for Coding Agents</h3>
            <p className="m-0 text-xs leading-relaxed text-muted-foreground">
              Connect Claude Code or Cursor directly via hosted MCP, plain Markdown, or registry
              URLs.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link
              to="/docs/$"
              params={{ _splat: "mcp" }}
              className="rounded-control border border-border bg-card px-2.5 py-1 font-mono text-[11px] text-foreground shadow-xs transition-colors hover:bg-muted"
            >
              /mcp
            </Link>
            <a
              href="/llms.txt"
              className="rounded-control border border-border bg-card px-2.5 py-1 font-mono text-[11px] text-foreground shadow-xs transition-colors hover:bg-muted"
            >
              /llms.txt
            </a>
            <a
              href="/r/index.json"
              className="rounded-control border border-border bg-card px-2.5 py-1 font-mono text-[11px] text-foreground shadow-xs transition-colors hover:bg-muted"
            >
              /r/index.json
            </a>
          </div>
        </div>
      </div>

      {/* Bottom row: 4 Efferd-inspired interactive feature cards */}
      <div className="grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Registry Ready */}
        <div className="flex flex-col justify-between gap-4 bg-background p-5">
          <div className="space-y-1">
            <h3 className="m-0 text-sm font-semibold text-foreground">Registry Ready</h3>
            <p className="m-0 text-xs text-muted-foreground">
              Copy clean source directly into your codebase with shadcn CLI.
            </p>
          </div>
          <div className="rounded-control border border-border bg-card p-2.5 font-mono text-[10px] leading-relaxed text-muted-foreground shadow-xs">
            <div className="mb-1.5 flex items-center gap-1">
              <span className="size-1.5 rounded-full bg-border" />
              <span className="size-1.5 rounded-full bg-border" />
              <span className="size-1.5 rounded-full bg-border" />
            </div>
            <div className="truncate text-foreground">$ bunx shadcn add @voidmix/ui</div>
            <div className="text-success">✓ Checking registry…</div>
            <div className="text-success">✓ Added approval-card.tsx</div>
          </div>
        </div>

        {/* 2. Web + Native Parity */}
        <div className="flex flex-col justify-between gap-4 bg-background p-5">
          <div className="space-y-1">
            <h3 className="m-0 text-sm font-semibold text-foreground">Web + Native Parity</h3>
            <p className="m-0 text-xs text-muted-foreground">
              Consistent density, surfaces, and haptics on desktop and iOS/Android.
            </p>
          </div>
          <div className="flex items-end justify-center gap-2 pt-2" aria-hidden="true">
            <div
              className="space-y-1.5 rounded-control border border-border bg-card p-2 shadow-xs"
              style={{ width: 96, height: 68 }}
            >
              <div className="h-1.5 w-8 rounded-full bg-muted" />
              <div className="h-5 rounded bg-muted/60" />
              <div className="h-2.5 w-10 rounded bg-primary" />
            </div>
            <div
              className="space-y-1 rounded-lg border border-border bg-card p-1.5 shadow-xs"
              style={{ width: 42, height: 58 }}
            >
              <div className="mx-auto h-1 w-4 rounded-full bg-muted" />
              <div className="h-4 rounded bg-muted/60" />
              <div className="h-2.5 rounded bg-primary" />
            </div>
          </div>
        </div>

        {/* 3. Theme Aware Swatch Matrix */}
        <div className="flex flex-col justify-between gap-4 bg-background p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <h3 className="m-0 text-sm font-semibold text-foreground">Theme Aware</h3>
              <p className="m-0 text-xs text-muted-foreground">
                Publish custom themes to <code className="font-mono">/r/theme/&lt;id&gt;</code>.
              </p>
            </div>
            <Link
              to="/create"
              className="shrink-0 font-mono text-[11px] font-medium text-foreground underline underline-offset-4"
            >
              Studio
            </Link>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {SWATCH_GRID.map((hex) => {
              const active = selectedSwatch === hex;
              return (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Select preview swatch ${hex}`}
                  aria-pressed={active}
                  onClick={() => setSelectedSwatch(hex)}
                  className="cursor-pointer rounded border border-border transition-transform hover:scale-105"
                  style={{
                    height: 22,
                    backgroundColor: hex,
                    outline: active ? "2px solid var(--foreground)" : undefined,
                    outlineOffset: active ? 1 : undefined,
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* 4. Interactive Turn off the lights? */}
        <div className="flex flex-col justify-between gap-4 bg-background p-5">
          <div className="space-y-1">
            <h3 className="m-0 text-sm font-semibold text-foreground">Turn off the lights?</h3>
            <p className="m-0 text-xs text-muted-foreground">
              WCAG-checked light and dark surfaces in every component.
            </p>
          </div>
          <div className="relative flex items-center justify-center py-3">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute rounded-full border border-border/50"
              style={{ width: 92, height: 92 }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute rounded-full border border-border/70"
              style={{ width: 64, height: 64 }}
            />
            <button
              type="button"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              aria-label={`Switch site to ${isDark ? "light" : "dark"} mode`}
              className="relative inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-border bg-card px-3.5 text-xs font-medium text-foreground shadow-xs transition-colors hover:bg-muted"
            >
              <HugeiconsIcon icon={isDark ? Moon02Icon : Sun01Icon} size={15} aria-hidden="true" />
              <span>{isDark ? "Dark" : "Light"}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
