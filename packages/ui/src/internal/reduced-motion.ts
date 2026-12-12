const query = "(prefers-reduced-motion: reduce)";

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && !!window.matchMedia?.(query).matches;

// Some hosts omit matchMedia. Keep the distinction between unavailable and false.
export const readReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.(query).matches;

export const isReducedMotion = () => !!readReducedMotion();
