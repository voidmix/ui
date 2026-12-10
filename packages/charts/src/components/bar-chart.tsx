"use client";

import type { ReactNode } from "react";
import { Bar, BarChart as RechartsBarChart, CartesianGrid, XAxis, YAxis } from "recharts";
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

export interface BarChartProps {
  data: Record<string, unknown>[];
  index: string;
  series: string[];
  config?: ChartConfig;
  stacked?: boolean;
  layout?: "horizontal" | "vertical";
  radius?: number;
  barSize?: number;
  height?: number;
  showGrid?: boolean;
  showLegend?: boolean;
  showYAxis?: boolean;
  yAxisFormatter?: (value: number) => string;
  valueFormatter?: (value: number | string, name: string, item: TooltipPayloadItem) => ReactNode;
  className?: string;
}

export function BarChart({
  data,
  index,
  series,
  config = {},
  stacked = false,
  layout = "horizontal",
  radius = 4,
  barSize,
  height = 280,
  showGrid = true,
  showLegend = true,
  showYAxis = false,
  yAxisFormatter,
  valueFormatter,
  className,
}: BarChartProps) {
  const isVertical = layout === "vertical";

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
      <RechartsBarChart
        data={data}
        layout={layout}
        margin={{ top: 8, right: 12, left: isVertical || showYAxis ? 4 : 8, bottom: 0 }}
      >
        {showGrid && (
          <CartesianGrid vertical={isVertical} horizontal={!isVertical} strokeDasharray="3 3" />
        )}
        {isVertical ? (
          <>
            <XAxis type="number" hide={!showYAxis} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey={index} tickLine={false} axisLine={false} width={76} />
          </>
        ) : (
          <>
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
          </>
        )}
        <ChartTooltip
          cursor={{ fillOpacity: 0.35 }}
          content={<ChartTooltipContent indicator="dot" valueFormatter={valueFormatter} />}
        />
        {series.map((key, idx) => {
          const isTop = !stacked || idx === series.length - 1;
          const barRadius: [number, number, number, number] = isVertical
            ? isTop
              ? [0, radius, radius, 0]
              : [0, 0, 0, 0]
            : isTop
              ? [radius, radius, 0, 0]
              : [0, 0, 0, 0];

          return (
            <Bar
              key={key}
              dataKey={key}
              stackId={stacked ? "stack" : undefined}
              fill={`var(--color-${key})`}
              radius={barRadius}
              barSize={barSize}
              isAnimationActive={false}
            />
          );
        })}
        {showLegend && series.length > 1 && <ChartLegend content={<ChartLegendContent />} />}
      </RechartsBarChart>
    </ChartContainer>
  );
}
