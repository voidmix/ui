"use client";

import { useState } from "react";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";

export type SiteHeaderItem = {
  label: string;
  href: string;
  description?: string;
};

export type SiteHeaderProps = {
  brand?: string;
  products?: SiteHeaderItem[];
  links?: SiteHeaderItem[];
  ctaLabel?: string;
  onSearchClick?: () => void;
  onCtaClick?: () => void;
  className?: string;
};

const defaultProducts: SiteHeaderItem[] = [
  { label: "Components", href: "#components", description: "170+ accessible Base UI primitives" },
  { label: "Blocks", href: "#blocks", description: "Composable SaaS & agent sections" },
  { label: "Screens", href: "#screens", description: "56 complete workspace templates" },
  { label: "Registry CLI", href: "#registry", description: "Zero-config shadcn add workflow" },
];

const defaultLinks: SiteHeaderItem[] = [
  { label: "Pricing", href: "#pricing" },
  { label: "Changelog", href: "#changelog" },
  { label: "Docs", href: "#docs" },
];

export function SiteHeader({
  brand = "Voidmix",
  products = defaultProducts,
  links = defaultLinks,
  ctaLabel = "Start building",
  onSearchClick,
  onCtaClick,
  className,
}: SiteHeaderProps) {
  const [productsOpen, setProductsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeNav, setActiveNav] = useState<string>("Docs");

  return (
    <header
      data-slot="site-header"
      className={cn(
        "@container/nav relative mx-auto w-full max-w-[960px] rounded-panel border border-border bg-card/90 text-foreground shadow-xs backdrop-blur-md",
        className,
      )}
    >
      <div className="flex h-13 items-center justify-between gap-4 px-4">
        <div className="flex items-center gap-5">
          <a
            href="#top"
            onClick={(e) => e.preventDefault()}
            className={cn(
              "inline-flex items-center gap-2 rounded-control text-sm font-semibold tracking-tight text-foreground no-underline",
              focus,
            )}
          >
            <span
              aria-hidden="true"
              className="grid size-5 grid-cols-2 gap-0.5 rounded bg-foreground p-1 text-background"
            >
              <span className="rounded-[1px] bg-current" />
              <span className="rounded-[1px] bg-current opacity-40" />
              <span className="rounded-[1px] bg-current opacity-40" />
              <span className="rounded-[1px] bg-current" />
            </span>
            <span>{brand}</span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 @min-[640px]/nav:flex"
          >
            <button
              type="button"
              aria-expanded={productsOpen}
              onClick={() => setProductsOpen((v) => !v)}
              className={cn(
                "inline-flex h-8 cursor-pointer items-center gap-1 rounded-control px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                productsOpen && "bg-muted text-foreground",
                focus,
              )}
            >
              <span>Platform</span>
              <svg
                viewBox="0 0 12 12"
                width="11"
                height="11"
                fill="none"
                aria-hidden="true"
                className={cn("transition-transform", productsOpen && "rotate-180")}
              >
                <path
                  d="M3 4.5 6 7.5 9 4.5"
                  stroke="currentColor"
                  strokeWidth="1.35"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            {links.map((item) => (
              <a
                key={item.label}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveNav(item.label);
                  setProductsOpen(false);
                }}
                data-active={activeNav === item.label || undefined}
                className={cn(
                  "inline-flex h-8 items-center rounded-control px-2.5 text-xs font-medium text-muted-foreground no-underline transition-colors hover:bg-muted hover:text-foreground data-[active]:text-foreground",
                  focus,
                )}
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSearchClick}
            className={cn(
              "hidden h-8 cursor-pointer items-center gap-2 rounded-control border border-border bg-background px-2.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground @min-[520px]/nav:inline-flex",
              focus,
            )}
          >
            <span>Search…</span>
            <kbd className="rounded border border-border bg-muted px-1 font-mono text-[10px]">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            onClick={onCtaClick}
            className={cn(
              "hidden h-8 cursor-pointer items-center rounded-control bg-primary px-3 text-xs font-medium text-primary-foreground shadow-xs transition-opacity hover:opacity-92 @min-[420px]/nav:inline-flex",
              focus,
            )}
          >
            {ctaLabel}
          </button>

          <button
            type="button"
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className={cn(
              "inline-flex size-8 cursor-pointer items-center justify-center rounded-control border border-border bg-background text-foreground hover:bg-muted @min-[640px]/nav:hidden",
              focus,
            )}
          >
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
              {mobileOpen ? (
                <path
                  d="M4 4l8 8m0-8-8 8"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              ) : (
                <path
                  d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              )}
            </svg>
          </button>
        </div>
      </div>

      {productsOpen && (
        <div className="hidden border-t border-border bg-card p-3 @min-[640px]/nav:block">
          <div className="grid grid-cols-2 gap-2">
            {products.map((item) => (
              <a
                key={item.label}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveNav(item.label);
                  setProductsOpen(false);
                }}
                className={cn(
                  "rounded-control border border-transparent p-2.5 no-underline transition-colors hover:border-border hover:bg-muted/50",
                  focus,
                )}
              >
                <div className="text-xs font-semibold text-foreground">{item.label}</div>
                {item.description && (
                  <div className="mt-0.5 text-[11px] text-muted-foreground">{item.description}</div>
                )}
              </a>
            ))}
          </div>
        </div>
      )}

      {mobileOpen && (
        <div className="space-y-2 border-t border-border bg-card p-3 @min-[640px]/nav:hidden">
          <div className="grid grid-cols-1 gap-1">
            {[...products, ...links].map((item) => (
              <a
                key={item.label}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveNav(item.label);
                  setMobileOpen(false);
                }}
                className={cn(
                  "rounded-control px-2.5 py-2 text-xs font-medium text-foreground no-underline hover:bg-muted",
                  focus,
                )}
              >
                {item.label}
              </a>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
