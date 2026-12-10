"use client";

import { useId, useState, type FormEvent } from "react";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";

export type FooterColumn = {
  heading: string;
  links: Array<{ label: string; href: string }>;
};

export type SiteFooterProps = {
  brand?: string;
  tagline?: string;
  statusLabel?: string;
  columns?: FooterColumn[];
  copyright?: string;
  onSubscribe?: (email: string) => void;
  className?: string;
};

const defaultColumns: FooterColumn[] = [
  {
    heading: "Product",
    links: [
      { label: "Components", href: "#components" },
      { label: "Blocks", href: "#blocks" },
      { label: "Screens", href: "#screens" },
      { label: "shadcn Registry", href: "#registry" },
    ],
  },
  {
    heading: "Developers",
    links: [
      { label: "Documentation", href: "#docs" },
      { label: "llms.txt", href: "#llms" },
      { label: "Changelog", href: "#changelog" },
      { label: "API Reference", href: "#api" },
    ],
  },
  {
    heading: "Company",
    links: [
      { label: "Security", href: "#security" },
      { label: "Terms", href: "#terms" },
      { label: "Privacy", href: "#privacy" },
      { label: "Contact", href: "#contact" },
    ],
  },
];

export function SiteFooter({
  brand = "Voidmix",
  tagline = "Accessible React 19 UI primitives and agent workspaces built on Base UI and Tailwind CSS v4.",
  statusLabel = "All systems operational",
  columns = defaultColumns,
  copyright = "© 2026 Voidmix. Apache 2.0.",
  onSubscribe,
  className,
}: SiteFooterProps) {
  const emailId = useId();
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = email.trim();
    if (!clean.includes("@")) return;
    setSubscribed(true);
    onSubscribe?.(clean);
  }

  return (
    <footer
      data-slot="site-footer"
      className={cn(
        "@container/footer mx-auto w-full max-w-[960px] overflow-hidden rounded-panel border border-border bg-card text-foreground shadow-card",
        className,
      )}
    >
      <div className="grid grid-cols-1 gap-8 p-6 @min-[640px]/footer:grid-cols-[1.3fr_repeat(3,minmax(0,1fr))] @min-[640px]/footer:p-8">
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground">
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
          </div>

          <p className="max-w-[260px] text-xs leading-5 text-muted-foreground">{tagline}</p>

          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] text-muted-foreground">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            <span>{statusLabel}</span>
          </div>
        </div>

        {columns.map((col) => (
          <div key={col.heading} className="space-y-3">
            <h3 className="text-xs font-semibold text-foreground">{col.heading}</h3>
            <ul className="space-y-2 text-xs">
              {col.links.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    onClick={(e) => e.preventDefault()}
                    className={cn(
                      "rounded text-muted-foreground no-underline transition-colors hover:text-foreground",
                      focus,
                    )}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border bg-muted/25 px-6 py-4 @min-[640px]/footer:px-8">
        <p className="text-xs text-muted-foreground">{copyright}</p>

        {subscribed ? (
          <p role="status" className="text-xs font-medium text-success">
            Subscribed to release updates.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
            <label htmlFor={emailId} className="sr-only">
              Subscribe to release notes
            </label>
            <input
              id={emailId}
              type="email"
              placeholder="Release notes email…"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={cn(
                "h-8 w-44 rounded-control border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground/70 @min-[480px]/footer:w-52",
                focus,
              )}
            />
            <button
              type="submit"
              className={cn(
                "inline-flex h-8 cursor-pointer items-center rounded-control border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted",
                focus,
              )}
            >
              Subscribe
            </button>
          </form>
        )}
      </div>
    </footer>
  );
}
