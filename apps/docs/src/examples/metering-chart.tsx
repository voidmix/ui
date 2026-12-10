import { useEffect, useState } from "react";
import { MeteringChart, type MeteringDay } from "@voidmix/ui/components/metering-chart";
import { DemoGlyph } from "./demo-glyph";
const BASE_VALUES = [
  1870, 2290, 2860, 2840, 3210, 2240, 2510, 2690, 2680, 1890, 1080, 3240, 2980, 1740, 2520, 2560,
  1890, 2210, 2640, 3110, 760,
];

function buildDays(liveBonus: number): MeteringDay[] {
  return BASE_VALUES.map((v, i) => {
    const val = i === BASE_VALUES.length - 1 ? v + liveBonus : v;
    const claude = Math.round(val * 0.48);
    const openai = Math.round(val * 0.34);
    const gemini = Math.max(0, val - claude - openai);
    return {
      label: `Sep ${i + 1}`,
      value: val,
      breakdown: [
        { label: "Claude Opus", value: claude, logo: <DemoGlyph name="Claude" /> },
        { label: "GPT-5.5", value: openai, logo: <DemoGlyph name="OpenAI" /> },
        { label: "Gemini Flash", value: gemini, logo: <DemoGlyph name="Gemini" /> },
      ],
    };
  });
}

export default function Example() {
  const [bonus, setBonus] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setBonus((b) => (b >= 1800 ? 0 : b + 140));
    }, 1800);
    return () => window.clearInterval(timer);
  }, []);

  const data = buildDays(bonus);
  const events = data.reduce((sum, d) => sum + d.value, 0);
  const volume = Math.round(events * 1.38);

  return (
    <div className="mx-auto w-full max-w-[480px]">
      <MeteringChart
        title="API calls"
        live
        period="Sep 1 – Sep 21"
        data={data}
        totals={[
          {
            label: "Total volume",
            value: volume,
            format: (n: number) => `$${Math.round(n).toLocaleString("en-US")}`,
          },
          {
            label: "Total events",
            value: events,
            format: (n: number) => `${Math.round(n / 1000)}k`,
          },
        ]}
      />
    </div>
  );
}
