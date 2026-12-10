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
    shield: {
      initial: { scale: 1 },
      animate: {
        scale: [1, 1.06, 1],
        transition: { duration: 0.45, ease: "easeInOut" },
      },
    },
    check: {
      initial: { pathLength: 1, opacity: 1 },
      animate: {
        pathLength: [0, 1],
        opacity: [0.4, 1],
        transition: { duration: 0.42, ease: "easeOut" },
      },
    },
  },
} satisfies Record<string, Record<string, Variants>>;

export type Shield01Props = IconProps<keyof typeof animations>;

function IconComponent({ size = 20, strokeWidth = 1.75, ...props }: Shield01Props) {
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
        d="M12 2.5L19.5 5.5V11.2C19.5 16.1 16.3 19.9 12 21.5C7.7 19.9 4.5 16.1 4.5 11.2V5.5L12 2.5Z"
        variants={variants.shield}
        initial="initial"
        animate={controls}
        style={{ originX: "12px", originY: "12px" }}
      />
      <motion.path
        d="M9 12.2L11 14.2L15.2 9.8"
        variants={variants.check}
        initial="initial"
        animate={controls}
      />
    </motion.svg>
  );
}

export function Shield01(props: Shield01Props) {
  return <IconWrapper icon={IconComponent} {...props} />;
}

export { Shield01 as Shield01Icon };
