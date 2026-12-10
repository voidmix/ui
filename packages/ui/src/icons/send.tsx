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
    plane: {
      initial: { x: 0, y: 0, scale: 1 },
      animate: {
        x: [0, 2.2, 0],
        y: [0, -2.2, 0],
        scale: [1, 0.94, 1],
        transition: { duration: 0.45, ease: "easeInOut" },
      },
    },
  },
} satisfies Record<string, Record<string, Variants>>;

export type SendProps = IconProps<keyof typeof animations>;

function IconComponent({ size = 20, strokeWidth = 1.75, ...props }: SendProps) {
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
      <motion.g variants={variants.plane} initial="initial" animate={controls}>
        <path d="M21 3L14.5 21L10.8 13.2L3 9.5L21 3Z" />
        <path d="M21 3L10.8 13.2" />
      </motion.g>
    </motion.svg>
  );
}

export function Send(props: SendProps) {
  return <IconWrapper icon={IconComponent} {...props} />;
}

export { Send as SendIcon };
