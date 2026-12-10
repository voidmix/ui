"use client";

import type { ReactNode } from "react";
import { CartesianGrid, Line, LineChart as RechartsLineChart, XAxis, YAxis } from "recharts";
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

export type LineCurveType = "monotone" | "natural" | "linear" | "step";

export interface LineChartProps {
  data: Record<string, unknown>[];
  index: string;
  series: string[];
  config?: ChartConfig;
  curve?: LineCurveType;
  strokeWidth?: number;
  showDots?: boolean;
  height?: number;
  showGrid?: boolean;
  showLegend?: boolean;
  showYAxis?: boolean;
  yAxisFormatter?: (value: number) => string;
  valueFormatter?: (value: number | string, name: string, item: TooltipPayloadItem) => ReactNode;
  className?: string;
}

export function LineChart({
  data,
  index,
  series,
  config = {},
  curve = "monotone",
  strokeWidth = 2,
  showDots = false,
  height = 280,
  showGrid = true,
  showLegend = true,
  showYAxis = false,
  yAxisFormatter,
  valueFormatter,
  className,
}: LineChartProps) {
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
      <RechartsLineChart
        data={data}
        margin={{ top: 10, right: 12, left: showYAxis ? 0 : 12, bottom: 0 }}
      >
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
          <Line
            key={key}
            type={curve}
            dataKey={key}
            stroke={`var(--color-${key})`}
            strokeWidth={strokeWidth}
            dot={showDots ? { r: 3, fill: `var(--color-${key})`, strokeWidth: 0 } : false}
            activeDot={{ r: 5, fill: `var(--color-${key})`, strokeWidth: 0 }}
            isAnimationActive={false}
          />
        ))}
        {showLegend && series.length > 1 && <ChartLegend content={<ChartLegendContent />} />}
      </RechartsLineChart>
    </ChartContainer>
  );
}
