"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { cn } from "../lib/utils";

export type StaggeredTextProps = {
  text: string;
  by?: "word" | "char";
  stagger?: number;
  delay?: number;
  duration?: number;
  as?: "p" | "h1" | "h2" | "h3" | "span";
  once?: boolean;
  className?: string;
};

const visible = { opacity: 1, y: 0, filter: "blur(0px)" };
const hidden = { opacity: 0, y: "0.35em", filter: "blur(8px)" };

export function StaggeredText({
  text,
  by = "word",
  stagger = 40,
  delay = 0,
  duration = 700,
  as: Tag = "p",
  once = true,
  className,
}: StaggeredTextProps) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once, amount: 0.3 });
  const reduce = useReducedMotion();
  let index = 0;

  function revealPart(part: string, key: number) {
    const partDelay = (delay + index++ * stagger) / 1000;
    return (
      <motion.span
        key={key}
        className="inline-block"
        initial={reduce ? false : hidden}
        animate={reduce || inView ? visible : hidden}
        transition={{
          delay: reduce ? 0 : partDelay,
          duration: reduce ? 0 : duration / 1000,
          ease: [0.2, 0.7, 0.2, 1],
        }}
      >
        {part}
      </motion.span>
    );
  }

  return (
    <Tag ref={ref as never} className={cn(className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(/(\s+)/).map((word, key) => {
          if (!word || /^\s+$/.test(word)) return word;
          if (by === "word") return revealPart(word, key);
          return (
            <span key={key} className="inline-block whitespace-nowrap">
              {Array.from(word).map(revealPart)}
            </span>
          );
        })}
      </span>
    </Tag>
  );
}
