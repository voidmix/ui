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
    group: {
      initial: { x: 0, y: 0 },
      animate: {
        x: [0, 0, -2, 0],
        y: [0, -2, 0, 0],
        transition: { duration: 0.55, ease: "easeInOut" },
      },
    },
    handle: {},
    lens: {},
  },
} satisfies Record<string, Record<string, Variants>>;

export type Search01Props = IconProps<keyof typeof animations>;

function IconComponent({ size = 20, strokeWidth = 1.75, ...props }: Search01Props) {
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
      <motion.g variants={variants.group} initial="initial" animate={controls}>
        <motion.path
          d="M17 17L21 21"
          variants={variants.handle}
          initial="initial"
          animate={controls}
        />
        <motion.path
          d="M19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19C15.4183 19 19 15.4183 19 11Z"
          variants={variants.lens}
          initial="initial"
          animate={controls}
        />
      </motion.g>
    </motion.svg>
  );
}

export function Search01(props: Search01Props) {
  return <IconWrapper icon={IconComponent} {...props} />;
}

export { Search01 as Search01Icon };
