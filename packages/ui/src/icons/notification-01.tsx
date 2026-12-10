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
      initial: { rotate: 0 },
      animate: {
        rotate: [0, 14, -12, 8, -5, 0],
        transition: { duration: 0.65, ease: "easeInOut" },
      },
    },
    clapper: {
      initial: { x: 0 },
      animate: {
        x: [0, -1.2, 1.2, -0.8, 0.4, 0],
        transition: { duration: 0.65, ease: "easeInOut" },
      },
    },
    bell: {},
  },
} satisfies Record<string, Record<string, Variants>>;

export type Notification01Props = IconProps<keyof typeof animations>;

function IconComponent({ size = 20, strokeWidth = 1.75, ...props }: Notification01Props) {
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
      <motion.g
        variants={variants.group}
        initial="initial"
        animate={controls}
        style={{ originX: "12px", originY: "3px" }}
      >
        <motion.path
          d="M15.5 18C15.5 19.933 13.933 21.5 12 21.5C10.067 21.5 8.5 19.933 8.5 18"
          variants={variants.clapper}
          initial="initial"
          animate={controls}
        />
        <motion.path
          d="M19.2311 18H4.76887C3.79195 18 3 17.208 3 16.2311C3 15.762 3.18636 15.3121 3.51809 14.9803L4.12132 14.3771C4.68393 13.8145 5 13.0514 5 12.2558V9.5C5 5.63401 8.13401 2.5 12 2.5C15.866 2.5 19 5.63401 19 9.5V12.2558C19 13.0514 19.3161 13.8145 19.8787 14.3771L20.4819 14.9803C20.8136 15.3121 21 15.762 21 16.2311C21 17.208 20.208 18 19.2311 18Z"
          variants={variants.bell}
          initial="initial"
          animate={controls}
        />
      </motion.g>
    </motion.svg>
  );
}

export function Notification01(props: Notification01Props) {
  return <IconWrapper icon={IconComponent} {...props} />;
}

export { Notification01 as Notification01Icon };
