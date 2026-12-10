"use client";

import { StyledContextMenu, type ContextMenuProps } from "../ui/context-menu";

export type { ContextMenuItem, ContextMenuProps, HugeIcon } from "../ui/context-menu";

export function ContextMenu(props: ContextMenuProps) {
  return <StyledContextMenu {...props} />;
}
