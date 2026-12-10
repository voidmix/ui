"use client";

import { LatencyRangeView, type LatencyRangeProps } from "../ui/latency-range";

export type { LatencyPoint, LatencyRangeProps } from "../ui/latency-range";

export function LatencyRange(props: LatencyRangeProps) {
  return <LatencyRangeView {...props} />;
}
