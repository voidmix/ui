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
    core: {
      initial: { scale: 1 },
      animate: {
        scale: [1, 0.9, 1],
        transition: { duration: 0.45, ease: "easeInOut" },
      },
    },
    rays: {
      initial: { rotate: 0 },
      animate: {
        rotate: 45,
        transition: { type: "spring", stiffness: 260, damping: 20 },
      },
    },
  },
} satisfies Record<string, Record<string, Variants>>;

export type Sun03Props = IconProps<keyof typeof animations>;

function IconComponent({ size = 20, strokeWidth = 1.75, ...props }: Sun03Props) {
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
        d="M17 12C17 14.7614 14.7614 17 12 17C9.23858 17 7 14.7614 7 12C7 9.23858 9.23858 7 12 7C14.7614 7 17 9.23858 17 12Z"
        variants={variants.core}
        initial="initial"
        animate={controls}
        style={{ originX: "12px", originY: "12px" }}
      />
      <motion.path
        d="M12 2V3.5M12 20.5V22M19.0708 19.0713L18.0101 18.0106M5.98926 5.98926L4.9286 4.9286M22 12H20.5M3.5 12H2M19.0713 4.92871L18.0106 5.98937M5.98975 18.0107L4.92909 19.0714"
        variants={variants.rays}
        initial="initial"
        animate={controls}
        style={{ originX: "12px", originY: "12px" }}
      />
    </motion.svg>
  );
}

export function Sun03(props: Sun03Props) {
  return <IconWrapper icon={IconComponent} {...props} />;
}

export { Sun03 as Sun03Icon };
