"use client";

import Add01Icon from "@hugeicons/core-free-icons/Add01Icon";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import Building03Icon from "@hugeicons/core-free-icons/Building03Icon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { useMemo, useRef, useState, type ComponentPropsWithoutRef } from "react";
import { useControllableState } from "../hooks";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";
import { Badge } from "./badge";
import { Popover } from "./popover";

export interface WorkspaceOption {
  id: string;
  name: string;
  plan?: string;
  role?: string;
  accent?: string;
}

export interface WorkspaceSwitcherProps extends Omit<ComponentPropsWithoutRef<"div">, "onChange"> {
  workspaces: WorkspaceOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (workspaceId: string) => void;
  onCreateWorkspace?: () => void;
  searchable?: boolean;
}

export function WorkspaceSwitcher({
  workspaces,
  value,
  defaultValue,
  onChange,
  onCreateWorkspace,
  searchable = true,
  className,
  ...props
}: WorkspaceSwitcherProps) {
  const [selectedId, setSelectedId] = useControllableState<string>({
    value,
    defaultValue: defaultValue ?? workspaces[0]?.id ?? "",
    onChange,
  });
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);

  const active = workspaces.find((w) => w.id === selectedId) ?? workspaces[0];
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return workspaces;
    return workspaces.filter(
      (w) =>
        w.name.toLowerCase().includes(q) ||
        (w.plan && w.plan.toLowerCase().includes(q)) ||
        (w.role && w.role.toLowerCase().includes(q)),
    );
  }, [workspaces, query]);

  return (
    <div data-slot="workspace-switcher" className={cn("inline-block", className)} {...props}>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex h-10 w-full min-w-[220px] cursor-pointer items-center justify-between gap-2.5 rounded-control border border-border bg-card px-2.5 text-left shadow-xs transition-colors hover:bg-muted/60",
          focus,
        )}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-xs font-semibold text-primary-foreground"
            style={{ backgroundColor: active?.accent ?? "var(--primary)" }}
          >
            {active ? (
              active.name.slice(0, 1).toUpperCase()
            ) : (
              <HugeiconsIcon icon={Building03Icon} size={13} />
            )}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold text-foreground">
              {active?.name ?? "Select workspace"}
            </span>
            {active?.plan && (
              <span className="block truncate text-[10px] text-muted-foreground">
                {active.plan}
                {active.role ? ` · ${active.role}` : ""}
              </span>
            )}
          </span>
        </span>
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          size={14}
          className="shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      </button>

      <Popover
        open={open}
        onClose={() => {
          setOpen(false);
          setQuery("");
        }}
        anchor={triggerRef}
        side="bottom"
        align="start"
        width={264}
      >
        <div className="space-y-2">
          {searchable && workspaces.length > 3 && (
            <div className="flex items-center gap-1.5 rounded-control border border-border bg-background px-2 py-1">
              <HugeiconsIcon
                icon={Search01Icon}
                size={13}
                className="shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Find workspace…"
                aria-label="Filter workspaces"
                className="w-full min-w-0 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
              />
            </div>
          )}

          <div role="listbox" aria-label="Workspaces" className="grid gap-0.5">
            {filtered.map((ws) => {
              const isSelected = ws.id === active?.id;
              return (
                <button
                  key={ws.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    setSelectedId(ws.id);
                    setOpen(false);
                    setQuery("");
                  }}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between gap-2 rounded-control px-2 py-1.5 text-left transition-colors hover:bg-muted",
                    isSelected && "bg-muted/70",
                    focus,
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-[11px] font-semibold text-primary-foreground"
                      style={{ backgroundColor: ws.accent ?? "var(--primary)" }}
                    >
                      {ws.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-medium text-foreground">
                        {ws.name}
                      </span>
                      {ws.role && (
                        <span className="block truncate text-[10px] text-muted-foreground">
                          {ws.role}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {ws.plan && <Badge size="sm">{ws.plan}</Badge>}
                    {isSelected && (
                      <HugeiconsIcon
                        icon={Tick02Icon}
                        size={14}
                        className="text-primary"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div className="py-4 text-center text-xs text-muted-foreground">
                No workspaces match “{query}”.
              </div>
            )}
          </div>

          {onCreateWorkspace && (
            <div className="border-t border-border pt-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onCreateWorkspace();
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center gap-2 rounded-control px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                  focus,
                )}
              >
                <HugeiconsIcon icon={Add01Icon} size={14} aria-hidden="true" />
                <span>Create workspace</span>
              </button>
            </div>
          )}
        </div>
      </Popover>
    </div>
  );
}
