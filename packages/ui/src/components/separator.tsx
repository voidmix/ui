"use client";

import { Separator as BaseSeparator } from "@base-ui/react/separator";
import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "../lib/utils";

export type SeparatorProps = Omit<ComponentPropsWithRef<"div">, "children"> & {
  orientation?: "horizontal" | "vertical";
  decorative?: boolean;
  label?: ReactNode;
};

export function Separator({
  orientation = "horizontal",
  decorative = true,
  label,
  className,
  ...rest
}: SeparatorProps) {
  const vertical = orientation === "vertical";
  const hasLabel = !vertical && label != null && label !== false && label !== "";
  const name =
    hasLabel && (typeof label === "string" || typeof label === "number")
      ? String(label)
      : undefined;
  const lineWeight = "border-t-[0.5px]";
  const verticalWeight = "border-s-[0.5px]";

  if (!hasLabel) {
    const baseClass = cn(
      "shrink-0 box-border border-border forced-colors:border-[CanvasText]",
      vertical
        ? ["inline-block self-center align-middle w-0 h-[18px]", verticalWeight]
        : ["w-full h-0", lineWeight],
      className,
    );

    if (decorative) {
      return (
        <div
          role="none"
          data-slot="separator"
          data-orientation={orientation}
          className={baseClass}
          {...rest}
        />
      );
    }

    return (
      <BaseSeparator
        orientation={orientation}
        data-slot="separator"
        className={baseClass}
        {...rest}
      />
    );
  }

  return (
    <div
      data-slot="separator"
      data-orientation="horizontal"
      data-label=""
      role={decorative ? undefined : "separator"}
      aria-label={decorative ? undefined : name}
      className={cn(
        "flex w-full min-w-0 shrink-0 box-border items-center gap-3 text-[12.5px] leading-[18px] text-muted-foreground antialiased",
        className,
      )}
      {...rest}
    >
      <span
        className={cn(
          "h-0 min-w-3 flex-1 border-border forced-colors:border-[CanvasText]",
          lineWeight,
        )}
        aria-hidden="true"
      />
      <span className="min-w-0 max-w-[80%] flex-initial text-center wrap-anywhere">{label}</span>
      <span
        className={cn(
          "h-0 min-w-3 flex-1 border-border forced-colors:border-[CanvasText]",
          lineWeight,
        )}
        aria-hidden="true"
      />
    </div>
  );
}
