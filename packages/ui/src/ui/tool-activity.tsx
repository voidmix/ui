"use client";

import {
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { useElementSize } from "../hooks/use-element-size";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { AgentChartCard } from "./agent-chart-card";
import { AgentChartTooltip } from "./agent-chart-tooltip";

export type ActivityTool = {
  id: string;
  name: string;
  /** Color used for this tool's dots. */
  color?: string;
};

export type ActivityDay = {
  /** Label displayed below this column. */
  label: string;
  /** Calls per tool ID. */
  counts: Record<string, number>;
};

export type ToolActivityProps = {
  tools: ActivityTool[];
  /** Oldest first. The last entry is today. */
  days: ActivityDay[];
  unit?: string;
  title?: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
};

const PALETTE = [
  "var(--info)",
  "var(--ui-pink)",
  "var(--chart-5)",
  "var(--ui-cyan)",
  "var(--chart-1)",
  "var(--success)",
  "var(--ui-teal)",
  "var(--chart-4)",
] as const;

const numberFormat = new Intl.NumberFormat("en-US");
const compactFormat = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 2,
});
const MINIMUM_COLUMN_WIDTH = 11;

function callCount(value: number | undefined) {
  return value !== undefined && Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

function countLabel(value: number, unit: string) {
  const label = value === 1 && unit === "calls" ? "call" : unit;
  return label ? `${numberFormat.format(value)} ${label}` : numberFormat.format(value);
}

function uniqueKey(name: string, occurrences: Map<string, number>) {
  const occurrence = occurrences.get(name) ?? 0;
  occurrences.set(name, occurrence + 1);
  return `${name}\u0000${occurrence}`;
}

type Cell = {
  index: number;
  key: string;
  day: number;
  tool: number;
  toolName: string;
  color: string;
  label: string;
  count: number;
  strength: number;
  delayMs: number;
};

function buildActivity(tools: ActivityTool[], days: ActivityDay[]) {
  const toolNames = new Map<string, number>();
  const dayNames = new Map<string, number>();
  const peak = tools.map(() => 1);
  const rows = tools.map((tool, index) => ({
    ...tool,
    key: uniqueKey(tool.id, toolNames),
    color: tool.color ?? PALETTE[index % PALETTE.length],
  }));

  let total = 0;
  const rawDays = days.map((day) => {
    const key = uniqueKey(day.label, dayNames);
    let dayTotal = 0;
    const counts = rows.map((tool, toolIndex) => {
      const count = callCount(day.counts[tool.id]);
      dayTotal += count;
      if (count > peak[toolIndex]) peak[toolIndex] = count;
      return count;
    });
    total += dayTotal;
    return { key, label: day.label, total: dayTotal, counts };
  });

  const cells: Cell[] = [];
  for (let dayIndex = 0; dayIndex < rawDays.length; dayIndex++) {
    const day = rawDays[dayIndex];
    for (let toolIndex = 0; toolIndex < rows.length; toolIndex++) {
      const tool = rows[toolIndex];
      const count = day.counts[toolIndex];
      cells.push({
        index: cells.length,
        key: `${day.key}\u0001${tool.key}`,
        day: dayIndex,
        tool: toolIndex,
        toolName: tool.name,
        color: tool.color,
        label: day.label,
        count,
        strength: Math.round((0.35 + (0.65 * count) / peak[toolIndex]) * 100),
        delayMs: Math.min(240, (dayIndex + toolIndex) * 14),
      });
    }
  }

  return {
    columns: rawDays,
    cells,
    toolCount: rows.length,
    total,
    today: rawDays.at(-1)?.total ?? 0,
  };
}

function BoltIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M9.2 1.6 3.4 9h4.1l-.9 5.4L12.6 7H8.4l.8-5.4Z" fill="currentColor" />
    </svg>
  );
}

function readCellIndex(target: EventTarget | null): number | null {
  if (!(target instanceof Element)) return null;
  const button = target.closest<HTMLButtonElement>("[data-cell-idx]");
  if (!button) return null;
  const idx = Number(button.dataset.cellIdx);
  return Number.isInteger(idx) ? idx : null;
}

