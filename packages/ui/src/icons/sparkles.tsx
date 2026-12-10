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
    large: {
      initial: { scale: 1, rotate: 0 },
      animate: {
        scale: [1, 1.14, 0.94, 1],
        rotate: [0, 12, -6, 0],
        transition: { duration: 0.55, ease: "easeInOut" },
      },
    },
    small: {
      initial: { scale: 1, opacity: 1 },
      animate: {
        scale: [1, 0.72, 1.2, 1],
        opacity: [1, 0.5, 1, 1],
        transition: { duration: 0.55, delay: 0.08, ease: "easeInOut" },
      },
    },
  },
} satisfies Record<string, Record<string, Variants>>;

export type SparklesProps = IconProps<keyof typeof animations>;

function IconComponent({ size = 20, strokeWidth = 1.75, ...props }: SparklesProps) {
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
        d="M15 2L15.5387 4.39157C15.9957 6.42015 17.5798 8.00431 19.6084 8.46127L22 9L19.6084 9.53873C17.5798 9.99569 15.9957 11.5798 15.5387 13.6084L15 16L14.4613 13.6084C14.0043 11.5798 12.4202 9.99569 10.3916 9.53873L8 9L10.3916 8.46127C12.4201 8.00431 14.0043 6.42015 14.4613 4.39158L15 2Z"
        variants={variants.large}
        initial="initial"
        animate={controls}
        style={{ originX: "15px", originY: "9px" }}
      />
      <motion.path
        d="M7 12L7.38481 13.7083C7.71121 15.1572 8.84275 16.2888 10.2917 16.6152L12 17L10.2917 17.3848C8.84275 17.7112 7.71121 18.8427 7.38481 20.2917L7 22L6.61519 20.2917C6.28879 18.8427 5.15725 17.7112 3.70827 17.3848L2 17L3.70827 16.6152C5.15725 16.2888 6.28879 15.1573 6.61519 13.7083L7 12Z"
        variants={variants.small}
        initial="initial"
        animate={controls}
        style={{ originX: "7px", originY: "17px" }}
      />
    </motion.svg>
  );
}

export function Sparkles(props: SparklesProps) {
  return <IconWrapper icon={IconComponent} {...props} />;
}

export { Sparkles as SparklesIcon };
