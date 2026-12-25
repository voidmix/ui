"use client";

import { ContextMenu as BaseContextMenu } from "@animate-ui/react/primitives/base-ui/context-menu";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  cloneElement,
  Fragment,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefObject,
  type SyntheticEvent,
} from "react";
import { getActiveElement, getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { usePortalContainer } from "./overlay-container";
import type { HugeIcon } from "../internal/glyph";

export type { HugeIcon };

export type ContextMenuItem = {
  label: string;
  description?: string;
  icon?: ReactNode | HugeIcon;
  logo?: ReactNode;
  checked?: boolean;
  type?: "radio" | "checkbox";
  danger?: boolean;
  shortcut?: string;
  divider?: boolean;
  disabled?: boolean;
  keepOpen?: boolean;
  submenu?: ContextMenuItem[];
  onSelect?: () => void;
};

export type ContextMenuProps = {
  children: ReactElement;
  items: ContextMenuItem[] | ((target: HTMLElement) => ContextMenuItem[]);
  title?: string;
  "aria-label"?: string;
  disabled?: boolean;
  onOpenChange?: (open: boolean, target: HTMLElement | null) => void;
  width?: number | string;
  menuClassName?: string;
};

type TriggerProps = HTMLAttributes<HTMLElement> & { ref?: Ref<HTMLElement> };

interface Invocation {
  anchor: { getBoundingClientRect: () => DOMRect; contextElement: HTMLElement };
  returnElement: HTMLElement | null;
  keyboard: boolean;
  target: HTMLElement;
  rtl: boolean;
}

const pressDelay = 500;
const movementLimit = 10;
const focusable =
  'button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])';
const editable =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]';
const itemSelector =
  '[role="menuitem"]:not([aria-disabled="true"]), [role="menuitemcheckbox"]:not([aria-disabled="true"]), [role="menuitemradio"]:not([aria-disabled="true"])';

function htmlTarget(value: EventTarget | null): HTMLElement | null {
  let target = value instanceof Element ? value : null;
  while (target && !(target instanceof HTMLElement)) target = target.parentElement;
  return target;
}

