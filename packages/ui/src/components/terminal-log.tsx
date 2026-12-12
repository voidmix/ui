"use client";
import { useSchedule } from "../internal/use-schedule";

import { useEffect, useMemo, useRef, useState } from "react";
import { copyText } from "../internal/copy-text";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";

export type TerminalLogLevel = "info" | "warn" | "error" | "success" | "cmd";

export type TerminalLogLine = {
  id: string;
  time: string;
  level: TerminalLogLevel;
  source?: string;
  message: string;
};

export type TerminalLogProps = {
  title?: string;
  status?: "running" | "passed" | "failed" | "idle";
  lines?: TerminalLogLine[];
  showTimestamps?: boolean;
  maxHeight?: number;
  className?: string;
};

const defaultLines: TerminalLogLine[] = [
  {
    id: "1",
    time: "14:02:11.04",
    level: "cmd",
    source: "runner",
    message: "$ bun run check --filter @voidmix/ui",
  },
  {
    id: "2",
    time: "14:02:11.48",
    level: "info",
    source: "oxlint",
    message: "Scanning 680 workspace files across 15 worker threads…",
  },
  {
    id: "3",
    time: "14:02:12.19",
    level: "success",
    source: "oxlint",
    message: "0 warnings, 0 errors (710ms)",
  },
  {
    id: "4",
    time: "14:02:13.02",
    level: "info",
    source: "tsc",
    message: "Type-checking packages/ui and apps/docs in strict mode",
  },
  {
    id: "5",
    time: "14:02:14.65",
    level: "warn",
    source: "size",
    message: "docs:app.css is at 98.1% of 33.7 kB gzip budget (640 B headroom)",
  },
  {
    id: "6",
    time: "14:02:15.10",
    level: "info",
    source: "sandbox",
    message: "Verifying isolated registry install for components/approval-card.json",
  },
  {
    id: "7",
    time: "14:02:16.42",
    level: "error",
    source: "e2e",
    message: "Retry #1: transient ECONNRESET on /preview/screens/action-history",
  },
  {
    id: "8",
    time: "14:02:17.88",
    level: "success",
    source: "e2e",
    message: "All 15 size budgets and production smoke assertions passed",
  },
];

const levelStyles: Record<TerminalLogLevel, { badge: string; text: string; label: string }> = {
  cmd: { badge: "bg-muted text-foreground", text: "text-foreground font-medium", label: "CMD" },
  info: { badge: "bg-info-soft text-info", text: "text-foreground/90", label: "INFO" },
  warn: { badge: "bg-warning-soft text-warning", text: "text-warning", label: "WARN" },
  error: {
    badge: "bg-destructive-soft text-destructive",
    text: "text-destructive",
    label: "ERR",
  },
  success: { badge: "bg-success-soft text-success", text: "text-success", label: "OK" },
};

