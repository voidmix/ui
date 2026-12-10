"use client";

import { motion, useReducedMotion } from "motion/react";

export function StreamingCaret({ className }: { className: string }) {
  const reduced = useReducedMotion();
  return (
    <motion.span
      aria-hidden="true"
      className={className}
      initial={false}
      animate={{ opacity: reduced ? 1 : [1, 0.35, 1] }}
      transition={
        reduced ? { duration: 0 } : { duration: 1.1, ease: "easeInOut", repeat: Infinity }
      }
    />
  );
}
