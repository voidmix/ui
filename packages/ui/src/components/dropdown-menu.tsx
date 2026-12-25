"use client";

import { Menu } from "@animate-ui/react/primitives/base-ui/menu";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Children,
  cloneElement,
  Fragment,
  isValidElement,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cn } from "../lib/utils";
import { usePortalContainer } from "../ui/overlay-container";
import { Glyph, type HugeIcon } from "../internal/glyph";

export type { HugeIcon };

export type DropdownMenuItem = {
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
  submenu?: DropdownMenuItem[];
  onSelect?: () => void;
};

type TriggerEvent = { detail?: number };

export type DropdownMenuTriggerProps = {
  id: string;
  "aria-haspopup": "menu";
  "aria-expanded": boolean;
  "aria-controls"?: string;
  onClick: (event?: TriggerEvent) => void;
};

export type DropdownMenuProps = {
  trigger: (props: {
    open: boolean;
    toggle: (event?: TriggerEvent) => void;
    triggerProps: DropdownMenuTriggerProps;
  }) => ReactNode;
  items: DropdownMenuItem[];
  align?: "start" | "end";
  side?: "bottom" | "top";
  title?: string;
  header?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  menuClassName?: string;
  width?: number | string;
  empty?: ReactNode;
  className?: string;
  "aria-label"?: string;
};

