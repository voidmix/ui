"use client";

import { WarpedGradient, type WarpedGradientProps } from "../ui/warped-gradient";

export type LagoonSurfaceProps = WarpedGradientProps;

const origin = [0.0, 0.0] as const;

export function LagoonSurface(props: LagoonSurfaceProps) {
  return <WarpedGradient {...props} origin={origin} palette="lagoon" />;
}
