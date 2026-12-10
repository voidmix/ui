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
    crescent: {
      initial: { rotate: 0 },
      animate: {
        rotate: [0, -14, 8, -4, 0],
        transition: { duration: 0.6, ease: "easeInOut" },
      },
    },
  },
} satisfies Record<string, Record<string, Variants>>;

export type Moon02Props = IconProps<keyof typeof animations>;

function IconComponent({ size = 20, strokeWidth = 1.75, ...props }: Moon02Props) {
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
        d="M21.5 14.0784C20.3003 14.7189 18.9301 15.0821 17.4751 15.0821C12.7491 15.0821 8.91792 11.2509 8.91792 6.52485C8.91792 5.06986 9.28105 3.69968 9.92163 2.5C5.66765 3.49698 2.5 7.31513 2.5 11.8731C2.5 17.1899 6.8101 21.5 12.1269 21.5C16.6849 21.5 20.503 18.3324 21.5 14.0784Z"
        variants={variants.crescent}
        initial="initial"
        animate={controls}
        style={{ originX: "12px", originY: "12px" }}
      />
    </motion.svg>
  );
}

export function Moon02(props: Moon02Props) {
  return <IconWrapper icon={IconComponent} {...props} />;
}

export { Moon02 as Moon02Icon };
