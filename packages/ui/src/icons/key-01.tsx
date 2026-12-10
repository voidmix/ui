"use client";

import {
  IconWrapper,
  useAnimateIconContext,
  useIconVariants,
  type IconProps,
} from "@animate-ui/react/icons";
import { motion, type Variants } from "motion/react";

const animations = {
  default: {
    key: {
      initial: { rotate: 0 },
      animate: {
        rotate: [0, -18, 12, 0],
        transition: { duration: 0.5, ease: "easeInOut" },
      },
    },
  },
} satisfies Record<string, Record<string, Variants>>;

export type Key01Props = IconProps<keyof typeof animations>;

function IconComponent({ size = 20, strokeWidth = 1.75, ...props }: Key01Props) {
  const { controls } = useAnimateIconContext();
  const variants = useIconVariants(animations);

  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <motion.g
        variants={variants.key}
        initial="initial"
        animate={controls}
        style={{ originX: "8.5px", originY: "15.5px" }}
      >
        <circle cx="8" cy="16" r="4" />
        <path d="M10.9 13.1L20 4" />
        <path d="M16.5 7.5L19 10" />
        <path d="M19 5L21 7" />
      </motion.g>
    </motion.svg>
  );
}

export function Key01(props: Key01Props) {
  return <IconWrapper icon={IconComponent} {...props} />;
}

export { Key01 as Key01Icon };
