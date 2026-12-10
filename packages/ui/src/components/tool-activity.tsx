"use client";

import { ToolActivityView, type ToolActivityProps } from "../ui/tool-activity";

export type { ActivityDay, ActivityTool, ToolActivityProps } from "../ui/tool-activity";

export function ToolActivity(props: ToolActivityProps) {
  return <ToolActivityView {...props} />;
}
