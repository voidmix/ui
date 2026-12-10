"use client";

import type { ReactNode } from "react";
import { PolarAngleAxis, PolarGrid, Radar, RadarChart as RechartsRadarChart } from "recharts";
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

export interface RadarChartProps {
  data: Record<string, unknown>[];
  index: string;
  series: string[];
  config?: ChartConfig;
  gridType?: "polygon" | "circle";
  fillOpacity?: number;
  height?: number;
  showLegend?: boolean;
  valueFormatter?: (value: number | string, name: string, item: TooltipPayloadItem) => ReactNode;
  className?: string;
}

export function RadarChart({
  data,
  index,
  series,
  config = {},
  gridType = "polygon",
  fillOpacity = 0.24,
  height = 280,
  showLegend = true,
  valueFormatter,
  className,
}: RadarChartProps) {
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
      <RechartsRadarChart data={data} outerRadius="74%">
        <PolarGrid gridType={gridType} />
        <PolarAngleAxis dataKey={index} />
        <ChartTooltip
          cursor={false}
          content={<ChartTooltipContent indicator="dot" valueFormatter={valueFormatter} />}
        />
        {series.map((key) => (
          <Radar
            key={key}
            dataKey={key}
            stroke={`var(--color-${key})`}
            strokeWidth={2}
            fill={`var(--color-${key})`}
            fillOpacity={fillOpacity}
            isAnimationActive={false}
          />
        ))}
        {showLegend && series.length > 1 && <ChartLegend content={<ChartLegendContent />} />}
      </RechartsRadarChart>
    </ChartContainer>
  );
}
