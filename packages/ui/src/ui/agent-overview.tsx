"use client";

import { AgentTimeSplitView, type ExecutionTimeBreakdownProps } from "./agent-time-split";
import { LatencyRangeView, type LatencyRangeProps } from "./latency-range";
import { RunTransitView, type RunTransitProps } from "./run-transit";
import { RunWindowView, type RunWindowProps } from "./run-window";
import { TokenBudgetView, type TokenBudgetProps } from "./token-budget";
import { ToolActivityView, type ToolActivityProps } from "./tool-activity";
import { cn } from "../lib/utils";

export type AgentUsageSummaryProps = {
  title?: string;
  subtitle?: string;
  activity?: ToolActivityProps;
  timeSplit?: ExecutionTimeBreakdownProps;
  budget?: TokenBudgetProps;
  latency?: LatencyRangeProps;
  transit?: RunTransitProps;
  window?: RunWindowProps;
  className?: string;
};

export function AgentOverviewView({
  title,
  subtitle,
  activity,
  timeSplit,
  budget,
  latency,
  transit,
  window,
  className,
}: AgentUsageSummaryProps) {
  return (
    <section
      aria-label={title || "Agent overview"}
      className={cn(
        "@container/agent-overview grid w-full min-w-0 gap-4 text-left font-sans antialiased",
        className,
      )}
    >
      {(title || subtitle) && (
        <header className="grid min-w-0 gap-0.5 px-0.5">
          {title && (
            <h2 className="min-w-0 text-base leading-6 font-medium tracking-tight text-foreground wrap-anywhere">
              {title}
            </h2>
          )}
          {subtitle && (
            <p className="min-w-0 text-[13px] leading-5 text-muted-foreground wrap-anywhere">
              {subtitle}
            </p>
          )}
        </header>
      )}
      <div
        data-slot="agent-overview-grid"
        className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-3 @min-[721px]/agent-overview:grid-cols-2"
      >
        {activity && <ToolActivityView {...activity} />}
        {timeSplit && <AgentTimeSplitView {...timeSplit} />}
        {budget && <TokenBudgetView {...budget} />}
        {latency && <LatencyRangeView {...latency} />}
        {transit && <RunTransitView {...transit} />}
        {window && <RunWindowView {...window} />}
      </div>
    </section>
  );
}