export function TerminalLog({
  title = "agent-runner · sandbox-04",
  status = "running",
  lines = defaultLines,
  showTimestamps: initialTimestamps = true,
  maxHeight = 320,
  className,
}: TerminalLogProps) {
  const schedule = useSchedule();

  const [filter, setFilter] = useState<"all" | "info" | "warn" | "error">("all");
  const [query, setQuery] = useState("");
  const [timestamps, setTimestamps] = useState(initialTimestamps);
  const [follow, setFollow] = useState(true);
  const [copied, setCopied] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const visibleLines = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lines.filter((line) => {
      if (filter === "warn" && line.level !== "warn") return false;
      if (filter === "error" && line.level !== "error") return false;
      if (
        filter === "info" &&
        line.level !== "info" &&
        line.level !== "success" &&
        line.level !== "cmd"
      )
        return false;
      if (!q) return true;
      return (
        line.message.toLowerCase().includes(q) || (line.source?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [lines, filter, query]);

  useEffect(() => {
    if (!follow || !scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [visibleLines.length, follow]);

  function handleCopy() {
    const text = visibleLines
      .map(
        (l) => `${timestamps ? `[${l.time}] ` : ""}${l.source ? `(${l.source}) ` : ""}${l.message}`,
      )
      .join("\n");
    void copyText(text).then((ok) => {
      if (!ok) return;
      setCopied(true);
      schedule.delay(() => setCopied(false), 1500);
    });
  }

  const statusTone =
    status === "running"
      ? "bg-info animate-status-pulse"
      : status === "passed"
        ? "bg-success"
        : status === "failed"
          ? "bg-destructive"
          : "bg-muted-foreground/50";

  return (
    <section
      data-slot="terminal-log"
      className={cn(
        "@container/term mx-auto flex w-full max-w-[760px] flex-col overflow-hidden rounded-panel border border-border bg-card text-foreground shadow-card",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-3.5 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className={cn("size-2 shrink-0 rounded-full", statusTone)} aria-hidden="true" />
          <span className="truncate font-mono text-xs font-medium text-foreground">{title}</span>
          <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
            {visibleLines.length}/{lines.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="group"
            aria-label="Filter log level"
            className="inline-flex items-center rounded-control bg-muted p-0.5"
          >
            {(["all", "info", "warn", "error"] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setFilter(level)}
                aria-pressed={filter === level}
                data-active={filter === level || undefined}
                className={cn(
                  "h-6 cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-2 font-mono text-[11px] font-medium capitalize text-muted-foreground transition-colors hover:text-foreground data-[active]:bg-card data-[active]:text-foreground data-[active]:shadow-xs",
                  focus,
                )}
              >
                {level}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setTimestamps((v) => !v)}
            aria-pressed={timestamps}
            data-active={timestamps || undefined}
            className={cn(
              "h-7 cursor-pointer rounded-control border border-border bg-card px-2 font-mono text-[11px] text-muted-foreground transition-colors hover:text-foreground data-[active]:text-foreground",
              focus,
            )}
          >
            Time
          </button>

          <button
            type="button"
            onClick={() => setFollow((v) => !v)}
            aria-pressed={follow}
            data-active={follow || undefined}
            className={cn(
              "h-7 cursor-pointer rounded-control border border-border bg-card px-2 font-mono text-[11px] text-muted-foreground transition-colors hover:text-foreground data-[active]:border-info/40 data-[active]:text-info",
              focus,
            )}
          >
            {follow ? "Follow" : "Paused"}
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className={cn(
              "h-7 cursor-pointer rounded-control border border-border bg-card px-2.5 text-[11px] font-medium text-foreground transition-colors hover:bg-muted",
              focus,
            )}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      <div className="border-b border-border/70 bg-background/60 px-3.5 py-1.5">
        <input
          type="search"
          aria-label="Filter log output"
          placeholder="Filter by keyword or source (e.g. oxlint, e2e, budget)…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={cn(
            "h-7 w-full rounded-control bg-transparent font-mono text-xs text-foreground placeholder:text-muted-foreground/70",
            focus,
          )}
        />
      </div>

      <div
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 16;
          if (!atBottom && follow) setFollow(false);
        }}
        style={{ maxHeight }}
        className="overflow-auto bg-background p-2 font-mono text-xs leading-5 dark:bg-card"
      >
        {visibleLines.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">
            No log lines match the current filter.
          </div>
        ) : (
          <div className="space-y-0.5">
            {visibleLines.map((line) => {
              const style = levelStyles[line.level];
              return (
                <div
                  key={line.id}
                  data-slot="terminal-log-line"
                  className="flex items-baseline gap-2.5 rounded px-2 py-1 hover:bg-muted/45"
                >
                  {timestamps && (
                    <span className="shrink-0 text-[11px] text-muted-foreground/70 tabular-nums">
                      {line.time}
                    </span>
                  )}
                  <span
                    className={cn(
                      "w-11 shrink-0 rounded px-1.5 py-0.5 text-center text-[10px] font-semibold tracking-tight",
                      style.badge,
                    )}
                  >
                    {style.label}
                  </span>
                  {line.source && (
                    <span className="hidden w-16 shrink-0 truncate text-[11px] text-muted-foreground @min-[480px]/term:inline">
                      {line.source}
                    </span>
                  )}
                  <span className={cn("min-w-0 flex-1 break-words", style.text)}>
                    {line.message}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
