"use client";

import { Button as BaseButton } from "@base-ui/react/button";
import { cva } from "class-variance-authority";
import type { ComponentPropsWithRef, ReactNode, SyntheticEvent } from "react";
import { cn } from "../lib/utils";
import { disabled, focus, type Size } from "../ui/control-styles";

export type ButtonProps = ComponentPropsWithRef<"button"> & {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "destructive";
  size?: Size;
  matchField?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
};

const buttonHeights = {
  sm: "[--button-height:1.5rem] [@media(pointer:coarse)]:[--button-height:2rem]",
  md: "[--button-height:1.75rem] [@media(pointer:coarse)]:[--button-height:2.125rem]",
  lg: "[--button-height:2rem] [@media(pointer:coarse)]:[--button-height:2.25rem]",
};

const fieldHeights = {
  sm: "[--button-height:var(--spacing-control-sm)]",
  md: "[--button-height:var(--spacing-control-md)]",
  lg: "[--button-height:var(--spacing-control-lg)]",
};

const buttonVariants = cva(
  [
    "inline-flex h-(--button-height) max-w-full min-w-0 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[var(--radius-button,var(--radius-control))] text-[0.8125rem] leading-5 font-medium [--button-icon-size:1rem] motion-safe:transition-[background-color,box-shadow,scale] motion-safe:duration-150 motion-safe:active:scale-[.98] aria-disabled:cursor-not-allowed aria-disabled:active:scale-100",
    focus,
    disabled,
  ],
  {
    variants: {
      size: {
        sm: "gap-1 px-2 text-xs leading-4 [--button-icon-size:0.875rem]",
        md: "px-2.5",
        lg: "px-3",
      },
      variant: {
        primary: "bg-primary text-primary-foreground hover:brightness-90",
        secondary:
          "border border-transparent bg-secondary text-secondary-foreground hover:brightness-95",
        outline:
          "border border-input bg-transparent text-foreground hover:bg-accent hover:text-accent-foreground",
        destructive: "bg-destructive/10 text-destructive hover:bg-destructive/15",
        ghost: "text-foreground hover:bg-muted",
      },
    },
  },
);

const iconClass = "grid shrink-0 place-items-center [&_svg]:size-(--button-icon-size)";

export function Button({
  variant = "primary",
  size = "md",
  matchField = false,
  loading = false,
  icon,
  iconRight,
  children,
  className,
  onClick,
  onPointerEnter,
  type = "button",
  ref,
  title,
  "aria-busy": ariaBusy,
  "aria-disabled": ariaDisabled,
  ...props
}: ButtonProps) {
  const hasLabel = children != null && typeof children !== "boolean" && children !== "";
  const iconOnly = !hasLabel && Boolean(icon || iconRight);

  return (
    <BaseButton
      {...props}
      ref={ref}
      type={type}
      title={title}
      className={cn(
        buttonVariants({ size, variant }),
        matchField ? fieldHeights[size] : buttonHeights[size],
        iconOnly && "w-(--button-height) px-0",
        className,
      )}
      data-slot="button"
      data-variant={variant}
      data-size={size}
      data-loading={loading || undefined}
      data-icon-only={iconOnly || undefined}
      data-icon-left={(!iconOnly && Boolean(icon)) || undefined}
      data-icon-right={(!iconOnly && Boolean(iconRight)) || undefined}
      aria-busy={loading || ariaBusy}
      aria-disabled={loading || ariaDisabled}
      onClick={(event) => {
        if (loading) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      onPointerEnter={(event) => {
        if (typeof children === "string" && !title) {
          const label = event.currentTarget.querySelector<HTMLElement>(
            '[data-slot="button-label"]',
          );
          if (label) label.title = label.scrollWidth > label.clientWidth + 1 ? children : "";
        }
        onPointerEnter?.(event);
      }}
    >
      {(icon || loading) && (
        <span className={iconClass} aria-hidden="true" onErrorCapture={hideBrokenImage}>
          {loading ? <Spinner /> : icon}
        </span>
      )}
      {hasLabel && (
        <span
          data-slot="button-label"
          className={cn(
            "min-w-0 truncate motion-safe:transition-opacity motion-safe:duration-150",
            loading ? "opacity-72" : "opacity-100",
          )}
          dir="auto"
        >
          {children}
        </span>
      )}
      {iconRight && (
        <span className={iconClass} aria-hidden="true" onErrorCapture={hideBrokenImage}>
          {iconRight}
        </span>
      )}
    </BaseButton>
  );
}

function hideBrokenImage(event: SyntheticEvent<HTMLElement>) {
  if (event.target instanceof HTMLImageElement) event.target.style.visibility = "hidden";
}

function Spinner() {
  return (
    <svg
      className="motion-safe:animate-spin"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <circle cx="12" cy="12" r="8.5" opacity=".3" />
      <path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5" />
    </svg>
  );
}
