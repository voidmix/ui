"use client";

import { Popover as BasePopover } from "@animate-ui/react/primitives/base-ui/popover";
import { useRef } from "react";
import type { ComponentPropsWithoutRef, ReactNode, Ref, RefObject } from "react";
import { cn } from "../lib/utils";
import { usePortalContainer } from "../ui/overlay-container";
import { animatedPanelOrigin, availableWidth, surfaceWidth } from "../ui/positioned-surface";

export type PopoverProps = Omit<ComponentPropsWithoutRef<"div">, "title" | "children"> & {
  open: boolean;
  onClose: () => void;
  children?: ReactNode;
  side?: "bottom" | "top" | "right" | "left";
  align?: "start" | "center" | "end";
  offset?: number;
  anchor?: RefObject<HTMLElement | null>;
  title?: ReactNode;
  description?: ReactNode;
  width?: number | string;
  focusOnOpen?: boolean;
  unstyled?: boolean;
  ref?: Ref<HTMLDivElement>;
};

function visible(value: ReactNode) {
  return value != null && typeof value !== "boolean" && value !== "";
}

export function Popover({
  open,
  onClose,
  children,
  side = "bottom",
  align = "start",
  offset = 6,
  anchor,
  title,
  description,
  width,
  focusOnOpen = true,
  unstyled,
  className,
  style,
  role = "dialog",
  ref,
  ...rest
}: PopoverProps) {
  const container = usePortalContainer();
  const marker = useRef<HTMLSpanElement>(null);
  const hasTitle = visible(title);
  const hasDescription = visible(description);

  return (
    <>
      {!anchor && <span ref={marker} hidden aria-hidden="true" />}
      <BasePopover.Root
        open={open}
        onOpenChange={(next) => {
          if (!next) onClose();
        }}
      >
        <BasePopover.Portal container={container}>
          <BasePopover.Positioner
            anchor={() => anchor?.current ?? marker.current?.parentElement ?? null}
            side={side}
            align={align}
            sideOffset={offset}
            className="z-50"
          >
            <BasePopover.Popup
              {...rest}
              ref={ref}
              data-slot="popover"
              role={role}
              initialFocus={focusOnOpen}
              className={cn(
                availableWidth,
                "w-[var(--ui-panel-width,auto)] max-h-(--available-height) overflow-auto outline-none",
                animatedPanelOrigin,
                !unstyled &&
                  "min-w-44 rounded-panel border border-border bg-popover p-3 text-popover-foreground shadow-card",
                className,
              )}
              style={surfaceWidth(width, style)}
            >
              {(hasTitle || hasDescription) && (
                <div className="mb-2 space-y-1">
                  {hasTitle && (
                    <BasePopover.Title className="text-sm font-medium">{title}</BasePopover.Title>
                  )}
                  {hasDescription && (
                    <BasePopover.Description className="text-xs text-muted-foreground">
                      {description}
                    </BasePopover.Description>
                  )}
                </div>
              )}
              {children}
            </BasePopover.Popup>
          </BasePopover.Positioner>
        </BasePopover.Portal>
      </BasePopover.Root>
    </>
  );
}
