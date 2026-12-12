"use client";

import { AnimateUIProvider } from "@animate-ui/react/provider";
import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

export type MotionRootProps = {
  children: ReactNode;
  tempo?: number;
  checkAnimation?: "draw" | "pop";
  reducedMotion?: "user" | "never" | "always";
};

export function MotionRoot({
  children,
  tempo = 1,
  checkAnimation = "draw",
  reducedMotion = "user",
}: MotionRootProps) {
  return (
    <MotionConfig reducedMotion={reducedMotion}>
      <AnimateUIProvider
        tempo={tempo}
        checkAnimation={checkAnimation}
        reducedMotion={reducedMotion}
      >
        {children}
      </AnimateUIProvider>
    </MotionConfig>
  );
}
