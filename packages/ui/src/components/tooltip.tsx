"use client";

import { Tooltip as BaseTooltip } from "@animate-ui/react/primitives/base-ui/tooltip";
import { cloneElement, useId, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { cn } from "../lib/utils";
import { usePortalContainer } from "../ui/overlay-container";
import { animatedPanelOrigin } from "../ui/positioned-surface";

export type TooltipProps = {
  content: ReactNode;
  shortcut?: string;
  children: ReactElement;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  delay?: number;
  disabled?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

export function Tooltip({
  content,
  shortcut,
  children,
  side = "top",
  align = "center",
  offset = 6,
  delay = 500,
  disabled,
  open,
  onOpenChange,
  className,
}: TooltipProps) {
  const container = usePortalContainer();
  const id = useId();
  const [shown, setShown] = useState(false);

  if (disabled || content == null || typeof content === "boolean" || content === "") {
    return children;
  }

  const trigger = children as ReactElement<{ "aria-describedby"?: string }>;
  const description = [trigger.props["aria-describedby"], (open ?? shown) ? id : undefined]
    .filter(Boolean)
    .join(" ");

  return (
    <BaseTooltip.Root
      open={open}
      onOpenChange={(next) => {
        setShown(next);
        onOpenChange?.(next);
      }}
    >
      <BaseTooltip.Trigger
        render={cloneElement(trigger, { "aria-describedby": description || undefined })}
        delay={delay}
        closeDelay={120}
      />
      <BaseTooltip.Portal container={container}>
        <BaseTooltip.Positioner side={side} align={align} sideOffset={offset} className="z-60">
          <BaseTooltip.Popup
            id={id}
            data-slot="tooltip"
            role="tooltip"
            className={cn(
              "flex max-w-72 items-center gap-2 rounded-control border border-border bg-popover px-2 py-1 text-xs leading-normal text-popover-foreground shadow-card",
              animatedPanelOrigin,
              className,
            )}
          >
            <span dir="auto">{content}</span>
            {shortcut && (
              <kbd className="rounded border border-current/30 px-1 font-mono text-[0.625rem]">
                {shortcut}
              </kbd>
            )}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}
