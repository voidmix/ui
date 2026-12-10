"use client";

import { RunWindowView, type RunWindowProps } from "../ui/run-window";

export type { RunWindowProps } from "../ui/run-window";

export function RunWindow(props: RunWindowProps) {
  return <RunWindowView {...props} />;
}
