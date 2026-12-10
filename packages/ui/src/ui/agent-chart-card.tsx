"use client";

import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "../lib/utils";
import { Button } from "../components/button";

type AgentChartCardProps = ComponentPropsWithRef<"div"> & {
  title: string;
  icon: ReactNode;
  iconClassName?: string;
  panelClassName?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function AgentChartCard({
  title,
  icon,
  iconClassName,
  panelClassName,
  actionLabel = "Open",
  onAction,
  className,
  children,
  ...props
}: AgentChartCardProps) {
  return (
    <div
      {...props}
      className={cn(
        "grid w-full min-w-0 rounded-xl bg-foreground/2 p-0.5 text-left font-sans text-sm leading-5 antialiased ring-1 ring-border ring-inset",
        className,
      )}
    >
      <header className="flex h-12 min-w-0 items-center gap-2.5 pr-2.5 pl-3">
        <span
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-control bg-card shadow-card",
            iconClassName,
          )}
          aria-hidden="true"
        >
          {icon}
        </span>
        <span className="min-w-0 truncate font-medium text-foreground" title={title}>
          {title}
        </span>
        {onAction && (
          <Button
            variant="secondary"
            size="sm"
            onClick={onAction}
            className="group ml-auto h-7 max-w-[50%] gap-1.5 rounded-control pr-2 pl-2.5 text-[13px] font-medium"
            iconRight={
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="size-3.5 text-muted-foreground motion-safe:transition-transform group-hover:translate-x-0.5"
              >
                <path
                  d="M20 12H4m16 0-5 5m5-5-5-5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            }
          >
            {actionLabel}
          </Button>
        )}
      </header>
      <div
        className={cn(
          "grid min-h-[150px] min-w-0 rounded-[10px] bg-card shadow-card",
          panelClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}
