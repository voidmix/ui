import { useState } from "react";
import { DiffTimeline, type DiffEdit } from "@voidmix/ui/components/diff-timeline";
import { usePreviewSteps } from "./use-preview-steps";

const page = "app/page.tsx";
const landing = "components/landing-page.tsx";
const hero = "components/hero.tsx";
const pricing = "components/pricing.tsx";
const brand = "lib/brand.ts";

function edit(
  at: number,
  file: string,
  added: number,
  removed: number,
  after: string,
  before?: string,
): DiffEdit {
  return {
    at,
    file,
    added,
    removed,
    diff: [
      ...(before ? [{ kind: "del" as const, text: before }] : []),
      { kind: "add", text: after },
    ],
  };
}
const edits: DiffEdit[] = [
  edit(10, page, 22, 0, "export default function Page() { return <LandingPage /> }"),
  edit(24, landing, 38, 0, "import { Hero } from './hero'"),
  edit(36, hero, 44, 0, "<h1>Build your first workflow</h1>"),
  edit(49, pricing, 6, 28, "<PricingTable plans={plans} />", "<LegacyPricing />"),
  edit(60, landing, 12, 8, "<Hero title={brand.title} />", "<Hero />"),
  edit(73, brand, 16, 4, "export const accent = '#2764ed'", "export const accent = '#333'"),
  edit(87, hero, 22, 7, '<Image src="/hero.png" alt="" />', "<Placeholder />"),
  edit(98, pricing, 14, 5, "const plans = await listPlans()", "const plans = samplePlans"),
  { at: 110, file: "public/hero.png", added: 0, removed: 0 },
  edit(127, brand, 4, 11, 'export { logo } from "./assets"', 'export const logo = "/logo.svg"'),
  edit(
    142,
    page,
    14,
    10,
    "export const metadata = brand.metadata",
    "export const metadata = defaultMetadata",
  ),
  edit(160, landing, 24, 6, "<PricingTable plans={plans} />", "<PricingTable />"),
  edit(
    178,
    pricing,
    6,
    7,
    "const price = formatPrice(monthly)",
    "const price = monthly.toString()",
  ),
  edit(203, hero, 10, 8, "<Button>Get started</Button>", '<a href="/signup">Start</a>'),
  edit(226, "components/hero.test.tsx", 86, 0, 'expect(screen.getByRole("heading")).toBeVisible()'),
];

export default function Example() {
  const [reading, setReading] = useState(false);
  const { ref, step } = usePreviewSteps(edits.length, 960, { repeatAfter: 4400, paused: reading });
  return (
    <div
      ref={ref}
      className="mx-auto w-full max-w-[580px]"
      onFocusCapture={() => setReading(true)}
      onBlurCapture={() => setReading(false)}
    >
      <DiffTimeline
        agent={{ id: "frontend-agent", name: "Frontend agent" }}
        context="PR #214"
        edits={edits}
        elapsed={edits[step - 1]?.at ?? 0}
        duration={240}
        live={step < edits.length}
      />
    </div>
  );
}
