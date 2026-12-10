export interface SpringConfig {
  stiffness: number;
  damping: number;
  mass: number;
}

export interface VoidmixMotion {
  duration: {
    instant: number;
    fast: number;
    base: number;
    slow: number;
  };
  easing: {
    /** Crisp deceleration matching Voidmix Web's `cubic-bezier(0.22, 1, 0.36, 1)`. */
    out: readonly [number, number, number, number];
    /** Standard UI transition curve matching `--ui-ease: cubic-bezier(0.2, 0.65, 0.3, 1)`. */
    ui: readonly [number, number, number, number];
  };
  spring: {
    snappy: SpringConfig;
    pop: SpringConfig;
    gentle: SpringConfig;
    sheet: SpringConfig;
  };
}

export const VOIDMIX_MOTION: VoidmixMotion = {
  duration: {
    instant: 80,
    fast: 120,
    base: 180,
    slow: 280,
  },
  easing: {
    out: [0.22, 1, 0.36, 1],
    ui: [0.2, 0.65, 0.3, 1],
  },
  spring: {
    snappy: { stiffness: 420, damping: 32, mass: 0.8 },
    pop: { stiffness: 520, damping: 28, mass: 0.7 },
    gentle: { stiffness: 260, damping: 26, mass: 1 },
    sheet: { stiffness: 320, damping: 34, mass: 1 },
  },
};