export function DropdownMenu({
  trigger,
  items,
  align = "start",
  side = "bottom",
  title,
  header,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  menuClassName,
  width,
  empty = "Nothing here yet",
  className,
  "aria-label": ariaLabel,
}: DropdownMenuProps) {
  const id = useId();
  const triggerId = `${id}-trigger`;
  const menuId = `${id}-menu`;
  const titleId = `${id}-title`;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const open = controlledOpen ?? uncontrolledOpen;
  const pending = useRef<boolean | undefined>(undefined);

  function changeOpen(next: boolean) {
    if (next === open || pending.current === next) return;
    pending.current = next;
    queueMicrotask(() => {
      pending.current = undefined;
    });
    if (controlledOpen === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  }

  function toggle(event?: TriggerEvent) {
    // A forwarded Base UI event already opens the menu and chooses its initial focus.
    if (event && "preventBaseUIHandler" in event) return;
    changeOpen(!open);
  }

  const triggerContent = trigger({
    open,
    toggle,
    triggerProps: {
      id: triggerId,
      "aria-haspopup": "menu",
      "aria-expanded": open,
      "aria-controls": open ? menuId : undefined,
      onClick: toggle,
    },
  });

  return (
    <Menu.Root open={open} modal={false} triggerId={triggerId} onOpenChange={changeOpen}>
      <span data-slot="dropdown-menu" className={cn("relative inline-flex min-w-0", className)}>
        {withMenuTrigger(triggerContent, triggerId)}
        <MenuSurface
          id={menuId}
          side={side}
          align={align}
          width={width}
          className={menuClassName}
          ariaLabel={title ? undefined : ariaLabel}
          labelledBy={title ? titleId : ariaLabel ? undefined : triggerId}
        >
          {header}
          {title && (
            <span
              id={titleId}
              className="block px-2.5 py-1.5 text-xs font-medium text-muted-foreground"
            >
              {title}
            </span>
          )}
          <MenuItems items={items} empty={empty} />
        </MenuSurface>
      </span>
    </Menu.Root>
  );
}

function withMenuTrigger(content: ReactNode, id: string): ReactNode {
  if (content == null) return content;
  let attached = false;

  function attachToFirstControl(nodes: ReactNode): ReactNode {
    return Children.map(nodes, (node) => {
      if (attached || !isValidElement<{ children?: ReactNode; tabIndex?: number }>(node))
        return node;
      if (
        node.type === Fragment ||
        (typeof node.type === "string" &&
          node.type !== "button" &&
          node.type !== "a" &&
          node.type !== "input" &&
          node.props.tabIndex === undefined)
      ) {
        return node.props.children == null
          ? node
          : cloneElement(node, undefined, attachToFirstControl(node.props.children));
      }

      attached = true;
      const nativeButton =
        node.type === "button" || node.type === "input" || typeof node.type !== "string";
      return <Menu.Trigger id={id} nativeButton={nativeButton} render={node} />;
    });
  }

  const nodes = attachToFirstControl(content);
  return attached ? (
    nodes
  ) : (
    <Menu.Trigger id={id} nativeButton={false} render={<span>{content}</span>} />
  );
}

function MenuSurface({
  id,
  side,
  align,
  width,
  className,
  labelledBy,
  ariaLabel,
  children,
}: {
  id?: string;
  side?: Menu.Positioner.Props["side"];
  align?: Menu.Positioner.Props["align"];
  width?: number | string;
  className?: string;
  labelledBy?: string;
  ariaLabel?: string;
  children: ReactNode;
}) {
  const container = usePortalContainer();

  return (
    <Menu.Portal container={container}>
      <Menu.Positioner
        side={side}
        align={align}
        sideOffset={6}
        collisionPadding={8}
        className="z-70"
      >
        <Menu.Popup
          id={id}
          data-slot="dropdown-menu-content"
          className={cn(
            "max-h-(--available-height) max-w-[min(20rem,var(--available-width))] min-w-[min(11.25rem,var(--available-width))] origin-(--transform-origin) overflow-y-auto overscroll-contain rounded-panel border border-border bg-popover p-1 text-popover-foreground shadow-card outline-none",
            className,
          )}
          style={width == null ? undefined : { width, maxWidth: "var(--available-width)" }}
          aria-label={ariaLabel}
          aria-labelledby={labelledBy}
        >
          {children}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  );
}

function MenuItems({
  items,
  empty = "Nothing here yet",
}: {
  items: DropdownMenuItem[];
  empty?: ReactNode;
}) {
  const entries = Array.isArray(items) ? items.filter(Boolean) : [];

  if (!entries.length) {
    return <p className="px-2.5 py-1.5 text-sm text-muted-foreground">{empty}</p>;
  }

  return entries.map((item, index) => (
    <Fragment key={`${index}-${item.label}`}>
      {item.divider && index > 0 && <div role="separator" className="mx-1 my-1 h-px bg-border" />}
      <MenuEntry item={item} />
    </Fragment>
  ));
}

function MenuEntry({ item }: { item: DropdownMenuItem }) {
  const props = {
    "data-slot": "dropdown-menu-item",
    disabled: item.disabled,
    label: item.label,
    className: cn(
      "flex min-h-control-sm min-w-0 cursor-default items-center gap-2 rounded-control px-2.5 py-1 text-sm outline-none select-none data-disabled:opacity-55 data-highlighted:bg-accent data-highlighted:text-accent-foreground data-popup-open:bg-muted",
      item.danger &&
        "text-destructive data-highlighted:bg-destructive/10 data-highlighted:text-destructive",
    ),
  };
  const content = <MenuEntryContent item={item} />;

  if (item.submenu) {
    return (
      <Menu.SubmenuRoot>
        <Menu.SubmenuTrigger {...props} delay={90} closeDelay={220}>
          {content}
        </Menu.SubmenuTrigger>
        <MenuSurface side="inline-end" align="start" ariaLabel={item.label}>
          <MenuItems items={item.submenu} />
        </MenuSurface>
      </Menu.SubmenuRoot>
    );
  }

  const selection = {
    ...props,
    closeOnClick: !item.keepOpen,
    onClick: item.disabled ? undefined : item.onSelect,
  };
  if (item.checked === undefined) return <Menu.Item {...selection}>{content}</Menu.Item>;

  if (item.type === "checkbox") {
    return (
      <Menu.CheckboxItem {...selection} checked={item.checked}>
        {content}
        <Menu.CheckboxItemIndicator className="ml-auto shrink-0" aria-hidden="true">
          <HugeiconsIcon icon={Tick02Icon} size={15} />
        </Menu.CheckboxItemIndicator>
      </Menu.CheckboxItem>
    );
  }

  return (
    <Menu.RadioGroup className="contents" value={item.checked ? item.label : null}>
      <Menu.RadioItem {...selection} value={item.label}>
        {content}
        <Menu.RadioItemIndicator className="ml-auto shrink-0" aria-hidden="true">
          <HugeiconsIcon icon={Tick02Icon} size={15} />
        </Menu.RadioItemIndicator>
      </Menu.RadioItem>
    </Menu.RadioGroup>
  );
}

function MenuEntryContent({ item }: { item: DropdownMenuItem }) {
  return (
    <>
      {(item.logo || item.icon) && (
        <span
          className="grid size-4 shrink-0 place-items-center opacity-75 [&_svg]:size-4"
          aria-hidden="true"
        >
          {item.logo ?? <Glyph icon={item.icon} />}
        </span>
      )}
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="truncate" title={item.label}>
          {item.label}
        </span>
        {item.description && (
          <span className="text-xs leading-snug text-muted-foreground" title={item.description}>
            {item.description}
          </span>
        )}
      </span>
      {item.shortcut && (
        <kbd className="shrink-0 ps-2 text-xs tracking-wide text-muted-foreground">
          {item.shortcut}
        </kbd>
      )}
      {item.submenu && (
        <HugeiconsIcon
          className="shrink-0 text-muted-foreground rtl:rotate-180"
          icon={ArrowRight01Icon}
          size={15}
          aria-hidden="true"
        />
      )}
    </>
  );
}
