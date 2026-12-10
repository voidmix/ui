"use client";

import { AnimateUIProvider, type AnimateUIProviderProps } from "@animate-ui/react/provider";
import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

export type MotionRootProps = {
  children: ReactNode;
  tempo?: AnimateUIProviderProps["tempo"];
  checkAnimation?: AnimateUIProviderProps["checkAnimation"];
  reducedMotion?: AnimateUIProviderProps["reducedMotion"];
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
