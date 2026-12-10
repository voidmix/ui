"use client";

import {
  createContext,
  useContext,
  useId,
  useMemo,
  type ComponentProps,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from "react";
import * as RechartsPrimitive from "recharts";
import { cn } from "./lib/utils";

const THEMES = {
  light: "",
  dark: ".dark",
} as const;

export type ChartConfig = {
  [k in string]: {
    label?: ReactNode;
    icon?: ComponentType<{ className?: string }>;
  } & (
    | { color?: string; theme?: never }
    | { color?: never; theme: Record<keyof typeof THEMES, string> }
  );
};

interface ChartContextProps {
  config: ChartConfig;
}

const ChartContext = createContext<ChartContextProps | null>(null);

export function useChart(): ChartContextProps {
  const context = useContext(ChartContext);
  if (!context) {
    throw new Error("useChart must be used within a <ChartContainer />");
  }
  return context;
}

function sanitizeChartId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "");
}

export function ChartStyle({ id, config }: { id: string; config: ChartConfig }) {
  const colorConfig = Object.entries(config).filter(([, item]) => item.theme || item.color);

  const baseRules = `[data-chart="${id}"] .recharts-cartesian-axis-tick text { fill: var(--muted-foreground); font-size: 11px; }
[data-chart="${id}"] .recharts-cartesian-grid line[stroke="#ccc"] { stroke: var(--border); stroke-opacity: 0.7; }
[data-chart="${id}"] .recharts-curve.recharts-tooltip-cursor { stroke: var(--border); }
[data-chart="${id}"] .recharts-rectangle.recharts-tooltip-cursor { fill: var(--muted); fill-opacity: 0.45; }
[data-chart="${id}"] .recharts-polar-grid [stroke="#ccc"] { stroke: var(--border); }
[data-chart="${id}"] .recharts-polar-angle-axis-tick text { fill: var(--muted-foreground); font-size: 11px; }
[data-chart="${id}"] .recharts-radial-bar-background-sector { fill: var(--muted); }
[data-chart="${id}"] .recharts-sector[stroke="#fff"], [data-chart="${id}"] .recharts-dot[stroke="#fff"] { stroke: transparent; }
[data-chart="${id}"] .recharts-layer, [data-chart="${id}"] .recharts-surface, [data-chart="${id}"] .recharts-sector { outline: none; }`;

  const themeRules =
    colorConfig.length === 0
      ? ""
      : Object.entries(THEMES)
          .map(([theme, prefix]) => {
            const declarations = colorConfig
              .map(([key, itemConfig]) => {
                const color =
                  itemConfig.theme?.[theme as keyof typeof itemConfig.theme] ?? itemConfig.color;
                return color ? `  --color-${key}: ${color};` : null;
              })
              .filter(Boolean)
              .join("\n");
            if (!declarations) return "";
            const selector = prefix
              ? `${prefix} [data-chart="${id}"], [data-theme="dark"] [data-chart="${id}"]`
              : `[data-chart="${id}"]`;
            return `${selector} {\n${declarations}\n}`;
          })
          .filter(Boolean)
          .join("\n");

  return (
    <style
      // Scoped CSS custom properties for this chart instance
      dangerouslySetInnerHTML={{
        __html: themeRules ? `${baseRules}\n${themeRules}` : baseRules,
      }}
    />
  );
}

export interface ChartContainerProps extends ComponentProps<"div"> {
  config: ChartConfig;
  children: ComponentProps<typeof RechartsPrimitive.ResponsiveContainer>["children"];
  height?: number | string;
}

export function ChartContainer({
  id,
  className,
  children,
  config,
  height = 280,
  style,
  ...props
}: ChartContainerProps) {
  const uniqueId = useId();
  const chartId = `chart-${sanitizeChartId(id || uniqueId)}`;
  const contextValue = useMemo(() => ({ config }), [config]);

  return (
    <ChartContext.Provider value={contextValue}>
      <div
        data-slot="chart"
        data-chart={chartId}
        className={cn("flex w-full justify-center text-xs", className)}
        style={{ height, minHeight: typeof height === "number" ? height : 200, ...style }}
        {...props}
      >
        <ChartStyle id={chartId} config={config} />
        <RechartsPrimitive.ResponsiveContainer width="100%" height="100%">
          {children}
        </RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  );
}

export const ChartTooltip = RechartsPrimitive.Tooltip;

export interface TooltipPayloadItem {
  name?: string | number;
  value?: number | string | ReadonlyArray<number | string>;
  dataKey?: string | number;
  color?: string;
  fill?: string;
  stroke?: string;
  payload?: Record<string, unknown>;
}

export interface ChartTooltipContentProps extends ComponentProps<"div"> {
  active?: boolean;
  payload?: ReadonlyArray<TooltipPayloadItem>;
  label?: string | number;
  hideLabel?: boolean;
  hideIndicator?: boolean;
  indicator?: "line" | "dot" | "dashed";
  nameKey?: string;
  labelKey?: string;
  labelFormatter?: (label: ReactNode, payload: ReadonlyArray<TooltipPayloadItem>) => ReactNode;
  valueFormatter?: (value: number | string, name: string, item: TooltipPayloadItem) => ReactNode;
  color?: string;
}

