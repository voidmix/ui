"use client";

import { AgentOverviewView, type AgentUsageSummaryProps } from "../ui/agent-overview";

export type { AgentUsageSummaryProps } from "../ui/agent-overview";

export function AgentUsageSummary(props: AgentUsageSummaryProps) {
  return <AgentOverviewView {...props} />;
}
