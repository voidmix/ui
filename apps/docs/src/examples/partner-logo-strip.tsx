import { PartnerLogoStrip, type MarqueeLogo } from "@voidmix/ui/blocks/partner-logo-strip";
import { DemoGlyph } from "./demo-glyph";
const LOGOS: MarqueeLogo[] = [
  { name: "Vercel", svg: <DemoGlyph name="Vercel" />, color: "#000000" },
  { name: "Notion", svg: <DemoGlyph name="Notion" />, color: "#111111" },
  { name: "GitHub", svg: <DemoGlyph name="GitHub" />, color: "#24292F" },
  { name: "Linear", svg: <DemoGlyph name="Linear" />, color: "#5E6AD2" },
  { name: "Stripe", svg: <DemoGlyph name="Stripe" />, color: "#635BFF" },
  { name: "Slack", svg: <DemoGlyph name="Slack" />, color: "#4A154B" },
  { name: "Anthropic", svg: <DemoGlyph name="Claude" />, color: "#D97757" },
  { name: "OpenAI", svg: <DemoGlyph name="OpenAI" />, color: "#10A37F" },
  { name: "HubSpot", svg: <DemoGlyph name="HubSpot" />, color: "#FF7A59" },
  { name: "Intercom", svg: <DemoGlyph name="Intercom" />, color: "#1F8DED" },
];

export default function Example() {
  return (
    <div className="mx-auto flex w-full max-w-[780px] flex-col items-center gap-4 py-10">
      <div className="text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
        Trusted by teams at
      </div>
      <PartnerLogoStrip logos={LOGOS} rows={2} labels="beside" grayscale pauseOnHover />
    </div>
  );
}
