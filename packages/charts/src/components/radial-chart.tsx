"use client";

import type { ReactNode } from "react";
import {
  PolarAngleAxis,
  PolarRadiusAxis,
  RadialBar,
  RadialBarChart as RechartsRadialBarChart,
  Label,
} from "recharts";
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

export interface RadialChartProps {
  data: Record<string, unknown>[];
  nameKey: string;
  dataKey: string;
  config?: ChartConfig;
  maxValue?: number;
  centerValue?: string;
  centerLabel?: string;
  startAngle?: number;
  endAngle?: number;
  showBackground?: boolean;
  showLegend?: boolean;
  height?: number;
  valueFormatter?: (value: number | string, name: string, item: TooltipPayloadItem) => ReactNode;
  className?: string;
}

export function RadialChart({
  data,
  nameKey,
  dataKey,
  config = {},
  maxValue = 100,
  centerValue,
  centerLabel,
  startAngle = 90,
  endAngle = -270,
  showBackground = true,
  showLegend = true,
  height = 280,
  valueFormatter,
  className,
}: RadialChartProps) {
  const resolvedConfig: ChartConfig = { ...config };
  const coloredData = data.map((entry, idx) => {
    const rawName = String(entry[nameKey] ?? `ring-${idx}`);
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
      <RechartsRadialBarChart
        data={coloredData}
        startAngle={startAngle}
        endAngle={endAngle}
        innerRadius="52%"
        outerRadius="88%"
        barSize={12}
      >
        <PolarAngleAxis type="number" domain={[0, maxValue]} tick={false} />
        <PolarRadiusAxis tick={false} tickLine={false} axisLine={false}>
          {(centerValue || centerLabel) && (
            <Label
              content={({ viewBox }) => {
                if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                  const cx = Number(viewBox.cx);
                  const cy = Number(viewBox.cy);
                  return (
                    <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle">
                      {centerValue && (
                        <tspan
                          x={cx}
                          y={centerLabel ? cy - 6 : cy}
                          style={{
                            fill: "var(--foreground)",
                            fontSize: 22,
                            fontWeight: 600,
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {centerValue}
                        </tspan>
                      )}
                      {centerLabel && (
                        <tspan
                          x={cx}
                          y={centerValue ? cy + 16 : cy}
                          style={{
                            fill: "var(--muted-foreground)",
                            fontSize: 11,
                          }}
                        >
                          {centerLabel}
                        </tspan>
                      )}
                    </text>
                  );
                }
                return null;
              }}
            />
          )}
        </PolarRadiusAxis>
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent hideLabel nameKey={nameKey} valueFormatter={valueFormatter} />
          }
        />
        <RadialBar
          dataKey={dataKey}
          cornerRadius={6}
          background={showBackground ? { fill: "var(--muted)" } : false}
          isAnimationActive={false}
        />
        {showLegend && coloredData.length > 1 && (
          <ChartLegend content={<ChartLegendContent nameKey={nameKey} />} />
        )}
      </RechartsRadialBarChart>
    </ChartContainer>
  );
}
