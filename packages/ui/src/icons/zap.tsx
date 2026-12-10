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
    bolt: {
      initial: { scale: 1, rotate: 0 },
      animate: {
        scale: [1, 1.14, 0.96, 1],
        rotate: [0, -6, 4, 0],
        transition: { duration: 0.45, ease: "easeInOut" },
      },
    },
  },
} satisfies Record<string, Record<string, Variants>>;

export type ZapProps = IconProps<keyof typeof animations>;

function IconComponent({ size = 20, strokeWidth = 1.75, ...props }: ZapProps) {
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
      <motion.path
        d="M13 2.5L4.5 13.5H11.5L10.5 21.5L19.5 10.5H12.5L13 2.5Z"
        variants={variants.bolt}
        initial="initial"
        animate={controls}
        style={{ originX: "12px", originY: "12px" }}
      />
    </motion.svg>
  );
}

export function Zap(props: ZapProps) {
  return <IconWrapper icon={IconComponent} {...props} />;
}

export { Zap as ZapIcon };