export function StyledContextMenu({
  children,
  items,
  title,
  "aria-label": ariaLabel = "Actions",
  disabled,
  onOpenChange,
  width,
  menuClassName,
}: ContextMenuProps) {
  const returnFocus = useRef(false);
  const triggerElement = useRef<HTMLElement | null>(null);
  const recentOpen = useRef(0);
  const press = useRef<{ timer: number; x: number; y: number } | null>(null);
  const [invocation, setInvocation] = useState<Invocation | null>(null);
  const [open, setOpen] = useState(false);

  function getItems(target: HTMLElement) {
    const result = typeof items === "function" ? items(target) : items;
    return Array.isArray(result) ? result.filter(Boolean) : [];
  }

  function show(target: HTMLElement, x: number, y: number, keyboard: boolean) {
    if (disabled || !getItems(target).length) return false;
    const active = getActiveElement(target.ownerDocument);
    const nearestFocusable = target.closest<HTMLElement>(focusable);
    const trigger = triggerElement.current;
    const matchingFocus =
      active instanceof HTMLElement && trigger?.contains(active) ? active : nearestFocusable;
    returnFocus.current = true;
    setInvocation({
      anchor: { getBoundingClientRect: () => DOMRect.fromRect({ x, y }), contextElement: target },
      returnElement: matchingFocus && trigger?.contains(matchingFocus) ? matchingFocus : null,
      keyboard,
      target,
      rtl: getComputedStyle(target).direction === "rtl",
    });
    setOpen(true);
    onOpenChange?.(true, target);
    return true;
  }

  function cancelPress() {
    if (!press.current) return;
    window.clearTimeout(press.current.timer);
    press.current = null;
  }

  function hide(restoreFocus: boolean) {
    returnFocus.current = restoreFocus;
    setOpen(false);
    onOpenChange?.(false, null);
  }

  useEffect(() => cancelPress, []);
  useEffect(() => {
    if (!open || !invocation) return;
    const close = () => hide(false);
    const scroll = (event: Event) => {
      const target = getEventTarget(event);
      if (target instanceof Node && target.contains(invocation.target)) close();
    };
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", close);
    window.addEventListener("blur", close);
    return () => {
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("blur", close);
    };
  }, [open, invocation, onOpenChange]);

  if (!isValidElement<TriggerProps>(children)) return <>{children}</>;

  const own = children.props;
  const merge =
    <Event extends SyntheticEvent>(
      prior: ((event: Event) => void) | undefined,
      next: (event: Event) => void,
    ) =>
    (event: Event) => {
      prior?.(event);
      if (!event.defaultPrevented) next(event);
    };

  // Base UI's ContextMenu.Trigger prevents the native menu in every descendant.
  // A controlled trigger keeps native text editing and preserves Shift+F10 and the clicked target.
  const trigger = cloneElement(children, {
    ref: (element: HTMLElement | null) => {
      triggerElement.current = element;
      const ref = own.ref;
      if (typeof ref === "function") {
        const cleanup = ref(element);
        if (typeof cleanup === "function") {
          return () => {
            triggerElement.current = null;
            cleanup();
          };
        }
      } else if (ref) {
        ref.current = element;
      }
    },
    className: cn(
      own.className,
      !disabled &&
        "[-webkit-touch-callout:none] [&_input]:[-webkit-touch-callout:default] [&_textarea]:[-webkit-touch-callout:default] [&_[contenteditable]]:[-webkit-touch-callout:default]",
    ),
    onContextMenu: merge<MouseEvent<HTMLElement>>(own.onContextMenu, (event) => {
      const target = htmlTarget(getEventTarget(event.nativeEvent));
      if (disabled || !target || target.closest(editable)) return;
      if (Date.now() - recentOpen.current < 600) {
        event.preventDefault();
        return;
      }
      const wasTouch = Boolean(press.current);
      cancelPress();
      if (show(target, event.clientX, event.clientY, false)) {
        event.preventDefault();
        if (wasTouch) recentOpen.current = Date.now();
      }
    }),
    onKeyDown: merge<KeyboardEvent<HTMLElement>>(own.onKeyDown, (event) => {
      if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
      const target = htmlTarget(getEventTarget(event.nativeEvent));
      if (disabled || !target || target.closest(editable)) return;
      const rect = target.getBoundingClientRect();
      const offset = Math.min(12, rect.width / 2);
      const x =
        getComputedStyle(target).direction === "rtl" ? rect.right - offset : rect.left + offset;
      if (show(target, x, rect.top + Math.min(rect.height, 26), true)) {
        event.preventDefault();
        recentOpen.current = Date.now();
      }
    }),
    onPointerDown: merge<PointerEvent<HTMLElement>>(own.onPointerDown, (event) => {
      cancelPress();
      const target = htmlTarget(getEventTarget(event.nativeEvent));
      if (disabled || event.pointerType !== "touch" || !target || target.closest(editable)) return;
      const { clientX: x, clientY: y } = event;
      press.current = {
        x,
        y,
        timer: window.setTimeout(() => {
          press.current = null;
          if (show(target, x, y, false)) recentOpen.current = Date.now();
        }, pressDelay),
      };
    }),
    onPointerMove: merge<PointerEvent<HTMLElement>>(own.onPointerMove, (event) => {
      const held = press.current;
      if (held && Math.hypot(event.clientX - held.x, event.clientY - held.y) > movementLimit)
        cancelPress();
    }),
    onPointerUp: merge<PointerEvent<HTMLElement>>(own.onPointerUp, cancelPress),
    onPointerCancel: merge<PointerEvent<HTMLElement>>(own.onPointerCancel, cancelPress),
    onClickCapture: (event: MouseEvent<HTMLElement>) => {
      if (Date.now() - recentOpen.current < 600) {
        event.preventDefault();
        event.stopPropagation();
      }
      own.onClickCapture?.(event);
    },
  });

  const content = invocation ? getItems(invocation.target) : [];
  return (
    <BaseContextMenu.Root
      open={open && content.length > 0}
      disabled={disabled}
      onOpenChange={(next, detail) => {
        if (!next && open)
          hide(
            detail.reason === "escape-key" ||
              detail.reason === "item-press" ||
              detail.reason === "close-press",
          );
      }}
    >
      {trigger}
      {invocation && (
        <MenuSurface
          items={content}
          label={ariaLabel}
          title={title}
          invocation={invocation}
          returnFocus={returnFocus}
          width={width}
          className={menuClassName}
        />
      )}
    </BaseContextMenu.Root>
  );
}

interface MenuSurfaceProps {
  items: ContextMenuItem[];
  label: string;
  title?: string;
  invocation?: Invocation;
  returnFocus?: RefObject<boolean>;
  nested?: boolean;
  width?: number | string;
  className?: string;
}

const popupStyle =
  "max-h-[var(--available-height)] max-w-[var(--available-width)] min-w-40 overflow-auto overscroll-contain rounded-control bg-popover p-1 text-sm text-popover-foreground shadow-float ring-1 ring-border outline-none origin-[var(--transform-origin)]";

