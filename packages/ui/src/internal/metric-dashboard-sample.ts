import type { MetricsDay, MetricsShare } from "../blocks/metric-dashboard-block";

export const PRODUCTS: MetricsShare[] = [
  { name: "Linen overshirt", share: 0.22 },
  { name: "Everyday tote", share: 0.16 },
  { name: "Merino crew", share: 0.13 },
  { name: "Canvas sneaker", share: 0.09 },
  { name: "Wool beanie", share: 0.06 },
];
export const CHANNELS: MetricsShare[] = [
  { name: "Online store", share: 0.46 },
  { name: "Instagram", share: 0.21 },
  { name: "Marketplace", share: 0.14 },
  { name: "Wholesale", share: 0.11 },
  { name: "Pop-up", share: 0.05 },
];

export function sampleDays(): MetricsDay[] {
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  return Array.from({ length: 180 }, (_, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (179 - i));
    const trend = 92 + i * 0.32;

    const week = [1.22, 0.82, 0.86, 0.9, 0.96, 1.1, 1.3][date.getDay()];
    const orders = Math.round(trend * week * (0.88 + rand() * 0.24));
    const aov = 61 + i * 0.03 + (rand() - 0.5) * 8;
    const revenue = Math.round(orders * aov);
    const refunded = Math.round(orders * (0.026 - i * 0.00003 + (rand() - 0.5) * 0.012));
    return { date, revenue, orders, refunded };
  });
}
