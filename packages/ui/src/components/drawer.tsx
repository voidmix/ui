"use client";

import { Drawer as BaseDrawer } from "@base-ui/react/drawer";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ReactElement, ReactNode } from "react";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";
import { usePortalContainer } from "../ui/overlay-container";

export type DrawerSide = "bottom" | "top" | "left" | "right";
export type DrawerSnapPoint = BaseDrawer.Root.SnapPoint;

type SnapOptions = Pick<
  BaseDrawer.Root.Props,
  "snapPoints" | "snapPoint" | "defaultSnapPoint" | "onSnapPointChange" | "snapToSequentialPoints"
>;

export type DrawerProps = Pick<BaseDrawer.Root.Props, "open" | "defaultOpen" | "onOpenChange"> &
  (
    | ({ side?: "bottom" } & SnapOptions)
    | ({ side: Exclude<DrawerSide, "bottom"> } & { [K in keyof SnapOptions]?: never })
  ) & {
    trigger?: ReactElement;
    title: ReactNode;
    description?: ReactNode;
    children?: ReactNode;
    footer?: ReactNode;
    closeLabel?: string;
    initialFocus?: BaseDrawer.Popup.Props["initialFocus"];
    finalFocus?: BaseDrawer.Popup.Props["finalFocus"];
    className?: string;
  };

const placements = {
  bottom: {
    swipe: "down",
    viewport: "items-end justify-center",
    popup:
      "max-h-[calc(100%-1rem)] w-full max-w-xl rounded-t-panel pb-[env(safe-area-inset-bottom)] [--drawer-exit:translateY(100%)]",
  },
  top: {
    swipe: "up",
    viewport: "items-start justify-center",
    popup:
      "max-h-[calc(100%-1rem)] w-full max-w-xl rounded-b-panel pt-[env(safe-area-inset-top)] [--drawer-exit:translateY(-100%)]",
  },
  left: {
    swipe: "left",
    viewport: "items-stretch justify-start",
    popup:
      "w-[min(24rem,calc(100%-1rem))] rounded-r-panel pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] [--drawer-exit:translateX(-100%)]",
  },
  right: {
    swipe: "right",
    viewport: "items-stretch justify-end",
    popup:
      "w-[min(24rem,calc(100%-1rem))] rounded-l-panel pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] [--drawer-exit:translateX(100%)]",
  },
} as const;

export function Drawer({
  side = "bottom",
  trigger,
  title,
  description,
  children,
  footer,
  closeLabel = "Close",
  initialFocus,
  finalFocus,
  className,
  snapPoints,
  ...rootProps
}: DrawerProps) {
  const container = usePortalContainer();
  const placement = placements[side];
  const vertical = side === "bottom" || side === "top";

  return (
    <BaseDrawer.Root {...rootProps} swipeDirection={placement.swipe} snapPoints={snapPoints}>
      {trigger && <BaseDrawer.Trigger render={trigger} />}
      <BaseDrawer.Portal container={container}>
        <BaseDrawer.Backdrop className="fixed inset-0 z-50 bg-black/45 opacity-[calc(1-0.6*var(--drawer-swipe-progress,0))] motion-safe:transition-opacity motion-safe:duration-200 data-swiping:duration-0 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <BaseDrawer.Viewport
          className={cn("fixed inset-0 z-50 flex overflow-clip", placement.viewport)}
        >
          <BaseDrawer.Popup
            data-slot="drawer"
            data-side={side}
            initialFocus={initialFocus}
            finalFocus={finalFocus}
            className={cn(
              "relative flex min-h-0 min-w-0 flex-col overflow-hidden bg-popover pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] text-popover-foreground shadow-card outline-none motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out data-swiping:select-none data-swiping:duration-0 data-starting-style:[transform:var(--drawer-exit)] data-ending-style:[transform:var(--drawer-exit)]",
              vertical
                ? "[transform:translateY(calc(var(--drawer-snap-point-offset,0px)+var(--drawer-swipe-movement-y,0px)))]"
                : "[transform:translateX(var(--drawer-swipe-movement-x,0px))]",
              placement.popup,
              !!snapPoints?.length &&
                "h-full motion-safe:transition-[transform,padding-bottom] pb-[calc(env(safe-area-inset-bottom)+max(0px,var(--drawer-snap-point-offset,0px)+var(--drawer-swipe-movement-y,0px)))]",
              className,
            )}
          >
            <div
              aria-hidden="true"
              data-slot="drawer-handle"
              className={cn(
                "grid shrink-0 touch-none cursor-grab place-items-center active:cursor-grabbing",
                vertical ? "h-6" : "absolute inset-y-0 w-4",
                side === "top" && "order-last",
                side === "left" && "right-0",
                side === "right" && "left-0",
              )}
            >
              <span
                className={cn(
                  "rounded-full bg-muted-foreground/45",
                  vertical ? "h-1 w-10" : "h-10 w-1",
                )}
              />
            </div>
            <div
              className={cn(
                "flex shrink-0 items-start gap-3 px-5 pb-3",
                side !== "bottom" && "pt-5",
              )}
            >
              <div className="min-w-0 flex-1">
                <BaseDrawer.Title className="text-lg leading-snug font-semibold break-words">
                  {title}
                </BaseDrawer.Title>
                {description != null && (
                  <BaseDrawer.Description className="mt-1 text-sm leading-relaxed break-words text-muted-foreground">
                    {description}
                  </BaseDrawer.Description>
                )}
              </div>
              <BaseDrawer.Close
                aria-label={closeLabel}
                className={cn(
                  "grid size-9 shrink-0 cursor-pointer place-items-center rounded-control text-muted-foreground hover:bg-muted hover:text-foreground",
                  focus,
                )}
              >
                <HugeiconsIcon icon={Cancel01Icon} size={18} aria-hidden="true" />
              </BaseDrawer.Close>
            </div>
            <BaseDrawer.Content className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
              {children}
            </BaseDrawer.Content>
            {footer != null && typeof footer !== "boolean" && (
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border px-5 py-3">
                {footer}
              </div>
            )}
          </BaseDrawer.Popup>
        </BaseDrawer.Viewport>
      </BaseDrawer.Portal>
    </BaseDrawer.Root>
  );
}
