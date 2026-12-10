"use client";

import { useId, useState, type FormEvent } from "react";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";

export type CtaBannerProps = {
  eyebrow?: string;
  title?: string;
  description?: string;
  mode?: "actions" | "waitlist";
  primaryLabel?: string;
  secondaryLabel?: string;
  highlights?: string[];
  onPrimaryClick?: () => void;
  onSecondaryClick?: () => void;
  onWaitlistSubmit?: (email: string) => void;
  className?: string;
};

const defaultHighlights = ["SOC 2 Type II certified", "99.98% SLA uptime", "Zero-config deploy"];

function CornerCross({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 12 12"
      width="12"
      height="12"
      fill="none"
      aria-hidden="true"
      className={cn("pointer-events-none absolute text-border", className)}
    >
      <path d="M6 0v12M0 6h12" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function CtaBanner({
  eyebrow = "Ready for production",
  title = "Ship governed AI workflows in days, not quarters.",
  description = "Start with 170+ Base UI components, full-page workspace screens, and a zero-config shadcn registry built for agent products.",
  mode = "actions",
  primaryLabel = "Get started free",
  secondaryLabel = "Book a demo",
  highlights = defaultHighlights,
  onPrimaryClick,
  onSecondaryClick,
  onWaitlistSubmit,
  className,
}: CtaBannerProps) {
  const emailId = useId();
  const [activeMode, setActiveMode] = useState<"actions" | "waitlist">(mode);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [joined, setJoined] = useState<string | null>(null);
  const [clickedPrimary, setClickedPrimary] = useState(false);

  function handleWaitlist(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setError("Enter a valid work email.");
      return;
    }
    setError(null);
    setJoined(trimmed);
    onWaitlistSubmit?.(trimmed);
  }

  return (
    <section
      data-slot="cta-banner"
      className={cn(
        "@container/cta relative mx-auto w-full max-w-[920px] overflow-hidden rounded-panel border border-border bg-card px-6 py-10 text-foreground shadow-card @min-[640px]/cta:px-10 @min-[640px]/cta:py-12",
        className,
      )}
    >
      <CornerCross className="top-3 left-3" />
      <CornerCross className="top-3 right-3" />
      <CornerCross className="bottom-3 left-3" />
      <CornerCross className="right-3 bottom-3" />

      <div className="relative mx-auto flex max-w-[600px] flex-col items-center text-center">
        {eyebrow && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1 font-mono text-[11px] font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            {eyebrow}
          </span>
        )}

        <h2 className="mt-4 text-2xl font-semibold tracking-tight text-balance text-foreground @min-[640px]/cta:text-3xl">
          {title}
        </h2>

        {description && (
          <p className="mt-3 max-w-[520px] text-sm leading-6 text-muted-foreground">
            {description}
          </p>
        )}

        <div className="mt-6 w-full">
          {activeMode === "waitlist" ? (
            joined ? (
              <div
                role="status"
                className="mx-auto inline-flex items-center gap-2 rounded-control border border-border bg-muted/40 px-4 py-2 text-xs text-foreground"
              >
                <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                <span>
                  Invitation queued for <strong className="font-medium">{joined}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setJoined(null);
                    setEmail("");
                  }}
                  className={cn(
                    "ml-1 cursor-pointer rounded text-muted-foreground underline hover:text-foreground",
                    focus,
                  )}
                >
                  Change
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleWaitlist}
                noValidate
                className="mx-auto flex max-w-[420px] flex-col gap-2 @min-[480px]/cta:flex-row"
              >
                <label htmlFor={emailId} className="sr-only">
                  Work email
                </label>
                <input
                  id={emailId}
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={cn(
                    "h-9 flex-1 rounded-control border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground/70",
                    focus,
                  )}
                />
                <button
                  type="submit"
                  className={cn(
                    "inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-control bg-primary px-4 text-xs font-medium text-primary-foreground shadow-xs transition-opacity hover:opacity-92",
                    focus,
                  )}
                >
                  Request access
                </button>
              </form>
            )
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setClickedPrimary(true);
                  onPrimaryClick?.();
                }}
                className={cn(
                  "inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-control bg-primary px-4 text-xs font-medium text-primary-foreground shadow-xs transition-opacity hover:opacity-92",
                  focus,
                )}
              >
                {clickedPrimary ? "Workspace ready →" : primaryLabel}
              </button>
              <button
                type="button"
                onClick={() => {
                  onSecondaryClick?.();
                  setActiveMode("waitlist");
                }}
                className={cn(
                  "inline-flex h-9 cursor-pointer items-center justify-center rounded-control border border-border bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-muted",
                  focus,
                )}
              >
                {secondaryLabel}
              </button>
            </div>
          )}

          {error && (
            <p role="alert" className="mt-2 text-xs font-medium text-destructive">
              {error}
            </p>
          )}
        </div>

        {highlights.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-border/70 pt-5 text-[11px] text-muted-foreground">
            {highlights.map((item) => (
              <span key={item} className="inline-flex items-center gap-1.5">
                <svg viewBox="0 0 12 12" width="11" height="11" fill="none" aria-hidden="true">
                  <path
                    d="M2.5 6.2 4.8 8.5 9.5 3.5"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                {item}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
