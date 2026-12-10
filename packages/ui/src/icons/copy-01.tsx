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
    front: {
      initial: { x: 0, y: 0 },
      animate: {
        x: [0, -1.6, 0],
        y: [0, -1.6, 0],
        transition: { duration: 0.35, ease: "easeInOut" },
      },
    },
    back: {
      initial: { x: 0, y: 0 },
      animate: {
        x: [0, 1.2, 0],
        y: [0, 1.2, 0],
        transition: { duration: 0.35, ease: "easeInOut" },
      },
    },
  },
} satisfies Record<string, Record<string, Variants>>;

export type Copy01Props = IconProps<keyof typeof animations>;

function IconComponent({ size = 20, strokeWidth = 1.75, ...props }: Copy01Props) {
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
        d="M7.5 14.5C7.5 11.2002 7.5 9.55025 8.52513 8.52513C9.55025 7.5 11.2002 7.5 14.5 7.5C17.7998 7.5 19.4497 7.5 20.4749 8.52513C21.5 9.55025 21.5 11.2002 21.5 14.5C21.5 17.7998 21.5 19.4497 20.4749 20.4749C19.4497 21.5 17.7998 21.5 14.5 21.5C11.2002 21.5 9.55025 21.5 8.52513 20.4749C7.5 19.4497 7.5 17.7998 7.5 14.5Z"
        variants={variants.front}
        initial="initial"
        animate={controls}
      />
      <motion.path
        d="M7.5 16.5C6.10355 16.5 5.40533 16.5 4.84402 16.3036C3.83866 15.9518 3.0482 15.1613 2.69641 14.156C2.5 13.5947 2.5 12.8964 2.5 11.5V9.5C2.5 6.20017 2.5 4.55025 3.52513 3.52513C4.55025 2.5 6.20017 2.5 9.5 2.5H11.5C12.8964 2.5 13.5947 2.5 14.156 2.69641C15.1613 3.0482 15.9518 3.83866 16.3036 4.84402C16.5 5.40533 16.5 6.10355 16.5 7.5"
        variants={variants.back}
        initial="initial"
        animate={controls}
      />
    </motion.svg>
  );
}

export function Copy01(props: Copy01Props) {
  return <IconWrapper icon={IconComponent} {...props} />;
}

export { Copy01 as Copy01Icon };
