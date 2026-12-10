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
    arrow: {
      initial: { y: 0 },
      animate: {
        y: [0, 2.8, -0.5, 0],
        transition: { duration: 0.45, ease: "easeInOut" },
      },
    },
  },
} satisfies Record<string, Record<string, Variants>>;

export type Download01Props = IconProps<keyof typeof animations>;

function IconComponent({ size = 20, strokeWidth = 1.75, ...props }: Download01Props) {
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
      <motion.g variants={variants.arrow} initial="initial" animate={controls}>
        <path d="M12 4V15" />
        <path d="M8 11.5L12 15.5L16 11.5" />
      </motion.g>
      <path d="M4 16.5V18C4 19.3807 5.11929 20.5 6.5 20.5H17.5C18.8807 20.5 20 19.3807 20 18V16.5" />
    </motion.svg>
  );
}

export function Download01(props: Download01Props) {
  return <IconWrapper icon={IconComponent} {...props} />;
}

export { Download01 as Download01Icon };
