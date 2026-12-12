"use client";
import { useSchedule } from "../internal/use-schedule";

import { useId, useState, type ReactNode } from "react";
import { copyText } from "../internal/copy-text";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";

export type HeroSectionProps = {
  badge?: string;
  title?: string;
  description?: string;
  installCommand?: string;
  /** Omit for the built-in showcase, or pass null to hide it. */
  preview?: ReactNode;
  primaryLabel?: string;
  secondaryLabel?: string;
  onPrimaryClick?: () => void;
  onSecondaryClick?: () => void;
  className?: string;
};

export function HeroSection({
  badge = "v2.4 · Full shadcn registry live",
  title = "The component kit for autonomous agent products.",
  description = "Ship production approvals, traces, terminals, and full-page workspaces with Base UI primitives and Tailwind CSS v4—zero Radix lock-in.",
  installCommand = "bunx shadcn@latest add https://ui.voidmix.com/r/approval-card.json",
  preview,
  primaryLabel = "Get started",
  secondaryLabel = "Browse catalog",
  onPrimaryClick,
  onSecondaryClick,
  className,
}: HeroSectionProps) {
  const schedule = useSchedule();

  const [copied, setCopied] = useState(false);

  function handleCopy() {
    void copyText(installCommand).then((ok) => {
      if (!ok) return;
      setCopied(true);
      schedule.delay(() => setCopied(false), 1600);
    });
  }

  return (
    <section
      data-slot="hero-section"
      className={cn(
        "@container/hero mx-auto w-full max-w-[960px] overflow-hidden rounded-panel border border-border bg-card text-foreground shadow-card",
        className,
      )}
    >
      <div className="px-6 pt-10 pb-8 text-center @min-[600px]/hero:px-10 @min-[600px]/hero:pt-12">
        {badge && (
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/50 px-3 py-1 font-mono text-[11px] font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            {badge}
          </span>
        )}

        <h1 className="mx-auto mt-4 max-w-[640px] text-3xl leading-tight font-semibold tracking-tight text-balance text-foreground @min-[600px]/hero:text-4xl">
          {title}
        </h1>

        <p className="mx-auto mt-3 max-w-[540px] text-sm leading-6 text-muted-foreground">
          {description}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onPrimaryClick}
            className={cn(
              "inline-flex h-9 cursor-pointer items-center justify-center rounded-control bg-primary px-4 text-xs font-medium text-primary-foreground shadow-xs transition-opacity hover:opacity-92",
              focus,
            )}
          >
            {primaryLabel}
          </button>
          <button
            type="button"
            onClick={onSecondaryClick}
            className={cn(
              "inline-flex h-9 cursor-pointer items-center justify-center rounded-control border border-border bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-muted",
              focus,
            )}
          >
            {secondaryLabel}
          </button>
        </div>

        {installCommand && (
          <div className="mx-auto mt-5 max-w-[520px]">
            <button
              type="button"
              onClick={handleCopy}
              title="Copy install command"
              className={cn(
                "group flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-control border border-border bg-muted/35 px-3 text-left font-mono text-xs text-foreground transition-colors hover:bg-muted/65",
                focus,
              )}
            >
              <span className="truncate">
                <span className="mr-1.5 text-muted-foreground">$</span>
                {installCommand}
              </span>
              <span className="shrink-0 font-sans text-[11px] font-medium text-muted-foreground group-hover:text-foreground">
                {copied ? "Copied" : "Copy"}
              </span>
            </button>
          </div>
        )}
      </div>

      {preview === undefined ? <DefaultPreview /> : preview}
    </section>
  );
}

