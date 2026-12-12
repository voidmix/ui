"use client";

import { Tooltip } from "@animate-ui/react/primitives/base-ui/tooltip";
import type { ReactNode, RefObject } from "react";
import { getEventTarget } from "../lib/dom";
import { cn } from "../lib/utils";
import { usePortalContainer } from "./overlay-container";

export function AgentChartTooltip({
  id,
  open,
  onDismiss,
  card,
  chart,
  anchor,
  side = "top",
  className,
  children,
}: {
  id: string;
  open: boolean;
  onDismiss: () => void;
  card: RefObject<HTMLDivElement | null>;
  chart: RefObject<HTMLDivElement | null>;
  anchor: () => HTMLElement | null;
  side?: "left" | "right" | "top";
  className?: string;
  children: ReactNode;
}) {
  const overlay = usePortalContainer(card);

  return (
    <Tooltip.Root
      open={open}
      disableHoverablePopup
      onOpenChange={(next, details) => {
        const target = getEventTarget(details.event);
        // The chart handles presses on its own cells, including a second tap to close.
        if (
          details.reason === "outside-press" &&
          target instanceof Node &&
          chart.current?.contains(target)
        ) {
          details.cancel();
          return;
        }
        if (!next) onDismiss();
      }}
    >
      <Tooltip.Portal container={overlay}>
        <Tooltip.Positioner
          anchor={anchor}
          side={side}
          sideOffset={8}
          collisionPadding={8}
          positionMethod="fixed"
          className="pointer-events-none z-60"
        >
          <Tooltip.Popup
            id={id}
            role="tooltip"
            className={cn(
              "w-max min-w-29 max-w-[min(16rem,calc(100vw-16px))] rounded-control bg-popover px-2.5 py-2 text-xs leading-4 text-popover-foreground shadow-float",
              className,
            )}
          >
            {children}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
