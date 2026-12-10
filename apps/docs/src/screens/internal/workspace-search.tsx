"use client";

import { useContext } from "react";
import { CommandMenuDialog } from "@voidmix/ui/components/command-menu";
import { BubbleChatIcon, FolderOpenIcon, StaticIcon } from "@voidmix/ui/icons";
import { WorkspaceCommands } from "@voidmix/ui/ui/workspace-commands";
import type { WorkspaceShellScreenProps, ShellNavItem } from "../workspace-shell";

type WorkspaceSearchProps = Pick<WorkspaceShellScreenProps, "groups" | "rail" | "chats"> & {
  open: boolean;
  workspace: string;
  nav: ShellNavItem[];
  projects: string[];
  onNavigate: (label: string) => void;
  onOpenChange: (open: boolean) => void;
};

function navigationCommands({ nav, groups, projects, chats, rail }: WorkspaceSearchProps) {
  const destinations: ShellNavItem[] = [
    ...nav,
    ...(groups
      ? groups.flatMap((group) => group.items)
      : projects.map((label) => ({ label, icon: FolderOpenIcon }))),
    ...(chats ?? []).map(({ title }) => ({ label: title, icon: BubbleChatIcon })),
    ...(rail?.items ?? []),
    ...(rail?.bottom ?? []),
  ];
  const unique = new Map(destinations.map((item) => [item.label, item]));
  return Array.from(unique.values(), ({ label, icon }) => ({
    id: "nav:" + label,
    label,
    icon: <StaticIcon icon={icon} size={16} aria-hidden />,
  }));
}

export function WorkspaceSearch(props: WorkspaceSearchProps) {
  const { open, onOpenChange, workspace, onNavigate } = props;
  const extra = useContext(WorkspaceCommands);
  if (!open && !extra?.globalShortcut) return null;
  // Keep custom command IDs and navigation labels in separate namespaces.
  const groups = open
    ? (extra?.groups ?? []).map((group) => ({
        ...group,
        commands: group.commands.map((command) => ({ ...command, id: "cmd:" + command.id })),
      }))
    : [];
  if (open) groups.push({ id: "workspace", label: workspace, commands: navigationCommands(props) });
  return (
    <CommandMenuDialog
      label="Search workspace"
      placeholder={extra ? undefined : "Search workspace…"}
      open={open}
      onOpenChange={onOpenChange}
      askAssistant={false}
      groups={groups}
      onRun={(id) => {
        if (id.startsWith("nav:")) onNavigate(id.slice(4));
        else extra?.onRun(id.slice(4));
      }}
    />
  );
}
