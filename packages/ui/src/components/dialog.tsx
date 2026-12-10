"use client";

import { hasText } from "../internal/text";
import { AlertDialog as BaseAlertDialog } from "@animate-ui/react/primitives/base-ui/alert-dialog";
import { Dialog as BaseDialog } from "@animate-ui/react/primitives/base-ui/dialog";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import { cn } from "../lib/utils";
import { focus, type Size } from "../ui/control-styles";
import {
  OverlayContainer,
  useOverlayContainer,
  useResolvedPortalContainer,
} from "../ui/overlay-container";
import { Button } from "./button";

type TriggerProps = {
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  "aria-haspopup"?: "dialog";
  "aria-expanded"?: boolean;
};

type Shared = Omit<
  ComponentPropsWithoutRef<"dialog">,
  "title" | "open" | "children" | "onCancel" | "onClose"
> & {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: ReactElement<TriggerProps>;
  title: ReactNode;
  description?: ReactNode;
  size?: Size;
  width?: number | string;
  initialFocus?: RefObject<HTMLElement | null>;
  contained?: boolean;
};

export type DialogProps = Shared & {
  children?: ReactNode;
  footer?: ReactNode;
  closeOnBackdrop?: boolean;
  closeButton?: boolean;
  closeLabel?: string;
};

export type AlertDialogProps = Shared & {
  children?: ReactNode;
  confirmLabel?: ReactNode;
  cancelLabel?: ReactNode;
  onConfirm?: () => void | Promise<unknown>;
  onCancel?: () => void;
  danger?: boolean;
};

const modalBackdrop = "inset-0 z-50 bg-black/45";
const modalPopup =
  "top-1/2 right-auto left-1/2 z-50 m-0 max-h-[85dvh] max-w-[calc(100%-2rem)] -translate-1/2 overflow-auto rounded-panel border border-border bg-popover text-popover-foreground";
const popupSizes: Record<Size, string> = { sm: "w-[25rem]", md: "w-[30rem]", lg: "w-[45rem]" };

export function Dialog({
  open,
  defaultOpen,
  onOpenChange,
  trigger,
  contained,
  closeOnBackdrop = true,
  closeButton = true,
  closeLabel = "Close",
  ...props
}: DialogProps) {
  const initialOpen = useRef(defaultOpen);
  return (
    <BaseDialog.Root
      open={open}
      defaultOpen={initialOpen.current}
      onOpenChange={(next) => onOpenChange?.(next)}
      modal={contained ? "trap-focus" : true}
      disablePointerDismissal={!closeOnBackdrop}
    >
      {trigger && <BaseDialog.Trigger render={trigger} />}
      <DialogLayer
        {...props}
        contained={contained}
        closeLabel={closeButton ? closeLabel : undefined}
      />
    </BaseDialog.Root>
  );
}

export function AlertDialog({
  open,
  defaultOpen,
  onOpenChange,
  trigger,
  initialFocus,
  children,
  size = "sm",
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
  danger,
  ...props
}: AlertDialogProps) {
  const [localOpen, setLocalOpen] = useState(defaultOpen ?? false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const pending = useRef(false);
  const cancelButton = useRef<HTMLButtonElement>(null);

  function updateOpen(next: boolean) {
    if (open === undefined) setLocalOpen(next);
    onOpenChange?.(next);
  }

  async function confirm() {
    if (pending.current) return;
    pending.current = true;
    setFailed(false);
    try {
      const result = onConfirm?.();
      if (result) {
        setBusy(true);
        await result;
      }
      updateOpen(false);
    } catch {
      setFailed(true);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <BaseAlertDialog.Root
      open={open ?? localOpen}
      onOpenChange={(next, details) => {
        if (pending.current && !next) {
          details.cancel();
          return;
        }
        setFailed(false);
        if (!next) onCancel?.();
        updateOpen(next);
      }}
    >
      {trigger && <BaseAlertDialog.Trigger render={trigger} />}
      <DialogLayer
        {...props}
        variant="alert"
        size={size}
        initialFocus={initialFocus ?? cancelButton}
        footer={
          <>
            <BaseAlertDialog.Close
              render={<Button ref={cancelButton} variant="secondary" disabled={busy} />}
            >
              {cancelLabel}
            </BaseAlertDialog.Close>
            <Button variant={danger ? "destructive" : "primary"} loading={busy} onClick={confirm}>
              {confirmLabel}
            </Button>
          </>
        }
      >
        {children}
        {failed && (
          <p role="alert" className="text-sm text-destructive">
            Confirmation failed. Please try again.
          </p>
        )}
      </DialogLayer>
    </BaseAlertDialog.Root>
  );
}

type DialogLayerProps = Omit<Shared, "open" | "defaultOpen" | "onOpenChange" | "trigger"> & {
  children?: ReactNode;
  footer?: ReactNode;
  closeLabel?: string;
  variant?: "alert";
};

function DialogLayer({
  title,
  description,
  size = "md",
  width,
  initialFocus,
  contained = false,
  children,
  footer,
  closeLabel,
  variant,
  className,
  style,
  ...popupProps
}: DialogLayerProps) {
  const parentContainer = useOverlayContainer();
  const containedHost = useRef<HTMLDivElement>(null);
  const scope = contained ? containedHost : parentContainer;
  const container = useResolvedPortalContainer(scope);
  const Primitive = variant === "alert" ? BaseAlertDialog : BaseDialog;

  return (
    <>
      {contained && <div ref={containedHost} className="pointer-events-none absolute inset-0" />}
      <Primitive.Portal container={container}>
        <Primitive.Backdrop
          className={cn(modalBackdrop, contained ? "pointer-events-auto absolute" : "fixed")}
        />
        <Primitive.Popup
          render={<dialog {...popupProps} open />}
          data-slot={variant === "alert" ? "alert-dialog" : "dialog"}
          initialFocus={initialFocus}
          className={cn(
            modalPopup,
            contained ? "pointer-events-auto absolute" : "fixed",
            width == null && popupSizes[size],
            "p-5 shadow-card sm:p-6",
            focus,
            className,
          )}
          style={{ ...style, width: width ?? style?.width }}
        >
          <OverlayContainer.Provider value={scope}>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <Primitive.Title className="text-lg font-semibold">{title}</Primitive.Title>
                {hasText(description) && (
                  <Primitive.Description className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {description}
                  </Primitive.Description>
                )}
              </div>
              {closeLabel && (
                <BaseDialog.Close
                  aria-label={closeLabel}
                  title={closeLabel}
                  className={cn(
                    "grid size-7 shrink-0 cursor-pointer place-items-center rounded-control text-muted-foreground hover:bg-muted hover:text-foreground",
                    focus,
                  )}
                >
                  <HugeiconsIcon icon={Cancel01Icon} size={16} />
                </BaseDialog.Close>
              )}
            </div>
            {hasText(children) && <div className="mt-4">{children}</div>}
            {hasText(footer) && (
              <div className="mt-5 flex flex-wrap justify-end gap-2">{footer}</div>
            )}
          </OverlayContainer.Provider>
        </Primitive.Popup>
      </Primitive.Portal>
    </>
  );
}
