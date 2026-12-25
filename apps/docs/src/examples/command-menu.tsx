import { useTheme } from "@fumadocs/base-ui/provider/base";
import Sun03Icon from "@hugeicons/core-free-icons/Sun03Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { useMemo, useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { CommandMenu, CommandMenuDialog, defaultGroups } from "@voidmix/ui/components/command-menu";

export function useCommandGroups() {
  const { resolvedTheme, setTheme } = useTheme();
  const nextTheme = resolvedTheme === "dark" ? "light" : "dark";
  const groups = useMemo(() => {
    if (nextTheme === "dark") return defaultGroups;
    return defaultGroups.map((group) => {
      if (group.id !== "general") return group;
      const commands = group.commands.map((command) => {
        if (command.id !== "theme") return command;
        return {
          ...command,
          label: "Switch to light mode",
          keywords: "theme appearance dark",
          icon: <HugeiconsIcon icon={Sun03Icon} size={18} aria-hidden />,
        };
      });
      return { ...group, commands };
    });
  }, [nextTheme]);
  return { groups, nextTheme, setTheme };
}

export default function Example() {
  const [open, setOpen] = useState(false);
  const [lastCommand, setLastCommand] = useState("");
  const { groups, nextTheme, setTheme } = useCommandGroups();
  function run(id: string, query?: string) {
    if (id === "theme") {
      setTheme(nextTheme);
      setLastCommand(`Switched to ${nextTheme} mode`);
      return;
    }
    setLastCommand(query ? `Asked about “${query}”` : `Executed command: ${id}`);
  }
  return (
    <div className="mx-auto grid w-full max-w-[540px] gap-3">
      <CommandMenu
        groups={groups}
        onRun={run}
        placeholder="Search commands, agents, or connected apps…"
        globalShortcut={false}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          Open command dialog
        </Button>
        <span role="status" className="text-sm text-muted-foreground">
          {lastCommand}
        </span>
      </div>
      <CommandMenuDialog
        open={open}
        onOpenChange={setOpen}
        globalShortcut={false}
        groups={groups}
        onRun={run}
      />
    </div>
  );
}
