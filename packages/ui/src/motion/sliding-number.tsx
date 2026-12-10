/* Spring-driven odometer number whose digits smoothly roll to updated values. */
"use client";

import {
  SlidingNumber as BaseSlidingNumber,
  type SlidingNumberProps as BaseSlidingNumberProps,
} from "@animate-ui/react/primitives/texts/sliding-number";
import type { SpringOptions } from "motion/react";
import { cn } from "../lib/utils";

export type SlidingNumberProps = BaseSlidingNumberProps & {
  /** Target numeric value to display. */
  number: number;
  /** Optional starting value to roll from on mount. */
  fromNumber?: number;
  /** Pad integer digits with leading zeros when rolling. */
  padStart?: boolean;
  /** Decimal separator character. */
  decimalSeparator?: string;
  /** Fixed number of decimal places to display. */
  decimalPlaces?: number;
  /** Thousands grouping separator character. */
  thousandSeparator?: string;
  /** Spring physics override for each digit wheel. */
  transition?: SpringOptions;
  /** Delay before starting the roll in milliseconds. */
  delay?: number;
  /** Additional classes for typography and alignment. */
  className?: string;
};

export function SlidingNumber({ className, ...props }: SlidingNumberProps) {
  return <BaseSlidingNumber className={cn("tabular-nums", className)} {...props} />;
}
