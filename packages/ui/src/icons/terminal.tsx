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
    chevron: {
      initial: { x: 0 },
      animate: {
        x: [0, 2, 0],
        transition: { duration: 0.4, ease: "easeInOut" },
      },
    },
    cursor: {
      initial: { opacity: 1 },
      animate: {
        opacity: [1, 0.2, 1, 0.2, 1],
        transition: { duration: 0.7, ease: "easeInOut" },
      },
    },
  },
} satisfies Record<string, Record<string, Variants>>;

export type TerminalProps = IconProps<keyof typeof animations>;

function IconComponent({ size = 20, strokeWidth = 1.75, ...props }: TerminalProps) {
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
      <rect x="2.5" y="4" width="19" height="16" rx="3" />
      <motion.path
        d="M7 9.5L10.5 12.5L7 15.5"
        variants={variants.chevron}
        initial="initial"
        animate={controls}
      />
      <motion.path
        d="M12.5 15.5H17"
        variants={variants.cursor}
        initial="initial"
        animate={controls}
      />
    </motion.svg>
  );
}

export function Terminal(props: TerminalProps) {
  return <IconWrapper icon={IconComponent} {...props} />;
}

export { Terminal as TerminalIcon };
