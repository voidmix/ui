import { useState } from "react";
import { SecretField } from "@voidmix/ui/components/secret-field";

export default function Example() {
  const [apiKey, setApiKey] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("whsec_live_example");
  return (
    <div className="mx-auto grid w-full max-w-[360px] gap-4">
      <SecretField
        label="Provider API key"
        placeholder="sk-..."
        value={apiKey}
        onChange={(e) => setApiKey(e.currentTarget.value)}
        hint="Stored only after saving. Autocomplete and copy shortcuts are disabled."
      />
      <SecretField
        label="Webhook signing secret"
        value={webhookSecret}
        onChange={(e) => setWebhookSecret(e.currentTarget.value)}
        error={
          webhookSecret && webhookSecret.length < 16
            ? "Signing secrets must be at least 16 characters."
            : undefined
        }
      />
    </div>
  );
}