function resolvePayloadConfig(
  config: ChartConfig,
  item: TooltipPayloadItem,
  key: string,
): ChartConfig[string] | undefined {
  const inner = item.payload;
  let configKey = key;
  if (inner && typeof inner[key] === "string") {
    configKey = inner[key];
  } else if (typeof item.dataKey === "string" && item.dataKey in config) {
    configKey = item.dataKey;
  } else if (typeof item.name === "string" && item.name in config) {
    configKey = item.name;
  }
  return config[configKey] ?? config[key];
}

export function ChartTooltipContent({
  active,
  payload,
  label,
  className,
  indicator = "dot",
  hideLabel = false,
  hideIndicator = false,
  labelFormatter,
  valueFormatter,
  color,
  nameKey,
  labelKey,
  ...props
}: ChartTooltipContentProps) {
  const { config } = useChart();

  if (!active || !payload?.length) {
    return null;
  }

  const firstItem = payload[0];
  const labelLookup = `${labelKey || firstItem?.dataKey || firstItem?.name || "value"}`;
  const labelItemConfig = firstItem
    ? resolvePayloadConfig(config, firstItem, labelLookup)
    : undefined;
  const rawLabel =
    !labelKey && typeof label === "string"
      ? (config[label]?.label ?? label)
      : (labelItemConfig?.label ?? label);

  const renderedLabel = hideLabel
    ? null
    : labelFormatter
      ? labelFormatter(rawLabel, payload)
      : rawLabel;

  const nestLabel = payload.length === 1 && indicator !== "dot";

  return (
    <div
      data-slot="chart-tooltip"
      className={cn(
        "grid gap-1.5 rounded-control border border-border bg-popover px-2.5 py-2 text-xs text-popover-foreground shadow-float",
        className,
      )}
      style={{ minWidth: 140 }}
      {...props}
    >
      {!nestLabel && renderedLabel != null && (
        <div className="font-medium text-popover-foreground">{renderedLabel}</div>
      )}
      <div className="grid gap-1">
        {payload.map((item, idx) => {
          const key = `${nameKey || item.name || item.dataKey || idx}`;
          const itemConfig = resolvePayloadConfig(config, item, key);
          const payloadFill =
            typeof item.payload?.fill === "string" ? item.payload.fill : undefined;
          const indicatorColor =
            color ?? item.color ?? item.stroke ?? item.fill ?? payloadFill ?? "var(--chart-1)";
          const itemName = String(itemConfig?.label ?? item.name ?? item.dataKey ?? "");
          const rawVal = Array.isArray(item.value) ? item.value[0] : item.value;
          const displayValue =
            rawVal === undefined
              ? "—"
              : valueFormatter
                ? valueFormatter(rawVal, itemName, item)
                : typeof rawVal === "number"
                  ? rawVal.toLocaleString()
                  : String(rawVal);

          return (
            <div
              key={`${String(item.dataKey ?? item.name ?? idx)}-${idx}`}
              className="flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-1.5 text-muted-foreground">
                {itemConfig?.icon ? (
                  <itemConfig.icon className="size-3 text-muted-foreground" />
                ) : (
                  !hideIndicator && (
                    <span
                      aria-hidden="true"
                      className="shrink-0 rounded-sm"
                      style={
                        {
                          width: indicator === "dot" ? 8 : indicator === "line" ? 3 : 0,
                          height: indicator === "dot" ? 8 : 12,
                          backgroundColor: indicator === "dashed" ? "transparent" : indicatorColor,
                          borderLeft:
                            indicator === "dashed" ? `2px dashed ${indicatorColor}` : undefined,
                        } as CSSProperties
                      }
                    />
                  )
                )}
                <span>{itemName}</span>
              </div>
              <span className="font-mono font-medium text-popover-foreground tabular-nums">
                {displayValue}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export const ChartLegend = RechartsPrimitive.Legend;

export interface LegendPayloadItem {
  value?: string | number;
  dataKey?: string | number;
  color?: string;
}

export interface ChartLegendContentProps extends ComponentProps<"div"> {
  payload?: ReadonlyArray<LegendPayloadItem>;
  hideIcon?: boolean;
  nameKey?: string;
  verticalAlign?: "top" | "bottom" | "middle";
}

export function ChartLegendContent({
  className,
  hideIcon = false,
  payload,
  verticalAlign = "bottom",
  nameKey,
  ...props
}: ChartLegendContentProps) {
  const { config } = useChart();

  if (!payload?.length) {
    return null;
  }

  return (
    <div
      data-slot="chart-legend"
      className={cn(
        "flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground",
        verticalAlign === "top" ? "pb-3" : "pt-3",
        className,
      )}
      {...props}
    >
      {payload.map((item, idx) => {
        const key = `${nameKey || item.dataKey || item.value || idx}`;
        const itemConfig = config[key] ?? (item.value ? config[String(item.value)] : undefined);
        return (
          <div key={`${key}-${idx}`} className="flex items-center gap-1.5">
            {itemConfig?.icon && !hideIcon ? (
              <itemConfig.icon className="size-3 text-muted-foreground" />
            ) : (
              !hideIcon && (
                <span
                  aria-hidden="true"
                  className="shrink-0 rounded-sm"
                  style={{
                    width: 8,
                    height: 8,
                    backgroundColor: item.color ?? "var(--chart-1)",
                  }}
                />
              )
            )}
            <span>{itemConfig?.label ?? item.value ?? key}</span>
          </div>
        );
      })}
    </div>
  );
}