const tabs = ["approvals", "traces", "sandbox"] as const;
function DefaultPreview() {
  const id = useId();
  const [activeTab, setActiveTab] = useState<(typeof tabs)[number]>("approvals");
  return (
    <div className="border-t border-border bg-muted/25 px-4 pt-4 pb-5 @min-[600px]/hero:px-8">
      <div className="overflow-hidden rounded-lg border border-border bg-background shadow-xs dark:bg-card">
        <div className="flex items-center justify-between gap-2 overflow-x-auto border-b border-border bg-muted/40 px-3.5 py-2">
          <div className="hidden items-center gap-1.5 @min-[360px]/hero:flex" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
          </div>
          <div
            role="tablist"
            aria-label="Preview showcase tabs"
            className="inline-flex items-center gap-0.5 rounded-control bg-muted p-0.5"
          >
            {tabs.map((tab, index) => (
              <button
                key={tab}
                type="button"
                role="tab"
                id={id + "-" + tab}
                aria-controls={id}
                tabIndex={activeTab === tab ? 0 : -1}
                aria-selected={activeTab === tab}
                onKeyDown={(event) => {
                  const next =
                    event.key === "Home"
                      ? 0
                      : event.key === "End"
                        ? tabs.length - 1
                        : event.key === "ArrowRight"
                          ? (index + 1) % tabs.length
                          : event.key === "ArrowLeft"
                            ? (index + tabs.length - 1) % tabs.length
                            : -1;
                  if (next < 0) return;
                  event.preventDefault();
                  const target =
                    event.currentTarget.parentElement?.querySelectorAll("button")[next];
                  target?.focus();
                  setActiveTab(tabs[next]!);
                }}
                data-active={activeTab === tab || undefined}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "h-6 cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-2.5 text-[11px] font-medium capitalize text-muted-foreground transition-colors hover:text-foreground data-[active]:bg-card data-[active]:text-foreground data-[active]:shadow-xs",
                  focus,
                )}
              >
                {tab}
              </button>
            ))}
          </div>
          <span className="hidden font-mono text-[10px] text-success @min-[480px]/hero:inline">
            ● live
          </span>
        </div>

        <div
          role="tabpanel"
          id={id}
          aria-labelledby={id + "-" + activeTab}
          tabIndex={0}
          className="grid grid-cols-1 gap-3 p-4 text-left text-xs @min-[540px]/hero:grid-cols-3"
        >
          {activeTab === "approvals" && (
            <>
              <div className="rounded-control border border-border bg-card p-3">
                <div className="text-[11px] text-muted-foreground">Pending reviews</div>
                <div className="mt-1 font-mono text-lg font-semibold text-foreground">3</div>
                <div className="mt-1 text-[11px] text-warning">1 high-risk deploy</div>
              </div>
              <div className="rounded-control border border-border bg-card p-3">
                <div className="text-[11px] text-muted-foreground">Median review time</div>
                <div className="mt-1 font-mono text-lg font-semibold text-foreground">14 s</div>
                <div className="mt-1 text-[11px] text-success">-62% this week</div>
              </div>
              <div className="rounded-control border border-border bg-card p-3">
                <div className="text-[11px] text-muted-foreground">Auto-approved reads</div>
                <div className="mt-1 font-mono text-lg font-semibold text-foreground">1,428</div>
                <div className="mt-1 text-[11px] text-muted-foreground">Zero policy violations</div>
              </div>
            </>
          )}
          {activeTab === "traces" && (
            <>
              <div className="rounded-control border border-border bg-card p-3">
                <div className="text-[11px] text-muted-foreground">Span latency (p95)</div>
                <div className="mt-1 font-mono text-lg font-semibold text-foreground">41 ms</div>
                <div className="mt-1 text-[11px] text-info">3 edge regions</div>
              </div>
              <div className="rounded-control border border-border bg-card p-3">
                <div className="text-[11px] text-muted-foreground">Tool call accuracy</div>
                <div className="mt-1 font-mono text-lg font-semibold text-foreground">99.4%</div>
                <div className="mt-1 text-[11px] text-success">Schema validated</div>
              </div>
              <div className="rounded-control border border-border bg-card p-3">
                <div className="text-[11px] text-muted-foreground">Replayable runs</div>
                <div className="mt-1 font-mono text-lg font-semibold text-foreground">100%</div>
                <div className="mt-1 text-[11px] text-muted-foreground">
                  Deterministic snapshots
                </div>
              </div>
            </>
          )}
          {activeTab === "sandbox" && (
            <>
              <div className="rounded-control border border-border bg-card p-3">
                <div className="text-[11px] text-muted-foreground">Cold boot</div>
                <div className="mt-1 font-mono text-lg font-semibold text-foreground">180 ms</div>
                <div className="mt-1 text-[11px] text-success">Isolated microVM</div>
              </div>
              <div className="rounded-control border border-border bg-card p-3">
                <div className="text-[11px] text-muted-foreground">Active runners</div>
                <div className="mt-1 font-mono text-lg font-semibold text-foreground">12</div>
                <div className="mt-1 text-[11px] text-info">Auto-scaling enabled</div>
              </div>
              <div className="rounded-control border border-border bg-card p-3">
                <div className="text-[11px] text-muted-foreground">Egress policy</div>
                <div className="mt-1 font-mono text-lg font-semibold text-foreground">Strict</div>
                <div className="mt-1 text-[11px] text-muted-foreground">Allowlist enforced</div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
