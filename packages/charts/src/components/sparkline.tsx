"use client";

import { useId, type ReactNode } from "react";
import {
  Area,
  AreaChart as RechartsAreaChart,
  Line,
  LineChart as RechartsLineChart,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type TooltipPayloadItem,
} from "../chart";

export type SparklineTone = "primary" | "success" | "destructive" | "chart" | "muted";

const TONE_COLOR: Record<SparklineTone, string> = {
  primary: "var(--primary)",
  success: "var(--success)",
  destructive: "var(--destructive)",
  chart: "var(--chart-1)",
  muted: "var(--muted-foreground)",
};

export interface SparklineProps {
  data: number[] | Record<string, unknown>[];
  dataKey?: string;
  labelKey?: string;
  variant?: "area" | "line";
  tone?: SparklineTone;
  color?: string;
  height?: number;
  strokeWidth?: number;
  showTooltip?: boolean;
  valueFormatter?: (value: number | string, name: string, item: TooltipPayloadItem) => ReactNode;
  className?: string;
}

export function Sparkline({
  data,
  dataKey = "value",
  labelKey = "label",
  variant = "area",
  tone = "chart",
  color,
  height = 36,
  strokeWidth = 1.75,
  showTooltip = true,
  valueFormatter,
  className,
}: SparklineProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const strokeColor = color ?? TONE_COLOR[tone];
  const rows: Record<string, unknown>[] = data.map((item, idx) =>
    typeof item === "number" ? { [labelKey]: `#${idx + 1}`, [dataKey]: item } : item,
  );

  const config = {
    [dataKey]: { label: dataKey === "value" ? "Value" : dataKey, color: strokeColor },
  };

  return (
    <ChartContainer
      config={config}
      height={height}
      className={className}
      style={{ minHeight: height }}
    >
      {variant === "area" ? (
        <RechartsAreaChart data={rows} margin={{ top: 2, right: 2, left: 2, bottom: 2 }}>
          <defs>
            <linearGradient id={`${uid}-spark`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={strokeColor} stopOpacity={0.28} />
              <stop offset="95%" stopColor={strokeColor} stopOpacity={0.0} />
            </linearGradient>
          </defs>
          {showTooltip && (
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent hideLabel valueFormatter={valueFormatter} />}
            />
          )}
          <Area
            type="monotone"
            dataKey={dataKey}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            fill={`url(#${uid}-spark)`}
            dot={false}
            isAnimationActive={false}
          />
        </RechartsAreaChart>
      ) : (
        <RechartsLineChart data={rows} margin={{ top: 2, right: 2, left: 2, bottom: 2 }}>
          {showTooltip && (
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent hideLabel valueFormatter={valueFormatter} />}
            />
          )}
          <Line
            type="monotone"
            dataKey={dataKey}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            dot={false}
            isAnimationActive={false}
          />
        </RechartsLineChart>
      )}
    </ChartContainer>
  );
}
