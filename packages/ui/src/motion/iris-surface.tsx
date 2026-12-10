"use client";

import { WarpedGradient, type WarpedGradientProps } from "../ui/warped-gradient";

export type IrisSurfaceProps = WarpedGradientProps;

const origin = [3.7, 1.9] as const;

export function IrisSurface(props: IrisSurfaceProps) {
  return <WarpedGradient {...props} origin={origin} palette="iris" />;
}
