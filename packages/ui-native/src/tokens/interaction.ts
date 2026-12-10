export type HapticIntent = "tap" | "selection" | "confirm" | "approve" | "destructive" | "toggle";

export interface VoidmixInteraction {
  pressScale: {
    control: number;
    card: number;
  };
  opacity: {
    disabled: number;
    loadingLabel: number;
    pressed: number;
  };
  hitSlop: {
    sm: number;
    md: number;
  };
}

export const VOIDMIX_INTERACTION: VoidmixInteraction = {
  pressScale: {
    control: 0.97,
    card: 0.985,
  },
  opacity: {
    disabled: 0.48,
    loadingLabel: 0.72,
    pressed: 0.86,
  },
  hitSlop: {
    sm: 8,
    md: 4,
  },
};
