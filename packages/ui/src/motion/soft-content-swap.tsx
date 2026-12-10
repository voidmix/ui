"use client";

import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "../lib/utils";

export type SoftContentSwapProps = {
  id: string | number;
  children?: ReactNode;
  duration?: number;
  blur?: number;
  morph?: "height" | "both" | "none";
  as?: "div" | "span";
  className?: string;
  style?: CSSProperties;
};

function LayerContent({ as: Tag, children }: { as: "div" | "span"; children: ReactNode }) {
  const present = useIsPresent();
  return (
    <Tag className="block" aria-hidden={present ? undefined : true} inert={!present}>
      {children}
    </Tag>
  );
}

export function SoftContentSwap({
  id,
  children,
  duration = 420,
  blur = 10,
  morph = "height",
  as = "div",
  className,
  style,
}: SoftContentSwapProps) {
  const reduced = useReducedMotion();
  const Root = as === "span" ? motion.span : motion.div;
  const Layer = Root;
  const animate = !reduced && duration > 0;
  const blurFilter = `blur(${blur}px)`;
  const ease = [0.22, 1, 0.36, 1] as const;

  return (
    <Root
      className={cn("relative", morph === "both" ? "inline-block align-top" : "block", className)}
      style={style}
      layout={animate && morph !== "none" ? "size" : false}
      transition={{ duration: animate ? duration / 1000 : 0, ease }}
    >
      <AnimatePresence initial={false} mode="popLayout">
        <Layer
          key={id}
          className={cn("block", morph === "both" ? "w-max" : "w-full")}
          initial={animate ? { opacity: 0, filter: blurFilter, scale: 0.98 } : false}
          animate={{ opacity: 1, filter: "blur(0px)", scale: 1 }}
          exit={
            animate
              ? { opacity: 0, filter: blurFilter, scale: 1.02, pointerEvents: "none" }
              : undefined
          }
          transition={{ duration: animate ? duration / 1000 : 0, ease }}
        >
          <LayerContent as={as}>{children}</LayerContent>
        </Layer>
      </AnimatePresence>
    </Root>
  );
}
