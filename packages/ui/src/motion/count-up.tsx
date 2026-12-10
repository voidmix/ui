"use client";

import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { useEffect, useMemo, useRef } from "react";
import { cn } from "../lib/utils";

export type CountUpProps = {
  value: number;
  format?: Intl.NumberFormatOptions;
  locale?: string;
  duration?: number;
  delay?: number;
  className?: string;
};

type Part = { key: string; digit: number } | { key: string; char: string };
const digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];

function split(text: string): Part[] {
  let digitIndex = 0;
  let separatorIndex = 0;

  return Array.from(text)
    .reverse()
    .map((char) =>
      /^[0-9]$/.test(char)
        ? { key: `digit-${digitIndex++}`, digit: Number(char) }
        : { key: `separator-${separatorIndex++}`, char },
    )
    .reverse();
}

function modulo(value: number) {
  return ((value % 10) + 10) % 10;
}

function RollingDigit({
  digit,
  started,
  duration,
  delay,
  forward,
}: {
  digit: number;
  started: boolean;
  duration: number;
  delay: number;
  forward: boolean;
}) {
  const reduced = useReducedMotion();
  const offset = useMotionValue(reduced ? digit : 0);
  const y = useTransform(offset, (position) => `${(-modulo(position) / digits.length) * 100}%`);

  useEffect(() => {
    if (reduced || duration <= 0) {
      offset.set(digit);
      return;
    }
    if (!started) return;

    const current = offset.get();
    const distance = forward ? modulo(digit - current) : -modulo(current - digit);
    const animation = animate(offset, current + distance, {
      duration: duration / 1000,
      delay: delay / 1000,
      ease: [0.16, 1, 0.3, 1],
    });
    return () => animation.stop();
  }, [digit, delay, duration, forward, offset, reduced, started]);

  return (
    <span className="inline-block h-[1.15em] overflow-hidden [mask-image:linear-gradient(transparent,#000_14%,#000_86%,transparent)]">
      <motion.span className="flex flex-col text-center" style={{ y }}>
        {digits.map((item, index) => (
          <span key={index} className="block h-[1.15em]">
            {item}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

export function CountUp({
  value,
  format,
  locale,
  duration = 900,
  delay = 0,
  className,
}: CountUpProps) {
  const root = useRef<HTMLSpanElement>(null);
  const previous = useRef(0);
  const forward = useRef(true);
  const started = useInView(root, { once: true, amount: 0.3 });
  const text = useMemo(
    () => new Intl.NumberFormat(locale, format).format(value),
    [locale, format, value],
  );

  if (value !== previous.current) {
    forward.current = value > previous.current;
    previous.current = value;
  }

  return (
    <span
      ref={root}
      className={cn(
        "relative inline-flex leading-[1.15] whitespace-nowrap tabular-nums",
        className,
      )}
      aria-live="polite"
    >
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="inline-flex items-start">
        {split(text).map((part) =>
          "digit" in part ? (
            <RollingDigit
              key={part.key}
              digit={part.digit}
              started={started}
              duration={duration}
              delay={delay}
              forward={forward.current}
            />
          ) : (
            <span key={part.key} className="whitespace-pre">
              {part.char}
            </span>
          ),
        )}
      </span>
    </span>
  );
}
