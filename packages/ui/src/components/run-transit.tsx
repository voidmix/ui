"use client";

import { RunTransitView, type RunTransitProps } from "../ui/run-transit";

export type { RunTransitProps, TransitEnd } from "../ui/run-transit";

export function RunTransit(props: RunTransitProps) {
  return <RunTransitView {...props} />;
}
