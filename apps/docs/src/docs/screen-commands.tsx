import "./screen-preview.css";
import type { ReactNode } from "react";
import { toast, Toaster } from "@voidmix/ui/components/toaster";
import { WorkspaceCommands } from "@voidmix/ui/ui/workspace-commands";
import { useCommandGroups } from "../examples/command-menu";

export default function ScreenCommands({ children }: { children: ReactNode }) {
  const { groups, nextTheme, setTheme } = useCommandGroups();
  // Each screen supplies its own destinations in place of the sample "Go to" section.
  const actions = groups.filter((group) => group.id !== "go");
  function onRun(id: string) {
    if (id === "theme") {
      setTheme(nextTheme);
      return;
    }
    const command = actions.flatMap((group) => group.commands).find((item) => item.id === id);
    if (command) toast(command.label, { toaster: "commands", description: "Preview only" });
  }
  return (
    <WorkspaceCommands value={{ groups: actions, onRun, globalShortcut: true }}>
      {children}
      <Toaster id="commands" position="bottom-center" hotkey={null} duration={2200} />
    </WorkspaceCommands>
  );
}
