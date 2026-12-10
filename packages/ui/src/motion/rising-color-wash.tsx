"use client";

import { animate, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import { cn } from "../lib/utils";
import { COLOR, LIGHT, shapePath } from "../internal/gradient-path";

export type RisingColorWashProps = {
  children?: ReactNode;
  colors?: [string, string, string];
  speed?: number;
  className?: string;
};

export function RisingColorWash({
  children,
  colors = ["var(--chart-1)", "var(--chart-5)", "var(--chart-2)"],
  speed = 3,
  className,
}: RisingColorWashProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const root = useRef<HTMLDivElement>(null);
  const color = useRef<SVGPathElement>(null);
  const light = useRef<SVGPathElement>(null);
  const inView = useInView(root);
  const reduced = useReducedMotion();
  const active = inView && !reduced && speed > 0;

  useEffect(() => {
    if (!active) return;
    const animation = animate(0, Math.PI * 2, {
      duration: speed,
      ease: "linear",
      repeat: Infinity,
      onUpdate: (phase) => {
        color.current?.setAttribute("d", shapePath(COLOR, phase));
        light.current?.setAttribute("d", shapePath(LIGHT, phase));
      },
    });
    return () => animation.stop();
  }, [active, speed]);

  const fill = `ui-floor-${id}`;
  const bleed = "absolute [inset:-31.27%_-10.17%] origin-[50%_70%]";
  const drawing = "absolute top-0 left-0 block size-1/4 origin-top-left scale-400 overflow-visible";

  return (
    <div
      ref={root}
      className={cn("@container relative isolate overflow-hidden bg-background", className)}
    >
      <div
        className="pointer-events-none absolute [bottom:calc(-484.5*100cqw/2200)] [left:calc(-290*100cqw/2200)] [height:calc(931.5*100cqw/2200)] [width:calc(2864.5*100cqw/2200)]"
        aria-hidden="true"
      >
        <motion.div
          className={bleed}
          animate={
            active
              ? {
                  x: ["0%", "-4%", "3%", "0%"],
                  y: ["0%", "-1%", "0.5%", "0%"],
                  scaleX: [1, 1.05, 0.98, 1],
                  scaleY: [1, 1.08, 0.96, 1],
                }
              : undefined
          }
          transition={{ duration: 2.5, ease: "easeInOut", repeat: Infinity }}
        >
          <svg
            viewBox="0 0 3447.1 1514.1"
            preserveAspectRatio="none"
            className={cn(drawing, "[filter:blur(calc(145.65*100cqw/8800))]")}
          >
            <defs>
              <linearGradient
                id={fill}
                x1="1723.8"
                y1="423.3"
                x2="1723.8"
                y2="894.3"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor={colors[0]} />
                <stop offset="0.302885" stopColor={colors[1]} />
                <stop offset="0.673077" stopColor={colors[2]} />
              </linearGradient>
            </defs>
            <path ref={color} d={shapePath(COLOR, 0)} fill={`url(#${fill})`} />
          </svg>
        </motion.div>
      </div>
      <div
        className="pointer-events-none absolute [bottom:calc(-507*100cqw/2200)] [left:calc(-65*100cqw/2200)] [height:calc(785*100cqw/2200)] [width:calc(2414*100cqw/2200)] mix-blend-plus-lighter"
        aria-hidden="true"
      >
        <motion.div
          className={bleed}
          animate={
            active
              ? {
                  x: ["0%", "-3%", "2%", "0%"],
                  y: ["0%", "-1%", "0.5%", "0%"],
                  scaleX: [1, 1.03, 0.98, 1],
                  scaleY: [1, 1, 0.94, 1],
                }
              : undefined
          }
          transition={{ duration: 2.5, ease: "easeInOut", repeat: Infinity }}
        >
          <svg
            viewBox="0 0 2904.96 1275.97"
            preserveAspectRatio="none"
            className={cn(drawing, "[filter:blur(calc(122.74*100cqw/8800))]")}
          >
            <path ref={light} d={shapePath(LIGHT, 0)} fill="var(--card)" fillOpacity="0.8" />
          </svg>
        </motion.div>
      </div>
      {children != null && <div className="relative z-1 h-full">{children}</div>}
    </div>
  );
}
