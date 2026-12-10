"use client";

import { AgentTimeSplitView, type ExecutionTimeBreakdownProps } from "../ui/agent-time-split";

export type { ExecutionTimeBreakdownProps, TimeSlice } from "../ui/agent-time-split";

export function ExecutionTimeBreakdown(props: ExecutionTimeBreakdownProps) {
  return <AgentTimeSplitView {...props} />;
}
