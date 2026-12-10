"use client";

import type { ReactNode } from "react";
import { Funnel, FunnelChart as RechartsFunnelChart, LabelList } from "recharts";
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

export interface FunnelChartProps {
  data: Record<string, unknown>[];
  nameKey: string;
  dataKey: string;
  config?: ChartConfig;
  showLabels?: boolean;
  showLegend?: boolean;
  height?: number;
  valueFormatter?: (value: number | string, name: string, item: TooltipPayloadItem) => ReactNode;
  className?: string;
}

export function FunnelChart({
  data,
  nameKey,
  dataKey,
  config = {},
  showLabels = true,
  showLegend = true,
  height = 280,
  valueFormatter,
  className,
}: FunnelChartProps) {
  const resolvedConfig: ChartConfig = { ...config };
  const coloredData = data.map((entry, idx) => {
    const rawName = String(entry[nameKey] ?? `stage-${idx}`);
    const existing = resolvedConfig[rawName];
    const color = existing?.color ?? paletteColor(idx);
    if (!existing) {
      resolvedConfig[rawName] = { label: rawName, color };
    } else if (!existing.color && !existing.theme) {
      resolvedConfig[rawName] = { ...existing, color };
    }
    return {
      ...entry,
      fill: typeof entry.fill === "string" ? entry.fill : `var(--color-${rawName}, ${color})`,
    };
  });

  return (
    <ChartContainer config={resolvedConfig} height={height} className={className}>
      <RechartsFunnelChart>
        <ChartTooltip
          content={
            <ChartTooltipContent hideLabel nameKey={nameKey} valueFormatter={valueFormatter} />
          }
        />
        <Funnel data={coloredData} dataKey={dataKey} nameKey={nameKey} isAnimationActive={false}>
          {showLabels && (
            <LabelList
              position="right"
              dataKey={nameKey}
              fill="var(--foreground)"
              stroke="none"
              style={{ fontSize: 11, fontWeight: 500 }}
            />
          )}
        </Funnel>
        {showLegend && <ChartLegend content={<ChartLegendContent nameKey={nameKey} />} />}
      </RechartsFunnelChart>
    </ChartContainer>
  );
}