function MenuSurface({
  items,
  label,
  title,
  invocation,
  returnFocus,
  nested,
  width,
  className,
}: MenuSurfaceProps) {
  const container = usePortalContainer();
  const titleId = useId();
  const popup = useRef<HTMLDivElement>(null);
  const pressedFromKeyboard = invocation?.keyboard;

  useLayoutEffect(() => {
    if (!pressedFromKeyboard) return;
    let frame = 0;
    const focusFirst = () => {
      const first = popup.current?.querySelector<HTMLElement>(itemSelector);
      if (first) first.focus({ preventScroll: true });
      else if (!popup.current)
        frame = requestAnimationFrame(() =>
          popup.current?.querySelector<HTMLElement>(itemSelector)?.focus({ preventScroll: true }),
        );
    };
    frame = requestAnimationFrame(focusFirst);
    return () => cancelAnimationFrame(frame);
  }, [invocation, pressedFromKeyboard]);

  const widthStyle =
    width === undefined
      ? undefined
      : ({
          "--context-menu-width": typeof width === "number" ? `${width}px` : width,
        } as CSSProperties);

  return (
    <BaseContextMenu.Portal container={container}>
      <BaseContextMenu.Positioner
        anchor={invocation?.anchor}
        side={nested ? "inline-end" : "bottom"}
        align={invocation?.rtl ? "end" : "start"}
        sideOffset={nested ? 4 : 0}
        alignOffset={nested ? -4 : 0}
        className="z-50"
      >
        <BaseContextMenu.Popup
          ref={popup}
          aria-label={title ? undefined : label}
          aria-labelledby={title ? titleId : undefined}
          finalFocus={
            invocation ? () => (returnFocus?.current ? invocation.returnElement : false) : undefined
          }
          className={cn(
            popupStyle,
            width !== undefined ? "w-(--context-menu-width)" : "w-52",
            className,
          )}
          style={widthStyle}
        >
          {title && (
            <span
              id={titleId}
              className="block px-2 py-1.5 text-xs font-medium text-muted-foreground"
            >
              {title}
            </span>
          )}
          {items.length ? (
            <MenuItems items={items} />
          ) : (
            <span className="block px-2 py-1.5 text-sm text-muted-foreground">No actions</span>
          )}
        </BaseContextMenu.Popup>
      </BaseContextMenu.Positioner>
    </BaseContextMenu.Portal>
  );
}

function MenuItems({ items }: { items: ContextMenuItem[] }) {
  return items.map((item, index) => (
    <Fragment key={`${index}-${item.label}`}>
      {item.divider && index > 0 && (
        <BaseContextMenu.Separator className="my-1 border-0 border-t border-border" />
      )}
      <MenuItem item={item} />
    </Fragment>
  ));
}

const rowStyle =
  "flex min-h-7 min-w-0 cursor-default items-center gap-2 rounded-sm px-2 py-1.5 leading-tight outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-popup-open:bg-accent data-popup-open:text-accent-foreground data-disabled:opacity-50";

function MenuItem({ item }: { item: ContextMenuItem }) {
  const choice = item.checked !== undefined && !item.submenu;
  const row = cn(rowStyle, item.danger && "text-destructive data-highlighted:text-destructive");
  const contents = <ItemContents item={item} />;

  if (item.submenu) {
    return (
      <BaseContextMenu.SubmenuRoot>
        <BaseContextMenu.SubmenuTrigger label={item.label} disabled={item.disabled} className={row}>
          {contents}
        </BaseContextMenu.SubmenuTrigger>
        <MenuSurface items={item.submenu} label={item.label} nested />
      </BaseContextMenu.SubmenuRoot>
    );
  }

  const props = {
    label: item.label,
    disabled: item.disabled,
    closeOnClick: !item.keepOpen,
    onClick: item.onSelect,
    className: row,
  };

  if (choice && item.type === "checkbox") {
    return (
      <BaseContextMenu.CheckboxItem {...props} checked={item.checked}>
        {contents}
        <BaseContextMenu.CheckboxItemIndicator
          className="grid size-4 shrink-0 place-items-center"
          aria-hidden="true"
        >
          <HugeiconsIcon icon={Tick02Icon} size={14} />
        </BaseContextMenu.CheckboxItemIndicator>
      </BaseContextMenu.CheckboxItem>
    );
  }
  if (choice) {
    return (
      <BaseContextMenu.RadioGroup value={item.checked ? "checked" : "unchecked"}>
        <BaseContextMenu.RadioItem {...props} value="checked">
          {contents}
          <BaseContextMenu.RadioItemIndicator
            className="grid size-4 shrink-0 place-items-center"
            aria-hidden="true"
          >
            <HugeiconsIcon icon={Tick02Icon} size={14} />
          </BaseContextMenu.RadioItemIndicator>
        </BaseContextMenu.RadioItem>
      </BaseContextMenu.RadioGroup>
    );
  }
  return <BaseContextMenu.Item {...props}>{contents}</BaseContextMenu.Item>;
}

function ItemContents({ item }: { item: ContextMenuItem }) {
  const { label, icon, logo, description, shortcut, submenu } = item;
  const glyph =
    Array.isArray(icon) &&
    icon.every(
      (shape) =>
        Array.isArray(shape) && typeof shape[0] === "string" && typeof shape[1] === "object",
    ) ? (
      <HugeiconsIcon icon={icon as IconSvgElement} size={16} />
    ) : (
      (icon as ReactNode)
    );

  return (
    <>
      {(logo || glyph) && (
        <span className="grid size-4 shrink-0 place-items-center" aria-hidden="true">
          {logo ?? glyph}
        </span>
      )}
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="truncate" title={label}>
          {label}
        </span>
        {description && (
          <span className="truncate text-xs text-muted-foreground" title={description}>
            {description}
          </span>
        )}
      </span>
      {shortcut && (
        <kbd className="shrink-0 pl-3 font-mono text-[11px] text-muted-foreground">{shortcut}</kbd>
      )}
      {submenu && (
        <HugeiconsIcon
          icon={ArrowRight01Icon}
          size={14}
          className="shrink-0 text-muted-foreground rtl:rotate-180"
          aria-hidden="true"
        />
      )}
    </>
  );
}
