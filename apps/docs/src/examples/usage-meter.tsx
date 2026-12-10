import { useState } from "react";
import {
  UsageMeter,
  type UsageDay,
  type UsageItem,
  type UsageLimit,
} from "@voidmix/ui/components/usage-meter";
const PERIODS = [
  { id: "this-month", label: "This month" },
  { id: "last-month", label: "Last month" },
  { id: "7d", label: "7 days" },
];

const BY_PERIOD: Record<string, { used: UsageItem[]; daily: UsageDay[] }> = {
  "this-month": {
    used: [
      { label: "Chat", value: 2792 },
      { label: "Search", value: 1151 },
      { label: "Image", value: 786 },
      { label: "API", value: 477 },
    ],
    daily: [
      { label: "Apr 1", value: 180 },
      { label: "Apr 2", value: 220 },
      { label: "Apr 3", value: 340 },
      { label: "Apr 4", value: 310 },
      { label: "Apr 5", value: 490 },
      { label: "Apr 6", value: 360 },
      { label: "Apr 7", value: 410 },
      { label: "Apr 8", value: 260 },
      { label: "Apr 9", value: 210 },
      { label: "Apr 10", value: 350 },
      { label: "Apr 11", value: 380 },
      { label: "Apr 12", value: 495 },
      { label: "Apr 13", value: 370 },
      { label: "Apr 14", value: 440 },
      { label: "Apr 15", value: 295 },
      { label: "Apr 16", value: 280 },
      { label: "Apr 17", value: 410 },
      { label: "Apr 18", value: 390 },
      { label: "Apr 19", value: 485 },
      { label: "Apr 20", value: 520 },
      { label: "Apr 21", value: 465 },
      { label: "Apr 22", value: 270 },
      { label: "Apr 23", value: null },
      { label: "Apr 24", value: null },
    ],
  },
  "last-month": {
    used: [
      { label: "Chat", value: 4120 },
      { label: "Search", value: 2290 },
      { label: "Image", value: 1310 },
      { label: "API", value: 890 },
    ],
    daily: [
      { label: "Mar 1", value: 390 },
      { label: "Mar 3", value: 420 },
      { label: "Mar 5", value: 510 },
      { label: "Mar 7", value: 460 },
      { label: "Mar 9", value: 380 },
      { label: "Mar 11", value: 540 },
      { label: "Mar 13", value: 480 },
      { label: "Mar 15", value: 430 },
      { label: "Mar 17", value: 520 },
      { label: "Mar 19", value: 490 },
      { label: "Mar 21", value: 570 },
      { label: "Mar 23", value: 440 },
      { label: "Mar 25", value: 465 },
      { label: "Mar 27", value: 515 },
      { label: "Mar 29", value: 490 },
    ],
  },
  "7d": {
    used: [
      { label: "Chat", value: 980 },
      { label: "Search", value: 412 },
      { label: "Image", value: 265 },
      { label: "API", value: 174 },
    ],
    daily: [
      { label: "Mon", value: 280 },
      { label: "Tue", value: 310 },
      { label: "Wed", value: 245 },
      { label: "Thu", value: 340 },
      { label: "Fri", value: 295 },
      { label: "Sat", value: 190 },
      { label: "Sun", value: 171 },
    ],
  },
};

const LIMITS: UsageLimit[] = [
  { label: "Seats", used: 8, total: 10 },
  { label: "Storage", used: 2.2, total: 5, unit: "GB", decimals: 1 },
  { label: "Projects", used: 8, total: null },
];

export default function Example() {
  const [period, setPeriod] = useState("this-month");
  const [resetAt] = useState(() => Date.now() + 9 * 864e5);
  const current = BY_PERIOD[period] ?? BY_PERIOD["this-month"]!;

  return (
    <div className="mx-auto w-full max-w-[440px]">
      <UsageMeter
        title="Acme AI"
        plan="Pro plan"
        total={10_000}
        unit="credits"
        used={current.used}
        daily={current.daily}
        limits={LIMITS}
        periods={PERIODS}
        period={period}
        onPeriodChange={setPeriod}
        resetAt={resetAt}
        onUpgrade={(state) => console.log(`Upgrade clicked (${state})`)}
      />
    </div>
  );
}
