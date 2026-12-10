"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "../lib/utils";

export type GridDirection = "up" | "down" | "left" | "right" | "diagonal";

export type DriftingGridProps = {
  children?: ReactNode;
  size?: number;
  color?: string;
  speed?: number;
  direction?: GridDirection;
  reveal?: boolean;
  fade?: number;
  className?: string;
};

const directions: Record<GridDirection, [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
  diagonal: [-1, 1],
};

export function DriftingGrid({
  children,
  size = 48,
  color,
  speed = 3,
  direction = "diagonal",
  reveal = true,
  fade = 70,
  className,
}: DriftingGridProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.2 });
  const reduced = useReducedMotion();
  const step = Math.max(1, size);
  const [x, y] = directions[direction] ?? directions.diagonal;
  const vars = {
    "--ui-grid-size": `${step}px`,
    "--ui-grid-fade": `${fade}%`,
    "--ui-grid-color": color,
  } as CSSProperties;
  const animate = inView && !reduced && speed > 0;

  return (
    <div ref={ref} className={cn("relative isolate overflow-hidden", className)} style={vars}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,#000_20%,transparent_var(--ui-grid-fade))]"
      >
        <motion.div
          className="absolute inset-0"
          initial={reveal && !reduced ? { clipPath: "circle(0% at center)" } : false}
          whileInView={{ clipPath: "circle(100% at center)" }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: reduced || !reveal ? 0 : 1.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <motion.div
            className="absolute [inset:calc(var(--ui-grid-size)*-1)] [background-image:linear-gradient(to_right,var(--ui-grid-color,var(--ui-grid-line))_1px,transparent_1px),linear-gradient(to_bottom,var(--ui-grid-color,var(--ui-grid-line))_1px,transparent_1px)] [background-size:var(--ui-grid-size)_var(--ui-grid-size)]"
            animate={animate ? { x: [0, x * step], y: [0, y * step] } : { x: 0, y: 0 }}
            transition={
              animate ? { duration: speed, ease: "linear", repeat: Infinity } : { duration: 0 }
            }
          />
        </motion.div>
      </div>
      <div className="relative z-1 h-full">{children}</div>
    </div>
  );
}
