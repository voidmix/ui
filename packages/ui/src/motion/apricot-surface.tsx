"use client";

import { WarpedGradient, type WarpedGradientProps } from "../ui/warped-gradient";

export type ApricotSurfaceProps = WarpedGradientProps;

const origin = [-2.3, 4.1] as const;

export function ApricotSurface(props: ApricotSurfaceProps) {
  return <WarpedGradient {...props} origin={origin} palette="apricot" />;
}
