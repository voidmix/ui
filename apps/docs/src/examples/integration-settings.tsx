import { IntegrationSettings } from "@voidmix/ui/components/integration-settings";
import { DemoGlyph } from "./demo-glyph";
export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[460px]">
      <IntegrationSettings
        name="Stripe billing"
        logo={<DemoGlyph name="Stripe" />}
        count={128}
        meta="Connected on March 4, 2026 at 09:12"
        siteHint="Your store's primary domain from Settings › Domains"
        defaultValues={{
          enabled: true,
          siteUrl: "lumen-studio.com",
          timeZone: "(GMT +01:00) Berlin",
          apiKey: null,
        }}
        onGenerateKey={() => `sk_live_${Math.random().toString(36).slice(2, 14)}`}
        onSave={() => console.log("Integration settings saved")}
        onToggle={(on: boolean) => console.log(on ? "Integration enabled" : "Integration paused")}
      />
    </div>
  );
}
