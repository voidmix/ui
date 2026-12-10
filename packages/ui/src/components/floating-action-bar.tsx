"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";

export type FloatingActionItem = {
  id: string;
  label: string;
  shortcut?: string;
  tone?: "default" | "primary" | "destructive";
  icon?: ReactNode;
  onSelect?: () => void;
};

export type FloatingActionBarProps = {
  count?: number;
  label?: string;
  actions?: FloatingActionItem[];
  onClear?: () => void;
  className?: string;
};

const demoRows = [
  { id: "run-418", title: "Rotate staging webhook keys", agent: "Security Bot", risk: "Medium" },
  { id: "run-419", title: "Merge docs navigation PR #142", agent: "Release Bot", risk: "Low" },
  { id: "run-420", title: "Refund duplicate invoice #9012", agent: "Billing Bot", risk: "High" },
  { id: "run-421", title: "Sync CRM deal stages", agent: "Ops Bot", risk: "Low" },
];

export function FloatingActionBar({
  count,
  label = "selected",
  actions,
  onClear,
  className,
}: FloatingActionBarProps) {
  const controlled = count !== undefined;
  const [selectedIds, setSelectedIds] = useState<string[]>(["run-418", "run-419"]);
  const [lastAction, setLastAction] = useState<string | null>(null);

  const activeCount = controlled ? count : selectedIds.length;

  useEffect(() => {
    if (activeCount === 0) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (controlled) onClear?.();
        else setSelectedIds([]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeCount, controlled, onClear]);

  const resolvedActions: FloatingActionItem[] = actions ?? [
    {
      id: "approve",
      label: "Approve",
      shortcut: "A",
      tone: "primary",
      onSelect: () => {
        setLastAction(`Approved ${selectedIds.length} runs`);
        setSelectedIds([]);
      },
    },
    {
      id: "archive",
      label: "Archive",
      shortcut: "E",
      onSelect: () => {
        setLastAction(`Archived ${selectedIds.length} runs`);
        setSelectedIds([]);
      },
    },
    {
      id: "delete",
      label: "Discard",
      shortcut: "⌫",
      tone: "destructive",
      onSelect: () => {
        setLastAction(`Discarded ${selectedIds.length} runs`);
        setSelectedIds([]);
      },
    },
  ];

  const bar = activeCount > 0 && (
    <div
      role="toolbar"
      aria-label="Bulk selection actions"
      data-slot="floating-action-bar"
      className={cn(
        "mx-auto inline-flex flex-wrap items-center gap-1.5 rounded-full border border-border bg-card/95 py-1.5 pr-2 pl-3 text-foreground shadow-float backdrop-blur-sm",
        className,
      )}
    >
      <span className="inline-flex items-center gap-1.5 pr-1 text-xs font-medium">
        <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-foreground px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-background">
          {activeCount}
        </span>
        <span className="text-muted-foreground">{label}</span>
      </span>

      <span className="mx-0.5 h-4 w-px bg-border" aria-hidden="true" />

      {resolvedActions.map((action) => (
        <button
          key={action.id}
          type="button"
          onClick={action.onSelect}
          className={cn(
            "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors",
            action.tone === "primary"
              ? "bg-primary text-primary-foreground hover:opacity-92"
              : action.tone === "destructive"
                ? "text-destructive hover:bg-destructive-soft"
                : "text-foreground hover:bg-muted",
            focus,
          )}
        >
          {action.icon}
          <span>{action.label}</span>
          {action.shortcut && (
            <kbd
              className={cn(
                "rounded px-1 font-mono text-[10px]",
                action.tone === "primary"
                  ? "bg-primary-foreground/15 text-primary-foreground"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {action.shortcut}
            </kbd>
          )}
        </button>
      ))}

      <button
        type="button"
        onClick={() => {
          if (controlled) onClear?.();
          else setSelectedIds([]);
        }}
        aria-label="Clear selection"
        title="Clear selection (Esc)"
        className={cn(
          "inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
          focus,
        )}
      >
        <svg viewBox="0 0 14 14" width="12" height="12" fill="none" aria-hidden="true">
          <path
            d="M3.5 3.5l7 7m0-7l-7 7"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  );

  if (controlled) return bar;

  return (
    <div className="mx-auto flex w-full max-w-[600px] flex-col gap-3">
      <div className="divide-y divide-border overflow-hidden rounded-panel border border-border bg-card">
        {demoRows.map((row) => {
          const checked = selectedIds.includes(row.id);
          return (
            <label
              key={row.id}
              className={cn(
                "flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-xs transition-colors hover:bg-muted/40",
                checked && "bg-muted/35",
              )}
            >
              <span className="flex min-w-0 items-center gap-3">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => {
                    setLastAction(null);
                    setSelectedIds((prev) =>
                      prev.includes(row.id)
                        ? prev.filter((id) => id !== row.id)
                        : [...prev, row.id],
                    );
                  }}
                  className="size-4 accent-foreground"
                />
                <span className="min-w-0">
                  <span className="block truncate font-medium text-foreground">{row.title}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {row.id} · {row.agent}
                  </span>
                </span>
              </span>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium",
                  row.risk === "High"
                    ? "bg-destructive-soft text-destructive"
                    : row.risk === "Medium"
                      ? "bg-warning-soft text-warning"
                      : "bg-muted text-muted-foreground",
                )}
              >
                {row.risk}
              </span>
            </label>
          );
        })}
      </div>

      <div className="flex min-h-11 items-center justify-center">
        {bar ?? (
          <p role="status" className="text-xs text-muted-foreground">
            {lastAction
              ? `${lastAction} — select rows above to open the bar again.`
              : "Select one or more rows to trigger the floating action bar."}
          </p>
        )}
      </div>
    </div>
  );
}
