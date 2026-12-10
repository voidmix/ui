"use client";

import { cva } from "class-variance-authority";
import { type ComponentPropsWithRef, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { Glyph, type HugeIcon } from "../internal/glyph";

export type { HugeIcon };

export type IconButtonProps = Omit<ComponentPropsWithRef<"button">, "children"> & {
  icon: ReactNode | HugeIcon;
  label: string;
  variant?: "ghost" | "secondary" | "primary";
  size?: "sm" | "md";
  pressed?: boolean;
};

const iconButtonVariants = cva(
  "relative m-0 inline-grid flex-none cursor-pointer place-items-center rounded-sm border-0 p-0 select-none transition-[background-color,color,box-shadow,transform,opacity] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-40 motion-safe:active:enabled:scale-[0.94] motion-reduce:transition-none [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:content-['']",
  {
    variants: {
      variant: {
        ghost:
          "bg-transparent text-muted-foreground hover:enabled:bg-foreground/4 hover:enabled:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground dark:hover:enabled:bg-foreground/6",
        secondary:
          "border border-border/70 bg-card text-muted-foreground shadow-xs hover:enabled:border-input hover:enabled:text-foreground hover:enabled:shadow-sm aria-pressed:border-border/70 aria-pressed:bg-muted aria-pressed:text-foreground aria-pressed:shadow-none",
        primary: "bg-primary text-primary-foreground hover:enabled:bg-primary/90",
      },
      size: {
        sm: "size-6 [@media(pointer:coarse)]:after:-inset-1.5",
        md: "size-7 [@media(pointer:coarse)]:after:-inset-1",
      },
    },
    defaultVariants: {
      variant: "ghost",
      size: "md",
    },
  },
);

export function IconButton({
  icon,
  label,
  variant = "ghost",
  size = "md",
  pressed,
  title,
  className,
  type = "button",
  ...rest
}: IconButtonProps) {
  const tone = variant === "secondary" || variant === "primary" ? variant : "ghost";
  const scale = size === "sm" ? "sm" : "md";

  return (
    <button
      type={type}
      data-slot="icon-button"
      data-variant={tone}
      data-size={scale}
      aria-label={label}
      title={title ?? label}
      aria-pressed={pressed}
      className={cn(iconButtonVariants({ variant: tone, size: scale }), className)}
      {...rest}
    >
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none grid place-items-center [&_img]:block [&_img]:size-full [&_svg]:block [&_svg]:size-full",
          scale === "sm" ? "size-3.5" : "size-[15px]",
        )}
      >
        <Glyph icon={icon} strokeWidth={1.9} />
      </span>
    </button>
  );
}
