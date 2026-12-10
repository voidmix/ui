"use client";

import { motion } from "motion/react";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

export function AgentPixelMark({ id, animate }: { id: string; animate: boolean }) {
  return (
    <span
      className="relative grid size-3 shrink-0 auto-rows-[2.5px] grid-cols-[repeat(3,2.5px)] place-content-center gap-px"
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, index) => (
        <motion.i
          key={index}
          className="rounded-[0.6px] bg-current"
          initial={false}
          animate={{ opacity: on && animate ? [1, 0.25, 1] : on }}
          transition={
            on && animate
              ? { duration: 1.2, delay: WAVE[index] / 1000, repeat: Infinity }
              : { duration: 0 }
          }
        />
      ))}
    </span>
  );
}
