export const isSupportedColor = (c?: string) =>
  !!c &&
  typeof CSS !== "undefined" &&
  typeof CSS.supports === "function" &&
  CSS.supports("color", c);

export const percentage = (v?: number) =>
  Math.round(Math.min(1, Math.max(0, Number.isFinite(v) ? (v as number) : 0)) * 100);

export const formatTokens = (n: number) =>
  n < 1000
    ? String(Math.round(n))
    : n < 100_000
      ? `${(n / 1000).toFixed(1)}k`
      : n < 999_500
        ? `${Math.round(n / 1000)}k`
        : `${(n / 1_000_000).toFixed(1)}M`;

export const formatCost = (n: number) =>
  n > 0 && n < 0.005
    ? "<$0.01"
    : `$${n < 10 ? n.toFixed(2) : Math.round(n).toLocaleString("en-US")}`;

export const formatCount = (n: number) =>
  new Intl.NumberFormat("en").format(Math.max(0, Math.round(n)));

export const finiteNumber = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

export const nonNegativeNumber = (value: unknown) => Math.max(0, finiteNumber(value) ?? 0);
