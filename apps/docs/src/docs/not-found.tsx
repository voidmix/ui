import { Link } from "@tanstack/react-router";
import { cn } from "@voidmix/ui/lib/utils";
import { focus } from "@voidmix/ui/ui/control-styles";
import { BrandMark } from "./layout.shared";

export function DocsNotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex min-h-15 w-[min(100%_-_3rem,72rem)] items-center">
          <Link to="/" aria-label="Voidmix UI home" className={cn("rounded-control", focus)}>
            <BrandMark />
          </Link>
        </div>
      </header>
      <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-6 py-16 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          404 · Page not found
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
          The component or documentation page you requested does not exist in this catalog.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            to="/docs"
            className={cn(
              "inline-flex h-9 items-center rounded-control bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-[color-mix(in_srgb,var(--primary),var(--primary-foreground)_10%)]",
              focus,
            )}
          >
            Browse catalog
          </Link>
          <Link
            to="/"
            className={cn(
              "inline-flex h-9 items-center rounded-control border border-border bg-card px-4 text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-muted",
              focus,
            )}
          >
            Go home
          </Link>
        </div>
      </main>
    </div>
  );
}