export function ToolActivityView({
  tools,
  days,
  unit = "calls",
  title = "Tool Activity",
  icon,
  actionLabel,
  onAction,
  className,
}: ToolActivityProps) {
  const { columns, cells, toolCount, total, today } = useMemo(
    () => buildActivity(tools, days),
    [tools, days],
  );
  const hasGrid = columns.length > 0 && toolCount > 0;
  const tipId = useId();
  const chart = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);

  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const { width } = useElementSize(viewport);

  const selected = selectedIndex === null ? undefined : cells[selectedIndex];
  const hovered = hoverIndex === null ? undefined : cells[hoverIndex];
  const picked = hovered ?? selected;

  const minimumWidth = columns.length * MINIMUM_COLUMN_WIDTH;
  const longest = days.reduce((length, day) => Math.max(length, day.label.length), 0);
  const capacity = Math.max(
    1,
    Math.floor(Math.max(width || 100, minimumWidth) / (longest * 6 + 12)),
  );
  const labelStep = Math.max(2, Math.ceil(days.length / capacity));

  useLayoutEffect(() => {
    const element = viewport.current;
    const gridEl = grid.current;
    if (!element || !gridEl || !selected) return;
    const button = gridEl.querySelector<HTMLButtonElement>(`[data-cell-idx="${selected.index}"]`);
    if (!button) return;
    const bounds = element.getBoundingClientRect();
    const cell = button.getBoundingClientRect();
    if (cell.left < bounds.left) element.scrollLeft += cell.left - bounds.left;
    else if (cell.right > bounds.right) element.scrollLeft += cell.right - bounds.right;
  }, [selected]);

  function dismiss() {
    setHoverIndex(null);
    setSelectedIndex(null);
  }

  function onGridPointerOver(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch") return;
    const idx = readCellIndex(event.target);
    if (idx !== null && idx !== hoverIndex) setHoverIndex(idx);
  }

  function onGridClick(event: MouseEvent<HTMLDivElement>) {
    const idx = readCellIndex(event.target);
    if (idx === null) return;
    chart.current?.focus({ preventScroll: true });
    setHoverIndex(null);
    setSelectedIndex((current) => (current === idx ? null : idx));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!hasGrid) return;
    let day = selected?.day ?? columns.length - 1;
    let tool = selected?.tool ?? 0;

    switch (event.key) {
      case "ArrowLeft":
        day--;
        break;
      case "ArrowRight":
        day++;
        break;
      case "ArrowUp":
        tool--;
        break;
      case "ArrowDown":
        tool++;
        break;
      case "Home":
        day = 0;
        break;
      case "End":
        day = columns.length - 1;
        break;
      case "Escape":
        dismiss();
        return;
      default:
        return;
    }

    event.preventDefault();
    const clampedDay = Math.max(0, Math.min(columns.length - 1, day));
    const clampedTool = Math.max(0, Math.min(toolCount - 1, tool));
    const nextIndex = clampedDay * toolCount + clampedTool;
    setHoverIndex(null);
    setSelectedIndex(nextIndex);
  }

  return (
    <AgentChartCard
      ref={card}
      title={title}
      icon={icon ?? <BoltIcon />}
      iconClassName="text-chart-1"
      actionLabel={actionLabel}
      onAction={onAction}
      className={cn("@container/tool-activity", className)}
      panelClassName="grid-cols-[minmax(0,40%)_minmax(0,1fr)] @max-[255px]/tool-activity:grid-cols-1"
    >
      <div className="grid min-w-0 content-center justify-items-start gap-0.5 border-r border-border p-[18px] @max-[400px]/tool-activity:px-3 @max-[255px]/tool-activity:border-r-0 @max-[255px]/tool-activity:border-b @max-[255px]/tool-activity:py-3">
        <span className="mb-2.5 inline-flex max-w-full items-baseline gap-1 rounded-control bg-card px-2 py-0.5 text-[10px] leading-[18px] font-medium tracking-[0.05em] text-foreground uppercase shadow-card">
          Today<span className="text-muted-foreground">·</span>
          <b className="min-w-0 truncate font-medium text-[var(--ui-pink)] tabular-nums">
            {numberFormat.format(today)}
          </b>
        </span>
        <span className="max-w-full wrap-anywhere text-lg leading-6 font-medium tracking-[-0.01em] text-foreground tabular-nums @max-[400px]/tool-activity:text-base @max-[400px]/tool-activity:leading-[22px]">
          <span title={total >= 100_000 ? numberFormat.format(total) : undefined}>
            {total < 100_000 ? numberFormat.format(total) : compactFormat.format(total)}
          </span>
          {unit && (
            <span className="ml-1 text-sm font-normal text-muted-foreground">
              {total === 1 && unit === "calls" ? "call" : unit}
            </span>
          )}
        </span>
        <span className="text-xs leading-4 text-muted-foreground @max-[360px]/tool-activity:text-[11px]">
          <span className="whitespace-nowrap">
            {days.length} {days.length === 1 ? "day" : "days"}
          </span>
          {" · "}
          <span className="whitespace-nowrap">
            {tools.length} {tools.length === 1 ? "tool" : "tools"}
          </span>
        </span>
      </div>

      <div
        ref={chart}
        data-slot="tool-activity-chart"
        className="relative grid min-w-0 content-center px-3.5 py-3.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring @max-[400px]/tool-activity:px-2.5"
        role="group"
        tabIndex={hasGrid ? 0 : undefined}
        aria-label={`${title}: ${countLabel(total, unit)} over ${days.length} ${days.length === 1 ? "day" : "days"}${hasGrid ? " – arrow keys show each day and tool" : ""}`}
        aria-describedby={picked ? tipId : undefined}
        onKeyDown={onKeyDown}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setSelectedIndex(null);
        }}
        onPointerLeave={() => setHoverIndex(null)}
      >
        <div ref={viewport} data-slot="tool-activity-viewport" className="min-w-0 overflow-x-auto">
          {hasGrid ? (
            <div
              className="w-full min-w-(--tool-activity-min-width)"
              style={
                {
                  "--tool-activity-days": days.length,
                  "--tool-activity-tools": toolCount,
                  "--tool-activity-min-width": `${minimumWidth}px`,
                } as CSSProperties
              }
            >
              <div
                ref={grid}
                data-slot="tool-activity-grid"
                className={cn(
                  "grid min-h-[82px] grid-cols-[repeat(var(--tool-activity-days),minmax(0,1fr))] grid-rows-[repeat(var(--tool-activity-tools),minmax(16px,1fr))]",
                  !picked && "[mask-image:linear-gradient(90deg,transparent,#000_22px)]",
                )}
                data-picking={Boolean(picked) || undefined}
                onPointerOver={onGridPointerOver}
                onClick={onGridClick}
              >
                {cells.map((cell) => {
                  const active = picked?.index === cell.index;
                  const dimmed = Boolean(
                    picked && picked.day !== cell.day && picked.tool !== cell.tool,
                  );
                  const used = cell.count > 0;

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      tabIndex={-1}
                      data-cell-idx={cell.index}
                      className="grid min-w-0 cursor-pointer place-items-center border-0 bg-transparent p-0"
                      style={{ gridColumn: cell.day + 1, gridRow: cell.tool + 1 }}
                      aria-label={`${cell.toolName}, Day ${cell.label}, ${countLabel(cell.count, unit)}`}
                      aria-pressed={selected?.index === cell.index}
                    >
                      <span
                        data-slot="tool-activity-dot"
                        data-used={used || undefined}
                        data-active={active || undefined}
                        data-dim={dimmed || undefined}
                        className="size-[7px] rounded-full bg-foreground/9 transition-[scale,opacity] duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-50 motion-safe:animation-duration-300 motion-safe:fill-mode-backwards motion-reduce:transition-none data-[used]:bg-[color-mix(in_srgb,var(--tool-activity-color)_var(--tool-activity-strength),transparent)] data-[dim]:opacity-30 data-[active]:scale-150 @max-[400px]/tool-activity:size-1.5"
                        style={
                          {
                            "--tool-activity-color": cell.color,
                            "--tool-activity-strength": `${cell.strength}%`,
                            animationDelay: `${cell.delayMs}ms`,
                          } as CSSProperties
                        }
                      />
                    </button>
                  );
                })}
              </div>

              <div
                className="mt-2.5 grid h-3.5 grid-cols-[repeat(var(--tool-activity-days),minmax(0,1fr))] overflow-hidden text-[10px] leading-[14px] text-muted-foreground tabular-nums"
                aria-hidden="true"
              >
                {columns.map((column, day) => {
                  const show = picked
                    ? picked.day === day
                    : (days.length - 1 - day) % labelStep === 0;
                  return (
                    <span
                      key={column.key}
                      className={cn(
                        "w-max max-w-18 truncate",
                        day === 0
                          ? "justify-self-start"
                          : day === columns.length - 1
                            ? "justify-self-end"
                            : "justify-self-center",
                        !show && "invisible",
                        picked?.day === day && "text-foreground",
                      )}
                    >
                      {column.label}
                    </span>
                  );
                })}
              </div>
            </div>
          ) : (
            <span className="grid min-h-25 place-items-center text-xs text-muted-foreground">
              No activity yet
            </span>
          )}
        </div>
        <span className="sr-only" role="status">
          {selected
            ? `${selected.toolName}, Day ${selected.label}, ${countLabel(selected.count, unit)}`
            : ""}
        </span>
      </div>

      <AgentChartTooltip
        id={tipId}
        open={Boolean(picked)}
        onDismiss={dismiss}
        card={card}
        chart={chart}
        anchor={() =>
          picked
            ? (grid.current?.querySelector<HTMLButtonElement>(
                `[data-cell-idx="${picked.index}"]`,
              ) ?? null)
            : null
        }
        side={picked && picked.day > days.length / 2 ? "left" : "right"}
        className="min-w-32"
      >
        {picked && (
          <div
            key={picked.key}
            className="grid gap-0.5 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:animation-duration-150"
          >
            <div className="flex min-w-0 items-center gap-1.5 font-medium">
              <span
                className="size-[7px] shrink-0 rounded-full"
                style={{ background: picked.color }}
                aria-hidden="true"
              />
              <span dir="auto" className="min-w-0 wrap-anywhere">
                {picked.toolName}
              </span>
            </div>
            <dl className="m-0 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3">
              <dt className="wrap-anywhere text-muted-foreground">Day {picked.label}</dt>
              <dd className="m-0 text-right font-medium tabular-nums">
                {countLabel(picked.count, unit)}
              </dd>
            </dl>
          </div>
        )}
      </AgentChartTooltip>
    </AgentChartCard>
  );
}
