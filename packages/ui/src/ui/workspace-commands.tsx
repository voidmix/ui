"use client";

import { createContext } from "react";
import type { CommandGroup } from "./command-menu-data";

/** Add commands to each nested WorkspaceShellScreen without replacing its own navigation results. */
export const WorkspaceCommands = createContext<{
  /** Register Command/Ctrl+K document-wide when the shell owns the page. */
  globalShortcut?: boolean;
  groups: CommandGroup[];
  onRun: (id: string) => void;
} | null>(null);
