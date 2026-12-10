"use client";

import type { ReactNode } from "react";
import { Cell, Label, Pie, PieChart as RechartsPieChart } from "recharts";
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

export interface PieChartProps {
  data: Record<string, unknown>[];
  nameKey: string;
  dataKey: string;
  config?: ChartConfig;
  variant?: "pie" | "donut";
  centerValue?: string;
  centerLabel?: string;
  paddingAngle?: number;
  height?: number;
  showLegend?: boolean;
  valueFormatter?: (value: number | string, name: string, item: TooltipPayloadItem) => ReactNode;
  className?: string;
}

export function PieChart({
  data,
  nameKey,
  dataKey,
  config = {},
  variant = "donut",
  centerValue,
  centerLabel,
  paddingAngle = 2,
  height = 280,
  showLegend = true,
  valueFormatter,
  className,
}: PieChartProps) {
  const isDonut = variant === "donut";
  const resolvedConfig: ChartConfig = { ...config };
  const sliceColors: string[] = [];

  for (let i = 0; i < data.length; i++) {
    const rawName = String(data[i]?.[nameKey] ?? `slice-${i}`);
    const existing = resolvedConfig[rawName];
    const color = existing?.color ?? paletteColor(i);
    if (!existing) {
      resolvedConfig[rawName] = { label: rawName, color };
    } else if (!existing.color && !existing.theme) {
      resolvedConfig[rawName] = { ...existing, color };
    }
    sliceColors.push(`var(--color-${rawName}, ${color})`);
  }

  return (
    <ChartContainer config={resolvedConfig} height={height} className={className}>
      <RechartsPieChart>
        <ChartTooltip
          content={
            <ChartTooltipContent hideLabel nameKey={nameKey} valueFormatter={valueFormatter} />
          }
        />
        <Pie
          data={data}
          dataKey={dataKey}
          nameKey={nameKey}
          innerRadius={isDonut ? "58%" : 0}
          outerRadius="82%"
          paddingAngle={isDonut ? paddingAngle : 0}
          strokeWidth={2}
          stroke="var(--card)"
          isAnimationActive={false}
        >
          {data.map((entry, idx) => (
            <Cell key={`${String(entry[nameKey] ?? idx)}-${idx}`} fill={sliceColors[idx]} />
          ))}
          {isDonut && (centerValue || centerLabel) && (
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
        </Pie>
        {showLegend && <ChartLegend content={<ChartLegendContent nameKey={nameKey} />} />}
      </RechartsPieChart>
    </ChartContainer>
  );
}
