"use client";

import { PreviewCard } from "@animate-ui/react/primitives/base-ui/preview-card";
import type { ReactElement, ReactNode } from "react";
import { cn } from "../lib/utils";
import { usePortalContainer } from "../ui/overlay-container";
import { animatedPanelOrigin, availableWidth, surfaceWidth } from "../ui/positioned-surface";

export type HoverCardProps = {
  content: ReactNode;
  children: ReactElement;
  side?: "bottom" | "top" | "right" | "left";
  align?: "start" | "center" | "end";
  offset?: number;
  openDelay?: number;
  closeDelay?: number;
  width?: number | string;
  disabled?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

export function HoverCard({
  content,
  children,
  side = "bottom",
  align = "start",
  offset = 8,
  openDelay = 600,
  closeDelay = 300,
  width,
  disabled,
  open,
  onOpenChange,
  className,
}: HoverCardProps) {
  const container = usePortalContainer();

  if (disabled || content == null || typeof content === "boolean" || content === "") {
    return children;
  }

  return (
    <PreviewCard.Root open={open} onOpenChange={onOpenChange}>
      <PreviewCard.Trigger render={children} delay={openDelay} closeDelay={closeDelay} />
      <PreviewCard.Portal container={container}>
        <PreviewCard.Positioner side={side} align={align} sideOffset={offset} className="z-50">
          <PreviewCard.Popup
            data-slot="hover-card"
            className={cn(
              availableWidth,
              "w-[var(--ui-panel-width,16rem)] rounded-panel border border-border bg-popover p-3 text-sm text-popover-foreground shadow-card",
              animatedPanelOrigin,
              className,
            )}
            style={surfaceWidth(width)}
          >
            {content}
          </PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  );
}
