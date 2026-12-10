"use client";

import { useId, type ReactNode } from "react";
import { Area, AreaChart as RechartsAreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
  type TooltipPayloadItem,
} from "../chart";
import { paletteColor } from "../lib/utils";

export type AreaCurveType = "monotone" | "natural" | "linear" | "step";

export interface AreaChartProps {
  data: Record<string, unknown>[];
  index: string;
  series: string[];
  config?: ChartConfig;
  stacked?: boolean;
  gradient?: boolean;
  curve?: AreaCurveType;
  height?: number;
  showGrid?: boolean;
  showLegend?: boolean;
  showYAxis?: boolean;
  yAxisFormatter?: (value: number) => string;
  valueFormatter?: (value: number | string, name: string, item: TooltipPayloadItem) => ReactNode;
  className?: string;
}

export function AreaChart({
  data,
  index,
  series,
  config = {},
  stacked = false,
  gradient = true,
  curve = "natural",
  height = 280,
  showGrid = true,
  showLegend = true,
  showYAxis = false,
  yAxisFormatter,
  valueFormatter,
  className,
}: AreaChartProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const resolvedConfig: ChartConfig = {};
  for (let i = 0; i < series.length; i++) {
    const key = series[i];
    const existing = config[key];
    resolvedConfig[key] =
      existing?.color || existing?.theme
        ? existing
        : { label: existing?.label ?? key, color: paletteColor(i) };
  }

  return (
    <ChartContainer config={resolvedConfig} height={height} className={className}>
      <RechartsAreaChart
        data={data}
        margin={{ top: 8, right: 12, left: showYAxis ? 0 : 12, bottom: 0 }}
      >
        {gradient && (
          <defs>
            {series.map((key) => (
              <linearGradient key={key} id={`${uid}-fill-${key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={`var(--color-${key})`} stopOpacity={0.32} />
                <stop offset="95%" stopColor={`var(--color-${key})`} stopOpacity={0.02} />
              </linearGradient>
            ))}
          </defs>
        )}
        {showGrid && <CartesianGrid vertical={false} strokeDasharray="3 3" />}
        <XAxis dataKey={index} tickLine={false} axisLine={false} tickMargin={8} />
        {showYAxis && (
          <YAxis
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            width={44}
            tickFormatter={yAxisFormatter}
          />
        )}
        <ChartTooltip
          cursor={{ strokeDasharray: "3 3" }}
          content={<ChartTooltipContent indicator="line" valueFormatter={valueFormatter} />}
        />
        {series.map((key) => (
          <Area
            key={key}
            type={curve}
            dataKey={key}
            stackId={stacked ? "stack" : undefined}
            stroke={`var(--color-${key})`}
            strokeWidth={2}
            fill={gradient ? `url(#${uid}-fill-${key})` : `var(--color-${key})`}
            fillOpacity={gradient ? 1 : 0.18}
            isAnimationActive={false}
          />
        ))}
        {showLegend && series.length > 1 && <ChartLegend content={<ChartLegendContent />} />}
      </RechartsAreaChart>
    </ChartContainer>
  );
}
