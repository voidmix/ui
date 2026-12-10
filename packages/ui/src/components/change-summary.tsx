"use client";

import { cva } from "class-variance-authority";
import type { ReactNode } from "react";
import { cn } from "../lib/utils";

export type MetricChange = {
  label: string;
  change: string;
  tone?: "good" | "bad" | "neutral";
  direction?: "up" | "down";
};

export type ChangeSummaryProps = {
  title?: string;
  period?: string;
  icon?: ReactNode;
  changes: MetricChange[];
  className?: string;
};

const trendBadgeVariants = cva(
  "grid size-5 flex-none place-items-center rounded-[5px] forced-colors:border forced-colors:border-[CanvasText] [&_svg]:block [&_svg]:flex-none",
  {
    variants: {
      tone: {
        good: "bg-success-soft text-success",
        bad: "bg-destructive-soft text-destructive",
        neutral: "bg-muted text-muted-foreground",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  },
);

export function ChangeSummary({
  title = "What's changed",
  period,
  icon,
  changes,
  className,
}: ChangeSummaryProps) {
  return (
    <section
      data-slot="change-summary"
      aria-label={title}
      className={cn(
        "@container box-border w-full max-w-[480px] overflow-hidden rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-start text-foreground antialiased shadow-xs forced-colors:border-[CanvasText]",
        className,
      )}
    >
      <header
        data-slot="change-summary-head"
        className="flex h-11 items-center justify-between gap-3 px-4 @max-[400px]:px-3.5"
      >
        <span
          data-slot="change-summary-title"
          className="inline-flex min-w-0 items-center gap-2 font-medium whitespace-nowrap text-foreground"
        >
          <span
            data-slot="change-summary-icon"
            className="grid size-4 flex-none place-items-center overflow-hidden text-muted-foreground [&>img]:size-4 [&>img]:object-contain [&>svg]:block [&>svg]:size-4 [&>svg]:flex-none [&>svg]:object-contain"
          >
            {icon ?? <ChangesIcon />}
          </span>
          <span className="min-w-0 truncate" dir="auto" title={title}>
            {title}
          </span>
        </span>
        {period && (
          <span
            data-slot="change-summary-period"
            dir="auto"
            title={period}
            className="min-w-0 max-w-[50%] flex-[0_1_auto] truncate text-xs leading-4 text-muted-foreground"
          >
            {period}
          </span>
        )}
      </header>
      {changes.length > 0 && (
        <dl data-slot="change-summary-list" className="m-0">
          {changes.map((c, i) => {
            const tone = c.tone === "good" || c.tone === "bad" ? c.tone : "neutral";
            const direction = c.direction ?? (tone === "bad" ? "down" : "up");
            return (
              <div
                key={`${i}-${c.label}`}
                data-slot="change-summary-row"
                style={{ animationDelay: `${120 + Math.min(i, 12) * 70}ms` }}
                className="grid min-h-12 grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] items-center gap-4 border-t border-border/70 px-4 transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-muted/40 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[520ms] motion-safe:fill-mode-both motion-reduce:transition-none @max-[400px]:grid-cols-1 @max-[400px]:gap-1 @max-[400px]:px-3.5 @max-[400px]:py-2.5 [@media(pointer:coarse)]:min-h-[52px]"
              >
                <dt
                  data-slot="change-summary-label"
                  dir="auto"
                  title={c.label}
                  className="overflow-hidden text-start font-medium whitespace-nowrap text-ellipsis text-foreground [overflow-wrap:anywhere] @max-[400px]:whitespace-normal"
                >
                  {c.label}
                </dt>
                <dd
                  data-slot="change-summary-change"
                  className="m-0 flex min-w-0 items-center gap-2 text-muted-foreground @max-[400px]:items-start"
                >
                  <span
                    data-slot="change-summary-trend"
                    data-tone={tone}
                    aria-hidden="true"
                    className={trendBadgeVariants({ tone })}
                  >
                    {tone === "neutral" ? <DashIcon /> : <ArrowIcon down={direction === "down"} />}
                  </span>
                  <span
                    data-slot="change-summary-text"
                    dir="auto"
                    title={c.change}
                    className="line-clamp-3 text-start whitespace-pre-line [overflow-wrap:anywhere]"
                  >
                    {c.change}
                  </span>
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </section>
  );
}

const ChangesIcon = () => (
  <svg
    viewBox="0 0 16 16"
    width="16"
    height="16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.1"
    strokeLinecap="round"
    aria-hidden="true"
    className="block size-4 flex-none"
  >
    <path d="M2.5 4h4M2.5 8h8M6.5 12h7M9.5 4h1" />
  </svg>
);

const ArrowIcon = ({ down }: { down?: boolean }) => (
  <svg
    viewBox="0 0 12 12"
    width="12"
    height="12"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.25"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="block size-3 flex-none"
  >
    {down ? <path d="M6 2.5v7M3 6.5l3 3 3-3" /> : <path d="M6 9.5v-7M3 5.5l3-3 3 3" />}
  </svg>
);

const DashIcon = () => (
  <svg
    viewBox="0 0 12 12"
    width="12"
    height="12"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.25"
    strokeLinecap="round"
    aria-hidden="true"
    className="block size-3 flex-none"
  >
    <path d="M3 6h6" />
  </svg>
);
