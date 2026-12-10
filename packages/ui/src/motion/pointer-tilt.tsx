"use client";

import { motion, useMotionTemplate, useReducedMotion, useSpring } from "motion/react";
import type { MotionStyle } from "motion/react";
import type { CSSProperties, PointerEvent, ReactNode } from "react";
import { cn } from "../lib/utils";

export type PointerTiltProps = {
  children?: ReactNode;
  maxTilt?: number;
  glare?: boolean;
  scale?: number;
  perspective?: number;
  className?: string;
};

const spring = { stiffness: 220, damping: 23 };

export function PointerTilt({
  children,
  maxTilt = 10,
  glare = true,
  scale = 1.02,
  perspective = 900,
  className,
}: PointerTiltProps) {
  const reduced = useReducedMotion();
  const rotateX = useSpring(0, spring);
  const rotateY = useSpring(0, spring);
  const x = useSpring(50, spring);
  const y = useSpring(50, spring);
  const lift = useSpring(0, spring);
  const zoom = useSpring(1, spring);
  const opacity = useSpring(0, spring);
  const highlight = useMotionTemplate`radial-gradient(circle at ${x}% ${y}%, var(--ui-tilt-glare), transparent 55%)`;

  function move(event: PointerEvent<HTMLDivElement>) {
    if (reduced || event.pointerType === "touch") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const horizontal = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    const vertical = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));

    rotateX.set((0.5 - vertical) * 2 * maxTilt);
    rotateY.set((horizontal - 0.5) * 2 * maxTilt);
    x.set(horizontal * 100);
    y.set(vertical * 100);
    lift.set(-2);
    zoom.set(scale);
    opacity.set(1);
  }

  function reset() {
    rotateX.set(0);
    rotateY.set(0);
    lift.set(0);
    zoom.set(1);
    opacity.set(0);
  }

  return (
    <div
      className={cn("group inline-block [perspective:var(--ui-tilt-perspective)]", className)}
      style={{ "--ui-tilt-perspective": `${perspective}px` } as CSSProperties}
      onPointerMove={move}
      onPointerLeave={reset}
      onPointerCancel={reset}
    >
      <motion.div
        className="relative overflow-hidden rounded-panel shadow-card transition-shadow group-focus-within:shadow-float group-hover:shadow-float"
        style={reduced ? undefined : { rotateX, rotateY, y: lift, scale: zoom }}
      >
        {children}
        {glare && !reduced && (
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-1 rounded-[inherit] mix-blend-soft-light [background-image:var(--ui-tilt-highlight)]"
            style={{ "--ui-tilt-highlight": highlight, opacity } as MotionStyle}
          />
        )}
      </motion.div>
    </div>
  );
}
