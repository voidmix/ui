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
    lid: {
      initial: { y: 0, rotate: 0 },
      animate: {
        y: -1.4,
        rotate: -8,
        transition: { type: "spring", stiffness: 360, damping: 24 },
      },
    },
    bin: {
      initial: { y: 0 },
      animate: {
        y: 0.6,
        transition: { type: "spring", stiffness: 360, damping: 24 },
      },
    },
    lines: {
      initial: { y: 0 },
      animate: {
        y: 0.6,
        transition: { type: "spring", stiffness: 360, damping: 24 },
      },
    },
  },
} satisfies Record<string, Record<string, Variants>>;

export type Delete02Props = IconProps<keyof typeof animations>;

function IconComponent({ size = 20, strokeWidth = 1.75, ...props }: Delete02Props) {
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
        d="M18.8516 16.3743L19.5 6H4.5L5.14839 16.3743C5.315 19.0401 5.39831 20.373 6.26426 21.1865C7.13021 22 8.46571 22 11.1367 22H12.8633C15.5343 22 16.8698 22 17.7357 21.1865C18.6017 20.373 18.685 19.0401 18.8516 16.3743Z"
        variants={variants.bin}
        initial="initial"
        animate={controls}
      />
      <motion.path
        d="M16 6H21M16 6L15.3778 4.34082C15.0007 3.33524 14.8122 2.83245 14.4402 2.50292C14.3213 2.39765 14.1904 2.3069 14.0501 2.2326C13.6109 2 13.074 2 12 2C10.926 2 10.3891 2 9.9499 2.2326C9.8096 2.3069 9.67865 2.39765 9.55982 2.50292C9.18783 2.83245 8.99928 3.33524 8.62219 4.34082L8 6M16 6H8M3 6H8"
        variants={variants.lid}
        initial="initial"
        animate={controls}
        style={{ originX: "12px", originY: "6px" }}
      />
      <motion.path
        d="M9.5 11V17M14.5 11V17"
        variants={variants.lines}
        initial="initial"
        animate={controls}
      />
    </motion.svg>
  );
}

export function Delete02(props: Delete02Props) {
  return <IconWrapper icon={IconComponent} {...props} />;
}

export { Delete02 as Delete02Icon };
