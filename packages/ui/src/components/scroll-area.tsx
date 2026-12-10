"use client";

import { ScrollArea as BaseScrollArea } from "@base-ui/react/scroll-area";
import type { ComponentPropsWithRef, CSSProperties, Ref, UIEventHandler } from "react";
import { cn } from "../lib/utils";

export type ScrollAreaProps = Omit<ComponentPropsWithRef<"div">, "onScroll"> & {
  orientation?: "vertical" | "horizontal" | "both";
  type?: "hover" | "scroll" | "always";
  fade?: boolean;
  maxHeight?: number | string;
  viewportRef?: Ref<HTMLDivElement>;
  onScroll?: UIEventHandler<HTMLDivElement>;
};

export function ScrollArea({
  orientation = "vertical",
  type = "hover",
  fade = false,
  maxHeight,
  viewportRef,
  onScroll,
  className,
  style,
  children,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
  ref,
  ...rest
}: ScrollAreaProps) {
  const wantY = orientation !== "horizontal";
  const wantX = orientation !== "vertical";

  const viewportOverflow: CSSProperties =
    orientation === "vertical"
      ? { overflowX: "hidden", overflowY: "auto" }
      : orientation === "horizontal"
        ? { overflowX: "auto", overflowY: "hidden" }
        : { overflow: "auto" };

  const visibilityClasses =
    type === "always"
      ? "opacity-100 pointer-events-auto"
      : type === "scroll"
        ? "opacity-0 pointer-events-none data-[scrolling]:opacity-100 data-[scrolling]:pointer-events-auto data-[scrolling]:duration-120"
        : "opacity-0 pointer-events-none data-[hovering]:opacity-100 data-[hovering]:pointer-events-auto data-[hovering]:duration-120 data-[scrolling]:opacity-100 data-[scrolling]:pointer-events-auto data-[scrolling]:duration-120";

  const scrollbarBase = cn(
    "group/sb z-1 flex select-none transition-opacity duration-280 ease-out motion-reduce:transition-none [@media(pointer:coarse)]:pointer-events-none",
    visibilityClasses,
  );

  const thumbBase =
    "relative rounded-full bg-foreground/20 cursor-default transition-[background-color,width,height] duration-150 ease-out will-change-transform before:absolute before:-inset-1 before:content-[''] group-hover/sb:bg-foreground/34 active:bg-foreground/45 motion-reduce:transition-none forced-colors:bg-[CanvasText]";

  return (
    <BaseScrollArea.Root
      {...rest}
      ref={ref}
      data-slot="scroll-area"
      data-orientation={orientation}
      data-type={type}
      data-fade={fade ? "" : undefined}
      style={maxHeight != null ? ({ maxHeight, ...style } as CSSProperties) : style}
      className={cn("relative flex min-h-0 min-w-0 flex-col overflow-hidden", className)}
    >
      <BaseScrollArea.Viewport
        ref={viewportRef}
        data-slot="scroll-area-viewport"
        role={ariaLabel || ariaLabelledby ? "region" : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledby}
        onScroll={onScroll}
        style={viewportOverflow}
        className={cn(
          "min-h-0 min-w-0 flex-1 overscroll-contain rounded-[inherit] outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
          fade && "[--sa-fade:24px] scroll-fade-y scroll-fade-x",
        )}
      >
        <BaseScrollArea.Content
          style={orientation === "vertical" ? { minWidth: 0 } : undefined}
          className="min-w-0"
        >
          {children}
        </BaseScrollArea.Content>
      </BaseScrollArea.Viewport>

      {wantY && (
        <BaseScrollArea.Scrollbar
          orientation="vertical"
          data-slot="scroll-area-scrollbar"
          className={cn(scrollbarBase, "w-2.5 justify-end py-0.5 pe-0.5")}
        >
          <BaseScrollArea.Thumb
            data-slot="scroll-area-thumb"
            className={cn(
              thumbBase,
              "w-[5px] group-hover/sb:w-[7px] active:w-[7px] [@media(pointer:coarse)]:w-1 [@media(pointer:coarse)]:group-hover/sb:w-1",
            )}
          />
        </BaseScrollArea.Scrollbar>
      )}

      {wantX && (
        <BaseScrollArea.Scrollbar
          orientation="horizontal"
          data-slot="scroll-area-scrollbar"
          className={cn(scrollbarBase, "h-2.5 items-end px-0.5 pb-0.5")}
        >
          <BaseScrollArea.Thumb
            data-slot="scroll-area-thumb"
            className={cn(
              thumbBase,
              "h-[5px] group-hover/sb:h-[7px] active:h-[7px] [@media(pointer:coarse)]:h-1 [@media(pointer:coarse)]:group-hover/sb:h-1",
            )}
          />
        </BaseScrollArea.Scrollbar>
      )}

      {wantY && wantX && <BaseScrollArea.Corner />}
    </BaseScrollArea.Root>
  );
}
