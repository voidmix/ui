"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "../lib/utils";

export type MovingTextFillProps = {
  children: ReactNode;
  colors?: string[];
  speed?: number;
  sweep?: boolean;
  as?: "span" | "h1" | "h2" | "p";
  className?: string;
};

const positions = [
  "-20% 30%, 120% 70%, 50% -40%, 0 0",
  "40% 110%, 60% -10%, 110% 60%, 0 0",
  "120% 40%, -20% 40%, 40% 140%, 0 0",
  "60% -30%, 30% 120%, -10% 30%, 0 0",
  "-20% 30%, 120% 70%, 50% -40%, 0 0",
];
const concealed = "inset(-0.25em 100% -0.25em -0.25em)";
const revealed = "inset(-0.25em)";

export function MovingTextFill({
  children,
  colors,
  speed = 8,
  sweep = true,
  as: Tag = "span",
  className,
}: MovingTextFillProps) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { amount: 0.6 });
  const hasEntered = useInView(ref, { once: true, amount: 0.6 });
  const reduced = useReducedMotion();
  const [first, second = first, third = first, fourth = second] = colors ?? [];
  const show = !sweep || reduced || hasEntered;
  const move = inView && !reduced && speed > 0;
  const vars = {
    "--ui-gradient-first": first,
    "--ui-gradient-second": second,
    "--ui-gradient-third": third,
    "--ui-gradient-fourth": fourth,
  } as CSSProperties;

  return (
    <Tag ref={ref as never} className={cn("relative isolate inline-block", className)} style={vars}>
      <motion.span
        initial={false}
        animate={{ opacity: show ? 0 : 1 }}
        transition={{
          duration: show && sweep && !reduced ? 0.24 : 0,
          delay: show && sweep && !reduced ? 0.9 : 0,
        }}
      >
        {children}
      </motion.span>
      <motion.span
        aria-hidden="true"
        inert
        className="pointer-events-none absolute inset-0 select-none"
        initial={sweep && !reduced ? { clipPath: concealed } : false}
        animate={{ clipPath: show ? revealed : concealed }}
        transition={{ duration: sweep && !reduced ? 1.1 : 0, ease: [0.65, 0, 0.25, 1] }}
      >
        <motion.span
          className="block bg-clip-text bg-no-repeat text-transparent [background-image:radial-gradient(closest-side,var(--ui-gradient-third,var(--chart-4)),transparent),radial-gradient(closest-side,var(--ui-gradient-fourth,var(--chart-5)),transparent),radial-gradient(closest-side,var(--ui-gradient-first,var(--chart-1)),transparent),linear-gradient(100deg,var(--ui-gradient-first,var(--chart-1))_10%,var(--ui-gradient-second,var(--chart-2))_90%)] [background-size:70%_170%,80%_190%,60%_160%,100%_100%]"
          initial={false}
          animate={{ backgroundPosition: move ? positions : positions[0] }}
          transition={
            move ? { duration: speed, ease: "easeInOut", repeat: Infinity } : { duration: 0 }
          }
        >
          {children}
        </motion.span>
      </motion.span>
    </Tag>
  );
}
