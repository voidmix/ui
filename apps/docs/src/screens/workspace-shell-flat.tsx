"use client";

import { MoreHorizontalIcon, Share08Icon } from "@voidmix/ui/icons";
import {
  WorkspaceShellScreen,
  BarTitle,
  Icon,
  type WorkspaceShellScreenProps,
} from "./workspace-shell";

const defaultHeader = (active?: string): WorkspaceShellScreenProps["header"] => ({
  title: <BarTitle>{active ?? "Home"}</BarTitle>,
  actions: (
    <>
      <button
        className={
          "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
        }
        type="button"
        aria-label="Share"
      >
        <Icon icon={Share08Icon} size={16} />
      </button>
      <button
        className={
          "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
        }
        type="button"
        aria-label="More"
      >
        <Icon icon={MoreHorizontalIcon} size={16} />
      </button>
    </>
  ),
});

export function WorkspaceShellFlatScreen({ header, ...props }: WorkspaceShellScreenProps) {
  return (
    <WorkspaceShellScreen {...props} layout="flat" header={header ?? defaultHeader(props.active)} />
  );
}
